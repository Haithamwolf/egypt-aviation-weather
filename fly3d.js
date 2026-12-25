// 3D view of the flight folder route: terrain, flight path and forecast weather along it.
// Free only: Open-Meteo (weather, ground height) and terrain tiles (AWS open data), plotly.js (loaded when the button is pressed).
(()=>{
const box=document.createElement('div');box.className='box';box.id='fly3d';box.hidden=true;
box.innerHTML=`<h3>3D route and weather / خط السير والطقس بالأبعاد الثلاثة</h3><button type="button" style="float:none">Show 3D view / عرض ثلاثي الأبعاد</button><div class="msg"></div><div class="ctl" hidden><p>${[['in','＋ Zoom / تكبير'],['out','－ Zoom / تصغير'],['top','From above / من أعلى'],['side','From the side / من الجانب'],['reset','Reset / إعادة'],['big','⛶ Bigger / ملء الشاشة']].map(([k,t])=>`<button type="button" data-k="${k}" style="float:none;margin:3px;min-height:40px">${t}</button>`).join('')}</p><label>Fly along the route / تتبع خط السير<input type="range" min="0" value="0" style="width:100%;direction:ltr"></label><p class="info" style="direction:ltr;text-align:center"></p></div><div class="plot" style="direction:ltr"></div><div class="list"></div>`;
// the boxes sit inside the white briefing pack: keep their own text light
document.head.append(Object.assign(document.createElement('style'),{textContent:'#satbox,#fly3d{background:#14305a}#satbox,#satbox h3,#satbox small,#fly3d,#fly3d h3,#fly3d h4,#fly3d label,#fly3d p,#fly3d li,#fly3d small{color:#eef!important}'}));
const sat=document.getElementById('satbox'),out=document.getElementById('out');(sat||out).after(box);
const btn=box.querySelector('button'),ctl=box.querySelector('.ctl'),slide=ctl.querySelector('input'),info=ctl.querySelector('.info'),msg=box.querySelector('.msg'),plot=box.querySelector('.plot'),list=box.querySelector('.list'),val=i=>document.getElementById(i).value;
let route=null,run=0;
const big=on=>{box.style.cssText=on?'position:fixed;inset:0;z-index:9999;margin:0;overflow:auto;background:#14305a;color:#fff':'';if(window.Plotly&&plot.data)Plotly.relayout(plot,{height:on?Math.max(360,innerHeight-190):620})};
const windy=window.windySetup;
window.windySetup=(key,path,A,B)=>{windy(key,path,A,B);if(key!=='low'||!A)return;route={path,A,B};run++;box.hidden=false;big(false);ctl.hidden=true;
 const next=[...out.querySelectorAll('h2.sec')].find(h=>h.textContent.startsWith('03'));if(next)next.before(...[sat,box].filter(Boolean));btn.disabled=false;plot.innerHTML=list.innerHTML=msg.textContent=''};
const HT={1000:360,925:2500,850:4800,700:9900,600:13800,500:18300,400:23600,300:30100,250:34000,200:38600},
nm=([a,o],[b,p])=>{const r=Math.PI/180,x=(p-o)*r*Math.cos((a+b)/2*r),y=(b-a)*r;return Math.hypot(x,y)*3440},
get=async u=>{const r=await fetch(u);if(!r.ok)throw Error(r.status===429?'the free weather service is busy, wait one minute and press again / الخدمة مشغولة، أعد المحاولة بعد دقيقة':'weather server '+r.status);return r.json()},
vec=(d,s)=>[s*Math.sin(d*Math.PI/180),s*Math.cos(d*Math.PI/180)],
lib=()=>window.Plotly?0:new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/plotly.js-gl3d-dist-min@2.35.2/plotly-gl3d.min.js';s.onload=ok;s.onerror=()=>no(Error('3D library did not load'));document.head.append(s)});
// ground height from the open terrain tiles (no key, no request limit)
async function terrain(gx,gy){const z=Math.max(3,Math.min(9,Math.floor(Math.log2(360/(gx[gx.length-1]-gx[0])*3)))),N=2**z,tiles={},
 px=o=>(o+180)/360*N,py=a=>(1-Math.asinh(Math.tan(a*Math.PI/180))/Math.PI)/2*N,
 tile=(x,y)=>tiles[x+'/'+y]??=new Promise((ok,no)=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);ok(g.getImageData(0,0,256,256).data)};i.onerror=()=>no(Error('terrain did not load'));i.src=`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`});
 return Promise.all(gy.map(a=>Promise.all(gx.map(async o=>{const x=px(o),y=py(a),d=await tile(Math.floor(x),Math.floor(y)),k=(Math.floor(y%1*256)*256+Math.floor(x%1*256))*4;return Math.max(0,(d[k]*256+d[k+1]+d[k+2]/256-32768)*3.281)}))))}
