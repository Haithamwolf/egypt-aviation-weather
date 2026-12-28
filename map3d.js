// Real 3D view of the flight folder route: a globe with terrain and satellite picture, the path at its flight
// height, and the forecast wind, cloud, rain and hazards where they are. Data comes from fly3d.js. Free, no key.
(()=>{
const IMG='https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',
 DEM='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/',LIB='https://cdn.jsdelivr.net/npm/cesium@1.148.1/Build/Cesium/',
 CREDIT='<a href="https://s2maps.eu">Sentinel-2 cloudless</a> by <a href="https://eox.at">EOX IT Services GmbH</a> (Contains modified Copernicus Sentinel data 2016 &amp; 2017) · terrain: Mapzen / AWS open data';
const x=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]),
 wt=p=>p.spd==null?'—':String(Math.round(p.dir)).padStart(3,'0')+'/'+Math.round(p.spd)+' kt',
 hz=p=>[p.ts&&'Thunderstorm',p.turb&&'Turbulence',p.ice&&'Icing',p.vis!=null&&p.vis<5000&&'Low visibility',p.rain>=.1&&'Rain'].filter(Boolean),
 info=p=>`${Math.round(p.s)} NM · ${p.time.toISOString().slice(11,16)}Z · ${Math.round(p.alt).toLocaleString('en-GB')} ft · wind ${wt(p)} · ${Math.round(p.temp)}°C${hz(p).length?' · '+hz(p).join(', '):''}`;
// the globe asks for tiles finer than the height data has: cut them out of the level 12 tile above
const parent=(tx,ty,level,max=12)=>{const z=Math.min(level,max),k=2**(level-z);return {z,x:Math.floor(tx/k),y:Math.floor(ty/k),size:256/k,px:(tx%k)*256/k,py:(ty%k)*256/k}};
// height picture to a 65 x 65 grid of metres, stretched by ex
function heights(d,t,ex){const out=new Float32Array(65*65);
 for(let j=0;j<65;j++)for(let i=0;i<65;i++){const k=4*(Math.min(255,Math.floor(t.py+j/64*t.size))*256+Math.min(255,Math.floor(t.px+i/64*t.size)));
  out[j*65+i]=Math.max(-135,d[k]*256+d[k+1]+d[k+2]/256-32768)*ex}
 return out}
if(typeof module!=='undefined'){module.exports={parent,heights};return}

let viewer=null,data=null,ex=3,timer=0,C;
// the style sheet must be in before the globe is made, or it is drawn a few pixels high
const load=(tag,o)=>new Promise((ok,no)=>document.head.append(Object.assign(document.createElement(tag),o,{onload:ok,onerror:()=>no(Error('3D library did not load'))})));
let ready=null;
const lib=()=>ready??=(window.CESIUM_BASE_URL=LIB,document.head.append(Object.assign(document.createElement('style'),{textContent:'.sat3d p button{float:none;margin:0 6px 6px 0}.sat3d .m{clear:both;position:relative}#pack .sat3d canvas,.sat3d canvas{width:100%!important;height:100%!important;max-width:none}.sat3d .cesium-widget-credits,.sat3d .cesium-widget-credits *{font-size:9px!important;line-height:1.3}'})),
 Promise.all([load('link',{rel:'stylesheet',href:LIB+'Widgets/widgets.css'}),load('script',{src:LIB+'Cesium.js'})]).catch(e=>{ready=null;throw e}));
const cache=new Map();
const picture=u=>{if(!cache.has(u))cache.set(u,new Promise((ok,no)=>{const m=new Image();m.crossOrigin='anonymous';m.onload=()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(m,0,0);ok(g.getImageData(0,0,256,256).data)};m.onerror=()=>{cache.delete(u);no(Error('height tile'))};m.src=u}));return cache.get(u)};
const ground=e=>new C.CustomHeightmapTerrainProvider({width:65,height:65,tilingScheme:new C.WebMercatorTilingScheme(),
 callback:(tx,ty,level)=>{const t=parent(tx,ty,level);return picture(`${DEM}${t.z}/${t.x}/${t.y}.png`).then(d=>heights(d,t,e),()=>new Float32Array(65*65))}});
