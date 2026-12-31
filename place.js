// Home page: weather for a chosen airport or a pin anywhere, with 10 days. Uses the same helpers and data as the airport cards.
// Official METAR/TAF only for the listed civil airports; a pin elsewhere shows the model and names the nearest reporting airport.
(()=>{
const box=$('place');if(!box)return;
box.innerHTML=`<form method="dialog"><button></button></form><h3></h3><p class="hint"></p><select aria-label="airport" style="width:100%;padding:10px;font-size:16px"></select><div class="map" style="height:250px;border-radius:8px;margin:8px 0;direction:ltr"></div><div class="out" aria-live="polite"></div>`;
const q=s=>box.querySelector(s),sel=q('select'),out=q('.out');
const TX={en:{x:'✕ Close',h:'Weather for any place',hint:'Choose an airport, or tap the map to drop a pin.',pick:'Choose an airport…',pin:'Pinned point',load:'Loading…',fail:'Weather unavailable, try again.',now:'Now',model:'model, not an observation',wind:'Wind',gust:'gust',vis:'Visibility',temp:'Temperature',dew:'dew point',rh:'Humidity',cloud:'Cloud cover',base:'estimated base',none:'none',noff:'No official METAR or TAF for this point. Everything below is from forecast models.',near:'Nearest reporting airport',stale:'No current official report for this airport.',up:'Upper winds, maximum next 24 h (degrees true / kt)',frz:'Freezing level',ten:'10-day forecast',day:'Day',min:'Lowest vis',max:'Max wind',rain:'Rain mm',sun:'Sunrise / sunset',lt:o=>`All times are local at the place (${o}). Reports and TAF are in Zulu (Z).`},
ar:{x:'✕ إغلاق',h:'طقس أي مكان',hint:'اختر مطارًا، أو اضغط على الخريطة لوضع علامة.',pick:'اختر مطارًا…',pin:'النقطة المحددة',load:'جارٍ التحميل…',fail:'تعذّر جلب الطقس، حاول مرة أخرى.',now:'الآن',model:'من النموذج وليس رصدًا',wind:'الرياح',gust:'هبات',vis:'الرؤية',temp:'الحرارة',dew:'نقطة الندى',rh:'الرطوبة',cloud:'تغطية السحب',base:'قاعدة تقديرية',none:'لا يوجد',noff:'لا يوجد ميتار أو تاف رسمي لهذه النقطة. كل ما يلي من نماذج التنبؤ.',near:'أقرب مطار يصدر تقارير',stale:'لا يوجد تقرير رسمي حالي لهذا المطار.',up:'رياح طبقات الجو العليا، أقصى قيمة خلال ٢٤ ساعة (درجة حقيقية / عقدة)',frz:'مستوى التجمد',ten:'توقعات 10 أيام',day:'اليوم',min:'أقل رؤية',max:'أقصى رياح',rain:'المطر مم',sun:'الشروق / الغروب',lt:o=>`كل الأوقات بالتوقيت المحلي للمكان (${o}). التقارير والتاف بتوقيت زولو (Z).`}};
let map,mark,at=null,seq=0,shown=null;
const r=v=>v==null?'–':Math.round(v),km=v=>v==null?'–':v>=9999?'10+':Math.round(v/100)/10,d3=v=>v==null?'–':String(Math.round(v)).padStart(3,'0')+'°';
const nm=(a,b,c,d)=>{const R=Math.PI/180,x=Math.sin((c-a)*R/2)**2+Math.cos(a*R)*Math.cos(c*R)*Math.sin((d-b)*R/2)**2;return 6881*Math.asin(Math.sqrt(x))};
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
const name=a=>`${a[lang=='ar'?2:1]} (${a[0]})`;
function labels(){const t=TX[lang],v=sel.value;box.dir=lang=='ar'?'rtl':'ltr';q('button').textContent=t.x;q('h3').textContent=t.h;q('.hint').textContent=t.hint;
 sel.replaceChildren(new Option(t.pick,''),...A.map(a=>new Option(name(a),a[0])));sel.value=v;
 $('placebtn').innerHTML=lang=='ar'?'📍 طقس أي مكان<br>Weather':'📍 Weather<br>طقس أي مكان'}
function draw(){if(!shown)return;const t=TX[lang],{p,f,dust}=shown,c=f.current,h=f.hourly,D=f.daily,a=p.a;
 if(dust&&!h.dust){const m=new Map(dust.hourly.time.map((x,k)=>[x,dust.hourly.dust[k]]));h.dust=h.time.map(x=>m.get(x))}
 const n=Math.max(h.time.findIndex(x=>x>=c.time),0),s=k=>(h[k]||[]).slice(n,n+24),vals=k=>s(k).filter(x=>x!=null),top=k=>vals(k).length?Math.max(...vals(k)):null;
 const o=a&&O[a[0]],ok=o&&fresh(o.obs),obs=ok?o.t.split('\n').find(x=>/^(METAR |SPECI )?HE/.test(x)):null,taf=ok?(o.t.match(/^TAF[\s\S]*/m)||[''])[0]:'';
 const cbNow=c.cloud_cover_low>=25&&c.temperature_2m!=null&&c.dew_point_2m!=null?Math.max(0,Math.round((c.temperature_2m-c.dew_point_2m)*4)*100):null;
 const col=(obs&&obsColour(obs))||colourState(c.visibility,cbNow,c.precipitation>=0.1?1:0),off=ok?official(o.t):null;
 const low=vals('visibility').length?Math.min(...vals('visibility')):null,vis=[low,off?.vis].filter(x=>x!=null),code=s('weather_code');
 const hz=hazards({v:vis.length?Math.min(...vis):null,g:Math.max(top('wind_gusts_10m')||0,off?.wind||0),ts:code.some(x=>x>=95)||!!off?.ts,fog:code.some(x=>x==45||x==48)||!!off?.fog,du:top('dust'),rain:vals('precipitation').reduce((x,y)=>x+y,0),cb:cbEst(s('cloud_cover_low'),s('temperature_2m'),s('dew_point_2m')),tx:top('temperature_2m')},lang);
 const rep=A.filter(x=>fresh(O[x[0]]?.obs)).map(x=>[x,nm(p.lat,p.lon,x[3],x[4])]).sort((x,y)=>x[1]-y[1])[0];
 const off_=f.utc_offset_seconds/3600,zone=`UTC${off_<0?'':'+'}${off_}`;
 const row=(k,v)=>`<tr><th>${k}</th><td>${v}</td></tr>`,ltr=v=>`<span dir="ltr">${v}</span>`;
 const own=a?(ok?(window.wxViz?wxViz(obs,taf,lang=='ar'):'')+`<pre dir="ltr" style="white-space:pre-wrap">${esc(o.t)}</pre>`:`<p>⚠ ${t.stale}</p>`)
  :`<p>⚠ ${t.noff}</p>`+(rep?`<p>${t.near}: <b>${name(rep[0])}</b>, ${ltr(Math.round(rep[1])+' NM')}</p><pre dir="ltr" style="white-space:pre-wrap">${esc(O[rep[0][0]].t)}</pre>`:'');
 const rwy=a?rwyBox(a[0],[[t.now,windOf(obs)||[c.wind_direction_10m,c.wind_speed_10m,c.wind_gusts_10m]],['TAF',windOf(taf)]],lang):'';
 const up=P.map(([hp,fl])=>{const v=h[`wind_speed_${hp}hPa`];let j=-1;for(let k=n;k<n+24;k++)if(v?.[k]!=null&&(j<0||v[k]>v[j]))j=k;return row(ltr(fl),j<0?'–':ltr(`${d3(h[`wind_direction_${hp}hPa`][j])} / ${r(v[j])} kt`))}).join('');
 const days=D.time.map((day,j)=>{const v=D.visibility_min?.[j],g=D.wind_gusts_10m_max?.[j],w=D.weather_code?.[j],rn=D.precipitation_sum?.[j];
  return `<tr><td>${ltr(day.slice(8)+'/'+day.slice(5,7))}</td><td>${chip(colourState(v,null,rn>=0.1?1:0))}${w>=95?' ⛈️':''}</td><td${v==null?'':VC(v)}>${km(v)} km</td><td>${ltr(`${d3(D.wind_direction_10m_dominant?.[j])} ${r(D.wind_speed_10m_max?.[j])}G${r(g)} kt`)}</td><td>${ltr(`${r(D.temperature_2m_min?.[j])}–${r(D.temperature_2m_max?.[j])}°`)}</td><td>${rn??'–'}</td><td>${ltr((D.sunrise?.[j]?.slice(11)||'–')+' / '+(D.sunset?.[j]?.slice(11)||'–'))}</td></tr>`}).join('');
 const w=windowsOf(h,n);
 out.innerHTML=`<h3>${a?name(a):t.pin}</h3><p>${ltr(p.lat.toFixed(3)+', '+p.lon.toFixed(3))}</p><p><small>${t.lt(zone)}</small></p>
<h4>${t.now} ${ltr(c.time.slice(11))} ${chip(col)}</h4>${own}
<table>${row(t.wind,ltr(`${d3(c.wind_direction_10m)} / ${r(c.wind_speed_10m)} kt, ${t.gust} ${r(c.wind_gusts_10m)}`))}${row(t.vis,ltr(km(c.visibility)+' km'))}${row(t.temp,ltr(`${r(c.temperature_2m)}°C, ${t.dew} ${r(c.dew_point_2m)}°C`))}${row(t.rh,ltr(r(c.relative_humidity_2m)+'%'))}${row(t.cloud,ltr(r(c.cloud_cover)+'%')+(cbNow==null?'':`, ${t.base} ${ltr(cbNow+' ft')}`))}${row('QNH',ltr(r(c.pressure_msl)+' hPa'))}${row(t.frz,h.freezing_level_height?.[n]==null?'–':ltr(Math.round(h.freezing_level_height[n]*3.281/100)*100+' ft'))}${dust?row('Dust µg/m³',r(h.dust?.[n])):''}</table>
<p><small>${t.model}</small></p>${hz}${rwy}
<h4>${t.ten}</h4><div class="scroll"><table><tr><th>${t.day}</th><th></th><th>${t.min}</th><th>${t.max}</th><th>°C</th><th>${t.rain}</th><th>${t.sun}</th></tr>${days}</table></div>
${winTable(w,lang)}<h4>${t.up}</h4><table>${up}</table><p><a target="_blank" rel="noopener" href="https://www.windy.com/${p.lat.toFixed(3)}/${p.lon.toFixed(3)}?${p.lat.toFixed(3)},${p.lon.toFixed(3)},9">Windy</a></p>`}
async function show(lat,lon,id){
 const me=++seq,a=A.find(x=>x[0]==id)||A.find(x=>nm(lat,lon,x[3],x[4])<3),p={lat,lon,a};at=p;shown=null;sel.value=a?a[0]:'';
 if(map){mark?mark.setLatLng([lat,lon]).bringToFront():mark=L.circleMarker([lat,lon],{radius:10,color:'#fff',weight:3,fillColor:'#d50000',fillOpacity:1,interactive:false}).addTo(map);if(id)map.setView([lat,lon],8)}
 out.innerHTML=`<p>${TX[lang].load}</p>`;
 const ll=`latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&timezone=auto`,
  now='temperature_2m,relative_humidity_2m,dew_point_2m,cloud_cover,cloud_cover_low,precipitation,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility',
  get=async u=>{const x=await fetch(u);if(!x.ok)throw x.status;return x.json()};
 try{const [f,dust]=await Promise.all([get(`https://api.open-meteo.com/v1/forecast?${ll}&forecast_days=10&wind_speed_unit=kn&current=${now}&hourly=visibility,wind_gusts_10m,wind_speed_10m,wind_direction_10m,wind_speed_120m,wind_direction_120m,weather_code,precipitation,cloud_cover_low,temperature_2m,dew_point_2m,freezing_level_height,${P.flatMap(x=>[`wind_speed_${x[0]}hPa`,`wind_direction_${x[0]}hPa`])}&daily=weather_code,visibility_min,wind_gusts_10m_max,wind_speed_10m_max,wind_direction_10m_dominant,temperature_2m_max,temperature_2m_min,precipitation_sum,sunrise,sunset`),
   get(`https://air-quality-api.open-meteo.com/v1/air-quality?${ll}&hourly=dust&forecast_days=5`).catch(()=>null)]);
  if(me!=seq)return;shown={p,f,dust};draw()}
 catch(e){if(me==seq){console.warn(e);out.innerHTML=`<p>⚠ ${TX[lang].fail}</p>`}}}
$('placebtn').onclick=()=>{labels();box.showModal();
 if(!map&&typeof L!='undefined'){map=L.map(q('.map')).setView([27,30.8],5);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',{attribution:'© Esri'}).addTo(map);
  for(const a of A)L.circleMarker([a[3],a[4]],{radius:7,color:'#000',weight:1,fillOpacity:.9,fillColor:'#5aa9ff',bubblingMouseEvents:false}).on('click',()=>show(a[3],a[4],a[0])).bindTooltip(a[0]).addTo(map);
  map.on('click',e=>{const ll=e.latlng.wrap();show(ll.lat,ll.lng)})}
 map?.invalidateSize()};
sel.onchange=()=>{const a=A.find(x=>x[0]==sel.value);if(a)show(a[3],a[4],a[0])};
$('lang').addEventListener('click',()=>{labels();draw()});
labels();
})();
