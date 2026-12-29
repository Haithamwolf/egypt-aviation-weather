// Ask the manuals: search inside free official FAA publications. Shows the source text, writes no answers of its own.
(()=>{
const box=document.createElement('div');box.className='box';box.id='ask';
// Jarvis: a button in the lower right corner opens the box as a window
const dlg=document.createElement('dialog'),fab=document.createElement('button');
dlg.style.cssText='width:min(640px,94vw);max-height:85vh;box-sizing:border-box;border:1px solid #456;border-radius:14px;padding:8px;background:var(--card,#14305a);color:var(--ink,#fff)';
fab.type='button';fab.id='jarvis';fab.textContent='💬 Ask Captain Jarvis / اسأل كابتن جارفيس';
fab.style.cssText='position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:1000;margin:0;float:none;padding:10px 14px;border-radius:999px;border:2px solid #fff;background:#0d2038;color:#fff;font-weight:700;box-shadow:0 3px 10px #0008;cursor:pointer';
fab.onclick=()=>{dlg.showModal();box.querySelector('input').focus()};
dlg.innerHTML='<form method="dialog" style="text-align:end"><button aria-label="Close / إغلاق">✕</button></form>';
dlg.append(box);document.body.append(dlg,fab);
document.head.append(Object.assign(document.createElement('style'),{textContent:'body{padding-bottom:72px}@media print{#jarvis,dialog{display:none!important}}'}));
box.innerHTML=`<h3>Ask Captain Jarvis / اسأل كابتن جارفيس</h3><form><input type="search" required placeholder="e.g. holding pattern entry / دخول دائرة الانتظار" style="width:100%;font-size:1em;padding:8px;box-sizing:border-box"><select style="width:100%;font-size:1em;min-height:36px;margin:6px 0"><option value="">All manuals / كل المراجع</option></select><button style="float:none">Search / ابحث</button></form><div class="out" style="direction:ltr;text-align:left"></div>
<p><small>Free official FAA publications (US). The manuals are in English; common Arabic terms are translated. For Egypt, the Egyptian AIP, ECAA rules and your company manual come first: <a href="https://www.nansceg.net/" target="_blank" rel="noopener">NANSC (Egyptian AIP)</a>.<br>مراجع أمريكية رسمية مجانية. في مصر الأولوية لدليل الطيران المصري وقواعد سلطة الطيران المدني ودليل الشركة.</small></p>`;
const form=box.querySelector('form'),q=box.querySelector('input'),sel=box.querySelector('select'),out=box.querySelector('.out');
const AR={'انتظار':'holding','دائرة':'pattern','دخول':'entry','اقتراب':'approach','الاقتراب':'approach','هبوط':'landing','الهبوط':'landing','إقلاع':'takeoff','الإقلاع':'takeoff','شبورة':'fog','ضباب':'fog','رؤية':'visibility','الرؤية':'visibility','مطبات':'turbulence','المطبات':'turbulence','تجمد':'icing','التجمد':'icing','جليد':'icing','رياح':'wind','الرياح':'wind','عواصف':'thunderstorm','رعدية':'thunderstorm','سحب':'cloud','السحب':'cloud','وقود':'fuel','الوقود':'fuel','ارتفاع':'altitude','الارتفاع':'altitude','طوارئ':'emergency','الطوارئ':'emergency','اتصال':'communications','الاتصالات':'communications','مجال':'airspace','الجوي':'airspace','مروحية':'helicopter','الهليكوبتر':'helicopter','عدادات':'instruments','وزن':'weight','اتزان':'balance'};
const STOP=new Set('the a an of to in on at is are be for and or what how when why which with do does can i my it its from by as that this should must me tell about في من على ما هو هي كيف متى هل عن'.split(' '));
const esc=t=>t.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const terms=s=>[...new Set((s.toLowerCase().match(/[a-z0-9]+|[\u0621-\u064a]+/g)||[]).map(w=>AR[w]||AR[w.replace(/^(و|ال)/,'')]||w).filter(w=>/^[a-z0-9]/.test(w)&&!STOP.has(w)&&w.length>1).map(w=>w.length>4?w.replace(/s$/,''):w))];
let books=null,loading=null;
const load=()=>loading??=(async()=>{const get=async u=>{const r=await fetch(u);if(!r.ok)throw Error(r.status);return r.json()};
 const idx=await get('manuals/index.json');books=await Promise.all(idx.map(async b=>({...b,text:(await get(`manuals/${b.key}.json`)).map(([n,label,t])=>({n,label,t,l:t.toLowerCase()}))})));
 for(const b of books)if(sel.options.length<=books.length)sel.add(new Option(b.title,b.key))})().catch(e=>{loading=null;throw e});
// rarer words count more; pages with every word, and the exact phrase, come first
function search(words,only){const all=books.filter(b=>!only||b.key===only).flatMap(b=>b.text.map(p=>({b,p})));
 const res=words.map(w=>new RegExp('\\b'+w,'g')),counts=all.map(({p})=>res.map(r=>(p.l.match(r)||[]).length)),
  idf=words.map((_,i)=>Math.log(1+all.length/(1+counts.filter(c=>c[i]).length))),phrase=words.join(' ');
 return all.map((x,j)=>{const c=counts[j],have=c.filter(Boolean).length;let s=c.reduce((a,n,i)=>a+idf[i]*n/(n+1.5+x.p.l.length/3000),0)*(have/words.length)**2;
  if(words.length>1&&x.p.l.includes(phrase))s*=1.6;return {...x,s,have}}).filter(x=>x.s>0).sort((a,b)=>b.s-a.s).slice(0,6)}
// the 700 characters of the page holding the most different words
function snippet(text,low,words){const hits=words.flatMap((w,i)=>[...low.matchAll(new RegExp('\\b'+w,'g'))].map(m=>[m.index,i]));let best=0,score=-1;
 for(const [at] of hits){const inside=hits.filter(h=>h[0]>=at-100&&h[0]<at+600),n=new Set(inside.map(h=>h[1])).size*100+inside.length;if(n>score){score=n;best=at}}
 const a=Math.max(0,best-100),cut=text.slice(a,a+700);
 return (a?'… ':'')+esc(cut).replace(new RegExp('\\b('+words.join('|')+')[a-z]*','gi'),'<mark>$&</mark>')+(a+700<text.length?' …':'')}
form.onsubmit=async e=>{e.preventDefault();const words=terms(q.value);
 if(!words.length){out.textContent='Type the question in English, or use common aviation words in Arabic. / اكتب السؤال بالإنجليزية.';return}
 out.textContent='Searching… the first search downloads the manuals (a few MB). / جار البحث';
 try{await load()}catch{out.textContent='The manuals could not be loaded, try again. / تعذر التحميل';return}
 const found=search(words,sel.value);
 out.innerHTML=found.length?`<p><small>Searched for: ${esc(words.join(', '))}. Read the full page before relying on it.</small></p>`+found.map(({b,p})=>`<div style="background:var(--card2,#0b1f3a);border-radius:8px;padding:8px;margin:8px 0"><b>${esc(b.title)}</b> · page ${esc(p.label)}<p style="margin:6px 0">${snippet(p.t,p.l,words)}</p><a href="${b.url}#page=${p.n}" target="_blank" rel="noopener">Open the official page ↗</a></div>`).join(''):'<p>Nothing found. Try other words. / لا نتائج</p>'};
if(location.hash==='#ask')fab.click();
})();
