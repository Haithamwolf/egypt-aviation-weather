import datetime as dt
from reports import age, blocks, merge
now = dt.datetime(2026, 12, 29, 12, 0, tzinfo=dt.timezone.utc)
old = blocks('METAR HECA 280100Z 01005KT\nTAF HECA 291100Z 2912/3018 24013KT\n  TEMPO 2912/2918 4000 SA\n')
second = blocks('2026/12/29 11:30\nHECA 291130Z 22010KT\n', 'METAR')
first = blocks('METAR HECA 291100Z 20008KT\nMETAR HESH 270000Z 36005KT\n')
text = merge([old, second, first], now)
assert text == 'METAR HECA 291130Z 22010KT\nTAF HECA 291100Z 2912/3018 24013KT\n  TEMPO 2912/2918 4000 SA\n', text
assert merge([blocks('METAR HECA 280100Z 01005KT')], now) == ''  # a day-old answer never replaces the file
t = list(blocks('2026/12/29 11:00\nTAF AMD\n      HECA 291100Z 2912/3018 24013KT\n', 'TAF'))
assert t[0][3].startswith('TAF AMD HECA 291100Z'), t
assert age('312300', now.replace(month=1, day=1, hour=0)) == 1  # month and year wrap
print('ok')
