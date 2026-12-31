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
    def opened(pg): pg.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)");pg.wait_for_timeout(1500)
    def folder(pg): opened(pg);pg.locator('#from').evaluate("e=>window.Y=e.closest('details,.box,form')")
    shot('folder',F,folder)
    def profile(pg):
        pg.locator('#prof summary').first.click();opened(pg)
        pg.evaluate("""document.querySelectorAll('#prof select').forEach(s=>{const o=[...s.options].find(o=>/King Air|Boeing|Airbus|Cessna/.test(o.text));if(o){s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}))}})""")
        pg.locator('#prof input[type=number]').nth(1).evaluate("e=>window.Y=e.closest('label')")
    shot('profile',F,profile)
    shot('offline',U+'#offline',at('#offline'),4000)
    def fly(pg):
        opened(pg);pg.fill('#from','HECA');pg.fill('#to','HESH');pg.click('#gobtn');pg.wait_for_timeout(40000)
    def result(pg): fly(pg);pg.locator('#out h2').first.evaluate(TOP)
    shot('result',F,result)
    def three(pg):
        fly(pg);x=pg.locator('#out button, #out summary').filter(has_text='3D')
        print('3d buttons',x.all_inner_texts(),pg.locator('#out h2,#out h3').all_inner_texts())
        if x.count(): x.first.click();pg.wait_for_timeout(5000);x.first.evaluate(TOP)
        else: pg.locator('#out h2,#out h3').filter(has_text='3D').first.evaluate(TOP)
    shot('threed',F,three,25000)
    def alerts(pg):
        pg.locator('#top').get_by_text('Alerts').click();pg.wait_for_timeout(2000)
        pg.evaluate("window.Y=document.querySelector('dialog[open]')?null:[...document.querySelectorAll('[id*=alert],[id*=push],[id*=notif]')].find(e=>e.offsetHeight>100)||null")
    shot('alerts',U,alerts)
    b.close()
