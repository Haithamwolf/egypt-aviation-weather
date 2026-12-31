# one-off: photograph the live site for the presentation (branch `shots` only)
import os
from playwright.sync_api import sync_playwright
U='https://egwx.org/';os.makedirs('out',exist_ok=True)
TOP="e=>{window.Y=e}"
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    def shot(name,url,do,wait=2500):
        c=b.new_context(viewport={'width':620,'height':510},device_scale_factor=2,locale='en-GB',timezone_id='Africa/Cairo');pg=c.new_page();pg.set_default_timeout(30000)
        try:
            pg.goto(url,wait_until='load');pg.wait_for_timeout(9000);do(pg);pg.wait_for_timeout(wait);pg.add_style_tag(content='#jarvis{display:none!important}') if name!='jarvis' else None
            y=pg.evaluate("window.Y&&window.Y.isConnected?window.Y.getBoundingClientRect().top+scrollY-8:null")
            kw=dict(full_page=True,clip={'x':0,'y':max(0,y),'width':620,'height':510}) if y is not None else {}
            pg.screenshot(path=f'out/{name}.jpg',type='jpeg',quality=85,**kw);print('ok',name)
        except Exception as e: print('FAIL',name,str(e)[:300])
        c.close()
    at=lambda sel:lambda pg:pg.locator(sel).first.evaluate(TOP)
    txt=lambda t:lambda pg:pg.get_by_role('heading').filter(has_text=t).first.evaluate(TOP)
    shot('charts',U,at('#charts'),10000)
    shot('regions',U,txt('What is affecting Egypt'),6000)
    def alerts(pg):
        pg.locator('#top summary').filter(has_text='Alerts').click();pg.wait_for_timeout(1500)
        pg.evaluate("window.Y=null")
    shot('alerts',U,alerts)
    def three(pg):
        pg.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)");pg.fill('#from','HECA');pg.fill('#to','HESH');pg.click('#gobtn');pg.wait_for_timeout(40000)
        pg.get_by_role('button',name='Show 3D view').click();pg.wait_for_timeout(8000)
        pg.get_by_role('heading').filter(has_text='Real 3D').first.evaluate(TOP)
    shot('threed',U+'flight.html',three,45000)
    b.close()
