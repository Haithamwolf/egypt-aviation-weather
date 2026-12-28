// My profile: aircraft, home base and routine flights, with a day-by-day outlook. Kept on this device only.
// ponytail: no account or password - a static site has no server to check one. Add a server only if profiles must move between devices.
const PF_DAYS=16; // as far as the models go
// the dates of from..to that have a forecast, counted from today (all YYYY-MM-DD, UTC)
function pfDates(from,to,today){const out=[],end=Date.parse(today)+(PF_DAYS-1)*864e5;
 for(let d=Math.max(Date.parse(from),Date.parse(today));d<=Math.min(Date.parse(to),end);d+=864e5)out.push(new Date(d).toISOString().slice(0,10));return out}
// one wind from the models that answered: the vector average, and how far apart their speeds are
function pfWind(list){const v=list.filter(w=>w[0]!=null&&w[1]!=null);if(!v.length)return null;
 const u=v.reduce((a,[s,d])=>a+s*Math.sin(d*Math.PI/180),0)/v.length,n=v.reduce((a,[s,d])=>a+s*Math.cos(d*Math.PI/180),0)/v.length;
 return {spd:Math.hypot(u,n),dir:(Math.atan2(u,n)*180/Math.PI+360)%360,spread:Math.max(...v.map(w=>w[0]))-Math.min(...v.map(w=>w[0])),n:v.length}}
// hours that have each hazard, as "name 03Z-06Z"
function pfMerge(hits){const by={},W='wind above your landing limit at ',aps=[...new Set(hits.flatMap(h=>h[1]).filter(n=>n.startsWith(W)).map(n=>n.slice(W.length)))].join(' ');
 for(const [hour,names] of hits)for(const n of names)(by[n.startsWith(W)?W+aps:n]??=[]).push(hour);
 return Object.entries(by).map(([n,h])=>{const a=Math.min(...h),b=Math.max(...h),p=x=>String(x).padStart(2,'0')+'Z';return `${n} (${a===b?p(a):p(a)+' to '+p(b)})`})}
// the pilot's own limits: visibility anywhere on the way, wind (steady or gust) at airports
function pfLimits(vis,wind,gust,ap,minv,maxw){const out=[];if(minv&&vis!=null&&vis<minv)out.push('visibility below your minimum');
 const w=Math.max(wind??0,gust??0);if(ap&&maxw&&w>maxw)out.push(`wind above your landing limit at ${ap}`);return out}
