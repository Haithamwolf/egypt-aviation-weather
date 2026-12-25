"""Download free official FAA manuals and keep their text, page by page, for the Ask the manuals search."""
import io, json, os, re, urllib.request
from pypdf import PdfReader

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
]
os.makedirs('manuals', exist_ok=True)
index, failed = [], []
for key, title, url in BOOKS:
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (egypt-aviation-weather manuals index)'})
        pdf = PdfReader(io.BytesIO(urllib.request.urlopen(req, timeout=600).read()))
        labels = pdf.page_labels
        pages = []
        for n, p in enumerate(pdf.pages):
            t = re.sub(r'\s+', ' ', p.extract_text() or '').strip()
            if len(t) > 200 and t.count('....') < 5:  # skip blank and contents pages
                pages.append([n + 1, labels[n], t])
        assert len(pages) > 20, 'too little text'
        json.dump(pages, open(f'manuals/{key}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        index.append({'key': key, 'title': title, 'url': url, 'pages': len(pages)})
        print(key, len(pages))
    except Exception as e:
        failed.append(key)
        print(key, 'FAILED', e)
json.dump(index, open('manuals/index.json', 'w'))
assert index, 'no manual could be downloaded'
print('failed:', failed)
