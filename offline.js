// Makes the page work without internet and says clearly when what you see is saved, not current.
(() => {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js').catch(() => {});
  const z = t => new Date(t).toISOString().slice(5, 16).replace('T', ' ') + 'Z';
  let bar, oldest = Infinity;
  const say = () => {
    if (!bar) { bar = document.createElement('div'); bar.id = 'offbar';
      bar.style.cssText = 'position:sticky;top:0;z-index:100000;background:#c62828;color:#fff;padding:10px;text-align:center;font-weight:700;border-radius:6px';
      document.body.prepend(bar); }
    bar.textContent = 'NOT LIVE: saved data' + (oldest < Infinity ? ' from ' + z(oldest) : '') + '. Do not use it for a flight decision. / بيانات محفوظة وليست حالية';
  };
  navigator.serviceWorker.addEventListener('message', e => { oldest = Math.min(oldest, e.data.savedAt); say(); });
  addEventListener('offline', say);
  addEventListener('online', () => location.reload());
  if (!navigator.onLine) say();

  // keep the last flight folder, so it can be read again without internet
  const out = document.getElementById('out');
  if (!out) return;
  if (!navigator.onLine) {
    let last = null; try { last = JSON.parse(localStorage.getItem('lastFolder')); } catch (_) {}
    if (last) {
      const b = document.createElement('button'); b.type = 'button'; b.style.cssText = 'float:none;width:100%;padding:12px;margin:8px 0';
      b.textContent = 'Show my last flight folder, saved ' + z(last.at) + ' / آخر ملف رحلة';
      b.onclick = () => { out.innerHTML = last.html; oldest = Math.min(oldest, last.at); say(); };
      out.before(b);
    }
    return;
  }
  let timer;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(() => {
    if (out.querySelectorAll('h2.sec').length < 3) return;
    try { localStorage.setItem('lastFolder', JSON.stringify({ at: Date.now(), html: out.innerHTML })); } catch (_) {}
  }, 3000); }).observe(out, { childList: true, subtree: true });
})();

// Install button: phones only, and not once the app is on the phone.
(() => {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const mark = v => { try { v ? localStorage.setItem('installed', '1') : localStorage.removeItem('installed'); } catch (_) {} };
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return mark(true);
  if (!ios && !/Android|Mobi/.test(ua)) return;
  let ask = null;
  const box = document.createElement('div'), css = 'float:none;width:100%;padding:12px;margin:0;font-size:16px;cursor:pointer';
  box.id = 'install'; box.style.cssText = 'margin:8px 0;text-align:center';
  box.innerHTML = `<button type="button" style="${css}">📲 Install the app / ثبّت التطبيق</button><p hidden style="margin:6px 0;white-space:pre-line;unicode-bidi:plaintext;font-size:15px;line-height:1.7"></p><a href="#" style="font-size:13px">Already installed / مثبت بالفعل</a>`;
  const [go, how, done] = box.children;
  go.onclick = async () => {
    if (ask) { const e = ask; ask = null; e.prompt(); await e.userChoice; return; }
    how.hidden = false;
    // browsers inside social apps cannot add to the home screen at all
    if (/FBAN|FBAV|Instagram|TikTok|musical_ly|Snapchat|Line\/|; wv\)/.test(ua)) {
      navigator.clipboard?.writeText(location.href).catch(() => {});
      how.textContent = `This app's browser cannot install. Open egwx.org in ${ios ? 'Safari' : 'Chrome'} (link copied if allowed), then press Install.\nمتصفح هذا التطبيق لا يثبّت. افتح egwx.org في ${ios ? 'Safari' : 'Chrome'} ثم اضغط «ثبّت التطبيق»`;
      return;
    }
    // Apple gives no way to do this for the user: show the taps
    how.textContent = ios
      ? '1. Tap Share ⬆️ (if you do not see it, tap ⋯ first)\n2. Scroll down, tap "Add to Home Screen" ➕\n3. Tap "Add"\n\n١. اضغط زر المشاركة ⬆️ (إن لم تجده اضغط ⋯ أولاً)\n٢. انزل واضغط «إضافة إلى الشاشة الرئيسية» ➕\n٣. اضغط «إضافة»'
      : 'Open the browser menu (⋮ or ☰), then "Install app" or "Add to Home screen".\nافتح قائمة المتصفح ثم «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»';
  };
  done.onclick = e => { e.preventDefault(); mark(true); box.remove(); };
  addEventListener('appinstalled', () => { mark(true); box.remove(); });
  // the browser offers installing only when it is not installed, so this also brings the button back after removal
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; mark(false); document.body.prepend(box); });
  let had = false; try { had = !!localStorage.getItem('installed'); } catch (_) {}
  if (had) return;
  (navigator.getInstalledRelatedApps ? navigator.getInstalledRelatedApps() : Promise.resolve([])).catch(() => [])
    .then(a => { if (a.length && !ask) mark(true); else document.body.prepend(box); });
})();
