// 3D view of the flight folder route: terrain, flight path and forecast weather along it.
// Free only: Open-Meteo (weather, ground height) and terrain tiles (AWS open data), plotly.js (loaded when the button is pressed).
(()=>{
const box=document.createElement('div');box.className='box';box.id='fly3d';box.hidden=true;
box.innerHTML=`<h3>3D route and weather / خط السير والطقس بالأبعاد الثلاثة</h3><button type="button" style="float:none">Show 3D view / عرض ثلاثي الأبعاد</button><div class="msg"></div><div class="ctl" hidden><label>Weather model / نموذج الطقس<select style="width:100%;min-height:36px"><option value="all">All models together, worst case / كل النماذج (الأسوأ)</option></select></label><p>${[['in','＋ Zoom / تكبير'],['out','－ Zoom / تصغير'],['top','From above / من أعلى'],['side','From the side / من الجانب'],['tall','↕ Height / الارتفاع'],['reset','Reset / إعادة'],['big','⛶ Bigger / ملء الشاشة']].map(([k,t])=>`<button type="button" data-k="${k}" style="float:none;margin:3px;min-height:40px">${t}</button>`).join('')}</p><label>Fly along the route / تتبع خط السير<input type="range" min="0" value="0" style="width:100%;direction:ltr"></label><p><a href="#vprof" class="jump">Flat side profile / المقطع الرأسي</a></p><p class="info" style="direction:ltr;text-align:center"></p></div><div class="plot" style="direction:ltr"></div><div class="list"></div>`;
// the boxes sit inside the white briefing pack: keep their own text light
document.head.append(Object.assign(document.createElement('style'),{textContent:'#fly3d .plot{background:#14305a;border-radius:8px}#satbox,#fly3d{background:#14305a}#satbox,#satbox h3,#satbox small,#fly3d,#fly3d h3,#fly3d h4,#fly3d label,#fly3d p,#fly3d li,#fly3d small{color:#eef!important}'}));
const sat=document.getElementById('satbox'),out=document.getElementById('out');(sat||out).after(box);
const btn=box.querySelector('button'),ctl=box.querySelector('.ctl'),slide=ctl.querySelector('input'),model=ctl.querySelector('select'),info=ctl.querySelector('.info'),msg=box.querySelector('.msg'),plot=box.querySelector('.plot'),list=box.querySelector('.list'),val=i=>document.getElementById(i).value;
// tall: height stretch chosen with the button, 0 = automatic (low flights are stretched more)
let route=null,run=0,tall=0;
const big=on=>{box.style.cssText=on?'position:fixed;inset:0;z-index:9999;margin:0;overflow:auto;background:#14305a;color:#fff':'';if(window.Plotly&&plot.data)Plotly.relayout(plot,{height:on?Math.max(360,innerHeight-190):620})};
const windy=window.windySetup;
window.windySetup=(key,path,A,B)=>{windy(key,path,A,B);if(key!=='low'||!A)return;route={path,A,B};run++;tall=0;box.hidden=false;big(false);ctl.hidden=true;
 const next=[...out.querySelectorAll('h2.sec')].find(h=>h.textContent.startsWith('03'));if(next)next.before(...[sat,box].filter(Boolean));btn.disabled=false;plot.innerHTML=list.innerHTML=msg.textContent=''};
const HT={1000:360,925:2500,850:4800,700:9900,600:13800,500:18300,400:23600,300:30100,250:34000,200:38600},
nm=([a,o],[b,p])=>{const r=Math.PI/180,x=(p-o)*r*Math.cos((a+b)/2*r),y=(b-a)*r;return Math.hypot(x,y)*3440},
get=async u=>{const r=await fetch(u);if(!r.ok)throw Error(r.status===429?'the free weather service is busy, wait one minute and press again / الخدمة مشغولة، أعد المحاولة بعد دقيقة':'weather server '+r.status);return r.json()},
vec=(d,s)=>[s*Math.sin(d*Math.PI/180),s*Math.cos(d*Math.PI/180)],
MODELS={ecmwf_ifs025:'ECMWF (Europe)',gfs_seamless:'GFS (USA)',icon_seamless:'ICON (Germany)',meteofrance_seamless:'Météo-France',gem_seamless:'GEM (Canada)'},
lib=()=>window.Plotly?0:new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/plotly.js-gl3d-dist-min@2.35.2/plotly-gl3d.min.js';s.onload=ok;s.onerror=()=>no(Error('3D library did not load'));document.head.append(s)});
// ground height from the open terrain tiles (no key, no request limit): returns feet at any point in the box
async function terrain(w,s,e,n,pts){const z=pts?10:Math.max(3,Math.min(10,Math.floor(Math.log2(360/Math.max(e-w,n-s)*4)))),N=2**z,tiles={},
 px=o=>(o+180)/360*N,py=a=>(1-Math.asinh(Math.tan(a*Math.PI/180))/Math.PI)/2*N,
 tile=(x,y)=>new Promise((ok,no)=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);tiles[x+'/'+y]=g.getImageData(0,0,256,256).data;ok()};i.onerror=()=>no(Error('terrain did not load'));i.src=`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`}),
 keys=new Set();if(pts)pts.forEach(p=>keys.add(Math.floor(px(p.lon))+'/'+Math.floor(py(p.lat))));else for(let x=Math.floor(px(w));x<=Math.floor(px(e));x++)for(let y=Math.floor(py(n));y<=Math.floor(py(s));y++)keys.add(x+'/'+y);
 const need=[...keys].map(k=>tile(...k.split('/').map(Number)));
 await Promise.all(need);
 return (a,o)=>{const x=px(Math.min(e,Math.max(w,o))),y=py(Math.min(n,Math.max(s,a))),d=tiles[Math.floor(x)+'/'+Math.floor(y)],k=(Math.floor(y%1*256)*256+Math.floor(x%1*256))*4;return (d[k]*256+d[k+1]+d[k+2]/256-32768)*3.281}}
