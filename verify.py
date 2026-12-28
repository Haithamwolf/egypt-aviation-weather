"""Forecast accuracy: save tomorrow's model forecast for the civil airports, score the saved day against their METARs.
Run once a day in the evening (UTC). Writes accuracy.json."""
import datetime as dt, json, os, re, sys, time, urllib.request

MODELS = ['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless', 'gem_seamless', 'meteofrance_seamless']
VARS = ['wind_speed_10m', 'temperature_2m', 'visibility', 'weather_code']
KEEP = 30  # days of scores shown


def get(url):
    for i in range(3):
        try:
            return urllib.request.urlopen(url, timeout=60).read().decode()
        except Exception as e:
            err = e
            time.sleep(30)
    raise err


def airports():
    ap = re.search(r'const AP=(\[.*?\]\]);', open('om.js').read()).group(1)
    return json.loads(ap.replace("'", '"'))


def metars(text):
    """{(station, 'YYYY-MM-DDTHH'): wind kt, temp, visibility m, thunderstorm} for reports on or near the hour"""
    now, out = dt.datetime.now(dt.timezone.utc), {}
    for line in text.splitlines():
        m = re.match(r'(?:METAR |SPECI )?([A-Z]{4}) (\d\d)(\d\d)(\d\d)Z (.*)', line)
        if not m:
            continue
        code, day, hour, minute, body = m.groups()
        body = re.split(r' (?:TEMPO|BECMG|NOSIG|RMK)\b', ' ' + body)[0]
        month = now if int(day) <= now.day else now.replace(day=1) - dt.timedelta(days=1)
        at = month.replace(day=int(day), hour=int(hour), minute=int(minute), second=0, microsecond=0)
        near = (at + dt.timedelta(minutes=30)).replace(minute=0)
        if abs((at - near).total_seconds()) > 600:
            continue
        w = re.search(r' (?:\d{3}|VRB)(\d{2,3})(?:G\d+)?(KT|MPS) ', body + ' ')
        t = re.search(r' (M?\d\d)/(?:M?\d\d)? ', body + ' ')
        v = re.search(r' (CAVOK|\d{4})(?= |$)', body)
        out[code, near.strftime('%Y-%m-%dT%H')] = (
            None if not w else int(w[1]) * (1.944 if w[2] == 'MPS' else 1),
            None if not t else int(t[1].replace('M', '-')),
            None if not v else 10000 if v[1] in ('CAVOK', '9999') else int(v[1]),
            bool(re.search(r' (?:\+|-|VC)?TS', body)))
    return out


def together(rows):
    """the five models as one: average wind and temperature, the worst visibility and weather"""
    col = [[r[i] for r in rows if r[i] is not None] for i in range(4)]
    mean = lambda a: sum(a) / len(a) if a else None
    return [mean(col[0]), mean(col[1]), min(col[2], default=None), max(col[3], default=None)]


def score(saved, seen):
    """saved: {station: {hour: [row per model]}} -> counts per model, plus all of them together"""
    names = MODELS + ['all']
    s = {n: dict.fromkeys(['wn', 'wok', 'tn', 'tok', 'vn', 'vh', 'vm', 'vf', 'sn', 'sh', 'sm', 'sf'], 0) for n in names}
    for code, hours in saved.items():
        for hour, rows in hours.items():
            obs = seen.get((code, hour))
            if not obs:
                continue
            wind, temp, vis, ts = obs
            for name, row in zip(names, rows + [together(rows)]):
                f, c = row, s[name]
                if wind is not None and f[0] is not None:
                    c['wn'] += 1
                    c['wok'] += abs(f[0] - wind) <= 5
                if temp is not None and f[1] is not None:
                    c['tn'] += 1
                    c['tok'] += abs(f[1] - temp) <= 2
                # hit, missed, false alarm for low visibility and thunderstorm
                for k, said, was in (('v', None if f[2] is None else f[2] < 5000, None if vis is None else vis < 5000),
                                     ('s', None if f[3] is None else f[3] >= 95, ts)):
                    if said is None or was is None:
                        continue
                    c[k + 'n'] += 1
                    if said or was:
                        c[k + ('h' if said and was else 'm' if was else 'f')] += 1
    return s


def forecast(day):
    ap = airports()
    url = ('https://api.open-meteo.com/v1/forecast?latitude=' + ','.join(str(a[1]) for a in ap) + '&longitude=' +
           ','.join(str(a[2]) for a in ap) + '&hourly=' + ','.join(VARS) + '&models=' + ','.join(MODELS) +
           f'&wind_speed_unit=kn&timezone=GMT&start_date={day}&end_date={day}')
    out = {}
    for a, x in zip(ap, json.loads(get(url))):
        h = x['hourly']
        out[a[0]] = {t[:13]: [[h.get(f'{v}_{m}', [None] * 24)[i] for v in VARS] for m in MODELS]
                     for i, t in enumerate(h['time'])}
    return out


def main():
    today = dt.datetime.now(dt.timezone.utc).date()
    data = json.load(open('accuracy.json')) if os.path.exists('accuracy.json') else {'pending': {}, 'days': {}}
    for d in [d for d in data['pending'] if d < str(today - dt.timedelta(days=2))]:
        del data['pending'][d]  # too old: its reports are no longer in the feed
    done = [d for d in data['pending'] if d < str(today)]
    if done:
        seen = {}
        for a in airports():  # one at a time: the feed cuts off long answers
            seen.update(metars(get(f'https://aviationweather.gov/api/data/metar?format=raw&hours=72&ids={a[0]}')))
        for d in done:
            s = score(data['pending'].pop(d), seen)
            if s['all']['wn']:
                data['days'][d] = s
    tomorrow = str(today + dt.timedelta(days=1))
    data['pending'].setdefault(tomorrow, forecast(tomorrow))  # the first forecast saved for a day is the one scored
    data['days'] = {d: data['days'][d] for d in sorted(data['days'])[-KEEP:]}
    json.dump(data, open('accuracy.json', 'w'), separators=(',', ':'))
    print('scored', done, 'saved', tomorrow)


if __name__ == '__main__':
    main()