// strongest wind or gust in a TAF's groups for one hour, null when the groups give none
function pfTafWind(groups){const v=(groups||[]).flatMap(([,x])=>[...x.matchAll(/(?:\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?KT/g)].map(m=>+(m[2]||m[1])));return v.length?Math.max(...v):null}
// metres per visibility unit
const PFVU={m:1,km:1000,ft:.3048};
// [6,7,8,14] -> "06Z to 08Z, 14Z"
function pfRanges(hours){const z=x=>String(x).padStart(2,'0')+'Z',out=[];
 for(const h of [...hours].sort((a,b)=>a-b)){const l=out[out.length-1];if(l&&h===l[1]+1)l[1]=h;else out.push([h,h])}
 return out.map(([a,b])=>a===b?z(a):`${z(a)} to ${z(b)}`).join(', ')}
// hourly rows [hour,...readings] -> one row per unchanged spell
function pfRuns(rows){const out=[];for(const [h,...v] of rows){const l=out[out.length-1];if(l&&l.k===v.join('|')&&h===l.b+1)l.b=h;else out.push({a:h,b:h,v,k:v.join('|')})}
 return out.map(o=>[o.a===o.b?pfRanges([o.a]):`${pfRanges([o.a])} to ${pfRanges([o.b])}`,...o.v])}
const pfKm=v=>v==null?'—':v>=10000?'over 10 km':`${(v/1000).toFixed(1)} km`;
// hour-by-place readings -> one worst-case line per place, in route order
function pfWorst(recs){const by=new Map(),min=(a,b)=>a==null?b:b==null?a:Math.min(a,b),max=(a,b)=>a==null?b:b==null?a:Math.max(a,b);
 for(const r of recs){const c=by.get(r.where)||{where:r.where,hours:new Set(),list:new Set(),vis:null,wind:null,gust:null,base:null,rain:null};by.set(r.where,c);
  if(r.list.length)c.hours.add(r.hour);r.list.forEach(x=>c.list.add(x));c.vis=min(c.vis,r.vis);c.base=min(c.base,r.base);for(const k of ['wind','gust','rain'])c[k]=max(c[k],r[k])}
 return [...by.values()]}
// route sketch: stops joined by a line, every checked point green, or red where something is flagged
function pfMap(stops,names,marks){const k=Math.cos(stops[0][0]*Math.PI/180),xy=p=>[p[1]*k,-p[0]],all=[...stops,...marks.map(m=>m.p)].map(xy),
 lo=[0,1].map(i=>Math.min(...all.map(a=>a[i]))),span=[0,1].map(i=>Math.max(...all.map(a=>a[i]))-lo[i]),f=Math.min(260/(span[0]||1),180/(span[1]||1)),
 at=p=>xy(p).map((v,i)=>+(30+(v-lo[i])*f+([260,180][i]-span[i]*f)/2).toFixed(1)),txt=t=>String(t).replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
 return `<svg viewBox="0 0 320 240" role="img" aria-label="Route sketch" style="width:100%;max-width:480px;background:#0d1b30;border-radius:8px;direction:ltr"><polyline fill="none" stroke="#7fb3ff" stroke-width="2" points="${stops.map(p=>at(p).join(',')).join(' ')}"/>${marks.map(m=>{const [x,y]=at(m.p);return `<circle cx="${x}" cy="${y}" r="${m.bad?6:3.5}" fill="${m.bad?'#ff4d4d':'#4ade80'}"><title>${txt(m.where)}</title></circle>`}).join('')}${stops.slice(0,-1).map((p,i)=>{const [x,y]=at(p);return `<text x="${x}" y="${y-9}" fill="#fff" font-size="11" text-anchor="middle">${txt(names[i])}</text>`}).join('')}<text x="8" y="232" fill="#aab" font-size="10">Red: flagged. Green: clear. North is up.</text></svg>`}
// rough air near the ground: strong gusts, or gusts well above the steady wind
const pfGusty=(wind,gust)=>gust!=null&&(gust>=30||(wind!=null&&gust-wind>=15));
if(typeof module!=='undefined')module.exports={pfGusty,pfDates,pfWind,pfMerge,pfLimits,pfTafWind,pfRanges,pfRuns,PFVU,pfWorst,pfMap,pfKm};
else{
let P={flights:[]};try{P={...P,...JSON.parse(localStorage.getItem('profile'))}}catch(_){}
const keep=()=>{try{localStorage.setItem('profile',JSON.stringify(P));return true}catch(_){return false}};
const box=document.createElement('details');box.id='prof';
box.innerHTML=`<summary><b>👤 My profile / ملفي</b></summary>
<p><small>Saved on this device only: no password, nothing uploaded. Forecast points are sent to the free weather service. / يُحفظ على جهازك فقط</small></p>
<style>#prof .s{float:none;display:inline-block;margin-inline-start:6px}.pfstrip{display:grid;grid-template-columns:repeat(5,1fr);gap:5px}
#prof button.pfb{float:none;margin:0;min-width:0;padding:6px 2px;color:#06111f;border:2px solid transparent;border-radius:8px;line-height:1.25}
.pfb.g{background:#4ade80}.pfb.y{background:#ffd34d}.pfb.r{background:#ff6b6b}#prof button.pfb[aria-expanded=true]{border-color:#3fd0ff;box-shadow:0 0 0 2px #3fd0ff}
.pfc{margin:14px 0}.pfc h4{margin:0 0 6px}.pfc .pfday:not([open]){display:none}
.pfi{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.pfi span{border:1px solid #6b84ad;border-radius:12px;padding:3px 9px;font-size:13px}</style>
<details id="pedit"><summary></summary><label>Name / الاسم<input id="pn" autocomplete="off"></label><label>Aircraft / الطائرة<select id="pac">${AC.map(a=>`<option>${a.n}</option>`).join('')}</select></label>
<label>Fuel burn, lb/hr / استهلاك الوقود رطل في الساعة<input type="number" id="pbn" min="1"></label><label>Home airport name, your own / اسم المطار<input id="phn" maxlength="40" placeholder="Home airport"></label><label>Home airport, ICAO / المطار الأساسي<input id="ph" list="aps" autocomplete="off" placeholder="HECA"></label><label>Maximum wind to land, kt (with gusts) / أقصى رياح للهبوط<input type="number" id="pw" min="5" max="80" placeholder="e.g. 30"></label><label>Minimum visibility to fly / أقل رؤية للطيران<input type="number" id="pv" min="0" step="any"><select id="pvu" aria-label="Visibility unit / وحدة الرؤية"><option value="m">metres / متر</option><option value="km">km / كيلومتر</option><option value="ft">feet / قدم</option></select></label><button type="button" id="phm">📍 Home on the map</button> <button type="button" id="psave">Save profile / حفظ</button><p id="pmsg" style="clear:both"></p></details>
<div id="pmine" style="clear:both"></div>
<details id="pnew"><summary>➕ Add routine flight / إضافة رحلة</summary>
<label>Flight name / اسم الرحلة<input id="rn" autocomplete="off"></label>
<p>Route: home → your points → home</p><p id="rpts" dir="ltr"></p>
<label>Next point: airport, fix, VOR or coordinates<input id="rp" autocomplete="off" autocapitalize="characters"></label><button type="button" id="radd">Add point</button> <button type="button" id="rmap">📍 Map</button> <button type="button" id="rclr">Clear</button>
<label style="clear:both">Level / الارتفاع<input type="number" id="rl" min="0"></label><label>Level in<select id="ru"><option value="F">Flight level (FL)</option><option value="M">Feet MSL</option><option value="A">Feet AGL</option></select></label>

<button type="button" id="rsave">Save flight / حفظ الرحلة</button></details><p id="rmsg" style="clear:both"></p>
<button type="button" id="pbell">🔔 Alert me on flags</button><div id="pout" style="clear:both"></div>`;
$('form').before(box);
let home=P.home||null,pts=[],editing=null;
const pedit=()=>{$('pedit').firstElementChild.textContent=P.home?'✏️ Edit my details (saved) / تعديل بياناتي':'✏️ My details / بياناتي'};pedit();$('pedit').open=!P.home;
const typical=()=>toLb(BURN[$('pac').value]);
$('pn').value=P.name||'';if(P.ac)$('pac').value=P.ac;$('pbn').value=P.burn||typical();$('pac').onchange=()=>$('pbn').value=typical();$('ph').value=home?home.id:'';$('pw').value=P.maxw||'';$('pvu').value=P.vu||'m';$('pv').value=P.minv?+(P.minv/PFVU[$('pvu').value]).toFixed(1):'';
$('phn').value=P.homeName||'';
const homeName=()=>P.homeName||(/^[A-Z]{4}$/.test(P.home.id)?P.home.id:'Home airport');
const onMap=got=>pickPin({get value(){return ''},set value(v){const a=DB.ap[v];got({p:[a[3],a[4]]})}},'PIN4',$('from'));
const label=p=>`${Math.abs(p[0]).toFixed(3)}${p[0]<0?'S':'N'} ${Math.abs(p[1]).toFixed(3)}${p[1]<0?'W':'E'}`;
$('phm').onclick=()=>onMap(({p})=>{home={id:label(p),p};$('ph').value=home.id});
$('psave').onclick=async()=>{await ready;const v=$('ph').value.trim();
 if(!home||v!==home.id){const c=code(v),a=DB.ap[c];if(!a||isPin(c))return $('pmsg').textContent='Choose a 4-letter airport from the list, or use the map.';home={id:c,p:[a[3],a[4]]}}
 Object.assign(P,{name:$('pn').value.trim(),homeName:$('phn').value.trim(),ac:$('pac').value,home,burn:+$('pbn').value||typical(),maxw:+$('pw').value||0,minv:Math.round((+$('pv').value||0)*PFVU[$('pvu').value]),vu:$('pvu').value});
 const ok=keep();$('pmsg').textContent=ok?'Profile saved / تم الحفظ':'This browser does not allow saving.';pedit();if(ok)$('pedit').open=false;draw();run()};
// each point gets a box for the pilot's own name; the id stays for the maths
// coordinates are never shown as a place name
const ptName=(x,i)=>x.nm||(/^[\d.]+[NS] /.test(x.id)?`Point ${i+1}`:x.id);
const drawPts=()=>{if(!pts.length){$('rpts').textContent='no points yet';return}
 $('rpts').replaceChildren(...pts.map((x,i)=>{const l=document.createElement('label'),n=document.createElement('input');l.textContent=`${i+1}. ${x.id} · name / الاسم `;n.className='rpname';n.value=x.nm||'';n.maxLength=40;n.oninput=()=>x.nm=n.value.trim();l.append(n);return l}))};
const add=x=>{pts.push({id:x.id||label(x.p),p:x.p,ap:x.kind==='airport'});$('rp').value='';drawPts()};
$('radd').onclick=async()=>{await ready;const t=$('rp').value.trim();if(!t)return;let kml={};try{kml=JSON.parse(localStorage.getItem('mywp'))||{}}catch(_){}
 const x=parsePoint(t,DB,kml,pts.length?pts[pts.length-1].p:home?home.p:[30.1,31.4]);
 if(!x||!x.p)return $('rmsg').textContent=`Point not found: ${t}. Use an airport, fix, VOR or coordinates.`;$('rmsg').textContent='';add(x)};
$('rp').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('radd').click()}};
$('rmap').onclick=()=>onMap(add);$('rclr').onclick=()=>{pts=[];drawPts()};drawPts();
$('rsave').onclick=()=>{const lv=+$('rl').value,u=$('ru').value,ok=u==='F'?lv>=10&&lv<=510:lv>=100&&lv<=51000;
 if(!P.home)return $('rmsg').textContent='Save your profile first (home airport and aircraft).';
 if(!pts.length)return $('rmsg').textContent='Add at least one point.';
 if(!ok)return $('rmsg').textContent='Enter a level (FL 10 to 510, or feet).';
 const at=editing??P.flights.length;P.flights[at]={name:$('rn').value.trim()||`Flight ${at+1}`,pts,lv,u};
 const saved=keep();stopEdit();$('pnew').open=false;draw();$('pmine').children[at].open=true;
 $('rmsg').textContent=saved?`Saved: ${P.flights[at].name}. Choose the dates and takeoff time on it above, then Report.`:'This browser does not allow saving.';run()};
