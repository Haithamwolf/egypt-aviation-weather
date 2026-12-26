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