// feet above sea level to the stretched globe
const at=(p,ft=p.alt)=>C.Cartesian3.fromDegrees(p.lon,p.lat,ft/3.281*ex);
const step=(p,nm,deg)=>({lat:p.lat+nm/60*Math.cos(deg*Math.PI/180),lon:p.lon+nm/60*Math.sin(deg*Math.PI/180)/Math.cos(p.lat*Math.PI/180),alt:p.alt});
const bearing=(p,q)=>Math.atan2((q.lon-p.lon)*Math.cos(p.lat*Math.PI/180),q.lat-p.lat);
function paint(){const {route,track,P}=data,E=viewer.entities,col=s=>C.Color.fromCssColorString(s);E.removeAll();
 const label=(p,text,title,ft,color='#fff',size=13)=>E.add({name:title,description:x(info(p)),position:at(p,ft),label:{text,font:`bold ${size}px sans-serif`,fillColor:col(color),outlineColor:C.Color.BLACK,outlineWidth:3,style:C.LabelStyle.FILL_AND_OUTLINE,disableDepthTestDistance:Infinity}});
 // the path at its height with a see-through curtain to the ground, red where the requested level is too low
 const parts=[];track.forEach((p,i)=>{const low=!!p.low,r=parts[parts.length-1];if(r&&r.low===low)r.pts.push(p);else parts.push({low,pts:i?[track[i-1],p]:[p]})});
 for(const r of parts){if(r.pts.length<2)continue;const pos=r.pts.map(p=>at(p)),c=col(r.low?'#ff2d2d':'#ff1493');
  E.add({name:'Flight path',description:r.low?'Your level is too low here':'Planned path',polyline:{positions:pos,width:5,material:c,arcType:C.ArcType.NONE},wall:{positions:pos,material:c.withAlpha(.25)}})}
 const every=2*Math.ceil(P.length/18),span=track[track.length-1].s,arrow=Math.max(3,Math.min(15,span/18));
 P.forEach((p,i)=>{
  // wind arrows point where the wind blows to
  if(p.spd!=null&&i%every===1&&i<P.length-1){const c=col(p.spd>=30?'#ff6b6b':p.spd>=15?'#ffe066':'#7CFC9A'),a=step(p,arrow/2,p.dir),b=step(p,arrow/2,p.dir+180);
   E.add({name:'Wind '+wt(p),description:x(info(p)),polyline:{positions:[at(a,p.alt+400),at(b,p.alt+400)],width:14,arcType:C.ArcType.NONE,material:new C.PolylineArrowMaterialProperty(c)}});
   label(p,wt(p),'Wind '+wt(p),p.alt+1100)}
  // cloud layers: thicker means more cover
  if(i%2===0)for(const [k,ft] of [['low',4000],['mid',12000],['high',26000]])if(p[k]>=40&&ft<Math.max(15000,p.alt+8000))
   E.add({name:`Cloud ${p[k]}%`,description:x(info(p)),position:at(p,ft),ellipsoid:{radii:new C.Cartesian3(arrow*900,arrow*900,250*ex),material:C.Color.WHITE.withAlpha(.12+p[k]/400)}});
  if(p.rain>=.1)E.add({name:'Rain',polyline:{positions:[at(p,4000),at(p,0)],width:3,material:new C.PolylineDashMaterialProperty({color:col('#2f9bff')})}});
  if(p.ts)E.add({name:'Thunderstorm',description:x(info(p)),position:at(p,15000),cylinder:{length:30000/3.281*ex,topRadius:arrow*900,bottomRadius:arrow*400,material:C.Color.RED.withAlpha(.3)}});
  const marks=[p.ts&&'⚡',p.turb&&'≋',p.ice&&'❄',p.vis!=null&&p.vis<5000&&'🌫'].filter(Boolean).join(' ');
  if(marks)label(p,marks,hz(p).join(', '),p.alt-700,'#ffd43b',20)});
 const top=track.reduce((a,p)=>p.g>a.g?p:a);
 E.add({name:'Highest ground on the route',position:at(top,top.g+800),label:{text:`▲ ${Math.round(top.g).toLocaleString('en-GB')} ft`,font:'bold 13px sans-serif',outlineWidth:3,style:C.LabelStyle.FILL_AND_OUTLINE,disableDepthTestDistance:Infinity}});
 label(P[0],route.A,route.A,P[0].alt+2500,'#ff8ac6',16);label(P[P.length-1],route.B,route.B,P[P.length-1].alt+2500,'#ff8ac6',16);
 viewer.scene.requestRender()}