// flyable profile: the asked level, raised early and smoothly (about 3 NM per 1,000 ft) to pass every ridge by CLEAR feet,
// never a line that copies each hill; within 600 ft per NM of the two airports so it still starts and ends there
function profile(t,CLEAR){const T=t[t.length-1].s,mid=t.filter(p=>p.s>5&&p.s<T-5);
 for(const p of t){let need=0;for(const q of mid)need=Math.max(need,q.g+CLEAR-Math.abs(p.s-q.s)*1000/3);
  p.alt=Math.max(p.want,p.g,Math.min(need,t[0].g+p.s*600,t[t.length-1].g+(T-p.s)*600))}
 return t}
// height above ground: stays at least agl over every sample, climbing and descending no steeper than `slope` ft per NM
// (about 500 ft/min at helicopter speed) instead of dipping into every gap between hills
const follow=(pts,agl,slope=200)=>pts.map(p=>pts.reduce((m,q)=>Math.max(m,q.g+agl-Math.abs(p.s-q.s)*slope),0));
// wind arrow as a line: tail, tip and two barbs, centred on the point and pointing where the wind blows to
function arrow(lat,lon,z,dir,nmLen){const to=(dir+180)*Math.PI/180,c=Math.cos(lat*Math.PI/180),
 at=(x,y,d,a)=>({lat:y+d*Math.cos(a)/60,lon:x+d*Math.sin(a)/60/c,z}),tail=at(lon,lat,-nmLen/2,to),tip=at(lon,lat,nmLen/2,to),
 barb=k=>at(tip.lon,tip.lat,nmLen*.35,to+k);
 return [tail,tip,barb(2.6),tip,barb(-2.6),null]}
// published summit heights, to check the terrain data on the spot: name, lat, lon, metres
const SUMMITS=[['Mt Catherine',28.5117,33.9525,2629],['Gebel Shayeb El Banat',26.9797,33.4864,2187]];
// n points spaced evenly along the path
const sample=(path,n)=>{const d=[0];for(let i=1;i<path.length;i++)d.push(d[i-1]+nm(path[i-1],path[i]));const T=d[d.length-1];
 return [...Array(n)].map((_,k)=>{const s=T*k/(n-1);let i=1;while(i<d.length-1&&d[i]<s)i++;const f=(s-d[i-1])/((d[i]-d[i-1])||1),a=path[i-1],b=path[i];return {lat:a[0]+(b[0]-a[0])*f,lon:a[1]+(b[1]-a[1])*f,s,T}})};
