// Own route points between From and To, then one of three route choices. Uses pickPin from flightui.js and parsePoint from route.js.
const VIA=[],LVPH={F:'FL',M:'ft MSL',A:'ft AGL'};
{const box=document.createElement('div');box.innerHTML=`<ol style="list-style:none;padding:0;margin:0"></ol><div style="display:none;gap:6px;margin:4px 0"><input id="vp" autocomplete="off" autocapitalize="characters" placeholder="Airport, fix, VOR, airway, 30.12 31.40" aria-label="New point / نقطة جديدة" style="min-width:0;flex:1"><button type="button" aria-label="Pick on the map / اختر من الخريطة" style="float:none;font-size:20px;min-width:48px;margin:0">📍</button><button type="button" aria-label="Insert / إدراج" style="float:none;min-width:48px;margin:0">✓</button></div><div style="display:none;flex-wrap:wrap;gap:4px;margin:4px 0" role="group" aria-label="Point type / نوع النقطة">${[['any','Any'],['airport','Airport'],['fix','Fix'],['vor','VOR'],['airway','Airway'],['coordinates','Coords']].map(([v,t],k)=>`<button type="button" data-type="${v}" aria-pressed="${!k}" style="float:none;flex:1;min-width:0;margin:0;padding:4px;font-size:13px">${t}</button>`).join('')}</div><p class="warn" style="color:#000" hidden></p><button type="button" style="float:none;width:100%;margin:4px 0">➕ Add point / أضف نقطة</button>`;
 $('from').closest('label').after(box);
 const i=box.querySelector('#vp'),draft=i.parentElement,[map,ins]=draft.querySelectorAll('button'),types=draft.nextElementSibling,add=box.lastElementChild,warn=box.querySelector('p.warn'),list=box.querySelector('ol');
 const draw=()=>list.replaceChildren(...VIA.map((v,k)=>{const li=document.createElement('li');li.innerHTML=`<span style="flex:1"><span dir="ltr">${k+1}. ${esc(v.id)}</span> <small>${v.kind}</small></span>`;li.style.cssText='display:flex;align-items:center;gap:4px';
  const lv=document.createElement('input');lv.type='number';lv.value=v.lv||'';lv.placeholder=LVPH[unit()];lv.setAttribute('aria-label','Level from this point / الارتفاع من هذه النقطة');lv.style.cssText='width:74px;min-width:0;padding:4px';lv.oninput=()=>v.lv=lv.value;li.append(lv);
  for(const [t,label,fn] of [['↑','Up / فوق',()=>k&&VIA.splice(k-1,2,VIA[k],VIA[k-1])],['↓','Down / تحت',()=>VIA.splice(k,2,...[VIA[k+1],VIA[k]].filter(Boolean))],['✕','Remove / مسح',()=>VIA.splice(k,1)]]){
   const b=document.createElement('button');b.type='button';b.textContent=t;b.setAttribute('aria-label',label);b.style.cssText='float:none;width:auto;min-width:34px;margin:0;padding:4px 6px';b.onclick=()=>{fn();draw()};li.append(b)}return li}));
 const name=p=>`${Math.abs(p[0]).toFixed(3)}${p[0]<0?'S':'N'} ${Math.abs(p[1]).toFixed(3)}${p[1]<0?'W':'E'}`;
 let type='any';const setType=t=>{type=t;for(const b of types.children){const on=b.dataset.type===t;b.setAttribute('aria-pressed',on);b.style.background=on?'#0b3d91':'';b.style.color=on?'#fff':''}};
 const show=on=>{draft.style.display=types.style.display=on?'flex':'none';if(on)setType('any')};
 types.onclick=e=>{if(e.target.dataset.type){setType(e.target.dataset.type);i.focus()}};
 window.addPoint=(pt)=>{VIA.push({...pt,id:pt.id||name(pt.p)});i.value='';show(false);warn.hidden=true;draw()};
 window.takePoint=async()=>{if(!i.value.trim()){show(false);return true}await ready;let kml={};try{kml=JSON.parse(localStorage.getItem('mywp'))||{}}catch(_){}
  const last=VIA[VIA.length-1],dep=DB.ap[code($('from').value)],pt=parsePoint(i.value,DB,kml,last&&last.p?last.p:dep?[dep[3],dep[4]]:[30.1,31.4],type);
  if(!pt){warn.textContent=`Point not found: ${i.value}. Use an ICAO code, VOR, fix, airway or coordinates (3007N03125E or 30.12 31.40). / النقطة غير موجودة`;warn.hidden=false;return false}addPoint(pt);return true};
 add.onclick=async()=>{if(!await takePoint())return;show(true);i.focus()};
 ins.onclick=takePoint;i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();takePoint()}};
 map.onclick=()=>pickPin({get value(){return ''},set value(v){const a=DB.ap[v];addPoint({p:[a[3],a[4]],kind:'map point'})}},'PIN3',VIA.length?$('to'):$('from'));
 const choice=document.createElement('fieldset');choice.style.cssText='border:0;padding:0;margin:8px 0;display:flex;gap:6px;flex-wrap:wrap';
 choice.innerHTML=`<legend style="padding:0">Route / المسار</legend>${[['mine','My points','نقاطي'],['auto','Suggested','اقتراح'],['both','Both','الاثنين']].map(([v,t,a],k)=>`<label style="display:flex;flex:1;gap:4px;align-items:center;justify-content:center;border:1px solid #9cf;border-radius:8px;padding:6px 4px;margin:0;font-size:14px"><input type="radio" name="rmode" value="${v}"${v==='both'?' checked':''} style="width:auto;margin:0"> <span>${t}<br><small>${a}</small></span></label>`).join('')}`;
 $('to').closest('label').after(choice)}
const routeMode=()=>document.querySelector('[name=rmode]:checked').value;
{const box=document.createElement('fieldset');box.style.cssText='border:1px solid #9cf;border-radius:8px';
 box.innerHTML=`<legend>Level choice / اختيار الارتفاع</legend>${[['mine','My levels only, with advice / ارتفاعاتي فقط مع التنبيهات'],['auto','System suggestion (terrain, weather, wind) / اقتراح النظام'],['both','My levels + suggestions for the rest / ارتفاعاتي مع الاقتراحات']].map(([v,t],k)=>`<label style="display:flex;gap:6px;align-items:center"><input type="radio" name="lmode" value="${v}"${v==='both'?' checked':''} style="width:auto;margin:0"> ${t}</label>`).join('')}<p><small>Flight level above is the level at departure. To change level on the way, add a point and type the level next to it. Left blank: option 1 keeps the earlier level, option 3 suggests one.</small></p>`;
 $('unitrow').after(box);
 for(const el of [$('rules'),$('unitrow')])el.addEventListener('change',()=>{for(const v of VIA)v.lv='';for(const e of document.querySelectorAll('ol input[type=number]')){e.value='';e.placeholder=LVPH[unit()]}})}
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
   await ready;if(pin==='via')addPoint({id:pick.value,p:at,kind:'saved'});else{const r=await setPin(pin,...at);if(r===pin)DB.ap[pin][0]=DB.ap[pin][1]=pick.value;const x=$(field);x.value=r;x.dispatchEvent(new Event('change'))}
   note.textContent=`${pick.value}: ${label}`}}
 show()}
