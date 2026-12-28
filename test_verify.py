import datetime as dt
import verify
now = dt.datetime.now(dt.timezone.utc)
d = f'{now.day:02d}'
seen = verify.metars(f'METAR HECA {d}0000Z 19013KT 3000 BR BKN012 13/05 Q1019 NOSIG\nHELX {d}0030Z VRB02KT CAVOK M01/M05 Q1020\nSPECI HESN {d}0000Z 27008KT 9999 TSRA 20/05 Q1018 TEMPO 1000')
hour = now.strftime('%Y-%m-%dT00')
assert seen['HECA', hour] == (13, 13, 3000, False), seen
assert seen['HESN', hour] == (8, 20, 10000, True), seen
assert ('HELX', hour) not in seen  # 00:30 is between hours
saved = {'HECA': {hour: [[12, 14, 10000, 3]] + [[25, 20, 4000, 95]] + [[None] * 4] * 3}}
s = verify.score(saved, seen)
assert (s['ecmwf_ifs025']['wok'], s['ecmwf_ifs025']['vm'], s['ecmwf_ifs025']['sf']) == (1, 1, 0)
assert (s['gfs_seamless']['wok'], s['gfs_seamless']['vh'], s['gfs_seamless']['sf']) == (0, 1, 1)
assert s['all']['vh'] == 1 and s['icon_seamless']['wn'] == 0
assert len(verify.airports()) == 23
assert s['icon_seamless']['vn'] == 0 and s['gfs_seamless']['vn'] == 1
print('verify ok')
