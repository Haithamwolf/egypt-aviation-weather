"""Safety check of the site's data. Writes health/health.json, which every page shows and which Claude reviews daily.
problems = something that could mislead a pilot; notes = worth knowing."""
import array, datetime as dt, gzip, hashlib, json, os, re, subprocess, urllib.request

SITE = 'https://haithamwolf.github.io/egypt-aviation-weather/'
WX = 'https://raw.githubusercontent.com/Haithamwolf/egypt-aviation-weather/wx/'
KEY = {'HECA': (30.112, 31.397), 'HESH': (27.977, 34.395), 'HEGN': (27.177, 33.797), 'HELX': (25.671, 32.707),
       'HEBA': (30.932, 29.696), 'HESN': (23.964, 32.820), 'HEMM': (31.324, 27.222), 'HESX': (30.108, 30.896)}
now = dt.datetime.now(dt.timezone.utc)
problems, notes = [], []

def get(url):
    return urllib.request.urlopen(url, timeout=60).read()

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
    hours = (now - run).total_seconds() / 3600
    if hours > 18:
        problems.append(f'Backup weather is old (model run {hours:.0f} hours ago).')
    side = int(idx['tile'] / idx['d']) + 1
    names = [v[0] for v in idx['vars']]
    step = min(range(len(idx['hours'])), key=lambda i: abs(idx['hours'][i] - hours))
    cache = {}
    for code, (lat, lon) in KEY.items():
        o = obs.get(code)
        if not o or (now - o['time']).total_seconds() > 7200:
            continue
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

obs = {}
for label, job in [('official reports', lambda: obs.update(check_metar())), ('backup weather', lambda: check_backup(obs)),
                   ('site pages', check_files), ('NOTAM list', lambda: check_age('notams.json', 36, 'NOTAM list')),
                   ('SIGMET list', lambda: check_age('sigmets.json', 24, 'SIGMET list'))]:
    try:
        job()
    except Exception as e:  # a check that cannot run is itself a problem
        problems.append(f'Could not check {label}: {type(e).__name__} {e}'[:200])

os.makedirs('health', exist_ok=True)
json.dump({'at': f'{now:%Y-%m-%dT%H:%M:%SZ}', 'problems': problems, 'notes': notes}, open('health/health.json', 'w'), indent=1)
print(json.dumps({'problems': problems, 'notes': notes}, indent=1))
