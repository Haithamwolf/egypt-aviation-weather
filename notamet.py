"""Merge NOTAMs for the main civil airports from NOTAMET's public pages into notams.json.
Data: NOTAMET (notamet.com), CC BY 4.0. ponytail: 9 pages every 6 h; use their API key if more is needed."""
import re, json, html, time, datetime as dt, urllib.request

PORTS = 'HECA HESH HEGN HELX HESN HEBA HEMA HEAL HECC'.split()
now = dt.datetime.now(dt.timezone.utc)

def parse(page):
    out = {}
    for li in re.findall(r'<li class="notice".*?</li>', page, re.S):
        get = lambda p: (m := re.search(p, li, re.S)) and html.unescape(m[1]).strip()
        num, text = get(r'class="nid"[^>]*>([^<]+)'), get(r'<p class="text"[^>]*>(.*?)</p>')
        when = re.findall(r'<em[^>]*>(?:From|To)</em>\s*(\d{4}-\d\d-\d\d \d\d:\d\d)', li)
        if num and text:
            stamp = [re.sub(r'\D', '', w) for w in when] + ['', '']
            out[num] = {'s': stamp[0], 'e': stamp[1], 't': re.sub(r'<[^>]+>', '', text)}
    return out

def main():
    doc = json.load(open('notams.json'))
    if now.timestamp() - doc.get('nmt', 0) < 6 * 3600:
        return print('NOTAMET read less than 6 h ago')
    ok = []
    for icao in PORTS:
        try:
            req = urllib.request.Request(f'https://notamet.com/notams/{icao}', headers={'User-Agent': 'egypt-aviation-weather (github.com/Haithamwolf/egypt-aviation-weather)'})
            page = urllib.request.urlopen(req, timeout=30).read().decode('utf-8')
        except Exception as ex:
            print(icao, ex); continue
        got, said = parse(page), re.search(r'class="count"[^>]*>(\d+) NOTAM', page)
        if not got and not (said and said[1] == '0') and 'class="count"' in page:
            print(icao, 'layout not recognised; kept old'); continue
        doc['n'] = {k: v for k, v in doc['n'].items() if not (v.get('m') and v['i'] == icao)}
        for num, v in got.items():
            doc['n'][f'{icao} {num}'] = {'i': icao, **v, 'm': 1}
        ok.append(icao); print(icao, len(got)); time.sleep(3)
    if ok:
        doc['nmt'], doc['nm'] = int(now.timestamp()), now.strftime('%Y-%m-%dT%H:%MZ')
        json.dump(doc, open('notams.json', 'w'), ensure_ascii=False, separators=(',', ':'))

if __name__ == '__main__':
    main()