const stopEdit=()=>{editing=null;pts=[];$('rn').value='';drawPts();$('rsave').textContent='Save flight / حفظ الرحلة'};
const lvTxt=f=>f.u==='F'?'FL'+pad(f.lv):`${(+f.lv).toLocaleString('en-GB')} ft ${f.u==='M'?'MSL':'AGL'}`;
function draw(){const today=iso(Date.now());$('pmine').replaceChildren(...P.flights.map((f,k)=>{const d=document.createElement('details');
 d.innerHTML=`<summary><b>${esc(f.name)}</b> · ${lvTxt(f)}</summary><p dir="ltr">${esc([homeName(),...f.pts.map(ptName),homeName()].join(' → '))}</p>
<label>From date / من<input type="date" value="${today}"></label><label>To date / إلى<input type="date" value="${iso(Date.now()+6*864e5)}"></label><label>Takeoff time, empty = all day / وقت الإقلاع<input type="time"></label><label>Time zone<select><option value="Z">UTC (Zulu)</option><option value="C">Cairo local (LT)</option></select></label><button type="button">Report / التقرير</button> <button type="button">Edit / تعديل</button> <button type="button">Delete</button><div style="clear:both"></div>`;
 const [a,b,tm]=d.querySelectorAll('input'),zn=d.querySelector('select');const [go,edit,del]=d.querySelectorAll('button'),out=d.lastElementChild;
 go.onclick=async()=>{if(!a.value||!b.value||a.value>b.value)return out.textContent='Choose a from date and a to date.';out.textContent='Comparing the models…';
  try{const days=pfDates(a.value,b.value,iso(Date.now()));if(!days.length)return out.textContent=`No forecast for those dates yet: the models reach ${PF_DAYS} days ahead.`;
   out.innerHTML=brief(await routine({...f,t:tm.value,z:zn.value},days),a.value,b.value)}catch(_){out.textContent='Weather could not be loaded: try again.'}};
 edit.onclick=()=>{editing=k;pts=f.pts.map(x=>({...x}));$('rn').value=f.name;$('rl').value=f.lv;$('ru').value=f.u;drawPts();$('rsave').textContent='Save changes / حفظ التعديل';$('rmsg').textContent=`Editing ${f.name}. Clear removes all points; then add them again.`;$('pnew').open=true;$('pnew').scrollIntoView()};
 del.onclick=()=>{if(confirm(`Delete ${f.name}?`)){stopEdit();P.flights.splice(k,1);keep();draw();run()}};return d}))}
