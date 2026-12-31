"""Airport reports from two sources: aviationweather.gov (file given) and NOAA's station files.
Per airport the newest METAR and TAF win, so a stale or missing answer from one source changes nothing."""
import concurrent.futures as cf, datetime as dt, re, sys, urllib.request

IDS = 'HECA HESX HECP HEAX HEAL HEMM HEGN HESH HEMA HELX HESN HEBL HEAT HESG HEPS HEAR HETR HETB HESC HESW HEDK HEKG HEOW'.split()
NOAA = {'METAR': 'https://tgftp.nws.noaa.gov/data/observations/metar/stations/{}.TXT',
        'TAF': 'https://tgftp.nws.noaa.gov/data/forecasts/taf/stations/{}.TXT'}
MAX_HOURS = {'METAR': 6, 'TAF': 30}
HEAD = re.compile(r'(?:(METAR|SPECI|TAF)\s+)?(?:(?:AMD|COR)\s+)?(HE[A-Z]{2})\s+(\d{6})Z')

def age(stamp, now):
    """hours since a DDHHMM stamp; a day that is still ahead belongs to last month"""
    d, h, m = int(stamp[:2]), int(stamp[2:4]), int(stamp[4:])
    month = now.replace(day=1)
    for _ in range(2):
        try:
            t = month.replace(day=d, hour=h, minute=m, second=0, microsecond=0)
        except ValueError:
            t = None
        if t and t <= now + dt.timedelta(hours=2):
            return (now - t).total_seconds() / 3600
        month = (month - dt.timedelta(days=1)).replace(day=1)
    return 1e9

def blocks(text, kind=None):
    """(type, airport, stamp, report) for each report; indented lines belong to the report above"""
    found = []
    for line in text.splitlines():
        if re.match(r'\d{4}/\d\d/\d\d ', line) or not line.strip():
            continue
        if found and (line[0].isspace() or re.fullmatch(r'TAF( AMD| COR)?', found[-1].strip())):
            found[-1] += '\n' + line.rstrip()
        else:
            found.append(line.rstrip())
    for block in found:
        flat = ' '.join(block.split())
        m = HEAD.match(flat)
        if not m:
            continue
        k = kind or ('TAF' if m[1] == 'TAF' else 'METAR')
        if not flat.startswith((k, 'SPECI')):
            block = f'{k} {block}'
        elif k == 'TAF':
            block = re.sub(r'^(TAF(?: AMD| COR)?)\s*\n\s*', r'\1 ', block)
        yield k, m[2], m[3], block

def merge(sources, now):
    """sources from least to most trusted; returns the file text, or '' if there is no current METAR at all"""
    best = {}
    for k, code, stamp, block in (b for s in sources for b in s):
        hours = age(stamp, now)
        if hours <= MAX_HOURS[k] and hours <= best.get((code, k), (1e9,))[0]:
            best[code, k] = hours, block
    if not any(k == 'METAR' for _, k in best):
        return ''
    return ''.join(best[c, k][1] + '\n' for c in IDS for k in MAX_HOURS if (c, k) in best)

def noaa(job):
    kind, code = job
    try:
        text = urllib.request.urlopen(NOAA[kind].format(code), timeout=20).read().decode('ascii', 'replace')
        return list(blocks(text, kind))
    except Exception:  # many small airports have no file
        return []

def read(path):
    try:
        return open(path, encoding='utf-8').read()
    except OSError:
        return ''

if __name__ == '__main__':
    now = dt.datetime.now(dt.timezone.utc)
    first, last = list(blocks(read(sys.argv[1]))), list(blocks(read(sys.argv[2])))
    with cf.ThreadPoolExecutor(8) as pool:
        second = [b for found in pool.map(noaa, [(k, c) for k in NOAA for c in IDS]) for b in found]
    text = merge([last, second, first], now)
    for name, got in (('aviationweather', first), ('NOAA station files', second)):
        fresh = sum(age(s, now) <= MAX_HOURS[k] for k, _, s, _ in got)
        print(f'{name}: {len(got)} reports, {fresh} current')
    if text:
        open(sys.argv[2], 'w', encoding='utf-8').write(text)
    else:
        print('::warning::no current METAR from any source, last copy kept')
