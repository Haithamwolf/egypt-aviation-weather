// Own route points between From and To, then one of three route choices. Uses pickPin from flightui.js and parsePoint from route.js.
const VIA=[];
{const box=document.createElement('div');box.innerHTML=`<label>Points on the way / نقاط الطريق<select id="vt">${[['any','Any kind / أي نوع'],['airport','Airport or aerodrome / مطار'],['fix','Fix (waypoint) / نقطة ملاحية'],['vor','VOR'],['airway','Airway / ممر جوي'],['coordinates','Coordinates / إحداثيات'],['map','Pin on the map / من الخريطة']].map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select><span style="display:flex;gap:6px"><input id="vp" list="vplist" autocomplete="off" placeholder="Type or choose / اكتب أو اختر" style="min-width:0;flex:1"><button type="button" style="float:none;margin:0;white-space:nowrap">➕ Add / أضف</button><button type="button" aria-label="Pick on the map / اختر من الخريطة" style="float:none;font-size:20px;min-width:52px;margin:0">📍</button></span></label><datalist id="vplist"></datalist><p><small>Coordinates like 3007N03125E or 30.12 31.40. Add as many as you like, in flying order.</small></p><p class="warn" style="color:#000" hidden></p><ol style="list-style:none;padding:0"></ol><fieldset style="border:1px solid #9cf;border-radius:8px"><legend>Route choice / اختيار المسار</legend>${[['mine','My points only, with advice / نقاطي فقط مع التنبيهات'],['auto','System suggestion (terrain, weather, airways) / اقتراح النظام'],['both','My points + suggestions between them / نقاطي مع الاقتراحات']].map(([v,t],k)=>`<label style="display:flex;gap:8px;align-items:center"><input type="radio" name="rmode" value="${v}"${k?'':' checked'} style="width:22px;height:22px;flex:none">${t}</label>`).join('')}<small>With no points added, the system suggestion is used.</small></fieldset>`;
 $('to').closest('label').after(box);
 const i=box.querySelector('#vp'),[add,map]=box.querySelectorAll('button'),warn=box.querySelector('p.warn'),list=box.querySelector('ol');
 const draw=()=>list.replaceChildren(...VIA.map((v,k)=>{const li=document.createElement('li');li.innerHTML=`<span style="flex:1"><span dir="ltr">${k+1}. ${esc(v.id)}</span> <small>${v.kind}</small></span>`;li.style.cssText='display:flex;align-items:center;gap:4px';
  const lv=document.createElement('input');lv.type='number';lv.value=v.lv||'';lv.placeholder=$('rules').value==='V'?'ft':'FL';lv.setAttribute('aria-label','Level from this point / الارتفاع من هذه النقطة');lv.style.cssText='width:88px;min-width:0;margin:2px';lv.oninput=()=>v.lv=lv.value;li.append(lv);
  for(const [t,label,fn] of [['↑','Up / فوق',()=>k&&VIA.splice(k-1,2,VIA[k],VIA[k-1])],['↓','Down / تحت',()=>VIA.splice(k,2,...[VIA[k+1],VIA[k]].filter(Boolean))],['✕','Remove / مسح',()=>VIA.splice(k,1)]]){
   const b=document.createElement('button');b.type='button';b.textContent=t;b.setAttribute('aria-label',label);b.style.cssText='float:none;width:auto;min-width:40px;margin:2px';b.onclick=()=>{fn();draw()};li.append(b)}return li}));
 const name=p=>`${Math.abs(p[0]).toFixed(3)}${p[0]<0?'S':'N'} ${Math.abs(p[1]).toFixed(3)}${p[1]<0?'W':'E'}`;
 window.addPoint=(pt)=>{VIA.push({...pt,id:pt.id||name(pt.p)});i.value='';warn.hidden=true;draw()};
 window.takePoint=async()=>{if(!i.value.trim())return true;await ready;let kml={};try{kml=JSON.parse(localStorage.getItem('mywp'))||{}}catch(_){}
  const last=VIA[VIA.length-1],dep=DB.ap[code($('from').value)],pt=parsePoint(i.value,DB,kml,last&&last.p?last.p:dep?[dep[3],dep[4]]:[30.1,31.4],kind.value==='map'?'any':kind.value);
  if(!pt){warn.textContent=`Point not found: ${i.value}. Check the kind chosen above, then use an ICAO code, VOR, fix, airway or coordinates. / النقطة غير موجودة`;warn.hidden=false;return false}addPoint(pt);return true};
 add.onclick=takePoint;i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();takePoint()}};
 map.onclick=()=>pickPin({get value(){return ''},set value(v){const a=DB.ap[v];addPoint({p:[a[3],a[4]],kind:'map point'})}},'PIN3',VIA.length?$('to'):$('from'));
 const kind=box.querySelector('#vt'),choices={airport:()=>Object.entries(DB.ap).filter(([k])=>k.startsWith('HE')).map(([k,a])=>[k,a[1]||a[0]]),fix:()=>awpList().map(f=>[f.id,'fix']),vor:()=>[...new Set(DB.vor.map(v=>v[0]))].map(v=>[v,'VOR']),airway:()=>airways().map(r=>[r,'airway'])};
 const fill=()=>{const f=choices[kind.value];box.querySelector('datalist').replaceChildren(...(f?f():kind.value==='any'?Object.values(choices).flatMap(c=>c()):[]).map(([v,t])=>new Option(t,v)));
  i.placeholder=kind.value==='coordinates'?'3007N03125E or 30.12 31.40':kind.value==='map'?'Press 📍 to choose / اضغط 📍':'Type or choose / اكتب أو اختر'};
 kind.onchange=()=>{i.value='';fill();if(kind.value==='map')map.click()};ready.then(fill)}
