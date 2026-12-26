"""Egypt's restricted, danger and prohibited areas from openAIP (openaip.net, CC BY-NC 4.0, community data, not official)."""
import json, re, datetime, urllib.request, urllib.error

URLS = ['https://storage.openaip.net/openaip-system-exports/eg_asp.geojson', 'https://s3.openaip.net/openaip-system-exports/eg_asp.geojson']
KINDS = {1: 'Restricted', 2: 'Danger', 3: 'Prohibited', 8: 'Temporary reserved', 9: 'Temporary segregated', 17: 'Alert', 18: 'Warning'}

def limit(l):
    """openAIP vertical limit -> (text, feet, above_ground)"""
    v, unit, ref = l['value'], l['unit'], l.get('referenceDatum')
    if unit == 6:
        return f'FL{v}', v * 100, False
    ft = round(v * 3.28084) if unit == 0 else v
    if v == 0 and ref == 0:
        return 'GND', 0, True
    return f"{ft} ft {'AGL' if ref == 0 else 'AMSL'}", ft, ref == 0

def pick(geo):
    out = []
    for f in geo['features']:
        p, g = f['properties'], f['geometry']
        if p.get('type') not in KINDS or g['type'] != 'Polygon':
            continue
        top, low = limit(p['upperLimit']), limit(p['lowerLimit'])
        out.append({'n': p['name'], 'k': KINDS[p['type']], 'top': top[0], 'topFt': top[1], 'agl': top[2], 'low': low[0], 'lowFt': low[1],
                    'poly': [[round(y, 5), round(x, 5)] for x, y in g['coordinates'][0]]})
    return sorted(out, key=lambda a: a['n'])

if __name__ == '__main__':
    for u in URLS:
        try:
            geo = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'egypt-aviation-weather'}), timeout=60))
            break
        except urllib.error.URLError as ex:
            print(u, ex)
    else:
        for u in ('https://storage.openaip.net/openaip-system-exports/?list-type=2&prefix=eg',
                  'https://s3.openaip.net/openaip-system-exports?list-type=2&prefix=eg'):
            try:
                print(u, re.findall(r'<Key>([^<]+)</Key>', urllib.request.urlopen(u, timeout=60).read().decode()))
            except urllib.error.URLError as ex:
                print(u, ex)
        raise SystemExit('openAIP could not be downloaded; the last copy stays')
    areas = pick(geo)
    print(len(geo['features']), 'airspaces,', len(areas), 'kept;', sorted({f['properties'].get('type') for f in geo['features']}))
    if not areas:
        raise SystemExit('no areas found; the last copy stays')
    json.dump({'updated': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d'), 'source': 'openAIP (openaip.net), CC BY-NC 4.0', 'areas': areas},
              open('openaip.json', 'w'), separators=(',', ':'))
