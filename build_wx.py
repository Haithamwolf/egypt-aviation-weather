"""Backup weather for the site: NOAA GFS (public domain) cut into small tiles, used when the free weather API refuses.
Output wx/index.json and wx/t_<lat>_<lon>.bin.gz: int16 [variable][time][point], 5 degree tiles of 0.5 degree points."""
import datetime as dt, gzip, json, os, shutil, sys, time, urllib.request
import numpy as np
from eccodes import codes_grib_new_from_file, codes_get, codes_get_array, codes_release

S, N, W, E, D, TILE = 15, 50, -5, 60, 0.5, 5
LEVELS = [925, 850, 700, 600, 500, 400, 300, 250, 200]
# name, GRIB shortName, typeOfLevel, level, factor applied before storing as int16
SURF = [('t2', '2t', None, None, 100), ('td2', '2d', None, None, 100), ('u10', '10u', None, None, 100), ('v10', '10v', None, None, 100),
        ('u100', '100u', None, None, 100), ('v100', '100v', None, None, 100), ('gust', 'gust', 'surface', None, 100),
        ('vis', 'vis', 'surface', None, 1), ('msl', 'prmsl', None, None, 0.1), ('rain', 'prate', 'surface', None, 360000),
        ('tcc', 'tcc', 'atmosphere', None, 1), ('lcc', 'lcc', 'lowCloudLayer', None, 1), ('mcc', 'mcc', 'middleCloudLayer', None, 1),
        ('hcc', 'hcc', 'highCloudLayer', None, 1), ('frz', 'gh', 'isothermZero', None, 1), ('cape', 'cape', 'surface', None, 1)]
VARS = SURF + [(f'{v}{p}', v, 'isobaricInhPa', p, 100) for p in LEVELS for v in ('u', 'v', 't')]
HOURS = list(range(0, 121, 3)) + list(range(126, 241, 6))
NY, NX = int((N - S) / D) + 1, int((E - W) / D) + 1

def url(run, f):
    q = ''.join(f'&var_{v}=on' for v in ['TMP', 'DPT', 'UGRD', 'VGRD', 'GUST', 'VIS', 'PRMSL', 'PRATE', 'TCDC', 'LCDC', 'MCDC', 'HCDC', 'HGT', 'CAPE'])
    q += ''.join(f'&lev_{v}=on' for v in ['surface', '2_m_above_ground', '10_m_above_ground', '100_m_above_ground', 'mean_sea_level',
                                          'entire_atmosphere', 'low_cloud_layer', 'middle_cloud_layer', 'high_cloud_layer', '0C_isotherm']
                 + [f'{p}_mb' for p in LEVELS])
    return ('https://nomads.ncep.noaa.gov/cgi-bin/filter_gfs_0p50.pl?dir=%2Fgfs.' + f'{run:%Y%m%d}%2F{run:%H}%2Fatmos'
            f'&file=gfs.t{run:%H}z.pgrb2full.0p50.f{f:03d}{q}&subregion=&toplat={N}&leftlon={W}&rightlon={E}&bottomlat={S}')

def fetch(u):
    for i in range(3):
        try:
            data = urllib.request.urlopen(u, timeout=120).read()
            assert data[:4] == b'GRIB'
            return data
        except Exception as e:
            err = e
            time.sleep(10)
    raise err

def latest_run():
    now = dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=4)
    run = now.replace(hour=now.hour // 6 * 6, minute=0, second=0, microsecond=0)
    for _ in range(4):
        try:
            fetch(url(run, HOURS[-1]))
            return run
        except Exception as e:
            print('run', run, 'not ready', e)
            run -= dt.timedelta(hours=6)
    sys.exit('no GFS run available')

def read(path, cube, t, seen):
    with open(path, 'rb') as f:
        while (g := codes_grib_new_from_file(f)) is not None:
            name, kind, level = codes_get(g, 'shortName'), codes_get(g, 'typeOfLevel'), codes_get(g, 'level')
            avg = codes_get(g, 'stepType') != 'instant'
            for i, (_, short, k, p, factor) in enumerate(VARS):
                wind100 = short in ('100u', '100v') and name == short[-1] and kind == 'heightAboveGround' and level == 100
                if avg or not (wind100 or name == short and (not k or kind == k) and (not p or level == p)):
                    continue
                lat, lon, val = (codes_get_array(g, x) for x in ('latitudes', 'longitudes', 'values'))
                y = np.rint((lat - S) / D).astype(int)
                x = np.rint(((lon - W) % 360) / D).astype(int)
                ok = (y >= 0) & (y < NY) & (x >= 0) & (x < NX) & (np.abs(val) < 1e19)
                cube[i, t, y[ok], x[ok]] = np.clip(np.rint((val[ok] - (273.15 if short in ('2t', '2d', 't') else 0)) * factor), -32767, 32767)
                seen.add(i)
            codes_release(g)

run = latest_run()
cube = np.full((len(VARS), len(HOURS), NY, NX), -32768, np.int16)
seen = set()
for t, h in enumerate(HOURS):
    open('/tmp/g.grib2', 'wb').write(fetch(url(run, h)))
    read('/tmp/g.grib2', cube, t, seen)
    time.sleep(1)
missing = [VARS[i][0] for i in range(len(VARS)) if i not in seen]
print('run', run, 'missing', missing)
assert not {'t2', 'u10', 'v10', 'vis', 'u850', 'u300'} & set(missing), 'core fields missing'
shutil.rmtree('wx', ignore_errors=True)
os.makedirs('wx')
side = int(TILE / D) + 1  # tiles share their edges, so any point lies wholly inside one tile
for la in range(S, N, TILE):
    for lo in range(W, E, TILE):
        y, x = int((la - S) / D), int((lo - W) / D)
        part = cube[:, :, y:y + side, x:x + side]
        open(f'wx/t_{la}_{lo}.bin.gz', 'wb').write(gzip.compress(part.tobytes(), 6))
json.dump({'run': f'{run:%Y-%m-%dT%H:00Z}', 's': S, 'n': N, 'w': W, 'e': E, 'd': D, 'tile': TILE, 'hours': HOURS,
           'vars': [[v[0], v[4]] for v in VARS]}, open('wx/index.json', 'w'))
