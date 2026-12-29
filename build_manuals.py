"""Download free official FAA manuals and keep their text, page by page, for the Ask the manuals search."""
import json, os, re, subprocess, urllib.request

F = 'https://www.faa.gov/'
H = F + 'sites/faa.gov/files/'
D = H + 'regulations_policies/handbooks_manuals/aviation/'
BOOKS = [
    ('aim', 'Aeronautical Information Manual (AIM)', F + 'air_traffic/publications/media/AIM_Basic_dtd_12-24-26_Final.pdf'),
    ('pcg', 'Pilot/Controller Glossary', F + 'air_traffic/publications/media/PCG_Basic_dtd_12-24-26.pdf'),
    ('ifh', 'Instrument Flying Handbook (FAA-H-8083-15B)', D + 'FAA-H-8083-15B.pdf'),
    ('phak', "Pilot's Handbook of Aeronautical Knowledge (FAA-H-8083-25C)", F + 'regulations_policies/handbooks_manuals/aviation/faa-h-8083-25c.pdf'),
    ('hfh', 'Helicopter Flying Handbook (FAA-H-8083-21B)', D + 'helicopter_flying_handbook/helicopter_flying_handbook.pdf'),
    ('awh', 'Aviation Weather Handbook (FAA-H-8083-28B)', H + 'FAA-H-8083-28B.pdf'),
    ('afh', 'Airplane Flying Handbook (FAA-H-8083-3C)', D + 'airplane_handbook/00_afh_full.pdf'),
    ('iph', 'Instrument Procedures Handbook (FAA-H-8083-16B)', D + 'instrument_procedures_handbook/FAA-H-8083-16B.pdf'),
    ('rmh', 'Risk Management Handbook (FAA-H-8083-2A)', H + '2022-06/risk_management_handbook_2A.pdf'),
    ('wbh', 'Weight and Balance Handbook (FAA-H-8083-1B)', D + 'FAA-H-8083-1.pdf'),
]
os.makedirs('manuals', exist_ok=True)
index, failed = [], []
try: old = {b['key']: b for b in json.load(open('manuals/index.json'))}
except OSError: old = {}
for key, title, url in BOOKS:
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (egypt-aviation-weather manuals index)'})
        open('/tmp/m.pdf', 'wb').write(urllib.request.urlopen(req, timeout=600).read())
        text = subprocess.run(['pdftotext', '-enc', 'UTF-8', '/tmp/m.pdf', '-'], capture_output=True, check=True).stdout.decode('utf-8', 'replace')
        pages = []
        for n, raw in enumerate(text.split('\f'), 1):  # pdftotext ends each page with a form feed
            t = re.sub(r'\s+', ' ', raw).strip()
            if len(t) > 200 and t.count('....') < 5:  # skip blank and contents pages
                pages.append([n, str(n), t])
        assert len(pages) > 20, 'too little text'
        json.dump(pages, open(f'manuals/{key}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        index.append({'key': key, 'title': title, 'url': url, 'pages': len(pages)})
        print(key, len(pages))
    except Exception as e:
        failed.append(key)
        if key in old: index.append(old[key])  # a failed download must not remove a book already there
        print(key, 'FAILED', e)
json.dump(index, open('manuals/index.json', 'w'))
assert index, 'no manual could be downloaded'
print('failed:', failed)