const routeMode=()=>document.querySelector('[name=rmode]:checked').value;
{const box=document.createElement('fieldset');box.style.cssText='border:1px solid #9cf;border-radius:8px';
 box.innerHTML=`<legend>Level choice / اختيار الارتفاع</legend>${[['mine','My levels only, with advice / ارتفاعاتي فقط مع التنبيهات'],['auto','System suggestion (terrain, weather, wind) / اقتراح النظام'],['both','My levels + suggestions for the rest / ارتفاعاتي مع الاقتراحات']].map(([v,t],k)=>`<label style="display:flex;gap:6px;align-items:center"><input type="radio" name="lmode" value="${v}"${k?'':' checked'} style="width:auto;margin:0"> ${t}</label>`).join('')}<p><small>Flight level above is the level at departure. To change level on the way, add a point and type the level next to it. Left blank: option 1 keeps the earlier level, option 3 suggests one.</small></p>`;
 $('fl').closest('label').after(box);
 $('rules').addEventListener('change',()=>{for(const v of VIA)v.lv='';for(const e of document.querySelectorAll('ol input[type=number]')){e.value='';e.placeholder=$('rules').value==='V'?'ft':'FL'}})}
const levelMode=()=>document.querySelector('[name=lmode]:checked').value;

// The pilot's own waypoints (a KML exported from ForeFlight or Google Earth). Read in the browser and kept on this device only.
{const box=document.createElement('details');box.innerHTML=`<summary>My waypoints / نقاطي (KML)</summary><p><small>Read on this device and saved here only, never uploaded or published. Choosing a point sends its position to the free weather and map services, as a map pin does. / تُحفظ على جهازك فقط.</small></p><input type="file" accept=".kml"><input list="mywps" placeholder="Name / الاسم" autocomplete="off"><datalist id="mywps"></datalist><p></p><small></small>`;
 $('gobtn').before(box);
 const [file,pick]=box.querySelectorAll('input'),list=box.querySelector('datalist'),row=box.querySelectorAll('p')[1],note=box.querySelectorAll('small')[1];
 let W={};
 const show=()=>{const n=Object.keys(W);list.replaceChildren(...n.map(k=>new Option(k)));note.textContent=n.length?`${n.length} points saved on this device`:'No points loaded / لا توجد نقاط'};
 const save=()=>{try{localStorage.setItem('mywp',JSON.stringify(W))}catch(_){}show()};
 try{W=JSON.parse(localStorage.getItem('mywp'))||{}}catch(_){}
 file.onchange=async()=>{const f=file.files[0];if(!f)return;const found={};
  for(const p of new DOMParser().parseFromString(await f.text(),'text/xml').getElementsByTagName('Placemark')){
   const name=p.getElementsByTagName('name')[0]?.textContent.trim(),[lon,lat]=(p.getElementsByTagName('Point')[0]?.getElementsByTagName('coordinates')[0]?.textContent||'').trim().split(',').map(Number);
   if(!name||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)continue;
   let key=name;for(let i=2;found[key];i++)key=`${name} (${i})`;found[key]=[lat,lon]}
  if(!Object.keys(found).length){note.textContent='No points found in that file / لم يتم العثور على نقاط';return}W=found;save()};
 for(const [label,pin,field] of [['From / من','PIN1','from'],['To / إلى','PIN2','to'],['Add point / أضف نقطة','via'],['Delete all / مسح الكل']]){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='float:none;margin:3px;min-height:40px';row.append(b);
  b.onclick=async()=>{if(!pin){W={};return save()}
   const at=W[pick.value];if(!at){note.textContent='Choose a name from the list / اختر اسمًا من القائمة';return}
   await ready;if(pin==='via')addPoint({id:pick.value,p:at,kind:'saved'});else{await setPin(pin,...at);DB.ap[pin][0]=DB.ap[pin][1]=pick.value;const x=$(field);x.value=pin;x.dispatchEvent(new Event('change'))}
   note.textContent=`${pick.value}: ${label}`}}
 show()}