const chipOf=r=>`<b class="s ${r.red?'r':r.list.length?'y':'g'}">${r.red?'RED':r.list.length?'CHECK':'OK'}</b>`;
const chips=r=>`<div class="pfi">${r.list.length?r.list.map(x=>`<span>${esc(x)}</span>`).join(''):'<span>nothing flagged</span>'}</div>`;
const rowsOf=rows=>rows.map(r=>`<details class="pfday" style="clear:both"><summary>${day(new Date(r.date))}${chipOf(r)}${r.list.length?` · ${r.list.length} issue${r.list.length>1?'s':''}`:''}</summary>${chips(r)}${r.info?`<p><small>${esc(r.info)}</small></p>`:''}${r.more||''}</details>`).join('');
// ten coloured days to tap; only the tapped day is shown under them
const card=(title,rows)=>`<div class="pfc"><h4>${esc(title)}</h4><div class="pfstrip">${rows.map((r,i)=>`<button type="button" class="pfb ${r.red?'r':r.list.length?'y':'g'}" data-i="${i}" aria-expanded="false">${day(new Date(r.date)).slice(0,6)}<br><b>${r.red?'RED':r.list.length?'CHECK':'OK'}</b></button>`).join('')}</div>${rowsOf(rows)}</div>`;
const fuelOf=o=>`<h3>⛽ Fuel / الوقود</h3><p>Burn rate ${o.burn} lb/hr. Trip fuel only: engine start, taxi and reserves are not included.</p>${table(o.rows.filter(r=>r.fuel).map(r=>[day(new Date(r.date)),r.fuel[0],r.fuel[1]+' lb']),['Date','Enroute','Trip fuel'])}<h3>Weather / الطقس</h3>`;
const brief=(o,from,to)=>`${o.head}${fuelOf(o)}${rowsOf(o.rows)}${iso(Date.parse(to))>o.rows[o.rows.length-1].date?`<p class="warn">After ${day(new Date(o.rows[o.rows.length-1].date))} there is no forecast yet. Open this again nearer the date.</p>`:''}`;
// hourly forecast at the points, plus the same hours from each model
async function fetchAt(points,hPa){const at=`latitude=${points.map(p=>p[0].toFixed(3))}&longitude=${points.map(p=>p[1].toFixed(3))}&forecast_days=${PF_DAYS}&wind_speed_unit=kn&timezone=GMT`,
 lv=hPa?`,wind_speed_${hPa}hPa,wind_direction_${hPa}hPa`:'',all=hPa?',freezing_level_height'+WL.map(p=>`,wind_speed_${p}hPa,wind_direction_${p}hPa,temperature_${p}hPa,cloud_cover_${p}hPa`).join(''):'',get=async q=>{const r=await tf(`${OM}${at}&hourly=${q}`);if(!r.ok)throw r.status;return [].concat(await r.json()).map(x=>x.hourly)};
 const [main,multi]=await Promise.all([get(`visibility,weather_code,precipitation,cloud_cover_low,temperature_2m,dew_point_2m,wind_gusts_10m,wind_speed_10m${all}`),
  get(`weather_code,precipitation,wind_gusts_10m${lv}&models=${BLEND_MODELS}`).catch(()=>null)]);return {main,multi}}
