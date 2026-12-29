// Visibility: official METAR/TAF at airports; elsewhere the lower of the weather model and the UK Met Office 10 km model.
const VIS=(()=>{
const AP=[['HECA',30.112,31.397],['HESX',30.108,30.896],['HECP',30.065,31.84],['HEBA',30.932,29.696],['HEAL',30.924,28.462],['HEMM',31.324,27.222],['HEGN',27.177,33.797],['HESH',27.977,34.395],['HEMA',25.556,34.592],['HELX',25.671,32.707],['HESN',23.964,32.82],['HEBL',22.376,31.612],['HEAT',27.047,31.012],['HESG',26.343,31.743],['HEPS',31.279,32.24],['HEAR',31.073,33.836],['HETR',28.209,33.646],['HETB',29.588,34.778],['HESC',28.685,34.063],['HESW',29.344,25.507],['HEDK',25.411,29.003],['HEKG',25.474,30.591],['HEOW',22.586,28.722]];
const airport=(a,o)=>AP.find(p=>Math.abs(p[1]-a)<.08&&Math.abs(p[2]-o)<.08)?.[0];
// day-hour(-minute) of a report as a time, taking the month that puts it nearest to now
const when=(d,h,m,now)=>{const n=new Date(now);return [-1,0,1].map(k=>Date.UTC(n.getUTCFullYear(),n.getUTCMonth()+k,d,h,m)).sort((a,b)=>Math.abs(a-now)-Math.abs(b-now))[0]};
const metres=t=>{const m=t.match(/(?:^| )(CAVOK|\d{4})(?= |$)/);return m?m[1]==='CAVOK'||m[1]==='9999'?10000:+m[1]:null};
const block=(text,kind,code)=>(text.match(new RegExp(`^${kind} (?:AMD |COR )?${code} \\d{6}Z.*(?:\\n[ \\t]+.*)*`,'m'))||[''])[0].replace(/\s+/g,' ').trim();
// forecast visibility at a moment: the prevailing value, or lower if a temporary group covers it
function taf(text,code,ms,now){
 const t=block(text,'TAF',code).replace(/PROB\d0 (TEMPO )?/g,'TEMPO '),v=t.match(/ (\d\d)(\d\d)\/(\d\d)(\d\d) /);
 if(!v||ms<when(+v[1],+v[2],0,now)||ms>=when(+v[3],+v[4],0,now))return null;
 let main=null,temp=null;
 for(const g of t.split(/ (?=BECMG |TEMPO |FM\d{6})/)){const s=metres(g),fm=g.match(/^FM(\d\d)(\d\d)(\d\d)/),p=g.match(/^(BECMG|TEMPO) (\d\d)(\d\d)\/(\d\d)(\d\d)/);
  if(fm){if(ms>=when(+fm[1],+fm[2],+fm[3],now)&&s!=null)main=s}
  else if(p){const a=when(+p[2],+p[3],0,now),b=when(+p[4],+p[5],0,now);if(s==null)continue;
   if(p[1]==='TEMPO'){if(ms>=a&&ms<b)temp=Math.min(temp??s,s)}else if(ms>=b)main=s;else if(ms>=a)main=Math.min(main??s,s)}
  else main=s}
 return main==null?temp:Math.min(main,temp??main)}
// the latest observation, with its time
function metar(text,code,now){const t=block(text,'METAR',code)||block(text,'SPECI',code),m=t.match(/ (\d\d)(\d\d)(\d\d)Z (.*)/);if(!m)return null;
 const v=metres(' '+m[4].split(/ (?:TEMPO|BECMG|RMK)/)[0]);return v==null?null:{at:when(+m[1],+m[2],+m[3],now),v}}
const low=(...a)=>{const v=a.filter(x=>x!=null);return v.length?Math.min(...v):null};
function best({code,text,model},ms,old,now){
 const o=code?metar(text,code,now):null,seen=o&&Math.abs(ms-o.at)<=45*6e4&&now-o.at<2*36e5?o.v:null,f=code?taf(text,code,ms,now):null;
 const v=f!=null?f:low(old,model?model('vis',ms):null);
 return seen!=null?low(seen,v):v==null?null:Math.round(v)}
// rewrite every visibility in a weather answer; at(i) gives the sources for the i-th point asked for
async function apply(data,points,at,now=Date.now()){
 const list=Array.isArray(data)?data:[data];
 await Promise.all(list.map(async(o,i)=>{const [lat,lon]=points[i],src=await at(lat,lon),off=(o.utc_offset_seconds||0)*1000,ms=t=>Date.parse(t+':00Z')-off,isVis=k=>/^visibility(?!_min)/.test(k);
  for(const k in o.hourly||{})if(isVis(k))o.hourly[k]=o.hourly[k].map((v,j)=>best(src,ms(o.hourly.time[j]),v,now));
  if(o.current&&'visibility' in o.current){const m=src.code&&metar(src.text,src.code,now);o.current.visibility=m&&now-m.at<2*36e5?m.v:best(src,now,o.current.visibility,now)}
  for(const k in o.daily||{})if(k.startsWith('visibility_min'))o.daily[k]=o.daily[k].map((v,j)=>{const day=ms(o.daily.time[j]+'T00:00'),
    vals=[...Array(24)].map((_,h)=>best(src,day+h*36e5,null,now)),n=low(...vals);
    // where the TAF covers the whole day it is the answer; otherwise keep whichever is lower
    return src.code&&vals.every((_,h)=>taf(src.text,src.code,day+h*36e5,now)!=null)?n:low(v,n)})}))}
return {AP,airport,taf,metar,apply}})();
if(typeof module!=='undefined')module.exports=VIS;
// Free weather service (Open-Meteo) limits requests. Reuse answers for 30 minutes; when refused, use the NOAA GFS backup, or a saved copy.
(()=>{
const real=window.fetch.bind(window),FRESH=30*60e3,STALE=3*3600e3;let bar;
const say=t=>{if(!bar){bar=document.createElement('div');bar.style.cssText='position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:#ffd34d;color:#000;border-radius:8px;padding:8px;text-align:center;font-size:14px';document.body.append(bar)}bar.textContent=t?t+'  ✕':'';bar.hidden=!t;bar.onclick=()=>bar.hidden=true;clearTimeout(bar.t);bar.t=setTimeout(()=>bar.hidden=true,12000)};
// Backup: our own copy of NOAA GFS (public domain), refreshed every 6 hours, answered in the same shape as Open-Meteo
const quick=(u,o)=>real(u,{...o,signal:AbortSignal.timeout(20000)});
const WX='https://raw.githubusercontent.com/Haithamwolf/egypt-aviation-weather/wx/',SOURCES={gfs:{dir:''},ecmwf:{dir:'ecmwf/'},ukmo:{dir:'../vis/'}};
const index=async S=>{if(!S.idx||Date.now()-S.at>6e5){const r=await quick(WX+S.dir+'index.json',{cache:'no-cache'});if(!r.ok)throw r.status;const j=await r.json();if(!S.idx||S.idx.run!==j.run)S.tiles={};S.idx=j;S.at=Date.now()}return S.idx};
const tile=(S,la,lo)=>S.tiles[la+'_'+lo]??=quick(`${WX}${S.dir}t_${la}_${lo}.bin.gz?${S.idx.run}`).then(r=>{if(!r.ok)throw r.status;return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}).then(b=>new Int16Array(b)).catch(e=>{delete S.tiles[la+'_'+lo];throw e});
async function point(S,lat,lon){const I=S.idx;if(lat<I.s||lat>I.n||lon<I.w||lon>I.e)throw Error('outside');
 const la=Math.min(I.n-I.tile,I.s+Math.floor((lat-I.s)/I.tile)*I.tile),lo=Math.min(I.e-I.tile,I.w+Math.floor((lon-I.w)/I.tile)*I.tile),a=await tile(S,la,lo),
  side=I.tile/I.d+1,fy=(lat-la)/I.d,fx=(lon-lo)/I.d,y=Math.min(side-2,Math.floor(fy)),x=Math.min(side-2,Math.floor(fx)),
  corners=[[y,x,(1-fy+y)*(1-fx+x)],[y,x+1,(1-fy+y)*(fx-x)],[y+1,x,(fy-y)*(1-fx+x)],[y+1,x+1,(fy-y)*(fx-x)]],
  num=Object.fromEntries(I.vars.map(([n,f],i)=>[n,[i,f]]));
 const at=(v,t)=>{let sum=0,w=0;for(const [j,k,q] of corners){const z=a[(v*I.hours.length+t)*side*side+j*side+k];if(z!==-32768){sum+=z*(q+1e-6);w+=q+1e-6}}return w?sum/w:null};
 // value of a stored field at a moment, straight line between forecast steps
 return (name,ms)=>{if(!num[name])return null;const [v,f]=num[name],h=(ms-Date.parse(I.run))/36e5,H=I.hours;if(h<0||h>H[H.length-1])return null;
  let t=0;while(t<H.length-2&&H[t+1]<h)t++;const p=at(v,t),q=at(v,t+1),k=(h-H[t])/(H[t+1]-H[t]);return p==null?q==null?null:q/f:q==null?p/f:(p+(q-p)*k)/f}}
const KT=1.94384,round=(v,d=1)=>v==null?null:Math.round(v*10**d)/10**d;
function reading(get,name,ms){
 const wind=(u,v,dir)=>{const a=get(u,ms),b=get(v,ms);return a==null||b==null?null:dir?Math.round((Math.atan2(-a,-b)*180/Math.PI+360)%360):round(Math.hypot(a,b)*KT)};
 let m;
 if(m=name.match(/^(wind_speed|wind_direction)_(\d+)(m|hPa)$/)){const d=m[1]==='wind_direction';return m[3]==='hPa'?wind('u'+m[2],'v'+m[2],d)??(m[2]==='1000'?wind('u100','v100',d)??wind('u10','v10',d):null):m[2]==='10'?wind('u10','v10',d):wind('u100','v100',d)}
 if(m=name.match(/^temperature_(\d+)hPa$/)){const v=get('t'+m[1],ms);if(v!=null||m[1]!=='1000')return round(v);const s=get('t2',ms);return s==null?null:round(s-.7)}
 if(m=name.match(/^cloud_cover_(\d+)hPa$/))return round(get('cc'+m[1],ms),0);
 const t=get('t2',ms),td=get('td2',ms),rate=get('rain',ms),rain=rate==null?null:rate*3600;
 switch(name){
  case 'temperature_2m':return round(t);case 'dew_point_2m':return round(td);
  case 'relative_humidity_2m':return t==null||td==null?null:Math.round(100*Math.exp(17.62*td/(243.12+td)-17.62*t/(243.12+t)));
  case 'wind_gusts_10m':{const g=get('gust',ms);return g==null?null:round(g*KT)}
  // GFS shows 24 km whenever it sees nothing: it misses haze and local fog, so only a restriction is worth reporting
  case 'visibility':{const v=get('vis',ms);// past the Met Office model's 7 days GFS is all there is, shown as outlook only
   return v==null||v>=10000&&ms<Date.now()+6*864e5?null:Math.round(v)}case 'pressure_msl':{const p=get('msl',ms);return p==null?null:round(p/100)}case 'precipitation':return round(rain,2);
  case 'cloud_cover':return round(get('tcc',ms),0);case 'cloud_cover_low':return round(get('lcc',ms),0);case 'cloud_cover_mid':return round(get('mcc',ms),0);case 'cloud_cover_high':return round(get('hcc',ms),0);
  case 'freezing_level_height':return round(get('frz',ms),0);
  case 'weather_code':{const r=rain,c=get('tcc',ms),v=get('vis',ms);if(r==null||c==null)return null;
   return get('cape',ms)>=800&&r>=.5?95:r>=4?65:r>=.1?61:v!=null&&v<1000&&t-td<2?45:c>=85?3:c>=50?2:c>=20?1:0}
  default:return null}}
const offset=(tz,ms)=>{if(!tz||/^(gmt|utc)$/i.test(tz))return 0;const p=new Intl.DateTimeFormat('en-US',{timeZone:tz,timeZoneName:'shortOffset'}).formatToParts(ms).find(x=>x.type==='timeZoneName').value.match(/([+-]\d+)/);return p?+p[1]*36e5:0};
// Last resort: MET Norway (CC BY 4.0), worldwide surface forecast. No visibility and no upper winds, so those stay empty.
async function metno(lat,lon){
 const r=await quick(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}`);if(!r.ok)throw r.status;
 const list=(await r.json()).properties.timeseries.map(x=>({ms:Date.parse(x.time),d:x.data}));
 return (name,ms)=>{const e=list.reduce((a,b)=>Math.abs(b.ms-ms)<Math.abs(a.ms-ms)?b:a);if(Math.abs(e.ms-ms)>3*36e5)return null;
  const d=e.d.instant.details,dir=d.wind_from_direction*Math.PI/180,next=e.d.next_1_hours?.details?.precipitation_amount,six=e.d.next_6_hours?.details?.precipitation_amount;
  const v={t2:d.air_temperature,td2:d.dew_point_temperature,u10:-d.wind_speed*Math.sin(dir),v10:-d.wind_speed*Math.cos(dir),gust:d.wind_speed_of_gust,msl:d.air_pressure_at_sea_level*100,
   rain:next!=null?next/3600:six!=null?six/21600:null,tcc:d.cloud_area_fraction,lcc:d.cloud_area_fraction_low,mcc:d.cloud_area_fraction_medium,hcc:d.cloud_area_fraction_high}[name];
  return Number.isFinite(v)?v:null}}
async function backup(url){
 const U=new URL(url),q=U.searchParams,list=k=>(q.get(k)||'').split(',').filter(Boolean),lats=list('latitude').map(Number),lons=list('longitude').map(Number),many=o=>lats.length>1?o:o[0];
 if(U.pathname==='/v1/elevation')return {run:'terrain',data:{elevation:await heights(lats,lons)}};
 if(U.pathname!=='/v1/forecast')return null;
 const main=await index(SOURCES.gfs).catch(()=>null);let norway=false;
 const second=await index(SOURCES.ecmwf).catch(()=>null);
 const tz=q.get('timezone'),off=offset(tz,Date.now()),local=ms=>new Date(ms+off).toISOString().slice(0,16),utc=s=>Date.parse(s+':00Z')-off,
  day0=Date.parse(local(Date.now()).slice(0,10)+'T00:00Z'),now=Math.floor(Date.now()/36e5)*36e5;
 let first=day0-off,hours=24*(+q.get('forecast_days')||7);
 if(q.get('forecast_hours')){first=now;hours=+q.get('forecast_hours')}
 if(q.get('start_date')){first=utc(q.get('start_date')+'T00:00');hours=(utc(q.get('end_date')+'T00:00')-first)/36e5+24}
 if(q.get('start_hour')){first=utc(q.get('start_hour'));hours=(utc(q.get('end_hour'))-first)/36e5+1}
 const times=[...Array(Math.max(1,Math.min(384,Math.round(hours))))].map((_,i)=>first+i*36e5),models=list('models'),
  // only GFS and ECMWF have data here: other requested models come back empty so they are never counted as agreeing
  keys=name=>models.length?models.map(m=>[name+'_'+m,m.startsWith('gfs')?'gfs':m.startsWith('ecmwf')&&second?'ecmwf':null]):[[name,'gfs']];
 const data=await Promise.all(lats.map(async(lat,i)=>{const get={gfs:await (main?point(SOURCES.gfs,lat,lons[i]):Promise.reject(Error('no GFS'))).catch(async e=>{
    // never stand in for GFS when models are being compared, and do not ask for long lists of points
    if(models.length||lats.length>25)throw e;norway=true;return metno(lat,lons[i])})};
   if(second&&models.some(m=>m.startsWith('ecmwf')))get.ecmwf=await point(SOURCES.ecmwf,lat,lons[i]).catch(()=>null);const o={latitude:lat,longitude:lons[i],utc_offset_seconds:off/1000,elevation:0},
  series=(n,ts,src='gfs')=>ts.map(ms=>reading(get[src],n,ms));
  if(q.get('hourly')){o.hourly={time:times.map(local)};for(const n of list('hourly'))for(const [k,src] of keys(n))o.hourly[k]=get[src]?series(n,times,src):times.map(()=>null)}
  if(q.get('current')){o.current={time:local(now)};for(const n of list('current'))o.current[n]=reading(get.gfs,n,Date.now())}
  if(q.get('daily')){const days=[...new Set(times.map(t=>local(t).slice(0,10)))];o.daily={time:days};
   const per=(n,f,src)=>days.map(d=>{const v=series(n,times.filter(t=>local(t).startsWith(d)),src).filter(x=>x!=null);return v.length?f(v):null}),
    max=v=>Math.max(...v),min=v=>Math.min(...v),sum=v=>round(v.reduce((a,b)=>a+b,0),1),dir=v=>Math.round((Math.atan2(v.reduce((a,d)=>a+Math.sin(d*Math.PI/180),0),v.reduce((a,d)=>a+Math.cos(d*Math.PI/180),0))*180/Math.PI+360)%360),
    D={visibility_min:['visibility',min],wind_gusts_10m_max:['wind_gusts_10m',max],wind_speed_10m_max:['wind_speed_10m',max],wind_direction_10m_dominant:['wind_direction_10m',dir],weather_code:['weather_code',max],temperature_2m_max:['temperature_2m',max],temperature_2m_min:['temperature_2m',min],precipitation_sum:['precipitation',sum]};
   for(const n of list('daily'))for(const [k,src] of keys(n))o.daily[k]=get[src]&&D[n]?per(...D[n],src):days.map(()=>null)}
  return o}));
 return {norway,run:main?main.run.slice(5,16).replace('T',' ')+'Z':'',data:many(data)}}
// ground height from the open terrain tiles when the elevation service is full
async function heights(lats,lons){const Z=9,cache={};
 return Promise.all(lats.map(async(a,i)=>{const x=(lons[i]+180)/360*2**Z,y=(1-Math.asinh(Math.tan(a*Math.PI/180))/Math.PI)/2*2**Z,k=Math.floor(x)+'/'+Math.floor(y);
  const d=await (cache[k]??=real(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${k}.png`).then(r=>r.blob()).then(createImageBitmap).then(img=>{const g=new OffscreenCanvas(256,256).getContext('2d');g.drawImage(img,0,0);return g.getImageData(0,0,256,256).data}));
  const p=(Math.floor(y%1*256)*256+Math.floor(x%1*256))*4;return Math.round(d[p]*256+d[p+1]+d[p+2]/256-32768)}))}
