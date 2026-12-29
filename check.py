"""Safety check of the site's data. Writes health/health.json, which every page shows and which Claude reviews daily.
problems = something that could mislead a pilot; notes = worth knowing."""
import array, base64, datetime as dt, gzip, hashlib, json, os, re, subprocess, time, urllib.error, urllib.request

SITE = 'https://haithamwolf.github.io/egypt-aviation-weather/'
WX = 'https://raw.githubusercontent.com/Haithamwolf/egypt-aviation-weather/wx/'
KEY = {'HECA': (30.112, 31.397), 'HESH': (27.977, 34.395), 'HEGN': (27.177, 33.797), 'HELX': (25.671, 32.707),
       'HEBA': (30.932, 29.696), 'HESN': (23.964, 32.820), 'HEMM': (31.324, 27.222), 'HESX': (30.108, 30.896)}
now = dt.datetime.now(dt.timezone.utc)
problems, notes = [], []

def get(url):
    for wait in (5, 20, None):  # a busy file server (5xx) usually answers a few seconds later
        try:
            return urllib.request.urlopen(url, timeout=60).read()
        except urllib.error.HTTPError as ex:
            if ex.code < 500 or wait is None:
                raise
            time.sleep(wait)

def when(ddhhmm):
    d, h, m = int(ddhhmm[:2]), int(ddhhmm[2:4]), int(ddhhmm[4:6])
    t = now.replace(day=1, hour=h, minute=m, second=0, microsecond=0) + dt.timedelta(days=d - 1)
    return t if t <= now + dt.timedelta(hours=2) else (t.replace(day=1) - dt.timedelta(days=1)).replace(day=d)

def metars(text):
    out = {}
    for line in text.splitlines():
        m = re.match(r'(?:METAR |SPECI )?(HE[A-Z]{2}) (\d{6})Z (.*)', line)
        if m and not line.startswith('TAF'):
            code, stamp, body = m.groups()
            body = re.split(r' (?:TEMPO|BECMG|RMK)', ' ' + body)[0]
            w = re.search(r' (\d{3}|VRB)(\d{2,3})(?:G\d+)?KT', body)
            t = re.search(r' (M?\d\d)/(M?\d\d)?', body)
            q = re.search(r' Q(\d{3,4})', body)
            v = re.search(r' (\d{4}) ', body + ' ')
            out[code] = {'time': when(stamp), 'wind': int(w[2]) if w else None, 'temp': int(t[1].replace('M', '-')) if t else None,
                         'qnh': int(q[1]) if q else None, 'vis': 10000 if ' CAVOK' in body or (v and v[1] == '9999') else int(v[1]) if v else None}
    return out

def check_metar():
    obs = metars(open('metar.txt', encoding='utf-8').read())
    for code in KEY:
        if code not in obs:
            notes.append(f'No METAR for {code}.')
        elif (age := (now - obs[code]['time']).total_seconds() / 3600) > 2:
            (problems if code == 'HECA' else notes).append(f'METAR {code} is {age:.0f} hours old.')
    return obs