// what is flagged at one point and hour
// TAFs for the airports among these, keyed by ICAO
async function tafs(ids){const l=[...new Set(ids.filter(x=>/^[A-Z]{4}$/.test(x||'')))];if(!l.length)return {};
 const r=await reports(l).catch(()=>({}));return Object.fromEntries(l.map(i=>[i,r[i]?.[1]]))}
function look(W,k,i,hPa,vfr,ap,taf,name,alt){const h=W.main[k],base=h.cloud_cover_low[i]>=40?Math.max(0,Math.round((h.temperature_2m[i]-h.dew_point_2m[i])*4)*100):null,
 cc=hPa?h[`cloud_cover_${hPa}hPa`][i]:0,t=hPa?h[`temperature_${hPa}hPa`][i]:null;
 const w={ts:h.weather_code[i]>=95,vis:h.visibility[i],rain:h.precipitation[i]||0,base,agl:base,gust:h.wind_gusts_10m[i],ice:cc>=50&&t<=0&&t>=-20};
 const g=taf?tafAt(taf,new Date(h.time[i]+'Z')):null,tw=pfTafWind(g),tok=(g||[]).flatMap(([,x])=>flagged(x)).filter(t=>!/KT$|^\d{4}$/.test(t));
 const r=blend(hazards(w),W.multi?modelsAt(W.multi[k],i):[],tok.length?[{id:`${ap} TAF`,tokens:[...new Set(tok)]}]:[],true);
 if(vfr&&cc>=50)r.list.push('cloud at your level');
 // turbulence is estimated: wind change with height at your level, and gusts near the ground
 const turb=hPa?column(h,i,alt).turbAlt:null;if(turb)r.list.push(`${turb} turbulence possible at your level`);
 if(pfGusty(h.wind_speed_10m[i],w.gust))r.list.push('turbulence near the ground from gusts');
 // at an airport the TAF's wind replaces the model's for the hours it covers
 const own=pfLimits(w.vis,tw??h.wind_speed_10m[i],tw==null?w.gust:0,ap&&(name||ap),P.minv,P.maxw);
 return {list:[...own,...r.list.map(x=>x.replace(/ \(\d of \d models\)/,''))],red:own.length>0||r.colour==='#d32f2f',w,m:{vis:w.vis,wind:tw??h.wind_speed_10m[i],gust:tw==null?w.gust:null,base,rain:w.rain}}}
