// Home page: push alerts for chosen airports, and one button that saves the data for use without internet.
(() => {
  const API = 'https://jvydyavhfnbysbtijdji.supabase.co/functions/v1/alerts';
  const AP = [['HECA',30.11,31.40,'Cairo / القاهرة'],['HESX',30.11,30.89,'Sphinx / سفنكس'],['HECP',30.07,31.84,'Capital / العاصمة'],['HEBA',30.93,29.70,'Borg El Arab / برج العرب'],['HEAL',30.92,28.46,'El Alamein / العلمين'],['HEMM',31.32,27.22,'Matrouh / مطروح'],['HEGN',27.18,33.80,'Hurghada / الغردقة'],['HESH',27.98,34.39,'Sharm / شرم الشيخ'],['HEMA',25.56,34.59,'Marsa Alam / مرسى علم'],['HELX',25.67,32.71,'Luxor / الأقصر'],['HESN',23.96,32.82,'Aswan / أسوان'],['HEBL',22.38,31.61,'Abu Simbel / أبو سمبل'],['HEAT',27.05,31.01,'Asyut / أسيوط'],['HESG',26.34,31.74,'Sohag / سوهاج'],['HEPS',31.28,32.24,'Port Said / بورسعيد'],['HEAR',31.07,33.84,'El Arish / العريش'],['HETR',28.21,33.65,'El Tor / الطور'],['HETB',29.59,34.78,'Taba / طابا'],['HESC',28.69,34.06,'St Catherine / سانت كاترين']];
  const make = html => { const d = document.createElement('details'); d.className = 'box'; d.style.cssText = 'background:#14305a;border-radius:8px;padding:10px;margin:8px 0'; d.innerHTML = html; return d; };
  const btn = 'float:none;width:100%;padding:12px;margin:6px 0;font-size:16px;cursor:pointer';
  const at = document.getElementById('today');
  if (!at) return;

  // ---- alerts ----
  if ('serviceWorker' in navigator && 'PushManager' in window) {
    const box = make(`<summary><b>🔔 Alerts and notifications / التنبيهات</b></summary>
<p>Choose your airports. You get low visibility or cloud, fog, storms, strong wind, closures and airspace NOTAMs. / اختر مطاراتك</p>
<button type="button" style="${btn}" data-a="near">📍 Use my location / استخدم موقعي</button>
<div dir="ltr" style="columns:2">${AP.map(a => `<label style="display:block"><input type="checkbox" value="${a[0]}"> ${a[0]} ${a[3]}</label>`).join('')}</div>
<button type="button" style="${btn}" data-a="on">Allow alerts / فعّل التنبيهات</button>
<button type="button" style="${btn}" data-a="test">Send a test / تجربة</button>
<button type="button" style="${btn}" data-a="off">Turn off and delete / إيقاف وحذف</button>
<p role="status" style="font-weight:700"></p>
<p><small>Checked every 15 minutes; alerts can be late or missed. No alert does not mean it is safe to fly. Saved on the server: your phone's notification address and chosen airports only. Your location stays on this phone. On iPhone, add the app to the home screen first. / لا يعني عدم وصول تنبيه أن الطقس آمن.</small></p>`);
    (document.querySelector('a[href="flight.html"]')?.parentElement || at).after(box);
    const boxes = [...box.querySelectorAll('input')], status = box.querySelector('[role=status]'), say = t => status.textContent = t;
    let saved = []; try { saved = JSON.parse(localStorage.getItem('alertAirports')) || []; } catch (_) {}
    boxes.forEach(b => b.checked = saved.includes(b.value));
    const sw = () => navigator.serviceWorker.ready;
    const post = async body => { const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error('service ' + r.status); return r.json(); };
    const act = {
      near: () => new Promise(done => navigator.geolocation.getCurrentPosition(p => {
        const km = a => Math.hypot(a[1] - p.coords.latitude, (a[2] - p.coords.longitude) * Math.cos(a[1] * Math.PI / 180)) * 111;
        const by = AP.map(a => [km(a), a[0]]).sort((x, y) => x[0] - y[0]);
        const pick = by.filter((x, i) => i === 0 || x[0] <= 150).map(x => x[1]);
        boxes.forEach(b => b.checked = pick.includes(b.value));
        say(`Chosen near you: ${pick.join(', ')}. Now press "Allow alerts".`); done();
      }, () => { say('Location not available: tick the airports yourself. / الموقع غير متاح'); done(); })),
      on: async () => {
        const airports = boxes.filter(b => b.checked).map(b => b.value);
        if (!airports.length) return say('Tick at least one airport. / اختر مطارًا');
        if (await Notification.requestPermission() !== 'granted') return say('Notifications are blocked. Allow them in your browser settings. / الإشعارات مرفوضة');
        const { key } = await (await fetch(API, { cache: 'no-store' })).json();
        const bytes = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
        const reg = await sw(), sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
        await post({ action: 'subscribe', subscription: sub.toJSON(), airports });
        localStorage.setItem('alertAirports', JSON.stringify(airports));
        say(`Alerts are on for ${airports.join(', ')}. / التنبيهات مفعلة`);
      },
      test: async () => { const sub = await (await sw()).pushManager.getSubscription(); if (!sub) return say('Press "Allow alerts" first.');
        const r = await post({ action: 'test', endpoint: sub.endpoint }); say(r.ok ? 'Test sent: it should arrive now. / أُرسلت' : 'The test could not be sent.'); },
      off: async () => { const sub = await (await sw()).pushManager.getSubscription(); if (sub) { await post({ action: 'unsubscribe', endpoint: sub.endpoint }); await sub.unsubscribe(); } localStorage.removeItem('alertAirports'); say('Alerts are off. / تم الإيقاف'); }
    };
    box.querySelectorAll('button').forEach(b => b.onclick = async () => { say('…'); try { await act[b.dataset.a](); } catch (e) { say('Did not work: ' + e.message + ' / لم ينجح'); } });
  }

  // ---- offline download ----
  const RAW = 'https://raw.githubusercontent.com/Haithamwolf/egypt-aviation-weather/';
  const pack = make(`<summary><b>⬇ Offline data / بيانات بدون إنترنت</b></summary>
<p>Saves the app, reports, NOTAMs, the Egypt forecast and terrain on this phone, about 15 MB. Do it shortly before a flight. / نزّل قبل الرحلة بوقت قصير</p>
<button type="button" style="${btn}">Download for offline use / تنزيل</button><p role="status" style="font-weight:700"></p>
<p><small>Offline, saved reports and NOTAMs are used for 12 hours and the forecast for 36 hours, always marked NOT LIVE. Satellite pictures and street maps are not saved.</small></p>`);
  // at the top, open: it was folded near the bottom of the page and could not be found
  pack.id = 'offline'; pack.open = true;
  const top = document.querySelector('a[href="flight.html"]')?.parentElement;
  top ? top.after(pack) : at.before(pack);
  if (location.hash === '#offline') pack.scrollIntoView();
  const status = pack.querySelector('[role=status]'), go = pack.querySelector('button');
  if (!('serviceWorker' in navigator)) { go.disabled = true; status.textContent = 'This browser cannot save offline. Open the page in Chrome or Safari. / افتح الصفحة في كروم أو سفاري'; return; }
  try { const t = localStorage.getItem('packAt'); if (t) status.textContent = 'Last download: ' + t; } catch (_) {}
  go.onclick = async () => {
    go.disabled = true;
    try {
      await navigator.serviceWorker.ready;
      const urls = new Set(['index.html', 'flight.html', 'fldata.json', 'notams.json', 'sigmets.json', 'metar.txt', 'sigmet.txt', 'egypt-sat.jpg', 'icon.svg', 'manifest.webmanifest']);
      for (const page of ['index.html', 'flight.html']) {
        const doc = new DOMParser().parseFromString(await (await fetch(page, { cache: 'no-store' })).text(), 'text/html');
        doc.querySelectorAll('script[src],link[rel=stylesheet]').forEach(x => { const u = x.getAttribute('src') || x.getAttribute('href'); if (!u.includes('goatcounter') && !u.startsWith('//')) urls.add(u); });
      }
      for (const dir of ['wx/', 'wx/ecmwf/', 'vis/']) {
        const r = await fetch(RAW + dir + 'index.json', { cache: 'no-cache' });
        if (!r.ok) continue;
        const I = await r.json();
        for (let la = I.s; la < 35; la += I.tile) for (let lo = I.w; lo < 40; lo += I.tile) if (la + I.tile > 20 && lo + I.tile > 25) urls.add(`${RAW}${dir}t_${la}_${lo}.bin.gz?${I.run}`);
      }
      const tile = (lat, lon, z) => [Math.floor((lon + 180) / 360 * 2 ** z), Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z)];
      for (const z of [8, 9]) { const [x0, y0] = tile(32, 24.5, z), [x1, y1] = tile(21.5, 37, z); for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) urls.add(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`); }
      const list = [...urls]; let done = 0, failed = 0;
      for (let i = 0; i < list.length; i += 6) await Promise.all(list.slice(i, i + 6).map(async u => {
        try { const r = await fetch(u, { cache: 'reload' }); if (!r.ok) throw 0; await r.arrayBuffer(); } catch (_) { failed++; }
        status.textContent = `Saving ${++done} of ${list.length} …`;
      }));
      const t = new Date().toISOString().slice(5, 16).replace('T', ' ') + 'Z';
      localStorage.setItem('packAt', t);
      status.textContent = failed ? `Saved ${t}, but ${failed} of ${list.length} files could not be saved. / لم تكتمل` : `Ready for offline use, saved ${t}. / جاهز`;
    } catch (e) { status.textContent = 'Download failed: ' + e.message; }
    go.disabled = false;
  };
})();
