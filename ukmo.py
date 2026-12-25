"""Visibility from the UK Met Office global 10 km model (open data on AWS, British Crown copyright, CC BY-SA 4.0).
Runs after build_wx.py and adds wx/ukmo/ in the same tile format, on a 0.1 degree grid."""
import datetime as dt, gzip, json, os, re, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import netCDF4
import numpy as np

S, N, W, E, D, TILE = 15, 50, -5, 60, 0.1, 5
BUCKET = 'https://met-office-atmospheric-model-data.s3.eu-west-2.amazonaws.com/'
ROOT = 'global-deterministic-10km/'
ny, nx = round((N - S) / D) + 1, round((E - W) / D) + 1
glat, glon = S + D * np.arange(ny), W + D * np.arange(nx)


def listing(query):
    return urllib.request.urlopen(BUCKET + '?list-type=2&' + query, timeout=60).read().decode()


start = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=2)).strftime('%Y%m%dT0000Z')
runs = re.findall('<Prefix>(' + ROOT + r'\d{8}T\d{4}Z/)</Prefix>', listing(f'prefix={ROOT}&delimiter=/&start-after={ROOT}{start}/'))
files, newest = {}, None  # valid time -> file; a newer run wins, an older long run fills the later days
for prefix in reversed(runs):
    keys, more = [], ''
    while True:  # the listing comes in pages of 1000
        page = listing(f'prefix={prefix}' + more)
        keys += re.findall(r'<Key>([^<]+-visibility_at_screen_level\.nc)</Key>', page)
        following = re.search(r'<NextContinuationToken>([^<]+)<', page)
        if not following:
            break
        more = '&continuation-' + 'token=' + urllib.parse.quote(following[1])
    if len(keys) < 50:  # still uploading
        continue
    newest = newest or dt.datetime.strptime(prefix.split('/')[1], '%Y%m%dT%H%MZ').replace(tzinfo=dt.timezone.utc)
    for k in keys:
        valid_at = dt.datetime.strptime(k.split('/')[-1][:14], '%Y%m%dT%H%MZ').replace(tzinfo=dt.timezone.utc)
        if valid_at >= newest:
            files.setdefault(valid_at, k)
    if max(files) - newest >= dt.timedelta(hours=160):
        break
valid = sorted(files)
cube = np.full((len(valid), ny, nx), -32768, np.int16)  # visibility in tens of metres


def get(i):
    path = f'/tmp/u{i}.nc'
    for attempt in range(3):
        try:
            urllib.request.urlretrieve(BUCKET + files[valid[i]], path)
            return path
        except Exception:
            time.sleep(5)


with ThreadPoolExecutor(6) as pool:
    for i, path in enumerate(pool.map(get, range(len(valid)))):
        if not path:
            continue
        with netCDF4.Dataset(path) as nc:
            lat, lon = np.asarray(nc['latitude'][:]), np.asarray(nc['longitude'][:])
            ys = np.clip(np.searchsorted(lat, glat - (lat[1] - lat[0]) / 2), 0, len(lat) - 1)
            xs = np.clip(np.searchsorted(lon, glon - (lon[1] - lon[0]) / 2), 0, len(lon) - 1)
            v = nc['visibility_in_air'][ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            v = np.ma.filled(v, np.nan)[ys - ys.min()][:, xs - xs.min()]
        cube[i] = np.where(np.isfinite(v), np.clip(np.rint(np.nan_to_num(v) / 10), 0, 32767), -32768).astype(np.int16)
        os.remove(path)
assert (cube != -32768).mean() > 0.9, 'UKMO visibility mostly missing'
hours = [round((t - newest).total_seconds() / 3600) for t in valid]
print('UKMO run', newest, len(hours), 'times, up to', hours[-1], 'h; median visibility m', int(np.median(cube[cube != -32768])) * 10)
side = round(TILE / D) + 1
os.makedirs('wx/ukmo', exist_ok=True)
for la in range(S, N, TILE):
    for lo in range(W, E, TILE):
        y, x = round((la - S) / D), round((lo - W) / D)
        with open(f'wx/ukmo/t_{la}_{lo}.bin.gz', 'wb') as f:
            f.write(gzip.compress(cube[:, y:y + side, x:x + side].tobytes(), 6))
with open('wx/ukmo/index.json', 'w') as f:
    json.dump({'run': f'{newest:%Y-%m-%dT%H:00Z}', 's': S, 'n': N, 'w': W, 'e': E, 'd': D, 'tile': TILE, 'hours': hours,
               'vars': [['vis', 0.1]], 'licence': 'British Crown copyright, Met Office, CC BY-SA 4.0'}, f)