const weather=async(u,o)=>{
 const url=String(u.url||u);if(!/\/\/(api|air-quality-api)\.open-meteo\.com\//.test(url))return real(u,o);
 const ttl=url.includes('/v1/elevation')?30*24*3600e3:FRESH,box=await window.caches?.open('om').catch(()=>null),
  old=await box?.match(url),age=old?Date.now()-old.headers.get('x-at'):Infinity;
 if(age<ttl)return old;
 let r;
 try{r=await real(u,o)}catch{}
 // no answer, full or broken: backup (tried twice), then a saved copy, then one fresh try of the main service
 if(!r||r.status===429||r.status>=500){
  const alt=await backup(url).catch(()=>backup(url)).catch(()=>null);
  if(alt){if(alt.norway)say('Main and NOAA backup are not available here: using MET Norway (CC BY 4.0). No visibility or upper winds from this source, check METAR and TAF. / لا توجد بيانات رؤية أو رياح علوية من هذا المصدر، راجع METAR وTAF');else if(alt.run!=='terrain')say(`Main weather service is ${r?.status===429?'full':'not answering'} for now: using the backup source, NOAA GFS model run ${alt.run} (ECMWF open data, CC BY 4.0, for comparison). Always confirm with METAR and TAF. / تأكد دائمًا من METAR وTAF`);return new Response(JSON.stringify(alt.data),{headers:{'content-type':'application/json'}})}
  if(age<STALE){const t=new Date(+old.headers.get('x-at')).toTimeString().slice(0,5);say(`Weather service busy: showing data saved at ${t}. / تعرض بيانات محفوظة الساعة ${t}`);return old}
  if(!r)r=await real(u,o?.signal?{...o,signal:AbortSignal.timeout(20000)}:o);
  if(r.status===429)say('The free weather service is full and the backup does not cover this request. / الخدمة ممتلئة والمصدر الاحتياطي لا يغطي هذا الطلب')}
 if(r.ok&&box)box.put(url,new Response(await r.clone().blob(),{headers:{'content-type':'application/json','x-at':Date.now()}})).catch(()=>{});
 return r};
// whatever source answered, rewrite its visibility with the official reports and the Met Office model
let reports=null,reportsAt=0,noted=false;
const officialText=()=>{if(!reports||Date.now()-reportsAt>6e5){reportsAt=Date.now();reports=real('metar.txt',{cache:'no-store'}).then(r=>r.ok?r.text():'').catch(()=>'')}return reports};
window.fetch=async(u,o)=>{
 const r=await weather(u,o),url=String(u.url||u);
 if(!r.ok||!/\/\/api\.open-meteo\.com\/v1\/forecast/.test(url)||!url.includes('visibility'))return r;
 try{const q=new URL(url).searchParams,lats=q.get('latitude').split(',').map(Number),lons=q.get('longitude').split(',').map(Number),
  data=await r.clone().json(),text=await officialText(),uk=await index(SOURCES.ukmo).catch(()=>null);
  await VIS.apply(data,lats.map((a,i)=>[a,lons[i]]),async(a,b)=>{const g=uk&&await point(SOURCES.ukmo,a,b).catch(()=>null);return {code:VIS.airport(a,b),text,model:g}});
  if(!noted&&document.body){noted=true;const d=document.createElement('p');d.style.cssText='font-size:12px;opacity:.8;text-align:center';d.textContent='Visibility: official METAR/TAF at airports; elsewhere the lower of the weather model and the UK Met Office model (Crown copyright, CC BY-SA). / الرؤية: التقارير الرسمية في المطارات، وفي غيرها أقل قيمة بين النموذج ونموذج الأرصاد البريطانية';document.body.append(d)}
  return new Response(JSON.stringify(data),{headers:{'content-type':'application/json'}})}
 catch{return r}};
})();
