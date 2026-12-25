// Optional exit point after take-off and entry point before landing, picked on the map. Uses pickPin from flightui.js.
for(const [id,pin,of,after,label] of [['xp','PIN3','from','to','Exit point from departure (optional) / نقطة الخروج من مطار الإقلاع'],['ep','PIN4','to','xp','Entry point to destination (optional) / نقطة الدخول لمطار الوصول']]){
 const l=document.createElement('label');l.innerHTML=`${label}<span style="display:flex;gap:6px"><input id="${id}" readonly placeholder="none / لا يوجد"><button type="button" aria-label="Pick on the map / اختر من الخريطة" style="float:none;font-size:20px;min-width:52px;margin:0">📍</button><button type="button" aria-label="Clear / مسح" style="float:none;min-width:44px;margin:0">✕</button></span>`;
 $(after).closest('label').after(l);
 const i=$(id),[pick,clear]=l.querySelectorAll('button');
 // pickPin writes the pin id into .value once the point is confirmed
 pick.onclick=()=>pickPin({get value(){return i.dataset.on?pin:''},set value(v){i.dataset.on=1;i.value=DB.ap[v][1]}},pin,$(of));
 clear.onclick=()=>{delete i.dataset.on;i.value=''};$(of).addEventListener('change',clear.onclick)}
