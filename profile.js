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
 return Object.entries(by).map(([n,h])=>{const a=Math.min(...h),b=Math.max(...h),p=x=>String(x).padStart(2,'0')+':00';return `${n} (${a===b?p(a):p(a)+' to '+p(b)} LT)`})}
// the pilot's own limits: visibility anywhere on the way, wind (steady or gust) at airports
function pfLimits(vis,wind,gust,ap,minv,maxw){const out=[];if(minv&&vis!=null&&vis<minv)out.push('visibility below your minimum');
 const w=Math.max(wind??0,gust??0);if(ap&&maxw&&w>maxw)out.push(`wind above your landing limit at ${ap}`);return out}
// strongest wind or gust in a TAF's groups for one hour, null when the groups give none
function pfTafWind(groups){const v=(groups||[]).flatMap(([,x])=>[...x.matchAll(/(?:\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?KT/g)].map(m=>+(m[2]||m[1])));return v.length?Math.max(...v):null}
// direction, speed and gust of the group with the strongest wind (direction null when variable)
function pfTafBest(groups){const v=(groups||[]).flatMap(([,x])=>[...x.matchAll(/(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?KT/g)].map(m=>({dir:m[1]==='VRB'?null:+m[1],wind:+m[2],gust:m[3]?+m[3]:null})));
 return v.sort((a,b)=>(b.gust??b.wind)-(a.gust??a.wind))[0]||null}
const pfWindTxt=(dir,wind,gust)=>wind==null?'—':`${dir==null?'':String(Math.round(dir)).padStart(3,'0')+'° '}${Math.round(wind)} kt${gust==null?'':', gust '+Math.round(gust)}`;
// metres per visibility unit
const PFVU={m:1,km:1000,ft:.3048,nm:1852};
// [6,7,8,14] -> "06:00 to 08:00, 14:00 LT" (home base local hours)
function pfRanges(hours){const z=x=>String(x).padStart(2,'0')+':00',out=[];
 for(const h of [...hours].sort((a,b)=>a-b)){const l=out[out.length-1];if(l&&h===l[1]+1)l[1]=h;else out.push([h,h])}
 return out.length?out.map(([a,b])=>a===b?z(a):`${z(a)} to ${z(b)}`).join(', ')+' LT':''}
// hourly rows [hour,...readings] -> one row per unchanged spell
function pfRuns(rows){const out=[];for(const [h,...v] of rows){const l=out[out.length-1];if(l&&l.k===v.join('|')&&h===l.b+1)l.b=h;else out.push({a:h,b:h,v,k:v.join('|')})}
 return out.map(o=>[o.a===o.b?pfRanges([o.a]):`${pfRanges([o.a]).slice(0,-3)} to ${pfRanges([o.b])}`,...o.v])}
// wall clock in a time zone as "YYYY-MM-DD HH:MM", and back to a Date
const pfLocal=(ms,tz)=>new Date(ms).toLocaleString('sv-SE',{timeZone:tz}).slice(0,16);
function pfUtc(date,time,tz){const want=Date.parse(`${date}T${time}Z`),off=ms=>Date.parse(pfLocal(ms,tz).replace(' ','T')+'Z')-ms;return new Date(want-off(want-off(want)))}
const pfKm=v=>v==null?'—':v>=10000?'over 10 km':`${(v/1000).toFixed(1)} km`;
// hour-by-place readings -> one worst-case line per place, in route order
function pfWorst(recs){const by=new Map(),min=(a,b)=>a==null?b:b==null?a:Math.min(a,b),max=(a,b)=>a==null?b:b==null?a:Math.max(a,b);
 for(const r of recs){const c=by.get(r.where)||{where:r.where,p:r.p,hours:new Set(),list:new Set(),vis:null,wind:null,gust:null,base:null,rain:null,temp:null,red:false,dir:null,xw:null,rx:null};by.set(r.where,c);
  c.red||=!!r.red;if(r.wind!=null&&(c.wind==null||r.wind>=c.wind))c.dir=r.dir??null;for(const k of ['xw','rx'])if(r[k]&&(!c[k]||r[k].kt>c[k].kt))c[k]=r[k];
  if(r.list.length)c.hours.add(r.hour);r.list.forEach(x=>c.list.add(x));c.vis=min(c.vis,r.vis);c.base=min(c.base,r.base);for(const k of ['wind','gust','rain','temp'])c[k]=max(c[k],r[k])}
 return [...by.values()]}
// crosswind on a track: wind from `dir`, flying `crs`
function pfCross(spd,dir,crs){const v=Math.round(spd*Math.sin((dir-crs)*Math.PI/180));return {kt:Math.abs(v),side:v<0?'left':'right'}}
// real map (drawn when opened) plus one readable card per place, numbered the same
function pfMap(stops,places,rings=[]){const t=x=>String(x).replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
 return `<div class="pfmap" data-m="${encodeURIComponent(JSON.stringify({stops,places,rings}))}"></div><p class="pfkey"><span>👁 visibility ☁ low cloud 💨 wind kt ⟂ crosswind kt ⚠ hazards. Tap a number for its label.</span><span class="r">red: do not fly / limit broken</span><span class="y">yellow: check</span><span class="g">green: nothing flagged</span>${rings.length?'<span class="a">orange area: NOTAM danger or restricted</span>':''}</p>`+
 places.map((c,i)=>`<div class="pfp ${c.level}"><b>${i+1}. ${t(c.name)}</b>${c.when?` <small>${t(c.when)}</small>`:''}<div class="pfv">${[['Visibility',c.vis],['Low cloud',c.base],['Surface wind',c.wind],['Temperature (highest)',c.temp],['Runway crosswind',c.rx],['Crosswind at your level',c.xw],['Rain',c.rain]].filter(v=>v[1]&&v[1]!=='—').map(([k,v])=>`<span${k==='Surface wind'&&c.over?' class="pfw"':''}><i>${k}${k==='Surface wind'&&c.over?' — ABOVE YOUR LIMIT':''}</i>${t(v)}</span>`).join('')}</div>${c.issues.length?`<div class="pfh">${pfByRed(c.issues).map(x=>pfRed(x)?`<div class="pfx">⛔ RED: ${t(x)}</div>`:`<div>⚠ ${t(x)}</div>`).join('')}</div>`:''}</div>`).join('')}
// put the number on every visibility, cloud and wind warning; never invent one
function pfDetail(list,m,minv){return list.map(x=>{if(/TAF reports|headwind|area/.test(x))return x;
 if(/visibility/.test(x))return x+(m.vis!=null&&m.vis<Math.max(5000,minv||0)?` — down to ${pfKm(m.vis)}`:' — value not given by the main model (flagged by TAF or another model)');
 if(/low cloud|cloud at your level/.test(x))return x+(m.base!=null?` — ceiling about ${m.base.toLocaleString('en-GB')} ft (estimate)`:' — ceiling height not given by the model');
 const k=Math.max(m.wind||0,m.gust||0);return k&&/gusts|landing limit/.test(x)&&!/turbulence/.test(x)?x+` — up to ${Math.round(k)} kt`:x})}
// the pilot's runways "05/23, 16/34" as [end, end, true heading]; null when any of it is not understood
function pfRwy(text,known=[],vary=0){const out=[];for(const t of String(text||'').toUpperCase().split(/[\s,;]+/).filter(Boolean)){
  const m=t.match(/^(\d\d)([LRC]?)\/(\d\d)([LRC]?)$/),a=m&&+m[1],b=m&&+m[3];
  if(!m||a<1||b<1||a>36||b>36||Math.abs(a-b)!==18)return null;
  const [x,y]=t.split('/'),k=known.find(r=>r[0]===x&&r[1]===y),r=known.find(r=>r[0]===y&&r[1]===x);
  out.push([x,y,k?k[2]:r?(r[2]+180)%360:(a*10+vary)%360])}
 return out}
// the home table's wind, short enough for a phone: "270/25G36"
const pfShortWind=(d,w,g)=>w==null?'—':`${d==null?'VRB':String(Math.round(d)).padStart(3,'0')}/${Math.round(w)}${g==null?'':'G'+Math.round(g)}`;
// one line each time the runway in use changes; a row is {hour,n,head,x,gx,side}
function pfRwyLines(list){const out=[];for(const r of list){const l=out[out.length-1];if(l&&l.n===r.n&&r.hour===l.to+1){l.to=r.hour;l.rows.push(r)}else out.push({n:r.n,from:r.hour,to:r.hour,rows:[r]})}
 const h=x=>String(x).padStart(2,'0'),span=v=>{const a=Math.min(...v),b=Math.max(...v);return a===b?`${a}`:`${a}–${b}`};
 return out.map(o=>{const when=`${o.from===o.to?h(o.from):`${h(o.from)}–${h(o.to)}`} LT`;if(o.n==null)return `${when}: any runway (light or variable wind)`;
  const side=[...new Set(o.rows.filter(r=>r.x).map(r=>r.side))],gx=o.rows.map(r=>r.gx).filter(x=>x!=null);
  return `${when}: RWY ${o.n} · headwind ${span(o.rows.map(r=>r.head))}, crosswind ${span(o.rows.map(r=>r.x))}${side.length===1?` ${side[0]==='L'?'left':'right'}`:''}${gx.length?` (gust ${Math.max(...gx)})`:''} kt`})}
// the warnings that make a day or place red; they are listed first and filled red
const pfRed=x=>/^thunderstorm|very low visibility|below your minimum|above your landing limit|within 500 ft|stronger than your speed|TAF reports .*(TS|CB)/.test(x);
const pfByRed=list=>[...list].sort((a,b)=>pfRed(b)-pfRed(a));
// rough air near the ground: strong gusts, or gusts well above the steady wind
const pfGusty=(wind,gust)=>gust!=null&&(gust>=30||(wind!=null&&gust-wind>=15));
if(typeof module!=='undefined')module.exports={pfGusty,pfDates,pfWind,pfMerge,pfLimits,pfTafWind,pfRanges,pfRuns,PFVU,pfWorst,pfMap,pfKm,pfCross,pfLocal,pfUtc,pfDetail,pfTafBest,pfWindTxt,pfRed,pfByRed,pfRwy,pfShortWind,pfRwyLines};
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
.pfmap{height:430px;border-radius:8px;margin:8px 0;direction:ltr;background:#0d1b30;color:#000;isolation:isolate}
.pfmap .leaflet-tooltip{font-size:11px;line-height:1.3;padding:2px 5px}.pfn{border-radius:50%;text-align:center;font:bold 12px/22px sans-serif;color:#06111f;border:2px solid #fff}
.pfn.r,.pfkey .r::before{background:#ff6b6b}.pfn.y,.pfkey .y::before{background:#ffd34d}.pfn.g,.pfkey .g::before{background:#4ade80}.pfkey .a::before{background:#ff9500}
.pfkey{display:flex;flex-wrap:wrap;gap:10px;font-size:12px}.pfkey span+span::before{content:'';display:inline-block;width:10px;height:10px;border-radius:50%;margin-inline-end:4px}
.pfp{border-inline-start:6px solid #4ade80;border-radius:6px;background:rgba(127,160,220,.12);padding:8px 10px;margin:8px 0}.pfp.r{border-color:#ff6b6b}.pfp.y{border-color:#ffd34d}
.pfv{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;margin-top:4px}.pfv i{display:block;font-style:normal;font-size:11px;opacity:.7}.pfh{margin-top:6px;font-size:13px}
.pfw{background:#ff6b6b;color:#06111f;border-radius:4px;padding:0 4px}.pfy{background:#ffd34d;color:#06111f;border-radius:4px;padding:0 4px}#prof .pftab td.pfis{color:#ffd34d;padding-top:0;white-space:normal}#prof .pftab td.pfis.pfisr{color:#ff8a8a}#prof .pftab td:first-child:not(.pfis){white-space:nowrap}.pfrwy{font-size:13px;line-height:1.6}#prof .pftab table{width:100%;font-size:12px}#prof .pftab th,#prof .pftab td{padding:4px 3px;text-align:start}#prof .pfi span.pfx,.pfh .pfx{background:#ff6b6b;border-color:#ff6b6b;color:#06111f;font-weight:700}.pfh .pfx{border-radius:6px;padding:2px 6px;margin:2px 0}.pfi{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.pfi span{border:1px solid #6b84ad;border-radius:12px;padding:3px 9px;font-size:13px}</style>
<details id="pedit"><summary></summary><label>Name / الاسم<input id="pn" autocomplete="off"></label><label>Aircraft / الطائرة<select id="pac">${AC.map(a=>`<option>${a.n}</option>`).join('')}</select></label>
<label>Fuel burn, lb/hr / استهلاك الوقود رطل في الساعة<input type="number" id="pbn" min="1"></label><label>Home airport name, your own / اسم المطار<input id="phn" maxlength="40" placeholder="Home airport"></label><label>Home airport, ICAO / المطار الأساسي<input id="ph" list="aps" autocomplete="off" placeholder="HECA"></label><label>Home runways, one or more / ممرات المطار الأساسي<input id="prw" autocomplete="off" placeholder="05/23, 16/34"></label><label>Maximum wind to land, kt (with gusts) / أقصى رياح للهبوط<input type="number" id="pw" min="5" max="80" placeholder="e.g. 30"></label><label>Minimum visibility to fly / أقل رؤية للطيران<input type="number" id="pv" min="0" step="any"><select id="pvu" aria-label="Visibility unit / وحدة الرؤية"><option value="m">metres / متر</option><option value="km">km / كيلومتر</option><option value="ft">feet / قدم</option><option value="nm">nautical miles / ميل بحري</option></select></label><button type="button" id="phm">📍 Home on the map</button> <button type="button" id="psave">Save profile / حفظ</button><p id="pmsg" style="clear:both"></p></details>
<div id="pmine" style="clear:both"></div>
<details id="pnew"><summary>➕ Add routine flight / إضافة رحلة</summary>
<label>Flight name / اسم الرحلة<input id="rn" autocomplete="off"></label>
<p>Route: home → your points → home</p><p id="rpts" dir="ltr"></p>
<label>Next point: airport, fix, VOR or coordinates<input id="rp" autocomplete="off" autocapitalize="characters"></label><button type="button" id="radd">Add point</button> <button type="button" id="rmap">📍 Map</button> <button type="button" id="rclr">Clear</button>
<label style="clear:both">Level / الارتفاع<input type="number" id="rl" min="0"></label><label>Level in<select id="ru"><option value="F">Flight level (FL)</option><option value="M">Feet MSL</option><option value="A">Feet AGL</option></select></label>

<button type="button" id="rsave">Save flight / حفظ الرحلة</button></details><p id="rmsg" style="clear:both"></p>
<button type="button" id="pbell">🔔 Alert me on flags</button><div id="pout" style="clear:both"></div>`;
$('form').before(box);
// the route form and the flight folder it builds stay folded until tapped
const rbox=document.createElement('details');rbox.id='routebox';rbox.className='box';rbox.open=location.hash==='#go'||!navigator.onLine;
rbox.innerHTML='<summary><b>🗺️ Route and flight folder / خط السير وملف الرحلة</b></summary>';$('form').before(rbox);rbox.append($('form'),$('out'));
addEventListener('beforeprint',()=>rbox.open=true);
document.head.append(Object.assign(document.createElement('style'),{textContent:'#routebox>summary{cursor:pointer}#routebox>#form{border:0;padding:0;margin:8px 0;background:none}@media print{#routebox{border:0;padding:0}#routebox>summary,#prof{display:none!important}}'}));
let home=P.home||null,pts=[],editing=null;
const pedit=()=>{$('pedit').firstElementChild.textContent=P.home?'✏️ Edit my details (saved) / تعديل بياناتي':'✏️ My details / بياناتي'};pedit();$('pedit').open=!P.home;
const typical=()=>toLb(BURN[$('pac').value]);
$('pn').value=P.name||'';if(P.ac)$('pac').value=P.ac;$('pbn').value=P.burn||typical();$('pac').onchange=()=>$('pbn').value=typical();$('ph').value=home?home.id:'';$('pw').value=P.maxw||'';$('pvu').value=P.vu||'m';$('pv').value=P.minv?+(P.minv/PFVU[$('pvu').value]).toFixed(1):'';
$('phn').value=P.homeName||'';$('prw').value=P.rwy||'';
const homeName=()=>P.homeName||(/^[A-Z]{4}$/.test(P.home.id)?P.home.id:'Home airport');
const onMap=got=>pickPin({get value(){return ''},set value(v){const a=DB.ap[v];got({p:[a[3],a[4]]})}},'PIN4',$('from'));
const label=p=>`${Math.abs(p[0]).toFixed(3)}${p[0]<0?'S':'N'} ${Math.abs(p[1]).toFixed(3)}${p[1]<0?'W':'E'}`;
$('phm').onclick=()=>onMap(({p})=>{home={id:label(p),p};$('ph').value=home.id});
$('psave').onclick=async()=>{await ready;const v=$('ph').value.trim();
 if(!home||v!==home.id){const c=code(v),a=DB.ap[c];if(!a||isPin(c))return $('pmsg').textContent='Choose a 4-letter airport from the list, or use the map.';home={id:c,p:[a[3],a[4]]}}
 const rwy=$('prw').value.trim();if(pfRwy(rwy)===null)return $('pmsg').textContent='Runway not understood. Write it like 05/23, 16/34.';
 Object.assign(P,{rwy,name:$('pn').value.trim(),homeName:$('phn').value.trim(),ac:$('pac').value,home,burn:+$('pbn').value||typical(),maxw:+$('pw').value||0,minv:Math.round((+$('pv').value||0)*PFVU[$('pvu').value]),vu:$('pvu').value});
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
function draw(){const today=lday(Date.now());$('pmine').replaceChildren(...P.flights.map((f,k)=>{const d=document.createElement('details');
 d.innerHTML=`<summary><b>${esc(f.name)}</b> · ${lvTxt(f)}</summary><p class="rtpts" dir="ltr">${esc([homeName(),...f.pts.map(ptName),homeName()].join(' → '))}</p>
<label>From date / من<input type="date" value="${today}"></label><label>To date / إلى<input type="date" value="${lday(Date.now()+6*864e5)}"></label><label>Takeoff time, home base local; empty = all day / وقت الإقلاع<input type="time" value="${f.to||''}"></label><button type="button">Report / التقرير</button> <button type="button">Edit / تعديل</button> <button type="button">Delete</button><div style="clear:both"></div>`;
 const [a,b,tm]=d.querySelectorAll('input');const [go,edit,del]=d.querySelectorAll('button'),out=d.lastElementChild;
 go.onclick=async()=>{if(!a.value||!b.value||a.value>b.value)return out.textContent='Choose a from date and a to date.';out.textContent='Comparing the models…';
  try{const days=pfDates(a.value,b.value,lday(Date.now()));if(!days.length)return out.textContent=`No forecast for those dates yet: the models reach ${PF_DAYS} days ahead.`;
   await homeZone();f.to=tm.value;keep();out.innerHTML=brief(await routine({...f,t:tm.value},days),a.value,b.value);run()}catch(_){out.textContent='Weather could not be loaded: try again.'}};
 // elevations are fetched the first time the flight is opened
 d.ontoggle=async()=>{if(!d.open||d.dataset.el||!P.home)return;d.dataset.el=1;await ready;const all=[P.home,...f.pts,P.home],el=await ptElev(DB,all),names=[homeName(),...f.pts.map(ptName),homeName()];
  if(el.includes('–'))delete d.dataset.el;d.querySelector('.rtpts').textContent=names.map((n,i)=>`${n} (${el[i]})`).join(' → ')};
 edit.onclick=()=>{editing=k;pts=f.pts.map(x=>({...x}));$('rn').value=f.name;$('rl').value=f.lv;$('ru').value=f.u;drawPts();$('rsave').textContent='Save changes / حفظ التعديل';$('rmsg').textContent=`Editing ${f.name}. Clear removes all points; then add them again.`;$('pnew').open=true;$('pnew').scrollIntoView()};
 del.onclick=()=>{if(confirm(`Delete ${f.name}?`)){stopEdit();P.flights.splice(k,1);keep();draw();run()}};return d}))}
const chipOf=r=>`<b class="s ${r.red?'r':r.list.length?'y':'g'}">${r.red?'RED':r.list.length?'CHECK':'OK'}</b>`;
const chips=r=>`<div class="pfi">${r.list.length?pfByRed(r.list).map(x=>pfRed(x)?`<span class="pfx">⛔ RED: ${esc(x)}</span>`:`<span>${esc(x)}</span>`).join(''):'<span>nothing flagged</span>'}</div>`;
const rowsOf=rows=>rows.map(r=>`<details class="pfday" style="clear:both"><summary>${day(new Date(r.date))}${chipOf(r)}${r.list.length?` · ${r.list.length} issue${r.list.length>1?'s':''}`:''}</summary>${chips(r)}${r.info?`<p><small>${esc(r.info)}</small></p>`:''}${r.more||''}</details>`).join('');
// ten coloured days to tap; only the tapped day is shown under them
const card=(title,rows)=>`<div class="pfc"><h4>${esc(title)}</h4><div class="pfstrip">${rows.map((r,i)=>`<button type="button" class="pfb ${r.red?'r':r.list.length?'y':'g'}" data-i="${i}" aria-expanded="false">${day(new Date(r.date)).slice(0,6)}<br><b>${r.red?'RED':r.list.length?'CHECK':'OK'}</b></button>`).join('')}</div>${rowsOf(rows)}</div>`;
const fuelOf=o=>`<details class="pffuel" style="clear:both"><summary><b>⛽ Fuel / الوقود</b></summary><p>Burn rate ${o.burn} lb/hr. Trip fuel only: engine start, taxi and reserves are not included.</p>${table(o.rows.filter(r=>r.fuel).map(r=>[day(new Date(r.date)),r.fuel[0],r.fuel[1]+' lb']),['Date','Enroute','Trip fuel'])}</details><h3>Weather / الطقس</h3>`;
const brief=(o,from,to)=>`${o.head}${fuelOf(o)}${rowsOf(o.rows)}${iso(Date.parse(to))>o.rows[o.rows.length-1].date?`<p class="warn">After ${day(new Date(o.rows[o.rows.length-1].date))} there is no forecast yet. Open this again nearer the date.</p>`:''}`;
// hourly forecast at the points, plus the same hours from each model
async function fetchAt(points,hPa){const at=`latitude=${points.map(p=>p[0].toFixed(3))}&longitude=${points.map(p=>p[1].toFixed(3))}&forecast_days=${PF_DAYS}&wind_speed_unit=kn&timezone=GMT`,
 lv=hPa?`,wind_speed_${hPa}hPa,wind_direction_${hPa}hPa`:'',all=hPa?',freezing_level_height'+WL.map(p=>`,wind_speed_${p}hPa,wind_direction_${p}hPa,temperature_${p}hPa,cloud_cover_${p}hPa`).join(''):'',get=async q=>{const r=await tf(`${OM}${at}&hourly=${q}`);if(!r.ok)throw r.status;return [].concat(await r.json()).map(x=>x.hourly)};
 const [main,multi]=await Promise.all([get(`visibility,weather_code,precipitation,cloud_cover_low,temperature_2m,dew_point_2m,wind_gusts_10m,wind_speed_10m,wind_direction_10m${all}`),
  get(`weather_code,precipitation,wind_gusts_10m${lv}&models=${BLEND_MODELS}`).catch(()=>null)]);return {main,multi}}
// what is flagged at one point and hour
// TAFs for the airports among these, keyed by ICAO
async function tafs(ids){const l=[...new Set(ids.filter(x=>/^[A-Z]{4}$/.test(x||'')))];if(!l.length)return {};
 const r=await reports(l).catch(()=>({}));return Object.fromEntries(l.map(i=>[i,r[i]?.[1]]))}
function look(W,k,i,hPa,vfr,ap,taf,name,alt){const h=W.main[k],base=h.cloud_cover_low[i]>=40?Math.max(0,Math.round((h.temperature_2m[i]-h.dew_point_2m[i])*4)*100):null,
 cc=hPa?h[`cloud_cover_${hPa}hPa`][i]:0,t=hPa?h[`temperature_${hPa}hPa`][i]:null;
 const w={ts:h.weather_code[i]>=95,vis:h.visibility[i],rain:h.precipitation[i]||0,base,agl:base,gust:h.wind_gusts_10m[i],ice:cc>=50&&t<=0&&t>=-20};
 const g=taf?tafAt(taf,new Date(h.time[i]+'Z')):null,tw=pfTafWind(g),best=pfTafBest(g),tok=(g||[]).flatMap(([,x])=>flagged(x)).filter(t=>!/KT$|^\d{4}$/.test(t));
 const hz=hazards(w),r=blend(hz,W.multi?modelsAt(W.multi[k],i):[],tok.length?[{id:`${ap} TAF`,tokens:[...new Set(tok)]}]:[],true);
 if(vfr&&cc>=50)r.list.push('cloud at your level');
 // turbulence is estimated: wind change with height at your level, and gusts near the ground
 const turb=hPa?column(h,i,alt).turbAlt:null;if(turb)r.list.push(`${turb} turbulence possible at your level`);
 if(pfGusty(h.wind_speed_10m[i],w.gust))r.list.push('turbulence near the ground from gusts');
 // at an airport the TAF's wind replaces the model's for the hours it covers
 const own=pfLimits(w.vis,tw??h.wind_speed_10m[i],tw==null?w.gust:0,ap&&(name||ap),P.minv,P.maxw);
 // a thunderstorm seen by only a few models warns but does not make the day red
 return {list:[...own,...r.list.map(x=>{const n=x.match(/^thunderstorm \((\d) of (\d)/);return n&&2*n[1]<n[2]&&!hz.list.includes('thunderstorm')?'possible thunderstorm (few models)':x.replace(/ \(\d of \d models\)/,'')})],red:own.length>0||r.colour==='#d32f2f',w,m:{vis:w.vis,dir:best?best.dir:h.wind_direction_10m?.[i]??null,wind:best?best.wind:h.wind_speed_10m[i],gust:best?best.gust:w.gust,base,rain:w.rain,temp:h.temperature_2m[i]??null}}}
const tz=()=>P.tz||'Africa/Cairo',lday=ms=>pfLocal(ms,tz()).slice(0,10),lhour=ms=>+pfLocal(ms,tz()).slice(11,13),ltime=ms=>pfLocal(ms,tz()).slice(11);
// the home base's own time zone, asked once per home point
async function homeZone(){const at=P.home.p.map(x=>x.toFixed(2)).join();if(P.tzAt===at)return;try{const j=await (await tf(`${OM}latitude=${P.home.p[0]}&longitude=${P.home.p[1]}&timezone=auto&forecast_days=1&hourly=visibility`)).json(),z=[].concat(j)[0].timezone;if(z){pfLocal(0,z);P.tz=z;P.tzAt=at;keep()}}catch(_){}}
const hour=(h,ms)=>Math.round((ms-Date.parse(h.time[0]+'Z'))/36e5);
const overWind=m=>!!P.maxw&&Math.max(m.wind||0,m.gust||0)>P.maxw,reading=m=>[pfKm(m.vis),overWind(m)?`<b class="pfw">${pfWindTxt(m.dir,m.wind,m.gust)}</b>`:pfWindTxt(m.dir,m.wind,m.gust),m.base==null?'no low cloud':`about ${m.base.toLocaleString('en-GB')} ft`,m.rain?`${m.rain.toFixed(1)} mm`:'—'];
// the pilot's own runways first, else the airport's from OurAirports; magnetic numbers are turned to true in Egypt (about 5° east)
const homeRwy=()=>{const [lat,lon]=P.home.p,u=pfRwy(P.rwy,RW[P.home.id],lat>21.5&&lat<32&&lon>24.5&&lon<37?5:0);RW['~home']=u&&u.length?u:RW[P.home.id]||[];return '~home'};
const inUse=(id,m)=>m.dir==null||!(m.wind>=3)?{n:null}:rwyEnds(id,m.dir,m.wind,m.gust).sort((a,b)=>b.head-a.head||a.x-b.x)[0];
// one hour's cells with the bad ones filled, then that hour's warnings in words
const mark=(v,red,yellow)=>red?`<b class="pfw">${v}</b>`:yellow?`<b class="pfy">${v}</b>`:v;
const homeCells=(m,list)=>[m.vis==null?'—':mark(m.vis>=10000?'10+':(m.vis/1000).toFixed(1),m.vis<Math.max(1500,P.minv||0),m.vis<5000),
 mark(pfShortWind(m.dir,m.wind,m.gust),overWind(m),m.gust>=30),m.temp==null?'—':Math.round(m.temp),m.base==null?'—':mark(m.base,false,m.base<1500),m.rain?mark(m.rain.toFixed(1),false,true):'—',
 pfByRed(list).map(x=>(pfRed(x)?'⛔ ':'⚠ ')+esc(x)).join(' · ')];
// the hourly table: an hour with a warning has its time filled and the warning written under it
function homeTable(hrs){return `<div class="pftab"><div class="scroll"><table><tr>${['LT','Vis km','Wind kt','Temp °C','Cloud ft','Rain mm'].map(h=>`<th>${h}</th>`).join('')}</tr>${pfRuns(hrs).map(([t,...v])=>{const why=v.pop(),time=t.replace(/:00| LT/g,'').replace(' to ','–');
 return `<tr>${[mark(time,why.includes('⛔'),!!why),...v].map(c=>`<td>${c}</td>`).join('')}</tr>${why?`<tr><td colspan="6" class="pfis${why.includes('⛔')?' pfisr':''}">${why}</td></tr>`:''}`}).join('')}</table></div></div>`}
async function homeOutlook(){const rid=homeRwy(),W=await fetchAt([P.home.p]),T=await tafs([P.home.id]),h=W.main[0],today=lday(Date.now()),at=h.time.map(t=>Date.parse(t+'Z'));
 return pfDates(today,lday(Date.now()+9*864e5),today).map(date=>{const hits=[],vis=[],gust=[],hrs=[],ms=[],use=[];let red=false;
  for(let i=0;i<h.time.length;i++){if(lday(at[i])!==date||h.weather_code[i]==null)continue;const r=look(W,0,i,0,false,P.home.id,T[P.home.id],homeName());red||=r.red;ms.push({where:'',list:[],...r.m});hits.push([lhour(at[i]),r.list]);hrs.push([lhour(at[i]),...homeCells(r.m,r.list)]);if(RW[rid].length)use.push({hour:lhour(at[i]),...inUse(rid,r.m)});if(r.w.vis!=null)vis.push(r.w.vis);if(r.w.gust!=null)gust.push(r.w.gust)}
  const temps=ms.map(m=>m.temp).filter(x=>x!=null);
  return {date,red,list:hits.length?pfDetail(pfMerge(hits),pfWorst(ms)[0],P.minv):['no forecast'],more:hrs.length?`${use.length?`<p class="pfrwy"><b>🛬 Runway in use / الممر المستخدم</b><br>${pfRwyLines(use).join('<br>')}</p>`:''}${homeTable(hrs)}<p><small>${RW[rid].length?'Wind: direction/speed, G gust. The runway is suggested from forecast wind; ATC and NOTAMs decide the runway in use.':'Add your home runways in My details to see the runway in use.'}</small></p>`:'',info:`${vis.length?`lowest visibility ${(Math.min(...vis)/1000).toFixed(1)} km`:''}${gust.length?`, strongest gust ${Math.round(Math.max(...gust))} kt`:''}${temps.length?`, temperature ${Math.round(Math.min(...temps))} to ${Math.round(Math.max(...temps))} °C`:''}`}})}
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
   const r=look(W,k,i,hPa,vfr,S[k].ap,T[S[k].ap],S[k].name,feet);red||=r.red;recs.push({where:S[k].name,p:S[k].p,eta:ltime(t),hour:lhour(t),list:r.list,red:r.red,...r.m});hits.push([lhour(t),r.list]);
   const names=W.multi?BLEND_MODELS.split(','):[],wind=pfWind(names.length?names.map(m=>[W.multi[k][`wind_speed_${hPa}hPa_${m}`]?.[i],W.multi[k][`wind_direction_${hPa}hPa_${m}`]?.[i]]):[[h[`wind_speed_${hPa}hPa`][i],h[`wind_direction_${hPa}hPa`][i]]]);
   if(wind){winds.push(wind);spread=Math.max(spread,wind.spread);models=Math.max(models,wind.n)}
   const rec=recs[recs.length-1],leg=Math.min(k,S.length-2);if(wind&&gc(S[leg].p,S[leg+1].p).nm>0.1)rec.xw=pfCross(wind.spd,wind.dir,course(S[leg].p,S[leg+1].p));
   if(S[k].ap&&rec.dir!=null){const e=rwyEnds(S[k].ap===P.home.id?homeRwy():S[k].ap,rec.dir,rec.wind,rec.gust).sort((a,b)=>b.head-a.head)[0];if(e)rec.rx={kt:e.x,side:e.side==='L'?'left':'right',rw:e.n}}
   if(k<S.length-1){const d=S[k+1].x-S[k].x;let gs=ac.tas;if(wind&&d>0.1){const s=solve(ac.tas,course(S[k].p,S[k+1].p),wind.dir,wind.spd);gs=s.gs;worstHead=Math.max(worstHead,s.head)}
    if(gs<=0){red=true;hits.push([lhour(t),['wind stronger than your speed']]);gs=ac.tas/4}t+=d/gs*36e5}}
  return {dep,min:(t-dep)/6e4,red,hits,winds,recs,spread,models,worstHead,missing}};
 const low=top!=null&&f.u!=='A'&&feet<top+500,range=(v,fmt)=>{const a=fmt(Math.min(...v)),b=fmt(Math.max(...v));return a===b?a:`${a} to ${b}`};
 // with no takeoff time, try every hour of the day that is still ahead
 const ND=await fetch('notams.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
 const rows=days.map(date=>{const deps=f.t?[pfUtc(date,f.t,tz())]:[...Array(24)].map((_,h)=>pfUtc(date,pad2(h)+':00',tz())).filter(d=>+d>Date.now()-36e5);
  const all=deps.map(fly),ok=all.filter(x=>!x.missing);
  if(!ok.length)return {date,red:low,list:[deps.length?'no forecast for part of this flight yet':'no takeoff hour left today'],info:''};
  const list=pfMerge(ok.flatMap(x=>x.hits)),head=Math.max(...ok.map(x=>x.worstHead)),winds=ok.flatMap(x=>x.winds),w=pfWind(winds.map(x=>[x.spd,x.dir])),models=Math.max(...ok.map(x=>x.models)),spread=Math.max(...ok.map(x=>x.spread));
  if(low)list.unshift(`your level is within 500 ft of, or below, ground at ${top.toLocaleString('en-GB')} ft`);
  if(head>=30)list.push(`headwind up to ${Math.round(head)} kt`);
  const clear=ok.filter(x=>!low&&x.worstHead<30&&!x.hits.some(h=>h[1].length)).map(x=>lhour(+x.dep));
  const air=range(ok.map(x=>x.min),m=>`${Math.floor(Math.round(m)/60)} h ${Math.round(m)%60} min`);
  const when=f.t?`takeoff ${ltime(+ok[0].dep)} LT, flight time ${air}, back home ${ltime(+ok[0].dep+ok[0].min*6e4)} LT`:`flight time ${air} · takeoff hours with no flags: ${clear.length?pfRanges(clear):'none'}`;
  const rings=[],ymd=date.replace(/-/g,'');
  if(ND){for(const n of areaHits(Object.entries(ND.n).filter(([,v])=>v.i.startsWith('HE')&&v.s<=ymd+'2359'&&(!v.e||v.e>=ymd+'0000')),stops,feet).near)if(n.level&&n.nm<=1){rings.push(areaRing(n.shape));list.push(`route meets NOTAM danger or restricted area ${n.id} (top ${n.top.s})`)}}
  const wind_=c=>pfWindTxt(c.dir,c.wind,c.gust),isStop=c=>names.includes(c.where)&&!c.where.startsWith('between');
  const places=pfWorst(ok.flatMap(x=>x.recs)).map(c=>{const [vis,,base,rain]=reading(c);return {name:c.where,p:c.p,stop:isStop(c),level:c.red?'r':c.list.size?'y':'g',vis,base,rain,wind:wind_(c),over:overWind(c),temp:c.temp==null?'':`${Math.round(c.temp)} °C`,
   rx:c.rx?`${c.rx.kt} kt from ${c.rx.side}, RWY ${c.rx.rw}`:'',xw:c.xw?`${c.xw.kt} kt from ${c.xw.side}`:'',when:f.t?`overhead ${(v=>v.length>2?`${v[0]} to ${v[v.length-1]}`:v.join(' and '))([...new Set(ok[0].recs.filter(r=>r.where===c.where).map(r=>r.eta))])} LT`:c.hours.size?pfRanges(c.hours):'',issues:pfDetail([...c.list],c,P.minv)}});
  const more=(f.t?'':'<p class="warn">No takeoff time chosen: this covers every takeoff hour, so some warnings can be outside your flight. Set your takeoff time above and press Report.</p>')+pfMap(stops,places,rings);
  const worst=pfWorst(ok.flatMap(x=>x.recs).map(r=>({...r,where:''})))[0];
  return {date,red:low||(f.t?ok[0].red:ok.every(x=>x.red)),list:pfDetail(list,worst,P.minv),more,fuel:[range(ok.map(x=>x.min),hm),range(ok.map(x=>x.min),m=>Math.round(m/60*burn).toLocaleString('en-GB'))],info:`${ND?'':'NOTAM areas NOT checked (list did not load) · '}${when} · lowest visibility ${pfKm(worst.vis)} · ${worst.temp==null?'':`highest temperature ${Math.round(worst.temp)} °C · `}${worst.base==null?'no low cloud':`lowest cloud base about ${worst.base.toLocaleString('en-GB')} ft`} · wind at your level about ${w?`${pad(w.dir)}° ${Math.round(w.spd)} kt`:'not available'}${models>1?` · ${models} models, up to ${Math.round(spread)} kt apart`:' · one model only'}`}});
 return {rows,burn,head:`<p><b>${esc(f.name)}</b>: ${Math.round(nm)} nm at ${lvTxt(f)}, ${esc(ac.n)} at ${ac.tas} kt. ${S.filter(s=>s.id).length?`TAF airports on the route: ${S.filter(s=>s.id).map(s=>s.id).join(' ')}. `:''}${top!=null?`Highest ground sampled ${top.toLocaleString('en-GB')} ft (spot heights, obstacles not checked).`:'Terrain could not be checked.'}</p><p>${P.minv||P.maxw?`Your limits: ${[P.minv&&`visibility ${P.minv} m`,P.maxw&&`landing wind ${P.maxw} kt`].filter(Boolean).join(', ')}.`:'No personal limits set in your profile.'}</p><p><small>Visibility and airport wind: TAF near airports when it covers the hour, else the models. Storm, rain, gusts and wind: ECMWF, GFS, ICON, GEM and Météo-France compared. Turbulence is an estimate from wind change with height and from gusts, not an official forecast: check SIGMET and the significant weather chart. Dust and sand show only where they lower visibility or appear in a TAF. Further days are less reliable. Advisory only.</small></p>`}}
// flags for the next 10 days: home base and every saved flight
let turn=0;
async function run(){const me=++turn,out=$('pout'),head=box.querySelector('summary b');head.textContent='👤 My profile / ملفي';if(!P.home)return out.textContent='';out.textContent='Checking the next 10 days…';
 try{await homeZone();const today=lday(Date.now()),days=pfDates(today,lday(Date.now()+9*864e5),today),home_=await homeOutlook(),R=[];
  for(const f of P.flights)R.push([f.name,(await routine({...f,t:f.to||''},days)).rows,f.to?`takeoff ${f.to} LT`:'any takeoff hour']);if(me!==turn)return;
  const flags=[[homeName(),home_],...R].flatMap(([n,rows])=>rows.filter(r=>r.list.length).map(r=>`${day(new Date(r.date))} · ${n}: ${r.list.join(', ')}`));
  if(flags.length)head.innerHTML+=` <span style="color:#ffd34d">· ⚠ ${flags.length} flags, next 10 days</span>`;
  out.innerHTML=`<h3>⚠ Next 10 days / الأيام العشرة (${flags.length} flagged)</h3><p><small>Tap a day to see what is wrong and where.</small></p>${card('🏠 '+homeName(),home_)}${R.map(([n,rows,when])=>card(`✈ ${n} · ${when}`,rows)).join('')}<p><small>All times are home base local time (LT). TAF and METAR texts stay in Zulu. Checked when this page is open.</small></p>`;
  for(const c of out.querySelectorAll('.pfc'))c.querySelectorAll('.pfb').forEach(b=>b.onclick=()=>{const days=c.querySelectorAll('.pfday'),show=!days[b.dataset.i].open;
   days.forEach((d,i)=>d.open=show&&i==b.dataset.i);c.querySelectorAll('.pfb').forEach(x=>x.setAttribute('aria-expanded',show&&x===b))});
  const key=flags.join('|');if(flags.length&&key!==P.told&&window.Notification?.permission==='granted'){const r=await navigator.serviceWorker?.ready;r?.showNotification(`${flags.length} weather flags`,{body:flags.slice(0,3).join('\n'),tag:'profile',icon:'icon.svg'});P.told=key;keep()}
 }catch(_){if(me===turn)out.textContent='Weather could not be loaded for your profile: reload to try again.'}}
$('pbell').onclick=async()=>{if(!window.Notification||await Notification.requestPermission()!=='granted')return $('pmsg').textContent='Notifications are blocked or not supported here.';
 $('pmsg').textContent='Alerts on: you are notified when the app is open and the flags change. It cannot alert while closed.';delete P.told;run()};
async function drawMap(el){el.dataset.done=1;try{await leaflet()}catch(_){el.textContent='Map could not be loaded; the details are listed below.';return}
 const {stops,places,rings}=JSON.parse(decodeURIComponent(el.dataset.m)),map=L.map(el,{scrollWheelZoom:false,dragging:!L.Browser.mobile});
 L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',{attribution:'Map © Esri'}).addTo(map);
 map.fitBounds(L.latLngBounds([...stops,...places.map(c=>c.p)]),{padding:[45,75],maxZoom:11});
 for(const r of rings)L.polygon(r,{color:'#ff9500',weight:2}).addTo(map);
 L.polyline(stops,{color:'#1463ff',weight:4}).addTo(map);
 const labels=[];places.forEach((c,i)=>{const t=x=>esc(String(x)),short=x=>x.replace('over 10 km','10+ km').replace('no low cloud','none').replace('about ','').replace(' kt, gust ','G').replace(/ kt$/,''),
  txt=`<b>${i+1}. ${t(c.name)}</b><br>👁 ${t(short(c.vis))} ☁ ${t(short(c.base))}<br>💨 ${c.over?`<b class="pfw">${t(short(c.wind))}</b>`:t(short(c.wind))}${c.xw?` ⟂ ${t(c.xw.split(' ')[0])}`:''}${c.issues.length?` ⚠${c.issues.length}`:''}`;
  const m=L.marker(c.p,{icon:L.divIcon({className:`pfn ${c.level}`,html:i+1,iconSize:[26,26]})}).addTo(map);
  c.stop?m.bindTooltip(txt,{permanent:true}):m.bindPopup(txt);if(c.stop)labels.push([m,txt])});
 // put each label on the first free side of its point; if none is free, it opens on a tap instead
 const fit=()=>{const box_=el.getBoundingClientRect(),taken=[...el.querySelectorAll('.pfn')].map(n=>n.getBoundingClientRect()),hit=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
  for(const [m,txt] of labels){m.unbindTooltip().unbindPopup();if(!['right','left','top','bottom'].some(direction=>{m.bindTooltip(txt,{permanent:true,direction,offset:[direction==='right'?12:direction==='left'?-12:0,direction==='top'?-12:direction==='bottom'?12:0]});const r=m.getTooltip().getElement().getBoundingClientRect();
    if(r.left>=box_.left&&r.right<=box_.right&&r.top>=box_.top&&r.bottom<=box_.bottom&&!taken.some(t=>hit(r,t))){taken.push(r);return true}m.unbindTooltip();return false}))m.bindPopup(txt)}};
 map.on('zoomend',fit);fit()}
box.addEventListener('toggle',()=>{for(const el of box.querySelectorAll('.pfmap:not([data-done])'))if(el.offsetParent)drawMap(el)},true);
ready.then(()=>{draw();if(P.home){run()}})}
