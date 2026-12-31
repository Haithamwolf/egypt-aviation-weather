// Home page: weather for a chosen airport or a pin anywhere, with 10 days. Uses the same helpers and data as the airport cards.
// Official METAR/TAF only for the listed civil airports; a pin elsewhere shows the model and names the nearest reporting airport.
(()=>{
const box=$('place');if(!box)return;
box.innerHTML=`<form method="dialog"><button></button></form><h3></h3><p class="hint"></p><form class="code" style="display:flex;gap:6px;position:static"><input maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" dir="ltr" style="flex:1;min-width:0;padding:10px;font-size:16px;text-transform:uppercase"><button></button></form><select aria-label="airport" style="width:100%;padding:10px;font-size:16px;margin-top:6px"></select><div class="map" style="height:250px;border-radius:8px;margin:8px 0;direction:ltr"></div><div class="out" aria-live="polite"></div>`;
const q=s=>box.querySelector(s),sel=q('select'),out=q('.out'),inp=q('input');
const TX={en:{x:'✕ Close',h:'Weather for any place',hint:'Type any airport code (4 letters, worldwide), pick an Egyptian airport, or tap anywhere on the map.',pick:'Egyptian airports…',code:'4-letter code, e.g. EGLL',go:'Show',unknown:'Code not in our civil airport list. Tap its place on the map instead.',sat:'🛰 Satellite',str:'🗺 Map',pin:'Pinned point',load:'Loading…',fail:'Weather unavailable, try again.',now:'Now',model:'model, not an observation',wind:'Wind',gust:'gust',vis:'Visibility',temp:'Temperature',dew:'dew point',rh:'Humidity',cloud:'Cloud cover',base:'estimated base',none:'none',noff:'No official report at this exact point. The figures below are from forecast models.',near:'Nearest airport',stale:'No current official report for this airport.',up:'Upper winds, maximum next 24 h (degrees true / kt)',frz:'Freezing level',ten:'10-day forecast',hrs:'Hour by hour: next 24 h (model)',press:'Press a day to see it hour by hour.',day:'Day',min:'Lowest vis',max:'Max wind',rain:'Rain mm',sun:'Sunrise / sunset',lt:o=>`All times are local at the place (${o}). Reports and TAF are in Zulu (Z).`},
ar:{x:'✕ إغلاق',h:'طقس أي مكان',hint:'اكتب رمز أي مطار في العالم (4 حروف)، أو اختر مطارًا مصريًا، أو اضغط على أي مكان في الخريطة.',pick:'المطارات المصرية…',code:'رمز من 4 حروف، مثل EGLL',go:'عرض',unknown:'الرمز غير موجود في قائمة المطارات المدنية. اضغط على مكانه في الخريطة.',sat:'🛰 قمر صناعي',str:'🗺 خريطة',pin:'النقطة المحددة',load:'جارٍ التحميل…',fail:'تعذّر جلب الطقس، حاول مرة أخرى.',now:'الآن',model:'من النموذج وليس رصدًا',wind:'الرياح',gust:'هبات',vis:'الرؤية',temp:'الحرارة',dew:'نقطة الندى',rh:'الرطوبة',cloud:'تغطية السحب',base:'قاعدة تقديرية',none:'لا يوجد',noff:'لا يوجد تقرير رسمي لهذه النقطة نفسها. الأرقام التالية من نماذج التنبؤ.',near:'أقرب مطار',stale:'لا يوجد تقرير رسمي حالي لهذا المطار.',up:'رياح طبقات الجو العليا، أقصى قيمة خلال ٢٤ ساعة (درجة حقيقية / عقدة)',frz:'مستوى التجمد',ten:'توقعات 10 أيام',hrs:'ساعة بساعة: خلال ٢٤ ساعة (من النموذج)',press:'اضغط على اليوم لرؤيته ساعة بساعة.',day:'اليوم',min:'أقل رؤية',max:'أقصى رياح',rain:'المطر مم',sun:'الشروق / الغروب',lt:o=>`كل الأوقات بالتوقيت المحلي للمكان (${o}). التقارير والتاف بتوقيت زولو (Z).`}};
let map,mark,seq=0,shown=null,DB=null,MORE=null,layers;
const load=u=>fetch(u).then(r=>{if(!r.ok)throw r.status;return r.json()});
const db=async()=>DB||(DB=await load('fldata.json'));
// [name, city, country, lat, lon] for any civil airport; the second file is only fetched for the less common codes
async function find(id){const e=A.find(a=>a[0]==id);if(e)return{id,lat:e[3],lon:e[4],eg:e};
 let v=(await db()).ap[id];if(!v){MORE=MORE||await load('icao.json');v=MORE[id]}
 return v?{id,lat:v[3],lon:v[4],nm:v}:null}
// statute miles and metres per second read as metres and knots, so the colour and limits work worldwide
const norm=t=>t.replace(/(^|\s)(?:[MP])?(?:(\d) )?(\d+)(?:\/(\d+))?SM(?=\s|$)/g,(m,s,w,n,d)=>s+String(Math.min(9999,Math.round(((+w||0)+(d?n/d:+n))*1609))).padStart(4,'0'))
 .replace(/(\d{3}|VRB)(\d{2})(?:G(\d{2}))?MPS/g,(m,d,v,g)=>d+String(Math.round(v*1.944)).padStart(2,'0')+(g?'G'+Math.round(g*1.944):'')+'KT');
const age=t=>{const k=t.match(/ (\d\d)(\d\d)(\d\d)Z/);if(!k)return 1e9;const d=new Date();d.setUTCDate(+k[1]);d.setUTCHours(+k[2],+k[3],0,0);if(d-Date.now()>864e5)d.setUTCMonth(d.getUTCMonth()-1);return(Date.now()-d)/36e5};
// newest current METAR and TAF from whichever source answers
async function reports(id){const get=u=>fetch(u,{cache:'no-store',signal:AbortSignal.timeout(20000)}).then(r=>r.ok?r.text():'').catch(()=>'');
 const [t,m,v]=await Promise.all([get(`https://api.met.no/weatherapi/tafmetar/1.0/taf?icao=${id}`),get(`https://api.met.no/weatherapi/tafmetar/1.0/metar?icao=${id}`),get(`https://metar.vatsim.net/${id}`)]);
 const lines=s=>s.replace(/\n[ \t]+/g,' ').split('\n').map(l=>l.replace(/^(?:METAR|SPECI|TAF)(?: AMD| COR)? /,'').replace(/=\s*$/,'').trim()).filter(l=>l.startsWith(id+' '));
 const ours=O[id]?.t||'',own=(taf)=>ours.replace(/\n[ \t]+/g,' ').split('\n').filter(l=>/^TAF/.test(l)==taf).join('\n');
 const best=(l,max)=>l.filter(x=>age(x)<max&&age(x)>-1).sort((a,b)=>age(a)-age(b))[0]||'';
 const metar=best([...lines(m),...lines(v),...lines(own(false))],3),taf=best([...lines(t),...lines(own(true))],30);
 return {id,metar:metar&&'METAR '+metar,taf:taf&&'TAF '+taf}}
const r=v=>v==null?'–':Math.round(v),km=v=>v==null?'–':v>=9999?'10+':Math.round(v/100)/10,d3=v=>v==null?'–':String(Math.round(v)).padStart(3,'0')+'°';
const nm=(a,b,c,d)=>{const R=Math.PI/180,x=Math.sin((c-a)*R/2)**2+Math.cos(a*R)*Math.cos(c*R)*Math.sin((d-b)*R/2)**2;return 6881*Math.asin(Math.sqrt(x))};
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
const name=a=>`${a[lang=='ar'?2:1]} (${a[0]})`;
const title=p=>p.eg?name(p.eg):esc([p.nm[0],p.nm[1],p.nm[2]].filter(Boolean).join(', '))+` (${p.id})`;
function labels(){const t=TX[lang],v=sel.value;box.dir=lang=='ar'?'rtl':'ltr';q('button').textContent=t.x;inp.placeholder=t.code;inp.setAttribute('aria-label',t.code);q('.code button').textContent=t.go;
 if(map){layers?.remove();layers=L.control.layers({[t.sat]:map.sat,[t.str]:map.str},null,{collapsed:false}).addTo(map)}q('h3').textContent=t.h;q('.hint').textContent=t.hint;
 sel.replaceChildren(new Option(t.pick,''),...A.map(a=>new Option(name(a),a[0])));sel.value=v;
 $('placebtn').innerHTML=lang=='ar'?'📍 طقس أي مكان<br>Weather':'📍 Weather<br>طقس أي مكان'}
function draw(){if(!shown)return;const t=TX[lang],{p,f,dust,rep}=shown,c=f.current,h=f.hourly,D=f.daily,ap=p.id,here=rep&&rep.id==ap;
 if(dust&&!h.dust){const m=new Map(dust.hourly.time.map((x,k)=>[x,dust.hourly.dust[k]]));h.dust=h.time.map(x=>m.get(x))}
 const n=Math.max(h.time.findIndex(x=>x>=c.time),0),s=k=>(h[k]||[]).slice(n,n+24),vals=k=>s(k).filter(x=>x!=null),top=k=>vals(k).length?Math.max(...vals(k)):null;
 const obs=here&&rep.metar||null,taf=here&&rep.taf||'';
 const cbNow=c.cloud_cover_low>=25&&c.temperature_2m!=null&&c.dew_point_2m!=null?Math.max(0,Math.round((c.temperature_2m-c.dew_point_2m)*4)*100):null;
 const col=(obs&&obsColour(norm(obs)))||colourState(c.visibility,cbNow,c.precipitation>=0.1?1:0),off=obs||taf?official(norm(obs+'\n'+taf)):null;
 const low=vals('visibility').length?Math.min(...vals('visibility')):null,vis=[low,off?.vis].filter(x=>x!=null),code=s('weather_code');
 const hz=hazards({v:vis.length?Math.min(...vis):null,g:Math.max(top('wind_gusts_10m')||0,off?.wind||0),ts:code.some(x=>x>=95)||!!off?.ts,fog:code.some(x=>x==45||x==48)||!!off?.fog,du:top('dust'),rain:vals('precipitation').reduce((x,y)=>x+y,0),cb:cbEst(s('cloud_cover_low'),s('temperature_2m'),s('dew_point_2m')),tx:top('temperature_2m')},lang);
 const off_=f.utc_offset_seconds/3600,zone=`UTC${off_<0?'':'+'}${off_}`;
 const row=(k,v)=>`<tr><th>${k}</th><td>${v}</td></tr>`,ltr=v=>`<span dir="ltr">${v}</span>`;
 const flt=p.eg?undefined:{tz:'UTC'},show_=r=>(window.wxViz?wxViz(r.metar,r.taf,lang=='ar',undefined,flt):'')+`<pre dir="ltr" style="white-space:pre-wrap">${esc([r.metar,r.taf].filter(Boolean).join('\n'))}</pre>`;
 const has=rep&&(rep.metar||rep.taf);
 const own=ap?(has?show_(rep):`<p>⚠ ${t.stale}</p>`)
  :`<p>⚠ ${t.noff}</p>`+(has?`<p>${t.near}: <b>${title(rep.place)}</b>, ${ltr(Math.round(rep.dist)+' NM')}</p>${show_(rep)}`:'');
 const rwy=ap?rwyBox(ap,[[t.now,windOf(obs)||[c.wind_direction_10m,c.wind_speed_10m,c.wind_gusts_10m]],['TAF',windOf(taf)]],lang):'';
 const up=P.map(([hp,fl])=>{const v=h[`wind_speed_${hp}hPa`];let j=-1;for(let k=n;k<n+24;k++)if(v?.[k]!=null&&(j<0||v[k]>v[j]))j=k;return row(ltr(fl),j<0?'–':ltr(`${d3(h[`wind_direction_${hp}hPa`][j])} / ${r(v[j])} kt`))}).join('');
 const days=D.time.map((day,j)=>{const v=D.visibility_min?.[j],g=D.wind_gusts_10m_max?.[j],w=D.weather_code?.[j],rn=D.precipitation_sum?.[j];
  return `<tr data-day="${day}" style="cursor:pointer"><td><button type="button">${ltr(day.slice(8)+'/'+day.slice(5,7))}</button></td><td>${chip(colourState(v,null,rn>=0.1?1:0))}${w>=95?' ⛈️':''}</td><td${v==null?'':VC(v)}>${km(v)} km</td><td>${ltr(`${d3(D.wind_direction_10m_dominant?.[j])} ${r(D.wind_speed_10m_max?.[j])}G${r(g)} kt`)}</td><td>${ltr(`${r(D.temperature_2m_min?.[j])}–${r(D.temperature_2m_max?.[j])}°`)}</td><td>${rn??'–'}</td><td>${ltr((D.sunrise?.[j]?.slice(11)||'–')+' / '+(D.sunset?.[j]?.slice(11)||'–'))}</td></tr>`}).join('');
 const w=windowsOf(h,n);
 out.innerHTML=`<h3>${ap?title(p):t.pin}</h3><p>${ltr(p.lat.toFixed(3)+', '+p.lon.toFixed(3))}</p><p><small>${t.lt(zone)}</small></p>
<h4>${t.now} ${ltr(c.time.slice(11))} ${chip(col)}</h4>${own}
<table>${row(t.wind,ltr(`${d3(c.wind_direction_10m)} / ${r(c.wind_speed_10m)} kt, ${t.gust} ${r(c.wind_gusts_10m)}`))}${row(t.vis,ltr(km(c.visibility)+' km'))}${row(t.temp,ltr(`${r(c.temperature_2m)}°C, ${t.dew} ${r(c.dew_point_2m)}°C`))}${row(t.rh,ltr(r(c.relative_humidity_2m)+'%'))}${row(t.cloud,ltr(r(c.cloud_cover)+'%')+(cbNow==null?'':`, ${t.base} ${ltr(cbNow+' ft')}`))}${row('QNH',ltr(r(c.pressure_msl)+' hPa'))}${row(t.frz,h.freezing_level_height?.[n]==null?'–':ltr(Math.round(h.freezing_level_height[n]*3.281/100)*100+' ft'))}${dust?row('Dust µg/m³',r(h.dust?.[n])):''}</table>
<p><small>${t.model}</small></p>${hz}${rwy}
<h4>${t.hrs}</h4>${hourTable(h,n,24,lang)}<h4>${t.ten}</h4><p><small>${t.press}</small></p><div class="scroll"><table><tr><th>${t.day}</th><th></th><th>${t.min}</th><th>${t.max}</th><th>°C</th><th>${t.rain}</th><th>${t.sun}</th></tr>${days}</table></div>
<div class="dayh"></div>${winTable(w,lang)}<h4>${t.up}</h4><table>${up}</table><p><a target="_blank" rel="noopener" href="https://www.windy.com/${p.lat.toFixed(3)}/${p.lon.toFixed(3)}?${p.lat.toFixed(3)},${p.lon.toFixed(3)},9">Windy</a></p>`}
// nearest airport with a runway list, within max NM
const near=(d,lat,lon,max)=>{let best=null;for(const [id,v] of Object.entries(d.ap)){if(Math.abs(v[3]-lat)>2)continue;const x=nm(lat,lon,v[3],v[4]);if(x<max&&(!best||x<best.dist))best={id,dist:x,place:{id,nm:v,eg:A.find(a=>a[0]==id)}}}return best};
function put(lat,lon,zoom){if(!map)return;mark?mark.setLatLng([lat,lon]).bringToFront():mark=L.circleMarker([lat,lon],{radius:10,color:'#fff',weight:3,fillColor:'#d50000',fillOpacity:1,interactive:false}).addTo(map);if(zoom)map.setView([lat,lon],10)}
async function show(lat,lon,id){
 const me=++seq;shown=null;put(lat,lon,id);
 out.innerHTML=`<p>${TX[lang].load}</p>`;
 const d=await db().catch(()=>null);if(me!=seq)return;
 let p=id?await find(id):{lat,lon};
 if(!id&&d){const x=near(d,lat,lon,3);if(x)p={lat,lon,id:x.id,nm:x.place.nm,eg:x.place.eg}}
 sel.value=p.eg?p.id:'';inp.value=p.id||'';
 if(d?.rw[p.id]&&!RW[p.id])RW[p.id]=d.rw[p.id];
 const ll=`latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&timezone=auto`,
  now='temperature_2m,relative_humidity_2m,dew_point_2m,cloud_cover,cloud_cover_low,precipitation,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility',
  get=async u=>{const x=await fetch(u);if(!x.ok)throw x.status;return x.json()};
 try{let nearBy=p.id?{id:p.id}:d&&near(d,lat,lon,100);
  const [f,dust,rp]=await Promise.all([get(`https://api.open-meteo.com/v1/forecast?${ll}&forecast_days=10&wind_speed_unit=kn&current=${now}&hourly=visibility,wind_gusts_10m,wind_speed_10m,wind_direction_10m,wind_speed_120m,wind_direction_120m,weather_code,precipitation,cloud_cover_low,temperature_2m,dew_point_2m,freezing_level_height,${P.flatMap(x=>[`wind_speed_${x[0]}hPa`,`wind_direction_${x[0]}hPa`])}&daily=weather_code,visibility_min,wind_gusts_10m_max,wind_speed_10m_max,wind_direction_10m_dominant,temperature_2m_max,temperature_2m_min,precipitation_sum,sunrise,sunset`),
   get(`https://air-quality-api.open-meteo.com/v1/air-quality?${ll}&hourly=dust&forecast_days=5`).catch(()=>null),nearBy?reports(nearBy.id):null]);
  if(me!=seq)return;shown={p,f,dust,rep:rp&&{...nearBy,...rp}};draw()}
 catch(e){if(me==seq){console.warn(e);out.innerHTML=`<p>⚠ ${TX[lang].fail}</p>`}}}
$('placebtn').onclick=()=>{labels();box.showModal();
 if(!map&&typeof L!='undefined'){map=L.map(q('.map')).setView([27,30.8],5);
  const tile=(k,c)=>L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/${k}/MapServer/tile/{z}/{y}/{x}`,{attribution:c,maxZoom:18});
  map.str=tile('World_Street_Map','© Esri').addTo(map);map.sat=tile('World_Imagery','Imagery © Esri, Maxar, Earthstar Geographics');labels();
  for(const a of A)L.circleMarker([a[3],a[4]],{radius:7,color:'#000',weight:1,fillOpacity:.9,fillColor:'#5aa9ff',bubblingMouseEvents:false}).on('click',()=>show(a[3],a[4],a[0])).bindTooltip(a[0]).addTo(map);
  map.on('click',e=>{const ll=e.latlng.wrap();show(ll.lat,ll.lng)})}
 map?.invalidateSize()};
out.onclick=e=>{const d=e.target.closest('tr[data-day]')?.dataset.day;if(!d||!shown)return;const h=shown.f.hourly,o=out.querySelector('.dayh');
 o.innerHTML=`<h4 dir="ltr">${d}</h4>`+hourTable(h,h.time.findIndex(x=>x.startsWith(d)),24,lang);o.scrollIntoView({block:'nearest'})};
sel.onchange=()=>{const a=A.find(x=>x[0]==sel.value);if(a)show(a[3],a[4],a[0])};
q('.code').onsubmit=async e=>{e.preventDefault();const id=inp.value.trim().toUpperCase().replace(/^HEBA$/,'HEAX');inp.blur();
 const p=/^[A-Z]{4}$/.test(id)&&await find(id).catch(()=>null);
 if(p)return show(p.lat,p.lon,p.id);
 seq++;shown=null;out.innerHTML=`<p>⚠ ${TX[lang].unknown}</p>`};
$('lang').addEventListener('click',()=>{labels();draw()});
labels();
})();
