// Shows the result of the automatic data check at the top of every page
(async()=>{
const box=document.createElement('div');box.id='health';box.style.cssText='border-radius:8px;padding:8px;margin:8px 0;font-size:14px;color:#000';
const show=(colour,en,ar,list=[])=>{box.style.background=colour;box.textContent='';const b=document.createElement('b');b.textContent=en+' / '+ar;box.append(b);
 for(const t of list){const d=document.createElement('div');d.dir='ltr';d.textContent='• '+t;box.append(d)}if(!box.isConnected)document.body.prepend(box)};
try{const r=await fetch('https://raw.githubusercontent.com/Haithamwolf/egypt-aviation-weather/health/health.json',{cache:'no-cache'});if(!r.ok)throw r.status;const h=await r.json(),age=(Date.now()-Date.parse(h.at))/36e5,at=h.at.slice(11,16)+'Z';
 if(age>4)show('#ffd34d',`The automatic data check has not run since ${h.at.slice(0,16).replace('T',' ')}Z: verify with official sources`,'الفحص التلقائي متوقف: راجع المصادر الرسمية');
 else if(h.problems.length)show('#ff7a70',`Data warning (checked ${at}): verify with official sources`,'تحذير بيانات: راجع المصادر الرسمية',h.problems);
 else show('#6fdc8c',`Automatic data check passed ${at}. Advisory only`,'تم الفحص التلقائي. للاسترشاد فقط')}
catch{show('#ffd34d','The automatic data check is not available: verify with official sources','تعذر الفحص التلقائي: راجع المصادر الرسمية')}
})();