const hour=(h,ms)=>Math.round((ms-Date.parse(h.time[0]+'Z'))/36e5);
const reading=m=>[pfKm(m.vis),m.wind==null?'—':`${Math.round(m.wind)}${m.gust==null?'':' / '+Math.round(m.gust)} kt`,m.base==null?'no low cloud':`about ${m.base.toLocaleString('en-GB')} ft`,m.rain?`${m.rain.toFixed(1)} mm`:'—'];
async function homeOutlook(){const W=await fetchAt([P.home.p]),T=await tafs([P.home.id]),h=W.main[0],today=iso(Date.now());
 return pfDates(today,iso(Date.now()+9*864e5),today).map(date=>{const hits=[],vis=[],gust=[],hrs=[];let red=false;
  for(let i=0;i<h.time.length;i++){if(!h.time[i].startsWith(date)||h.weather_code[i]==null)continue;const r=look(W,0,i,0,false,P.home.id,T[P.home.id],homeName());red||=r.red;hrs.push([+h.time[i].slice(11,13),...reading(r.m)]);hits.push([+h.time[i].slice(11,13),r.list]);if(r.w.vis!=null)vis.push(r.w.vis);if(r.w.gust!=null)gust.push(r.w.gust)}
  return {date,red,list:hits.length?pfMerge(hits):['no forecast'],more:hrs.length?table(pfRuns(hrs),['Time (Z)','Visibility','Wind / gust','Cloud base','Rain']):'',info:`${vis.length?`lowest visibility ${(Math.min(...vis)/1000).toFixed(1)} km`:''}${gust.length?`, strongest gust ${Math.round(Math.max(...gust))} kt`:''}`}})}
