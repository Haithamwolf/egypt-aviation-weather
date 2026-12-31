# one-off: photograph the live site for the presentation (branch `shots` only)
import os
from playwright.sync_api import sync_playwright
U='https://egwx.org/';os.makedirs('out',exist_ok=True)
TOP="e=>{e.scrollIntoView({block:'start'});}"
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    def shot(name,url,do,wait=2500):
        c=b.new_context(viewport={'width':620,'height':510},device_scale_factor=2,locale='en-GB',timezone_id='Africa/Cairo');pg=c.new_page();pg.set_default_timeout(30000)
        try:
            pg.goto(url,wait_until='load');pg.wait_for_timeout(9000);do(pg);pg.wait_for_timeout(wait);pg.screenshot(path=f'out/{name}.jpg',type='jpeg',quality=85);print('ok',name)
        except Exception as e: print('FAIL',name,str(e)[:300])
        c.close()
    at=lambda sel:lambda pg:pg.locator(sel).first.evaluate(TOP)
    txt=lambda t:lambda pg:pg.get_by_role('heading').filter(has_text=t).first.evaluate(TOP)
    shot('home',U,lambda pg:None)
    shot('airfields',U,at('#tiles'))
    shot('regions',U,at('#sum'))
    shot('charts',U,txt('Upper wind and temperature'),8000)
    shot('sigwx',U,txt('low-level significant'),5000)
    shot('notams',U,txt('Key NOTAMs'))
    def card(pg): pg.locator('#tiles a').filter(has_text='HECA').first.click()
    shot('airport',U,card)
    def day(pg):
        card(pg);r=pg.locator('dialog[open] tr[data-od] button').first;r.click()
    shot('details',U,day)
    def outlook(pg): card(pg);pg.locator('dialog[open] tr[data-od]').first.evaluate("e=>e.closest('table').scrollIntoView({block:'center'})")
    shot('outlook',U,outlook)
    def graphs(pg): pg.get_by_role('heading').filter(has_text='10-day forecast graphs').first.evaluate(TOP)
    shot('tenday',U,graphs)
    def anywhere(pg):
        pg.click('#placebtn');i=pg.locator('#place input').first;i.fill('LFPG');i.press('Enter')
    shot('anywhere',U,anywhere,9000)
    shot('jarvis',U,lambda pg:pg.click('#jarvis'))
    F=U+'flight.html'
    shot('folder',F,lambda pg:pg.locator('#from').evaluate("e=>e.closest('form').scrollIntoView()"))
    shot('profile',F,lambda pg:(pg.locator('#prof summary').first.click(),pg.locator('#prof').evaluate(TOP)))
    shot('offline',F+'#offline',at('#offline'))
    def fly(pg):
        pg.fill('#from','HECA');pg.fill('#to','HESH');pg.click('#gobtn');pg.wait_for_timeout(30000)
    def result(pg): fly(pg);pg.locator('#out h2').first.evaluate(TOP)
    shot('result',F,result)
    def three(pg):
        fly(pg);h=pg.get_by_role('heading').filter(has_text='3D').first;h.evaluate(TOP);pg.wait_for_timeout(2000)
        x=pg.locator('#out button').filter(has_text='3D')
        if x.count(): x.first.click()
    shot('threed',F,three,25000)
    shot('alerts',F,lambda pg:pg.get_by_text('Alert',exact=False).filter(visible=True).first.evaluate(TOP))
    b.close()
