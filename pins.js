// Optional exit point after take-off and entry point before landing, picked on the map. Uses pickPin from flightui.js.
for(const [id,pin,of,after,label] of [['xp','PIN3','from','to','Exit point from departure (optional) / نقطة الخروج من مطار الإقلاع'],['ep','PIN4','to','xp','Entry point to destination (optional) / نقطة الدخول لمطار الوصول']]){
 const l=document.createElement('label');l.innerHTML=`${label}<span style="display:flex;gap:6px"><input id="${id}" readonly placeholder="none / لا يوجد"><button type="button" aria-label="Pick on the map / اختر من الخريطة" style="float:none;font-size:20px;min-width:52px;margin:0">📍</button><button type="button" aria-label="Clear / مسح" style="float:none;min-width:44px;margin:0">✕</button></span>`;
 $(after).closest('label').after(l);
 const i=$(id),[pick,clear]=l.querySelectorAll('button');
 // pickPin writes the pin id into .value once the point is confirmed
 pick.onclick=()=>pickPin({get value(){return i.dataset.on?pin:''},set value(v){i.dataset.on=1;i.value=DB.ap[v][1]}},pin,$(of));
 clear.onclick=()=>{delete i.dataset.on;i.value=''};$(of).addEventListener('change',clear.onclick)}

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
 for(const [label,pin,field] of [['From / من','PIN1','from'],['To / إلى','PIN2','to'],['Exit / خروج','PIN3','xp'],['Entry / دخول','PIN4','ep'],['Delete all / مسح الكل']]){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='float:none;margin:3px;min-height:40px';row.append(b);
  b.onclick=async()=>{if(!pin){W={};return save()}
   const at=W[pick.value];if(!at){note.textContent='Choose a name from the list / اختر اسمًا من القائمة';return}
   await ready;await setPin(pin,...at);DB.ap[pin][0]=DB.ap[pin][1]=pick.value;const x=$(field);
   if(pin<'PIN3'){x.value=pin;x.dispatchEvent(new Event('change'))}else{x.dataset.on=1;x.value=pick.value}
   note.textContent=`${pick.value}: ${label}`}}
 show()}