const pad2=x=>String(x).padStart(2,'0');
async function routine(f,days){await ready;const ac=AC.find(a=>a.n===P.ac)||AC[0],burn=P.burn||toLb(BURN[ac.n]),stops=[P.home.p,...f.pts.map(x=>x.p),P.home.p];
 const n=stops.length,nm=stops.slice(1).reduce((s,p,i)=>s+gc(stops[i],p).nm,0),fine=along(stops,100);
 // sample every 25 nm or so (at most 20), plus airports with a TAF within 30 nm of the track
 const S=[...along(stops,Math.max(3,Math.min(20,Math.ceil(nm/25)+1))),...nearStations(VIS.AP,fine,(a,b)=>gc(a,b).nm,30).map(s=>{const a=VIS.AP.find(x=>x[0]===s.id);return {x:s.x,p:[a[1],a[2]],id:s.id,ap:s.id}}),
  ...f.pts.map((v,k)=>({x:stops.slice(1,k+2).reduce((d,p,j)=>d+gc(stops[j],p).nm,0),p:v.p,ap:v.ap?v.id:0}))].sort((a,b)=>a.x-b.x);
 S[0].ap=S[S.length-1].ap=P.home.id;
 const names=[homeName(),...f.pts.map(ptName),homeName()],dist=stops.reduce((d,p,i)=>[...d,i?d[i-1]+gc(stops[i-1],p).nm:0],[]);
 for(const q of S){const i=dist.findIndex(d=>Math.abs(d-q.x)<3),j=Math.max(1,dist.findIndex(d=>d>=q.x)),near=i<0?`between ${names[j-1]} and ${names[j]}`:names[i];
  q.name=q.ap===P.home.id?homeName():q.id?`${q.id} (${near})`:near}
 const ground=(await (await tf(`https://api.open-meteo.com/v1/elevation?latitude=${fine.map(s=>s.p[0].toFixed(4))}&longitude=${fine.map(s=>s.p[1].toFixed(4))}`)).json().catch(()=>({}))).elevation?.map(m=>m*3.2808);
 const top=ground?Math.round(Math.max(...ground)/100)*100:null,feet=f.u==='F'?f.lv*100:f.u==='M'?+f.lv:+f.lv+(ground?ground.reduce((a,b)=>a+b,0)/ground.length:0),
  [hPa]=nearestPL(feet/100),vfr=ac.heli||$('rules').value==='V'&&feet<15000,W=await fetchAt(S.map(s=>s.p),hPa),T=await tafs(S.map(s=>s.ap));
 const fly=dep=>{let t=+dep,red=false,spread=0,models=0,worstHead=0,missing=false;const hits=[],winds=[],recs=[];
  for(let k=0;k<S.length;k++){const i=hour(W.main[k],t),h=W.main[k];if(h.weather_code[i]==null){missing=true;break}
   const r=look(W,k,i,hPa,vfr,S[k].ap,T[S[k].ap],S[k].name,feet);red||=r.red;recs.push({where:S[k].name,p:S[k].p,hour:new Date(t).getUTCHours(),list:r.list,...r.m});hits.push([new Date(t).getUTCHours(),r.list]);
   const names=W.multi?BLEND_MODELS.split(','):[],wind=pfWind(names.length?names.map(m=>[W.multi[k][`wind_speed_${hPa}hPa_${m}`]?.[i],W.multi[k][`wind_direction_${hPa}hPa_${m}`]?.[i]]):[[h[`wind_speed_${hPa}hPa`][i],h[`wind_direction_${hPa}hPa`][i]]]);
   if(wind){winds.push(wind);spread=Math.max(spread,wind.spread);models=Math.max(models,wind.n)}
   if(k<S.length-1){const d=S[k+1].x-S[k].x;let gs=ac.tas;if(wind&&d>0.1){const s=solve(ac.tas,course(S[k].p,S[k+1].p),wind.dir,wind.spd);gs=s.gs;worstHead=Math.max(worstHead,s.head)}
    if(gs<=0){red=true;hits.push([new Date(t).getUTCHours(),['wind stronger than your speed']]);gs=ac.tas/4}t+=d/gs*36e5}}
  return {dep,min:(t-dep)/6e4,red,hits,winds,recs,spread,models,worstHead,missing}};
 const low=top!=null&&f.u!=='A'&&feet<top+500,range=(v,fmt)=>{const a=fmt(Math.min(...v)),b=fmt(Math.max(...v));return a===b?a:`${a} to ${b}`};
 // with no takeoff time, try every hour of the day that is still ahead
 const rows=days.map(date=>{const deps=f.t?[f.z==='Z'?new Date(`${date}T${f.t}:00Z`):cairoToDate(`${date}T${f.t}`)]:[...Array(24)].map((_,h)=>new Date(`${date}T${pad2(h)}:00Z`)).filter(d=>+d>Date.now()-36e5);
  const all=deps.map(fly),ok=all.filter(x=>!x.missing);
  if(!ok.length)return {date,red:low,list:[deps.length?'no forecast for part of this flight yet':'no takeoff hour left today'],info:''};
  const list=pfMerge(ok.flatMap(x=>x.hits)),head=Math.max(...ok.map(x=>x.worstHead)),winds=ok.flatMap(x=>x.winds),w=pfWind(winds.map(x=>[x.spd,x.dir])),models=Math.max(...ok.map(x=>x.models)),spread=Math.max(...ok.map(x=>x.spread));
  if(low)list.unshift(`your level is within 500 ft of, or below, ground at ${top.toLocaleString('en-GB')} ft`);
  if(head>=30)list.push(`headwind up to ${Math.round(head)} kt`);
  const clear=ok.filter(x=>!low&&x.worstHead<30&&!x.hits.some(h=>h[1].length)).map(x=>x.dep.getUTCHours());
  const when=f.t?`takeoff ${zulu(ok[0].dep)} / ${cairo(ok[0].dep).slice(11)} Cairo LT`:`takeoff hours with no flags: ${clear.length?pfRanges(clear):'none'}`;
  const places=pfWorst(ok.flatMap(x=>x.recs)),marks=S.map(q=>({p:q.p,where:q.name,bad:places.some(c=>c.where===q.name&&c.list.size)}));
  const more=pfMap(stops,names,marks)+table(places.map(c=>[c.list.size?`<b>${esc(c.where)}</b>`:esc(c.where),c.hours.size?pfRanges(c.hours):'—',esc([...c.list].join(', '))||'clear',...reading(c)]),['Where','When','Issues','Lowest visibility','Wind / gust','Cloud base','Rain']);
  const worst=pfWorst(ok.flatMap(x=>x.recs).map(r=>({...r,where:''})))[0];
  return {date,red:low||(f.t?ok[0].red:ok.every(x=>x.red)),list,more,fuel:[range(ok.map(x=>x.min),hm),range(ok.map(x=>x.min),m=>Math.round(m/60*burn).toLocaleString('en-GB'))],info:`${when} · lowest visibility ${pfKm(worst.vis)} · ${worst.base==null?'no low cloud':`lowest cloud base about ${worst.base.toLocaleString('en-GB')} ft`} · wind at your level about ${w?`${pad(w.dir)}° ${Math.round(w.spd)} kt`:'not available'}${models>1?` · ${models} models, up to ${Math.round(spread)} kt apart`:' · one model only'}`}});
 return {rows,burn,head:`<p><b>${esc(f.name)}</b>: ${Math.round(nm)} nm at ${lvTxt(f)}, ${esc(ac.n)} at ${ac.tas} kt. ${S.filter(s=>s.id).length?`TAF airports on the route: ${S.filter(s=>s.id).map(s=>s.id).join(' ')}. `:''}${top!=null?`Highest ground sampled ${top.toLocaleString('en-GB')} ft (spot heights, obstacles not checked).`:'Terrain could not be checked.'}</p><p>${P.minv||P.maxw?`Your limits: ${[P.minv&&`visibility ${P.minv} m`,P.maxw&&`landing wind ${P.maxw} kt`].filter(Boolean).join(', ')}.`:'No personal limits set in your profile.'}</p><p><small>Visibility and airport wind: TAF near airports when it covers the hour, else the models. Storm, rain, gusts and wind: ECMWF, GFS, ICON, GEM and Météo-France compared. Turbulence is an estimate from wind change with height and from gusts, not an official forecast: check SIGMET and the significant weather chart. Dust and sand show only where they lower visibility or appear in a TAF. Further days are less reliable. Advisory only.</small></p>`}}
