// Home page: hourly 10-day graphs for one airport. One scale per factor, shared time axis.
(()=>{
const box=document.createElement('div');box.className='box';box.id='trend';document.getElementById('days').after(box);
box.innerHTML=`<h3></h3><select style="width:100%;font-size:1em;min-height:36px"></select><p class="now" style="min-height:4.2em;margin:8px 0"></p><div style="display:flex;direction:ltr"><svg class="ys" width="44" style="flex:none"></svg><div class="scroll" style="overflow-x:auto;flex:1"><svg class="plot" style="display:block;touch-action:pan-x pan-y"></svg></div></div><p><small></small></p>`;
const [h,sel,now,note]=['h3','select','.now','small'].map(q=>box.querySelector(q)),ys=box.querySelector('.ys'),svg=box.querySelector('.plot');
const C1='#3a8fe0',C2='#d9822b',PH=110,GAP=26,W=1500;
// key, English, Arabic, unit, series [field,colour,English,Arabic], fixed low, fixed high, warning lines, bars
const PANELS=[['Visibility','الرؤية','km',[['visibility',C1]],0,null,[5,3]],['Wind and gusts','الرياح والهبات','kt',[['wind_speed_10m',C1,'wind','الرياح'],['wind_gusts_10m',C2,'gusts','الهبات']],0,null,[25]],['Cloud cover','تغطية السحب','%',[['cloud_cover',C1]],0,100],['Rain','الأمطار','mm',[['precipitation',C1]],0,null,[],true],['Temperature','الحرارة','°C',[['temperature_2m',C1]]],['Pressure (QNH)','الضغط','hPa',[['pressure_msl',C1]]]];
const H=PANELS.length*(PH+GAP)+40,cache={};let D=null,built=null,at=-1;
const ar=()=>lang==='ar',day=t=>new Date(t+':00Z').toLocaleDateString(ar()?'ar-EG':'en-GB',{weekday:'short',day:'numeric',month:'numeric',timeZone:'UTC'}),
x=i=>i/(D.time.length-1)*(W-12)+6,fmt=v=>v==null?'–':String(Math.round(v*10)/10);
const readout=i=>{at=i;const o=D.time[i];
 now.innerHTML=`<b>${day(o)} <span dir="ltr">${o.slice(11,16)}</span></b><br>`+PANELS.map(([en,a,u,S])=>`${ar()?a:en}: <b dir="ltr">${S.map(([f])=>fmt(D[f][i])).join(' / ')} ${u}</b>`).join(' · ')+` · ${ar()?'اتجاه الرياح':'wind from'} <b dir="ltr">${D.wind_direction_10m[i]??'–'}°</b>`;
 const c=svg.querySelector('.cur');c.setAttribute('x1',x(i));c.setAttribute('x2',x(i));c.style.display=''};
function draw(){const n=D.time.length;let body='',axis='';
 D.time.forEach((t,i)=>{const hr=+t.slice(11,13);if(hr%6)return;
  body+=`<line x1="${x(i)}" x2="${x(i)}" y1="14" y2="${H-36}" stroke="#fff" opacity="${hr?.07:.3}"/><text x="${x(i)}" y="${H-8}" font-size="11" fill="#b9c8e0" text-anchor="middle">${String(hr).padStart(2,'0')}</text>`;
  if(!hr)body+=`<text x="${x(i)+4}" y="${H-24}" font-size="12" font-weight="700" fill="#fff">${day(t)}</text>`});
 PANELS.forEach(([en,a,u,S,lo,hi,warn=[],bars],k)=>{const all=S.flatMap(([f])=>D[f]).filter(v=>v!=null),top0=k*(PH+GAP)+20;
  let min=lo??Math.floor(Math.min(...all)-1),max=hi??Math.ceil(Math.max(...all,...warn,min+1)+(Math.max(...all,...warn)-min)*.05);if(!all.length){min=0;max=1}
  const y=v=>top0+PH-(v-min)/(max-min)*PH;
  for(const v of [min,(min+max)/2,max]){body+=`<line x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#fff" opacity=".12"/>`;axis+=`<text x="40" y="${y(v)+4}" font-size="11" fill="#dfe8f5" text-anchor="end">${fmt(v)}</text>`}
  for(const v of warn)if(v<max)body+=`<line x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#ffd34d" stroke-dasharray="4 4"/><text x="4" y="${y(v)-3}" font-size="10" fill="#ffd34d">${v} ${u}</text>`;
  axis+=`<text x="2" y="${top0-6}" font-size="11" font-weight="700" fill="#fff">${u}</text>`;
  S.forEach(([f,c],j)=>{if(bars){D[f].forEach((v,i)=>{if(v>0)body+=`<rect x="${x(i)-2}" y="${y(v)}" width="4" height="${y(0)-y(v)}" fill="${c}"/>`});return}
   let d='',pen=false;D[f].forEach((v,i)=>{if(v==null){pen=false;return}d+=(pen?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1);pen=true});
   body+=`<path d="${d}" fill="none" stroke="${c}" stroke-width="2"${j?' stroke-dasharray="6 3"':''}/>`});
  // panel name and legend
  body+=`<text x="8" y="${top0-6}" font-size="12" font-weight="700" fill="#fff">${ar()?a:en}</text>`+(S.length>1?S.map(([,c,se,sa],j)=>`<rect x="${140+j*70}" y="${top0-13}" width="14" height="4" fill="${c}"/><text x="${158+j*70}" y="${top0-6}" font-size="11" fill="#dfe8f5">${ar()?sa:se}</text>`).join(''):'')});
 svg.setAttribute('width',W);svg.setAttribute('height',H);ys.setAttribute('height',H);ys.innerHTML=axis;
 svg.innerHTML=body+`<line class="cur" y1="14" y2="${H-36}" stroke="#fff" stroke-width="1.5" style="display:none"/>`;
 const t=new Date(Date.now()+new Intl.DateTimeFormat('en-US',{timeZone:'Africa/Cairo',timeZoneName:'shortOffset'}).formatToParts().find(p=>p.type==='timeZoneName').value.slice(3)*36e5).toISOString().slice(0,13);
 readout(at<0?Math.max(0,D.time.findIndex(v=>v.startsWith(t))):Math.min(at,n-1))}
const labels=()=>{h.textContent=ar()?'رسم بياني لتوقعات 10 أيام':'10-day forecast graphs';
 note.textContent=ar()?'اسحب يمينًا ويسارًا للأيام التالية، واضغط على أي ساعة لقراءة القيم. التوقيت المحلي للقاهرة. الخط الأصفر المتقطع حد التنبيه. من نموذج تنبؤ (Open-Meteo) وتقل دقته بعد حوالي 5 أيام.':'Swipe sideways for later days; tap or point at any hour to read the values. Cairo local time. Dashed yellow lines are caution limits. Forecast model (Open-Meteo), less reliable after about 5 days.';
 const v=sel.value||'HECA';sel.innerHTML=A.map(a=>`<option value="${a[0]}">${a[0]} · ${ar()?a[2]:a[1]}</option>`).join('');sel.value=v;built=lang};
async function load(){const a=A.find(q=>q[0]===sel.value),code=a[0];at=-1;
 try{D=cache[code];if(!D){now.textContent='…';
   const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${a[3]}&longitude=${a[4]}&hourly=visibility,wind_speed_10m,wind_gusts_10m,wind_direction_10m,cloud_cover,precipitation,temperature_2m,pressure_msl&forecast_days=10&wind_speed_unit=kn&timezone=Africa%2FCairo`);
   if(!r.ok)throw Error(r.status);const j=(await r.json()).hourly;j.visibility=j.visibility.map(v=>v==null?null:v/1000);cache[code]=j;if(sel.value!==code)return;D=j}
  draw()}catch{D=null;svg.innerHTML=ys.innerHTML='';now.textContent=ar()?'تعذر تحميل البيانات، حاول بعد دقيقة.':'Could not load the data, try again in a minute.'}}
const pick=e=>{if(!D)return;const px=e.clientX-svg.getBoundingClientRect().left;readout(Math.max(0,Math.min(D.time.length-1,Math.round((px-6)/(W-12)*(D.time.length-1)))))};
svg.onpointermove=e=>{if(e.pointerType==='mouse')pick(e)};svg.onclick=pick;
sel.onchange=load;
document.getElementById('lang').addEventListener('click',()=>setTimeout(()=>{if(built!==lang){labels();if(D)draw()}},0));
labels();load()})();
