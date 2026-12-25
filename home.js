// Home page: low-level significant weather over Egypt (forecast model) and a low-level Windy map
(()=>{const box=document.createElement('div');$('mapbox').after(box);
box.innerHTML='<div class="box" id="lowsig"><h3></h3><select></select><div></div><p><small></small></p></div><div class="box" id="homewindy"></div>';
const [h,sel,out,note]=['h3','select','#lowsig>div','small'].map(q=>box.querySelector(q));
const S=10.6,W=720,K=W/S,H=Math.round(10*K),X=lo=>(lo-25)*.891*K,Y=la=>(32-la)*K,C=5,R=6,
cells=[...Array(C*R)].map((_,i)=>[32-(~~(i/C)+.5)*10/R,25+(i%C+.5)*(S/.891)/C]);
let J=null,land='';
const draw=()=>{const ar=lang=='ar';h.textContent=ar?'خريطة الطقس المنخفض المؤثر على مصر':'Egypt low-level significant weather';
 const k=+sel.value||0;sel.innerHTML=[0,3,6,12,24].map(n=>`<option value="${n}">${n?(ar?`بعد ${n} ساعة`:`In ${n} hours`):ar?'الآن':'Now'}</option>`).join('');sel.value=k;
 note.textContent=ar?'أحمر: عواصف رعدية أو رؤية أقل من ١.٥ كم. برتقالي: أقل من ٥ كم أو قاعدة سحب تحت ١٠٠٠ قدم. أصفر: قاعدة تحت ٣٠٠٠ قدم أو هبات ٢٥ عقدة. الأزرق: الرياح السطحية. من نموذج تنبؤ وليست خريطة رسمية.':'Red: thunderstorm or visibility under 1.5 km. Orange: under 5 km or cloud base under 1,000 ft. Yellow: base under 3,000 ft or gusts 25 kt. Blue: surface wind. ☁ cloud base in feet. From a forecast model, not an official chart.';
 if(!J){out.textContent='…';return}
 const t=new Date(Date.now()+k*36e5),cw=W/C,ch=H/R;
 const body=J.map((o,i)=>{const d=o.hourly,n=Math.max(0,d.time.indexOf(new Date(+t+18e5).toISOString().slice(0,13)+':00')),v=d.visibility[n],ts=d.weather_code[n]>=95,g=d.wind_gusts_10m[n],
  base=d.cloud_cover_low[n]>=50?Math.max(1,Math.round((d.temperature_2m[n]-d.dew_point_2m[n])*4))*100:null,
  col=ts||v!=null&&v<1500?'#c92a2a':v!=null&&v<5000||base!=null&&base<1000?'#f76707':base!=null&&base<3000||g>=25?'#fcc419':null,
  x=i%C*cw,y=~~(i/C)*ch,txt=[ts?'TS':d.precipitation[n]>0?'RA':'',v!=null&&v<10000?(v/1000).toFixed(v<5000?1:0)+'km':'',base?'☁'+base:''].filter(Boolean).join(' '),
  T=(dy,c,s)=>`<text x="${x+cw/2}" y="${y+ch/2+dy}" font-size="19" text-anchor="middle" fill="${c}" stroke="#fff" stroke-width="3" paint-order="stroke">${s}</text>`;
  return (col?`<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="${col}" opacity=".4"/>`:'')+T(-4,'#000',txt)+T(18,'#1558b0',String(Math.round(d.wind_direction_10m[n])).padStart(3,'0')+'/'+Math.round(d.wind_speed_10m[n])+(g>=25?'G'+Math.round(g):''))}).join('');
 const cities=[['HECA',30.12,31.41],['HEBA',30.92,29.7],['HEMM',31.33,27.22],['HEGN',27.18,33.8],['HESH',27.98,34.39],['HELX',25.67,32.7],['HESN',23.96,32.82]].map(([n,a,o])=>`<circle cx="${X(o)}" cy="${Y(a)}" r="4" fill="#14243d"/><text x="${X(o)+6}" y="${Y(a)-6}" font-size="15" font-weight="700" fill="#14243d">${n}</text>`).join('');
 out.innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="100%" style="background:#eef4fb;border-radius:8px;direction:ltr"><path d="${land}" fill="#e8e4d8" stroke="#8a8a80" fill-rule="evenodd"/>${body}${cities}</svg><p dir="ltr"><small>${t.toISOString().slice(8,10)} ${t.toISOString().slice(11,13)}00Z</small></p>`};
const load=async()=>{try{if(!land)land=(await(await fetch('fldata.json')).json()).land.map(r=>'M'+r.map(([x,y])=>X(x).toFixed(0)+' '+Y(y).toFixed(0)).join('L')+'Z').join('');
 const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude='+cells.map(c=>c[0].toFixed(2))+'&longitude='+cells.map(c=>c[1].toFixed(2))+'&hourly=cloud_cover_low,visibility,precipitation,weather_code,temperature_2m,dew_point_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=kn&forecast_days=3&timezone=GMT');if(!r.ok)throw r.status;J=await r.json();draw()}catch(_){out.textContent=lang=='ar'?'تعذر تحميل الخريطة':'The chart could not be loaded.'}};
sel.onchange=draw;$('lang').addEventListener('click',draw);draw();load();setInterval(load,36e5);
$('homewindy').innerHTML=windyMap('home','Windy, low level / ويندي المستوى المنخفض',[['wind','Wind / الرياح',1],['cbase','Cloud base / قاعدة السحب'],['visibility','Visibility / الرؤية'],['lclouds','Low cloud / السحب المنخفضة'],['rain','Rain / المطر'],['gust','Gusts / الهبات']],[['surface','Surface / السطح'],['950h','About 2,000 ft'],['900h','About 3,000 ft'],['850h','About 5,000 ft',true]],'',"Phone: one finger scrolls the page, two fingers move or zoom the map. Map: Windy.com. / على الموبايل: إصبعان لتحريك أو تكبير الخريطة.");
windySetup('home',[[22.5,25],[31.6,36]],'','')})();
