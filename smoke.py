"""Opens the live pages as a pilot would and adds anything broken to health/health.json.
The main weather service is refused on purpose, so the backup path is tested and no quota is used."""
import json
from playwright.sync_api import sync_playwright

import os
SITE = os.environ.get('SITE', 'https://egwx.org/')
health = json.load(open('health/health.json'))
problems = health['problems']

def refuse(route):
    route.fulfill(status=429, body='{"reason":"Daily API request limit exceeded."}', headers={'access-control-allow-origin': '*'})

def step(label, job):
    try:
        job()
    except Exception as e:
        problems.append(f'Page test failed: {label} ({type(e).__name__}).')

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width': 420, 'height': 900})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:120]))
    page.route('**/*open-meteo.com/**', refuse)

    def home():
        page.goto(SITE + 'index.html', wait_until='domcontentloaded')
        page.wait_for_function("/\\d/.test(document.querySelector('#trend .now')?.innerText||'')", timeout=90000)
        page.wait_for_function("document.querySelectorAll('.d10 button').length>=10", timeout=90000)
        missing = page.evaluate("""async()=>{const j=await(await fetch('https://api.open-meteo.com/v1/forecast?latitude=30.112&longitude=31.397&hourly=visibility,wind_speed_10m,temperature_2m&forecast_days=6&timezone=GMT')).json();
            return Object.entries(j.hourly).filter(([k,v])=>k!=='time'&&v.filter(x=>x!=null).length<v.length*.85).map(([k])=>k)}""")
        if missing:
            problems.append(f'Gaps in the Cairo forecast: {", ".join(missing)}.')

    def place():
        page.click('#placebtn')
        page.select_option('#place select', 'HECA')
        page.wait_for_function("document.querySelectorAll('#place .out .scroll table tr').length>=11", timeout=90000)
        page.click('#place form button')

    def satellite():
        page.locator('#satbox img').scroll_into_view_if_needed()
        page.wait_for_function("document.querySelector('#satbox img').naturalWidth>0", timeout=60000)
        page.select_option('#satbox select >> nth=0', 'mtg_fd:rgb_fog')
        page.wait_for_function("document.querySelector('#satbox img').src.includes('rgb_fog')&&document.querySelector('#satbox img').complete&&document.querySelector('#satbox img').naturalWidth>0", timeout=60000)

    def manuals():
        page.click('#jarvis')
        page.fill('#ask input', 'holding pattern entry')
        page.click('#ask button')
        page.wait_for_function("/page \\d/.test(document.querySelector('#ask .out').innerText)", timeout=90000)

    def briefing(rules, level, speed, label):
        def attempt():
            page.goto(SITE + 'flight.html', wait_until='domcontentloaded')
            page.wait_for_timeout(3000)
            page.evaluate("document.getElementById('routebox').open=true")
            page.evaluate(f"const r=document.getElementById('rules');r.value='{rules}';r.dispatchEvent(new Event('change'));document.getElementById('fl').value={level};document.getElementById('tas').value={speed}")
            page.click('#gobtn')
            page.wait_for_function("document.querySelectorAll('#out h2.sec').length>=6||document.querySelector('#out').innerText.includes('Could not')", timeout=120000)
            if page.locator('#out h2.sec').count() < 6:
                return page.inner_text('#out')[:100]

        def job():
            # one network hiccup must not put a warning on the public page: warn only when it fails twice
            try:
                first = attempt()
            except Exception as e:
                first = type(e).__name__
            if first:
                second = attempt()
                if second:
                    problems.append(f'{label} briefing does not build: {second}')
                    return
                health['notes'].append(f'{label} briefing needed a second try: {first}')
            page.click('#fly3d > button')
            page.wait_for_selector('#fly3d .list h4', timeout=90000)
        return job

    def pdf_reader():
        pages = page.evaluate(r"""async()=>{const box=document.createElement('div');
            const pdf='%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 72 72]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF';
            await attach(box,[new File([pdf],'t.pdf')]);return box.querySelectorAll('canvas').length}""")
        if pages != 1:
            problems.append('The flight folder cannot open a PDF chart.')

    step('main page', home)
    step('weather for a place', place)
    step('satellite picture', satellite)
    step('manual search', manuals)
    step('jet briefing and 3D view', briefing('I', 300, 450, 'Jet'))
    step('PDF chart reader', pdf_reader)
    step('low-level briefing and 3D view', briefing('V', 1000, 110, 'Low-level'))
    if errors:
        problems.append(f'Page code errors: {errors[0]}')
    browser.close()

json.dump(health, open('health/health.json', 'w'), indent=1)
print(json.dumps(health, indent=1))
