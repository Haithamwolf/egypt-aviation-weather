// Box on the main page: how close the last forecasts came to the airport reports.
(async()=>{const d=await fetch('accuracy.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
const box=document.createElement('details');box.innerHTML='<summary>📊 Forecast accuracy / دقة التنبؤ</summary>';
const days=Object.keys(d?.days||{}).sort();
if(!days.length)box.innerHTML+='<p>Collecting. The first score appears after one full day of forecasts has been checked against the airport reports. / تظهر أول نتيجة بعد مقارنة يوم كامل</p>';
else{const sum=m=>days.reduce((a,k)=>{for(const x in d.days[k][m])a[x]=(a[x]||0)+d.days[k][m][x];return a},{}),pc=(a,b)=>b?Math.round(100*a/b)+'%':'–',ev=(n,h,m,f)=>!n?'not forecast':h+m?`${h} of ${h+m}${f?`, ${f} false`:''}`:f?`${f} false`:'none';
 box.innerHTML+=`<div class="scroll"><table><tr><th>Model</th><th>Wind ±5 kt</th><th>Temp ±2°C</th><th>Low visibility caught</th><th>Thunderstorms caught</th></tr>${[['all','All five'],['ecmwf_ifs025','ECMWF'],['gfs_seamless','GFS'],['icon_seamless','ICON'],['gem_seamless','GEM'],['meteofrance_seamless','Météo-France']].map(([m,n])=>{const c=sum(m);return `<tr><td>${n}</td><td>${pc(c.wok,c.wn)}</td><td>${pc(c.tok,c.tn)}</td><td>${ev(c.vn,c.vh,c.vm,c.vf)}</td><td>${ev(c.sn,c.sh,c.sm,c.sf)}</td></tr>`}).join('')}</table></div><p><small>${days.length} day(s), ${days[0]} to ${days.at(-1)}, forecasts made the evening before, Egyptian civil airports with reports. Past results, not a guarantee.</small></p>`}
(document.getElementById('tiles')||document.body.lastElementChild).after(box)})();