// each point of the line with the ground samples halfway to its neighbours; the terrain tiles are loaded for all of them,
// because a sample between two points can fall on a tile that neither point is on
const nearby=line=>line.map((p,i)=>{const near=[p];for(const q of [line[i-1],line[i+1]])if(q)for(const k of [.17,.34,.5])near.push({lat:p.lat+(q.lat-p.lat)*k,lon:p.lon+(q.lon-p.lon)*k});return near});
async function draw(){const me=++run;btn.disabled=true;msg.textContent='Loading… / جار التحميل';
 try{
 const un=unit(),agl=un==='A'?+val('fl'):0,cruise=un==='F'?+val('fl')*100:agl?window.cruiseMSL||agl:+val('fl'),tas=+val('tas'),t=val('date')+'T'+val('time'),
  dep=val('tz')==='Z'?new Date(t+':00Z'):window.cairoToDate?cairoToDate(t):new Date(t+':00+02:00');
 const total=sample(route.path,2)[1].T,P=sample(route.path,Math.round(Math.min(18,Math.max(14,total/35))));
 // ponytail: straight climb and descent at about 3 NM per 1,000 ft, not the aircraft's real profile
 const ramp=Math.min(total*.4,(agl||cruise)/1000*3);
 P.forEach(p=>{p.alt=cruise*Math.min(1,p.s/ramp,(total-p.s)/ramp);p.time=new Date(+dep+p.s/tas*36e5)});
 const lev=Object.keys(HT).map(Number).sort((a,b)=>Math.abs(HT[a]-cruise)-Math.abs(HT[b]-cruise)),L=lev[0],L2=lev[1];
 const lats=P.map(p=>p.lat),lons=P.map(p=>p.lon),mx=Math.max((Math.max(...lons)-Math.min(...lons))*.15,1.2),my=Math.max((Math.max(...lats)-Math.min(...lats))*.15,1.2),
  w=Math.min(...lons)-mx,e=Math.max(...lons)+mx,s=Math.min(...lats)-my,n=Math.max(...lats)+my,G=160,
  gx=[...Array(G)].map((_,i)=>w+(e-w)*i/(G-1)),gy=[...Array(G)].map((_,i)=>s+(n-s)*i/(G-1));
 const f=a=>a.map(v=>v.toFixed(3)).join(),day=d=>d.toISOString().slice(0,10);
 const vars=['cloud_cover_low','cloud_cover_mid','cloud_cover_high','precipitation','weather_code','visibility','freezing_level_height','wind_gusts_10m',...[L,L2].flatMap(l=>[`wind_speed_${l}hPa`,`wind_direction_${l}hPa`]),`temperature_${L}hPa`];
 const line=sample(route.path,700),around=nearby(line),[W,H,fine]=await Promise.all([get(`https://api.open-meteo.com/v1/forecast?latitude=${f(lats)}&longitude=${f(lons)}&hourly=${vars}&models=${Object.keys(MODELS)}&wind_speed_unit=kn&timezone=UTC&start_date=${day(dep)}&end_date=${day(new Date(+P[P.length-1].time+36e5))}`),terrain(w,s,e,n),terrain(w,s,e,n,around.flat()),lib()]);
 if(me!==run)return;
  // colour marks the sea (the Qattara and Jordan lows stay land)
 const dx=(e-w)/(G-1)/5,dy=(n-s)/(G-1)/5,low=(a,o)=>a>28.3&&a<30.7&&o>25.8&&o<29.3||a>30.9&&a<33&&o>35.3&&o<35.7,col=[],
  // average of 25 samples so valleys keep their width; a cell with a peak well above its average shows the peak
  Z=gy.map(a=>{const c=[],row=gx.map(o=>{let m=-1e9,sum=0;for(let i=-2;i<3;i++)for(let j=-2;j<3;j++){const h=H(a+i*dy,o+j*dx);m=Math.max(m,h);sum+=h}if(m-sum/25<600)m=sum/25;c.push(m<=0&&!low(a,o)?-700:Math.max(0,m));return Math.max(0,m)});col.push(c);return row});
 const ground=p=>Math.max(0,fine(p.lat,p.lon)),CLEAR=500,
  // the level asked for, and the flyable profile over the ground
  base=line.map((p,i)=>({...p,g:Math.max(...around[i].map(ground))})),hug=agl&&follow(base,agl),
  track=profile(base.map((p,i)=>{const g=p.g,want=(agl?hug[i]:cruise)*Math.min(1,p.s/ramp,(total-p.s)/ramp);return {...p,g,want,low:p.s>5&&p.s<total-5&&want<g+CLEAR}}),CLEAR),
  peak=track.reduce((a,b)=>b.g>a.g?b:a),lows=[];
 track.forEach((p,i)=>{if(!p.low)return;const r=lows[lows.length-1];r&&r.i===i-1?(r.i=i,r.b=p.s):lows.push({i,a:p.s,b:p.s})});
 // compare the terrain data with published summit heights inside the map (fine tiles around each summit)
 const inBox=SUMMITS.filter(([,a,o])=>a>s&&a<n&&o>w&&o<e),sum=await Promise.all(inBox.map(async([name,a,o,m])=>{const d=.012,h=await terrain(o-d,a-d,o+d,a+d);let z=0;
  for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++)z=Math.max(z,h(a+i*d/10,o+j*d/10));return {name,lat:a,lon:o,z,pub:Math.round(m*3.281)}}));
 // one reading per model per point; a model with no temperature there is left out
 const M=P.map((p,i)=>{const h=(Array.isArray(W)?W[i]:W).hourly,k=h.time.indexOf(new Date(+p.time+18e5).toISOString().slice(0,13)+':00');if(k<0)throw Error('no forecast for that date and time (about 16 days ahead at most)');
  p.g=track[Math.round(p.s/total*(track.length-1))].g;p.alt=track[Math.round(p.s/total*(track.length-1))].alt;const R={};
  for(const m in MODELS){const v=x=>h[`${x}_${m}`]?.[k]??null,temp=v(`temperature_${L}hPa`);if(temp==null)continue;
   const wind=l=>v(`wind_speed_${l}hPa`)==null?null:vec(v(`wind_direction_${l}hPa`),v(`wind_speed_${l}hPa`)),a=wind(L),b=wind(L2),frz=v('freezing_level_height'),
    r={temp,low:v('cloud_cover_low'),mid:v('cloud_cover_mid'),high:v('cloud_cover_high'),rain:v('precipitation'),ts:v('weather_code')>=95,vis:v('visibility'),frz:frz==null?null:frz*3.281,gust:v('wind_gusts_10m'),wind:a};
   // indicators only: wind change with height, or strong gusts when flying low
   r.turb=!!(a&&b)&&Math.hypot(a[0]-b[0],a[1]-b[1])/(Math.abs(HT[L]-HT[L2])/1000)>=5||p.alt-p.g<5000&&r.gust>=30;
   r.ice=temp<=0&&temp>=-20&&(p.alt<6500?r.low:p.alt<20000?r.mid:r.high)>=50&&(agl?p.s>=ramp&&p.s<=total-ramp:Math.abs(p.alt-cruise)<1);
   R[m]=r}
  return R});
 const show=async()=>{const sel=model.value,have=Object.keys(MODELS).filter(m=>M.every(R=>R[m]));
 P.forEach((p,i)=>{const rs=sel==='all'?Object.values(M[i]):[M[i][sel]].filter(Boolean);if(!rs.length)throw Error('this model has no forecast for that time or route, choose another');
  const num=k=>rs.map(r=>r[k]).filter(x=>x!=null),max=k=>num(k).length?Math.max(...num(k)):null,min=k=>num(k).length?Math.min(...num(k)):null,w=num('wind');
  for(const k of ['low','mid','high','rain','gust'])p[k]=max(k);
  for(const k of ['ts','turb','ice'])p[k]=rs.some(r=>r[k]);
  p.vis=min('vis');p.frz=min('frz');p.temp=num('temp').reduce((a,b)=>a+b,0)/num('temp').length;
  const x=w.reduce((a,q)=>a+q[0],0)/w.length,y=w.reduce((a,q)=>a+q[1],0)/w.length;
  p.spd=w.length?Math.hypot(x,y):null;p.dir=w.length?(Math.atan2(x,y)*180/Math.PI+360)%360:null});
 // how many models show a hazard somewhere on the route
 // only models that give the value are counted (visibility comes from GFS alone at present)
 const agree=(test,has)=>{const g=have.filter(m=>!has||M.some(R=>has(R[m])));return `${g.filter(m=>P.some((p,i)=>test(M[i][m],p))).length}/${g.length}`};
 const wt=p=>p.spd==null?'—':String(Math.round(p.dir)).padStart(3,'0')+'/'+Math.round(p.spd),tip=p=>`${Math.round(p.s)} NM · ${p.time.toISOString().slice(11,16)}Z<br>${Math.round(p.alt).toLocaleString('en-GB')} ft · wind ${wt(p)} kt · ${Math.round(p.temp)}°C${p.ts?'<br>Thunderstorm':''}${p.turb?'<br>Turbulence possible':''}${p.ice?'<br>Icing possible':''}`;
 const s3=(name,pts,z,o)=>({type:'scatter3d',name,x:pts.map(p=>p.lon),y:pts.map(p=>p.lat),z:pts.map(z),...o});
 // height of the frame follows the flight level and the ground under the route and around it
 const top=Math.ceil(Math.max(cruise*1.25,(peak.g+agl)*1.3,peak.g*1.5,Math.max(...Z.map(r=>Math.max(...r)))*1.1,5000)/1000)*1000;
 // height is stretched so it can be seen, but only so far: about 25 times true shape at most
 const widthFt=(e-w)*Math.cos((s+n)/2*Math.PI/180)*364000,mult=tall||(cruise<=10000?2.5:1),zz=Math.min(.9,mult*Math.max(.07,Math.min(.35,18*1.4*top/widthFt))),stretch=Math.round(zz/top*widthFt/1.4);
 const data=[{type:'surface',x:gx,y:gy,z:Z,surfacecolor:col,customdata:Z,showscale:false,contours:{z:{show:true,start:2000,end:9000,size:2000,color:'rgba(40,25,10,.55)',width:1}},hovertemplate:'ground %{customdata:,.0f} ft<extra></extra>',cmin:-700,cmax:8000,
   colorscale:[[0,'#1d5c8c'],[.078,'#1d5c8c'],[.081,'#6f9a62'],[.1,'#b9b27c'],[.14,'#d8c393'],[.3,'#b89360'],[.55,'#8a6541'],[.8,'#6b4a35'],[1,'#f2eee8']],
   lighting:{ambient:.55,diffuse:.85,specular:.12,roughness:.85,fresnel:.05},lightposition:{x:-2000,y:-1500,z:2500}},
  // see-through wall from the flight path down to the ground
  {type:'mesh3d',x:track.flatMap(p=>[p.lon,p.lon]),y:track.flatMap(p=>[p.lat,p.lat]),z:track.flatMap(p=>[p.alt,p.g]),color:'#ff1493',opacity:.16,hoverinfo:'skip',
   i:track.slice(1).flatMap((_,k)=>[2*k,2*k+1]),j:track.slice(1).flatMap((_,k)=>[2*k+1,2*k+3]),k:track.slice(1).flatMap((_,k)=>[2*k+2,2*k+2])},
  s3('Flight path / المسار',track,p=>p.alt,{mode:'lines',line:{color:track.map(p=>p.low?'#ff2d2d':'#ff1493'),width:8},text:track.map(p=>`${Math.round(p.s)} NM · ${Math.round(p.alt).toLocaleString('en-GB')} ft<br>ground ${Math.round(p.g).toLocaleString('en-GB')} ft${p.low?'<br>Raised: requested height is too low here':p.alt>p.want+50?'<br>Climbing or descending for high ground':''}`),hoverinfo:'text'}),
  s3('Ground track',track,p=>p.g+top*.004,{mode:'lines',line:{color:'#111',width:6},hoverinfo:'skip',showlegend:false}),
  s3('',[P[0],P[P.length-1]],p=>p.g+top*.02,{mode:'markers+text',marker:{size:5,color:'#ff1493'},text:[route.A,route.B],textposition:'top center',textfont:{color:'#fff',size:14},showlegend:false})];
 const wp=P.filter((p,i)=>p.spd!=null&&i%2===1&&i<P.length-2),unit=Math.max(5,total/16);
 for(const [name,from,to,color] of [['Wind under 15 kt / رياح خفيفة',0,15,'#7CFC9A'],['Wind 15-29 kt',15,30,'#ffe066'],['Wind 30 kt or more / رياح قوية',30,1e9,'#ff6b6b']]){
  const c=wp.filter(p=>p.spd>=from&&p.spd<to);if(!c.length)continue;
  const a=c.flatMap(p=>arrow(p.lat,p.lon,p.alt+top*.05,p.dir,unit*(.6+Math.min(p.spd,60)/40)));
  data.push({type:'scatter3d',name,mode:'lines',line:{color,width:6},x:a.map(q=>q&&q.lon),y:a.map(q=>q&&q.lat),z:a.map(q=>q&&q.z),hoverinfo:'name'},
   s3('',c,p=>p.alt+top*(wp.indexOf(p)%2?.2:.09),{mode:'text',text:c.map(p=>`${wt(p)} kt`),textfont:{color,size:12},showlegend:false,hoverinfo:'skip'}))}
 // visual cues: distance marks, the highest ground under the route, and known summits for checking the terrain
 const gap=total>400?100:total>150?50:25,marks=[...Array(Math.floor((total-1)/gap))].map((_,i)=>track[Math.round((i+1)*gap/total*(track.length-1))]);
 data.push(s3('Distance / المسافة',marks,p=>p.alt,{mode:'markers+text',marker:{size:3,color:'#fff'},text:marks.map((_,i)=>`${(i+1)*gap} NM`),textposition:'bottom center',textfont:{color:'#fff',size:11},showlegend:false,hoverinfo:'skip'}),
  {type:'scatter3d',name:'Highest ground / أعلى أرض',mode:'lines+markers+text',x:[peak.lon,peak.lon],y:[peak.lat,peak.lat],z:[peak.g,Math.min(top,Math.max(peak.g,cruise)+top*.4)],line:{color:'#fff',width:3},marker:{size:[4,0],color:'#fff'},text:['',`▲ ${Math.round(peak.g).toLocaleString('en-GB')} ft`],textfont:{color:'#fff',size:13},hoverinfo:'name'});
 if(sum.length)data.push(s3('Summits / قمم',sum,p=>p.z+top*.02,{mode:'markers+text',marker:{symbol:'diamond',size:4,color:'#fff'},text:sum.map(p=>p.name),textposition:'top center',textfont:{color:'#fff',size:11},hoverinfo:'text'}));
 // cloud blocks: bigger means more cover
 for(const [k,z,name] of [['low',4000,'Low cloud / سحب منخفضة'],['mid',12000,'Medium cloud / متوسطة'],['high',26000,'High cloud / عالية']]){const c=P.filter(p=>p[k]>=25);
  if(c.length)data.push(s3(name,c,()=>z,{mode:'markers',opacity:.45,marker:{size:c.map(p=>6+p[k]/6),color:k==='low'?'#cfd4da':k==='mid'?'#e9ecef':'#fff'},text:c.map(p=>`${name} ${p[k]}%`),hoverinfo:'text'}))}
 const rain=P.filter(p=>p.rain>=.1);
 if(rain.length)data.push({type:'scatter3d',name:'Rain / أمطار',mode:'lines',line:{color:'#2f9bff',width:5},x:rain.flatMap(p=>[p.lon,p.lon,null]),y:rain.flatMap(p=>[p.lat,p.lat,null]),z:rain.flatMap(p=>[p.g,Math.min(4000,top),null]),hoverinfo:'name'});
 const FX=[['ts','Thunderstorm / عواصف رعدية','diamond','#ff2d2d',p=>p.ts,p=>p.alt],['turb','Turbulence / مطبات','x','#ff922b',p=>p.turb,p=>p.alt],['ice','Icing / تجمد','square','#22d3ee',p=>p.ice,p=>p.alt],['vis','Visibility under 5 km / رؤية ضعيفة','circle','#8b5a2b',p=>p.vis!=null&&p.vis<5000,p=>p.g+top*.012]];
 const found=[];
 for(const [,name,symbol,color,test,z] of FX){const c=P.filter(test);if(!c.length)continue;
  data.push(s3(name,c,z,{mode:'markers',marker:{symbol,color,size:7},text:c.map(tip),hoverinfo:'text'}));
  const R=[];c.forEach(p=>{const i=P.indexOf(p),r=R[R.length-1];r&&r[1]===i-1?r[1]=i:R.push([i,i])});
  found.push(`<b style="color:${color}">${name}</b>${sel==='all'?` (${agree(test,name.startsWith('Visibility')?r=>r.vis!=null:null)} models)`:''}: <span dir="ltr">${R.map(([a,b])=>`${Math.round(P[a].s)}${b>a?'–'+Math.round(P[b].s):''} NM`).join(', ')}</span>`)}
 if(P.every(p=>p.frz!=null))data.push(s3('Freezing level / مستوى التجمد',P,p=>p.frz,{mode:'lines',line:{color:'#74c0fc',width:4,dash:'dash'},hoverinfo:'name'}));
 if(rain.length)found.push('<b style="color:#2f9bff">Rain / أمطار</b> on the route'+(sel==='all'?` (${agree(r=>r.rain>=.1)} models)`:''));
 const ax=title=>({title,color:'#dfe8f5',gridcolor:'#4a5b78',zerolinecolor:'#4a5b78'});
 msg.textContent='';Plotly.purge(plot);
 await Plotly.newPlot(plot,data,{height:620,margin:{l:0,r:0,t:0,b:0},paper_bgcolor:'rgba(0,0,0,0)',font:{color:'#dfe8f5'},legend:{orientation:'h',y:-.02},
  scene:{aspectmode:'manual',aspectratio:{x:1.4,y:1.4*Math.max(.4,Math.min(1.5,(n-s)/((e-w)*.88))),z:zz},xaxis:ax('East'),yaxis:ax('North'),zaxis:{...ax('ft'),range:[0,top]},camera:{eye:{x:-.25,y:-1.55,z:.85}}}},{responsive:true,displayModeBar:false});
 const home={eye:{x:-.25,y:-1.55,z:.85},center:{x:0,y:0,z:0},up:{x:0,y:0,z:1}},S=()=>plot._fullLayout.scene,
  look=c=>Plotly.relayout(plot,{'scene.camera':c}),cam=()=>S()._scene.getCamera(),
  // a point in the plot's own camera units
  at=p=>{const k=S().aspectratio,one=(v,a,l)=>{const [lo,hi]=S()[a].range;return ((v-lo)/(hi-lo)-.5)*l};return {x:one(p.lon,'xaxis',k.x),y:one(p.lat,'yaxis',k.y),z:one(p.alt,'zaxis',k.z)}};
 const zoom=f=>{const c=cam(),m=c.center||home.center;look({...c,center:m,eye:{x:m.x+(c.eye.x-m.x)*f,y:m.y+(c.eye.y-m.y)*f,z:m.z+(c.eye.z-m.z)*f}})};
 ctl.querySelectorAll('button').forEach(b=>b.onclick=()=>{const k=b.dataset.k;
  if(k==='in')zoom(.7);else if(k==='out')zoom(1.4);else if(k==='top')look({...home,eye:{x:0,y:-.01,z:2.1}});
  else if(k==='side'){const a=at(P[0]),z=at(P[P.length-1]),x=z.y-a.y,y=a.x-z.x,d=2/(Math.hypot(x,y)||1),g=y>0?-d:d;look({...home,eye:{x:x*g,y:y*g,z:.75}})}
  else if(k==='tall'){tall=mult===1?2.5:mult===2.5?4:1;show()}
  else if(k==='reset'){slide.value=0;info.textContent='';ctl.querySelector('[data-k=side]').click()}else big(box.style.position!=='fixed')});
 slide.max=P.length-1;slide.value=0;info.textContent='';
 slide.oninput=()=>{const p=P[+slide.value],m=at(p);look({...home,center:m,eye:{x:m.x-.15,y:m.y-.55,z:m.z+.3}});info.innerHTML=tip(p);const i=+slide.value;window.satFly?.(P[Math.min(i,P.length-2)],P[Math.min(i+1,P.length-1)])};
 ctl.hidden=false;
 ctl.querySelector('[data-k=side]').click();
 const only=ok=>{plot.hidden=ok;for(const b of ctl.querySelectorAll('button'))b.hidden=ok;for(const n of list.querySelectorAll('.plotnote'))n.hidden=ok};
 window.satMap?.(box,{route,track,P}).then(only);
 list.innerHTML=`<h4>Along the route / على خط السير</h4>${lows.length?`<p style="background:#d50000;border-radius:8px;padding:8px"><b>⚠ Terrain: your ${Math.round(cruise).toLocaleString('en-GB')} ft is less than ${CLEAR} ft above the ground at <span dir="ltr">${lows.slice(0,6).map(r=>Math.round(r.a)+(r.b-r.a>=1?'–'+Math.round(r.b):'')+' NM').join(', ')}${lows.length>6?' …':''}</span>. The line is drawn climbing early to pass the high ground; the red parts are where your level is too low. To clear the highest point under the line by ${CLEAR} ft needs <span dir="ltr">${Math.ceil((peak.g+CLEAR)/100)*100} ft</span>.<br>تحذير: الارتفاع المطلوب منخفض بالنسبة للأرض</b></p>`:''}<p>Highest ground under the route / أعلى أرض تحت خط السير: <b dir="ltr">${Math.round(peak.g).toLocaleString('en-GB')} ft · ${Math.round(peak.s)} NM</b></p>${sum.length?`<p>Terrain check / فحص التضاريس: ${sum.map(p=>`${p.name}: published <b dir="ltr">${p.pub.toLocaleString('en-GB')} ft</b>, map data <b dir="ltr">${Math.round(p.z).toLocaleString('en-GB')} ft</b>${Math.abs(p.z-p.pub)>300?' ⚠ differs':''}`).join(' · ')}</p>`:'<p><small>No reference summit inside this map to check the terrain against.</small></p>'}<p><small>${sel==='all'?'Worst case of: '+have.map(m=>MODELS[m]).join(', ')+'. 2/5 means two of five models show it.':MODELS[sel]+(P.every(p=>p.vis==null)?' gives no visibility here.':'')}</small></p>${found.length?'<ul>'+found.map(x=>`<li>${x}</li>`).join('')+'</ul>':'<p>No thunderstorm, turbulence, icing, rain or low visibility flagged. / لا توجد مؤثرات ظاهرة.</p>'}<p class="plotnote"><small>Use the buttons to zoom, or drag to turn, pinch or scroll to zoom and tap a point for details. Slide to fly along the route. Height scale 0–${top.toLocaleString('en-GB')} ft; heights are drawn about ${stretch} times taller than true, and cloud layers above the scale are not drawn. Terrain does not include masts, towers or wires: use official charts for safe altitudes. Terrain: AWS open terrain tiles. Arrows point the way the wind blows, at your level; the figure is direction FROM and speed. Contour lines every 2,000 ft. Forecast model estimates at your departure time, with a simplified climb and descent: advisory only, use the official briefing.</small></p>`;
 };
 model.onchange=()=>show().catch(x=>{Plotly.purge(plot);ctl.querySelector('.info').textContent='';list.innerHTML='';msg.textContent=x.message});
 await show();
 }catch(x){msg.textContent='3D view failed: '+x.message}
 if(me===run)btn.disabled=false}
for(const k in MODELS)model.add(new Option(MODELS[k],k));
btn.onclick=draw;
})();