// flags for the next 10 days: home base and every saved flight
let turn=0;
async function run(){const me=++turn,out=$('pout'),head=box.querySelector('summary b');head.textContent='👤 My profile / ملفي';if(!P.home)return out.textContent='';out.textContent='Checking the next 10 days…';
 try{const today=iso(Date.now()),days=pfDates(today,iso(Date.now()+9*864e5),today),home_=await homeOutlook(),R=[];
  for(const f of P.flights)R.push([f.name,(await routine({...f,t:''},days)).rows]);if(me!==turn)return;
  const flags=[[homeName(),home_],...R].flatMap(([n,rows])=>rows.filter(r=>r.list.length).map(r=>`${day(new Date(r.date))} · ${n}: ${r.list.join(', ')}`));
  if(flags.length)head.innerHTML+=` <span style="color:#ffd34d">· ⚠ ${flags.length} flags, next 10 days</span>`;
  out.innerHTML=`<h3>⚠ Next 10 days / الأيام العشرة (${flags.length} flagged)</h3><p><small>Tap a day to see what is wrong and where.</small></p>${card('🏠 '+homeName(),home_)}${R.map(([n,rows])=>card('✈ '+n,rows)).join('')}<p><small>Times are Zulu (Z). Checked when this page is open.</small></p>`;
  for(const c of out.querySelectorAll('.pfc'))c.querySelectorAll('.pfb').forEach(b=>b.onclick=()=>{const days=c.querySelectorAll('.pfday'),show=!days[b.dataset.i].open;
   days.forEach((d,i)=>d.open=show&&i==b.dataset.i);c.querySelectorAll('.pfb').forEach(x=>x.setAttribute('aria-expanded',show&&x===b))});
  const key=flags.join('|');if(flags.length&&key!==P.told&&window.Notification?.permission==='granted'){const r=await navigator.serviceWorker?.ready;r?.showNotification(`${flags.length} weather flags`,{body:flags.slice(0,3).join('\n'),tag:'profile',icon:'icon.svg'});P.told=key;keep()}
 }catch(_){if(me===turn)out.textContent='Weather could not be loaded for your profile: reload to try again.'}}
$('pbell').onclick=async()=>{if(!window.Notification||await Notification.requestPermission()!=='granted')return $('pmsg').textContent='Notifications are blocked or not supported here.';
 $('pmsg').textContent='Alerts on: you are notified when the app is open and the flags change. It cannot alert while closed.';delete P.told;run()};
ready.then(()=>{draw();if(P.home){run()}})}