def check_backup(obs):
    idx = json.loads(get(WX + 'index.json'))
    run = dt.datetime.fromisoformat(idx['run'].replace('Z', '+00:00'))
    side = int(idx['tile'] / idx['d']) + 1
    names = [v[0] for v in idx['vars']]
    cache = {}
    for code, (lat, lon) in KEY.items():
        o = obs.get(code)
        if not o or (now - o['time']).total_seconds() > 7200:
            continue
        ahead = (o['time'] - run).total_seconds() / 3600  # compare with the model at the report's time, not at check time
        step = min(range(len(idx['hours'])), key=lambda i: abs(idx['hours'][i] - ahead))
        la = idx['s'] + int((lat - idx['s']) // idx['tile']) * idx['tile']
        lo = idx['w'] + int((lon - idx['w']) // idx['tile']) * idx['tile']
        if (la, lo) not in cache:
            cache[la, lo] = array.array('h', gzip.decompress(get(f'{WX}t_{la}_{lo}.bin.gz')))
        a = cache[la, lo]
        j, k = round((lat - la) / idx['d']), round((lon - lo) / idx['d'])
        def val(name):
            i = names.index(name)
            z = a[(i * len(idx['hours']) + step) * side * side + j * side + k]
            return None if z == -32768 else z / idx['vars'][i][1]
        temp, u, v, msl, vis = (val(n) for n in ('t2', 'u10', 'v10', 'msl', 'vis'))
        # plausible ranges: catches unit mistakes and broken files
        if temp is None or not -15 < temp < 52 or msl is None or not 97000 < msl < 105000:
            problems.append(f'Backup values at {code} are not plausible.')
            continue
        diff = []
        if o['temp'] is not None and abs(temp - o['temp']) > 6:
            diff.append(f'temperature {temp:.0f} against {o["temp"]} °C')
        if o['wind'] is not None and abs((u * u + v * v) ** .5 * 1.944 - o['wind']) > 15:
            diff.append(f'wind {(u * u + v * v) ** .5 * 1.944:.0f} against {o["wind"]} kt')
        if o['qnh'] is not None and abs(msl / 100 - o['qnh']) > 4:
            diff.append(f'pressure {msl / 100:.0f} against {o["qnh"]} hPa')
        if diff:
            problems.append(f'Model differs from the official report at {code}: {", ".join(diff)}.')
        if o['vis'] is not None and o['vis'] < 5000 and (vis is None or vis >= 10000):
            notes.append(f'{code} reports {o["vis"]} m visibility that the backup model does not show.')

def check_alerts():
    """The push alert service must have run in the last hour."""
    try:
        at = json.loads(get('https://jvydyavhfnbysbtijdji.supabase.co/functions/v1/alerts'))['lastRun']
        age = dt.datetime.now(dt.timezone.utc) - dt.datetime.fromisoformat(at.replace('Z', '+00:00'))
        if age > dt.timedelta(hours=1):
            problems.append(f'Alert notifications have not run since {at[:16]}Z.')
    except Exception as ex:
        problems.append(f'Alert service could not be checked: {type(ex).__name__}')


def check_files():
    for page in ('index.html', 'flight.html'):
        html = get(SITE + page).decode('utf-8')
        for name, tag in re.findall(r'src="([\w.-]+\.js)(?:\?(\w+))?"', html):
            body = get(SITE + name + (f'?{tag}' if tag else ''))
            if len(body) < 100:
                problems.append(f'{name} on {page} is empty.')

def check_age(path, limit, label):
    stamp = subprocess.run(['git', 'log', '-1', '--format=%ct', '--', path], capture_output=True, text=True).stdout.strip()
    if stamp and (age := (now.timestamp() - int(stamp)) / 3600) > limit:
        problems.append(f'{label} not updated for {age:.0f} hours.')

def valid_to(day, hour):
    """End of a TAF: the given day and hour in whichever month puts it nearest to now (hour may be 24)."""
    first = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    months = [(first - dt.timedelta(days=1)).replace(day=1), first, (first + dt.timedelta(days=32)).replace(day=1)]
    return min((m + dt.timedelta(days=day - 1, hours=hour) for m in months), key=lambda t: abs(t - now))

def check_taf():
    text = open('metar.txt', encoding='utf-8').read()
    for code in KEY:
        m = re.search(rf'^TAF (?:AMD |COR )?{code} \d{{6}}Z (\d\d)(\d\d)/(\d\d)(\d\d)', text, re.M)
        if not m:
            notes.append(f'No TAF for {code}.')
        elif now > valid_to(int(m[3]), int(m[4])):
            (problems if code == 'HECA' else notes).append(f'TAF {code} has expired.')

def index_of(url, label, limit):
    idx = json.loads(get(url + 'index.json'))
    hours = (now - dt.datetime.fromisoformat(idx['run'].replace('Z', '+00:00'))).total_seconds() / 3600
    if hours > limit:
        problems.append(f'{label} is old (model run {hours:.0f} hours ago).')
    return idx

def check_sources():
    names = [v[0] for v in index_of(WX, 'Backup weather (GFS)', 18)['vars']]
    for need in ('t2', 'u10', 'vis', 'rain', 'gust', 'u850', 'u300'):
        if need not in names:
            problems.append(f'Backup weather has no {need}.')
    for need, what in (('u1000', 'near-ground upper winds'), ('u150', 'winds above FL390'), ('cc850', 'cloud layers aloft, so icing is not flagged')):
        if need not in names:
            notes.append(f'Backup weather has no {what}.')
    index_of(WX + 'ecmwf/', 'ECMWF backup', 30)
    base = WX.replace('/wx/', '/vis/')
    idx = index_of(base, 'Met Office visibility', 24)
    side = round(idx['tile'] / idx['d']) + 1
    a = array.array('h', gzip.decompress(get(base + 't_30_30.bin.gz')))
    cairo = a[0 * side * side + round(0.112 / idx['d']) * side + round(1.397 / idx['d'])]
    if not 0 <= cairo <= 10000:
        problems.append('Met Office visibility at Cairo is not plausible.')

def check_outside():
    caps = get('https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.3.0&request=GetCapabilities').decode()
    at = caps.find('<Name>mtg_fd:rgb_geocolour</Name>')
    stamp = re.search(r'default="([^"]+)"', caps[at:])
    if at < 0 or not stamp:
        problems.append('Satellite picture service not found.')
    elif (age := (now - dt.datetime.fromisoformat(stamp[1].replace('Z', '+00:00'))).total_seconds() / 3600) > 3:
        problems.append(f'Satellite picture is {age:.0f} hours old.')
    get('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/6/36/26.png')  # terrain for the 3D view

def check_manuals():
    books = json.loads(get(SITE + 'manuals/index.json'))
    if len(books) < 6:
        problems.append(f'Only {len(books)} of 6 manuals can be searched.')
    for b in books:
        if len(get(SITE + f'manuals/{b["key"]}.json')) < 1000:
            problems.append(f'Manual {b["key"]} is empty.')

def check_integrity():
    """A library whose hash no longer matches is refused by the browser, so compare before a pilot finds out."""
    good = set()
    for page in ('index.html', 'flight.html'):
        for url, want in re.findall(r'(?:src|href)="(https://cdnjs[^"]+)" integrity="sha512-([^"]+)"', open(page, encoding='utf-8').read()):
            if base64.b64encode(hashlib.sha512(get(url)).digest()).decode() == want:
                good.add(want)
            else:
                problems.append(f'{url.rsplit("/", 1)[1]} no longer matches its integrity hash.')
    if set(re.findall(r'sha512-([A-Za-z0-9+/=]+)', open('flightui.js', encoding='utf-8').read())) - good:
        problems.append('A library hash in flightui.js is not one that was verified.')

def check_scripts():
    for name in os.listdir('.'):
        if name.endswith('.js'):
            test = name.startswith('test_')  # the tests are run, everything else only has to parse
            r = subprocess.run(['node', name] if test else ['node', '--check', name], capture_output=True, text=True)
            if r.returncode:
                problems.append(f'{name} failed.' if test else f'{name} has a code error.')

obs = {}
for label, job in [('forecasts (TAF)', check_taf), ('data sources', check_sources), ('satellite and terrain', check_outside),
                   ('manuals', check_manuals), ('page code', check_scripts), ('library files', check_integrity),('official reports', lambda: obs.update(check_metar())), ('backup weather', lambda: check_backup(obs)), ('alert service', check_alerts),
                   ('site pages', check_files), ('NOTAM list', lambda: check_age('notams.json', 36, 'NOTAM list')),
                   ('SIGMET list', lambda: check_age('sigmets.json', 24, 'SIGMET list'))]:
    try:
        job()
    except Exception as e:  # a check that cannot run is itself a problem
        problems.append(f'Could not check {label}: {type(e).__name__} {e}'[:200])

os.makedirs('health', exist_ok=True)
json.dump({'at': f'{now:%Y-%m-%dT%H:%M:%SZ}', 'problems': problems, 'notes': notes}, open('health/health.json', 'w'), indent=1)
print(json.dumps({'problems': problems, 'notes': notes}, indent=1))