const stop=()=>{clearInterval(timer);timer=0};
function whole(){stop();const {track}=data,ball=C.BoundingSphere.fromPoints(track.map(p=>at(p)));
 // look along the route from behind the departure
 viewer.camera.flyToBoundingSphere(ball,{duration:0,offset:new C.HeadingPitchRange(bearing(track[0],track[track.length-1]),-.6,ball.radius*2.4)});viewer.scene.requestRender()}
// camera just behind and above the aircraft, looking forward
function chase(p,q){if(!viewer)return;const h=bearing(p,q),back=step(p,12,h*180/Math.PI+180);
 viewer.camera.setView({destination:at(back,p.alt+Math.max(5000,p.alt*.25)),orientation:{heading:h,pitch:-.27,roll:0}});viewer.scene.requestRender()}
function fly(){if(timer)return stop();const T=data.track;let i=0;timer=setInterval(()=>{if(i>=T.length-1||!viewer.canvas.isConnected)return stop();chase(T[i],T[Math.min(i+8,T.length-1)]);i+=2},60)}
window.satFly=(p,q)=>{stop();chase(p,q)};
window.satMap=async(box,d)=>{data=d;stop();
 let wrap=box.querySelector('.sat3d');
 if(!wrap){wrap=document.createElement('div');wrap.className='sat3d';
  wrap.innerHTML=`<h4>Real 3D: terrain, path and weather / المنظر الحقيقي ثلاثي الأبعاد</h4><p><button type="button" data-v="fly">▶ Fly the route / طيران</button> <button type="button" data-v="whole">Whole route / كامل المسار</button></p><p style="clear:both"><small><b style="color:#ff1493">━</b> your path · <b style="color:#ff2d2d">━</b> too low · wind arrows: <b style="color:#7CFC9A">under 15</b>, <b style="color:#ffe066">15-29</b>, <b style="color:#ff6b6b">30+ kt</b> · ⚡ storm ≋ turbulence ❄ icing 🌫 low visibility</small></p><div class="m" style="height:480px;border-radius:8px;overflow:hidden;direction:ltr;background:#000"></div><p><small>One finger turns, two fingers zoom and tilt. Tap the path or an arrow for height, time (Z) and weather. Heights of ground, path and cloud are stretched by the same amount. Satellite picture from 2016-2017; weather is the forecast, advisory only. / الطقس تنبؤ للاسترشاد فقط</small></p>`;
  box.querySelector('.ctl').after(wrap);viewer=null;
  wrap.querySelector('[data-v=fly]').onclick=()=>viewer&&fly();wrap.querySelector('[data-v=whole]').onclick=()=>viewer&&whole()}
 try{await lib();C=window.Cesium;
  // no Cesium ion service is used, so no ion logo
  C.CreditDisplay.cesiumCredit=new C.Credit('CesiumJS');
  const want=Math.max(...data.track.map(p=>p.alt))<15000?3:1.5;
  if(!viewer){ex=want;const el=wrap.querySelector('.m');el.textContent='';
   viewer=new C.Viewer(el,{baseLayer:new C.ImageryLayer(new C.UrlTemplateImageryProvider({url:IMG,maximumLevel:14,credit:new C.Credit(CREDIT,true)})),terrainProvider:ground(ex),
    baseLayerPicker:false,geocoder:false,homeButton:false,sceneModePicker:false,navigationHelpButton:false,animation:false,timeline:false,fullscreenButton:false,selectionIndicator:false,requestRenderMode:true});
   viewer.scene.globe.depthTestAgainstTerrain=true}
  else if(want!==ex){ex=want;viewer.terrainProvider=ground(ex)}
  paint();whole();return true;
 }catch(e){viewer=null;wrap.querySelector('.m').textContent='3D view could not be shown on this device: '+e.message;return false}};
})();