// n points spaced evenly along the path
const sample=(path,n)=>{const d=[0];for(let i=1;i<path.length;i++)d.push(d[i-1]+nm(path[i-1],path[i]));const T=d[d.length-1];
 return [...Array(n)].map((_,k)=>{const s=T*k/(n-1);let i=1;while(i<d.length-1&&d[i]<s)i++;const f=(s-d[i-1])/((d[i]-d[i-1])||1),a=path[i-1],b=path[i];return {lat:a[0]+(b[0]-a[0])*f,lon:a[1]+(b[1]-a[1])*f,s,T}})};
async function draw(){const me=++run;btn.disabled=true;msg.textContent='Loading… / جار التحميل';
 try{
 const vfr=val('rules')==='V',cruise=+val('fl')*(vfr?1:100),tas=+val('tas'),t=val('date')+'T'+val('time'),
  dep=val('tz')==='Z'?new Date(t+':00Z'):window.cairoToDate?cairoToDate(t):new Date(t+':00+02:00');
 const total=sample(route.path,2)[1].T,P=sample(route.path,Math.round(Math.min(30,Math.max(16,total/30))));
 // ponytail: straight climb and descent at about 3 NM per 1,000 ft, not the aircraft's real profile
 const ramp=Math.min(total*.4,cruise/1000*3);
 P.forEach(p=>{p.alt=cruise*Math.min(1,p.s/ramp,(total-p.s)/ramp);p.time=new Date(+dep+p.s/tas*36e5)});
 const lev=Object.keys(HT).map(Number).sort((a,b)=>Math.abs(HT[a]-cruise)-Math.abs(HT[b]-cruise)),L=lev[0],L2=lev[1];
 const lats=P.map(p=>p.lat),lons=P.map(p=>p.lon),mx=Math.max((Math.max(...lons)-Math.min(...lons))*.15,1.2),my=Math.max((Math.max(...lats)-Math.min(...lats))*.15,1.2),
  w=Math.min(...lons)-mx,e=Math.max(...lons)+mx,s=Math.min(...lats)-my,n=Math.max(...lats)+my,G=50,
  gx=[...Array(G)].map((_,i)=>w+(e-w)*i/(G-1)),gy=[...Array(G)].map((_,i)=>s+(n-s)*i/(G-1));
 const f=a=>a.map(v=>v.toFixed(3)).join(),day=d=>d.toISOString().slice(0,10);
 const vars=['cloud_cover_low','cloud_cover_mid','cloud_cover_high','precipitation','weather_code','visibility','freezing_level_height','wind_gusts_10m',...[L,L2].flatMap(l=>[`wind_speed_${l}hPa`,`wind_direction_${l}hPa`]),`temperature_${L}hPa`];
 const [W,Z]=await Promise.all([get(`https://api.open-meteo.com/v1/forecast?latitude=${f(lats)}&longitude=${f(lons)}&hourly=${vars}&wind_speed_unit=kn&timezone=UTC&start_date=${day(dep)}&end_date=${day(P[P.length-1].time)}`),terrain(gx,gy),lib()]);
 if(me!==run)return;
 const ground=p=>Z[Math.round((p.lat-s)/(n-s)*(G-1))][Math.round((p.lon-w)/(e-w)*(G-1))];
 P.forEach((p,i)=>{const h=(Array.isArray(W)?W[i]:W).hourly,k=h.time.indexOf(new Date(+p.time+18e5).toISOString().slice(0,13)+':00');if(k<0)throw Error('no forecast for that date and time (about 16 days ahead at most)');
  const v=x=>h[x][k];p.g=ground(p);p.alt=Math.max(p.alt,p.g);
  p.low=v('cloud_cover_low');p.mid=v('cloud_cover_mid');p.high=v('cloud_cover_high');p.rain=v('precipitation');p.ts=v('weather_code')>=95;p.vis=v('visibility');p.frz=v('freezing_level_height')==null?null:v('freezing_level_height')*3.281;p.gust=v('wind_gusts_10m');
  p.dir=v(`wind_direction_${L}hPa`);p.spd=v(`wind_speed_${L}hPa`);p.temp=v(`temperature_${L}hPa`);
  const a=vec(p.dir,p.spd),b=vec(v(`wind_direction_${L2}hPa`),v(`wind_speed_${L2}hPa`)),shear=Math.hypot(a[0]-b[0],a[1]-b[1])/(Math.abs(HT[L]-HT[L2])/1000);
  // indicators only: wind change with height, or strong gusts when flying low
  p.turb=shear>=5||p.alt-p.g<5000&&p.gust>=30;
  const cover=p.alt<6500?p.low:p.alt<20000?p.mid:p.high;
  p.ice=p.temp<=0&&p.temp>=-20&&cover>=50&&Math.abs(p.alt-cruise)<1});
 const tip=p=>`${Math.round(p.s)} NM · ${p.time.toISOString().slice(11,16)}Z<br>${Math.round(p.alt).toLocaleString('en-GB')} ft · wind ${String(Math.round(p.dir)).padStart(3,'0')}/${Math.round(p.spd)} kt · ${Math.round(p.temp)}°C${p.ts?'<br>Thunderstorm':''}${p.turb?'<br>Turbulence possible':''}${p.ice?'<br>Icing possible':''}`;
 const s3=(name,pts,z,o)=>({type:'scatter3d',name,x:pts.map(p=>p.lon),y:pts.map(p=>p.lat),z:pts.map(z),...o});
 const data=[{type:'surface',x:gx,y:gy,z:Z,showscale:false,hovertemplate:'ground %{z:.0f} ft<extra></extra>',cmin:0,cmax:8000,colorscale:[[0,'#2b6c99'],[.004,'#2b6c99'],[.006,'#c9b98a'],[.25,'#a98e5f'],[.6,'#7d5f3c'],[1,'#e8e2d8']]},
  s3('Flight path / المسار',P,p=>p.alt,{mode:'lines',line:{color:'#ff1493',width:8},text:P.map(tip),hoverinfo:'text'}),
  s3('Ground track',P,p=>p.g+150,{mode:'lines',line:{color:'#111',width:3},hoverinfo:'skip',showlegend:false}),
  s3('',[P[0],P[P.length-1]],p=>p.g+400,{mode:'markers+text',marker:{size:5,color:'#ff1493'},text:[route.A,route.B],textposition:'top center',textfont:{color:'#fff',size:14},showlegend:false})];
 const step=Math.ceil(P.length/6),wp=P.filter((_,i)=>i%step===Math.floor(step/2));
 data.push(s3('Wind kt / الرياح',wp,p=>p.alt,{mode:'text',text:wp.map(p=>String(Math.round(p.dir)).padStart(3,'0')+'/'+Math.round(p.spd)),textposition:'top center',textfont:{color:'#ffe066',size:12},hoverinfo:'skip'}));
 // cloud blocks: bigger means more cover
 for(const [k,z,name] of [['low',4000,'Low cloud / سحب منخفضة'],['mid',12000,'Medium cloud / متوسطة'],['high',26000,'High cloud / عالية']]){const c=P.filter(p=>p[k]>=25);
  if(c.length)data.push(s3(name,c,()=>z,{mode:'markers',opacity:.45,marker:{size:c.map(p=>6+p[k]/6),color:k==='low'?'#cfd4da':k==='mid'?'#e9ecef':'#fff'},text:c.map(p=>`${name} ${p[k]}%`),hoverinfo:'text'}))}
 const rain=P.filter(p=>p.rain>=.1);
 if(rain.length)data.push({type:'scatter3d',name:'Rain / أمطار',mode:'lines',line:{color:'#2f9bff',width:5},x:rain.flatMap(p=>[p.lon,p.lon,null]),y:rain.flatMap(p=>[p.lat,p.lat,null]),z:rain.flatMap(p=>[p.g,4000,null]),hoverinfo:'name'});
 const FX=[['ts','Thunderstorm / عواصف رعدية','diamond','#ff2d2d',p=>p.ts,p=>p.alt],['turb','Turbulence / مطبات','x','#ff922b',p=>p.turb,p=>p.alt],['ice','Icing / تجمد','square','#22d3ee',p=>p.ice,p=>p.alt],['vis','Visibility under 5 km / رؤية ضعيفة','circle','#8b5a2b',p=>p.vis!=null&&p.vis<5000,p=>p.g+300]];
 const found=[];
 for(const [,name,symbol,color,test,z] of FX){const c=P.filter(test);if(!c.length)continue;
  data.push(s3(name,c,z,{mode:'markers',marker:{symbol,color,size:7},text:c.map(tip),hoverinfo:'text'}));
  const R=[];c.forEach(p=>{const i=P.indexOf(p),r=R[R.length-1];r&&r[1]===i-1?r[1]=i:R.push([i,i])});
  found.push(`<b style="color:${color}">${name}</b>: <span dir="ltr">${R.map(([a,b])=>`${Math.round(P[a].s)}${b>a?'–'+Math.round(P[b].s):''} NM`).join(', ')}</span>`)}
 if(P.every(p=>p.frz!=null))data.push(s3('Freezing level / مستوى التجمد',P,p=>p.frz,{mode:'lines',line:{color:'#74c0fc',width:4,dash:'dash'},hoverinfo:'name'}));
 if(rain.length)found.push('<b style="color:#2f9bff">Rain / أمطار</b> on the route');
 const ax=title=>({title,color:'#dfe8f5',gridcolor:'#4a5b78',zerolinecolor:'#4a5b78'});
 msg.textContent='';Plotly.purge(plot);
 await Plotly.newPlot(plot,data,{height:620,margin:{l:0,r:0,t:0,b:0},paper_bgcolor:'rgba(0,0,0,0)',font:{color:'#dfe8f5'},legend:{orientation:'h',y:-.02},
  scene:{aspectmode:'manual',aspectratio:{x:1.4,y:1.4*Math.max(.4,Math.min(1.5,(n-s)/((e-w)*.88))),z:.55},xaxis:ax('East'),yaxis:ax('North'),zaxis:{...ax('ft'),range:[0,Math.max(30000,cruise*1.15,...P.map(p=>p.frz||0))]},camera:{eye:{x:-.25,y:-1.55,z:.85}}}},{responsive:true,displayModeBar:false});
 const home={eye:{x:-.25,y:-1.55,z:.85},center:{x:0,y:0,z:0},up:{x:0,y:0,z:1}},S=()=>plot._fullLayout.scene,
  look=c=>Plotly.relayout(plot,{'scene.camera':c}),cam=()=>S()._scene.getCamera(),
  // a point in the plot's own camera units
  at=p=>{const k=S().aspectratio,one=(v,a,l)=>{const [lo,hi]=S()[a].range;return ((v-lo)/(hi-lo)-.5)*l};return {x:one(p.lon,'xaxis',k.x),y:one(p.lat,'yaxis',k.y),z:one(p.alt,'zaxis',k.z)}};
 const zoom=f=>{const c=cam(),m=c.center||home.center;look({...c,center:m,eye:{x:m.x+(c.eye.x-m.x)*f,y:m.y+(c.eye.y-m.y)*f,z:m.z+(c.eye.z-m.z)*f}})};
 ctl.querySelectorAll('button').forEach(b=>b.onclick=()=>{const k=b.dataset.k;
  if(k==='in')zoom(.7);else if(k==='out')zoom(1.4);else if(k==='top')look({...home,eye:{x:0,y:-.01,z:2.1}});
  else if(k==='side'){const a=at(P[0]),z=at(P[P.length-1]),x=z.y-a.y,y=a.x-z.x,d=2/(Math.hypot(x,y)||1),g=y>0?-d:d;look({...home,eye:{x:x*g,y:y*g,z:.15}})}
  else if(k==='reset'){slide.value=0;info.textContent='';look(home)}else big(box.style.position!=='fixed')});
 slide.max=P.length-1;slide.value=0;info.textContent='';
 slide.oninput=()=>{const p=P[+slide.value],m=at(p);look({...home,center:m,eye:{x:m.x-.15,y:m.y-.55,z:m.z+.3}});info.innerHTML=tip(p)};
 ctl.hidden=false;
 list.innerHTML=`<h4>Along the route / على خط السير</h4>${found.length?'<ul>'+found.map(x=>`<li>${x}</li>`).join('')+'</ul>':'<p>No thunderstorm, turbulence, icing, rain or low visibility flagged. / لا توجد مؤثرات ظاهرة.</p>'}<p><small>Use the buttons to zoom, or drag to turn, pinch or scroll to zoom and tap a point for details. Slide to fly along the route. Heights are exaggerated. Terrain: AWS open terrain tiles. Forecast model estimates at your departure time, with a simplified climb and descent: advisory only, use the official briefing.</small></p>`;
 }catch(x){msg.textContent='3D view failed: '+x.message}
 if(me===run)btn.disabled=false}
btn.onclick=draw;
})();
