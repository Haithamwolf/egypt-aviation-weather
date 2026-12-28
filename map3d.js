// Real-ground view of the flight folder route: satellite picture draped on terrain, with the forecast weather,
// and the same route as a Google Earth (KML) file. Data comes from fly3d.js. Free, no key.
(()=>{
const IMG='https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',
 DEM='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
 CREDIT='<a href="https://s2maps.eu">Sentinel-2 cloudless</a> by <a href="https://eox.at">EOX IT Services GmbH</a> (Contains modified Copernicus Sentinel data 2016 &amp; 2017) · terrain: Mapzen / AWS open data';
const x=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]),
 wt=p=>p.spd==null?'—':String(Math.round(p.dir)).padStart(3,'0')+'/'+Math.round(p.spd)+' kt',
 hz=p=>[p.ts&&'Thunderstorm',p.turb&&'Turbulence',p.ice&&'Icing',p.vis!=null&&p.vis<5000&&'Low visibility',p.rain>=.1&&'Rain'].filter(Boolean),
 info=p=>`${Math.round(p.s)} NM · ${p.time.toISOString().slice(11,16)}Z · ${Math.round(p.alt).toLocaleString('en-GB')} ft · wind ${wt(p)} · ${Math.round(p.temp)}°C${hz(p).length?' · '+hz(p).join(', '):''}`;
// altitudes in feet are written to KML in metres above sea level
function kml({route,track,P}){
 const at=p=>`${p.lon.toFixed(5)},${p.lat.toFixed(5)},${Math.round(p.alt/3.281)}`,
  point=(name,p,note,style)=>`<Placemark><name>${x(name)}</name><description>${x(note)}</description><styleUrl>#${style}</styleUrl><Point><altitudeMode>absolute</altitudeMode><coordinates>${at(p)}</coordinates></Point></Placemark>`,
  head=p=>Math.round((p.dir+180)%360);
 return `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${x(route.A)}-${x(route.B)} ${P[0].time.toISOString().slice(0,16).replace('T',' ')}Z</name><description>Forecast snapshot, advisory only. Times are Zulu (UTC). It does not update: make a new file before the flight.</description>
<Style id="path"><LineStyle><color>ff9314ff</color><width>4</width></LineStyle><PolyStyle><color>339314ff</color></PolyStyle></Style><Style id="hz"><IconStyle><color>ff2b92ff</color><Icon><href>http://maps.google.com/mapfiles/kml/shapes/caution.png</href></Icon></IconStyle></Style>
${P.map((p,i)=>p.spd==null?'':`<Style id="w${i}"><IconStyle><heading>${head(p)}</heading><Icon><href>http://maps.google.com/mapfiles/kml/shapes/arrow.png</href></Icon></IconStyle></Style>`).join('')}
<Placemark><name>Planned path</name><styleUrl>#path</styleUrl><LineString><extrude>1</extrude><altitudeMode>absolute</altitudeMode><coordinates>${track.map(at).join(' ')}</coordinates></LineString></Placemark>
${P.map((p,i)=>p.spd==null?'':point(wt(p),p,info(p),'w'+i)).join('')}
${P.filter(p=>hz(p).length).map(p=>point(hz(p).join(', '),p,info(p),'hz')).join('')}
${point(route.A,P[0],info(P[0]),'hz').replace('#hz','#path')}${point(route.B,P[P.length-1],info(P[P.length-1]),'path')}</Document></kml>`}
if(typeof module!=='undefined'){module.exports={kml};return}

let map=null,marks=[],data=null;
const lib=()=>window.maplibregl?0:new Promise((ok,no)=>{const base='https://cdn.jsdelivr.net/npm/maplibre-gl@5/dist/maplibre-gl.';
 document.head.append(Object.assign(document.createElement('link'),{rel:'stylesheet',href:base+'css'}),Object.assign(document.createElement('style'),{textContent:'.sat3d .maplibregl-ctrl button{margin:0;border-radius:0}'}));
 document.head.append(Object.assign(document.createElement('script'),{src:base+'js',onload:ok,onerror:()=>no(Error('map library did not load'))}))});
const line=(pts,low)=>({type:'Feature',properties:{low},geometry:{type:'LineString',coordinates:pts.map(p=>[p.lon,p.lat])}});
function paint(){const {route,track,P}=data;
 // red where the requested level is too low
 const parts=[];track.forEach((p,i)=>{const low=!!p.low,r=parts[parts.length-1];if(r&&r.low===low)r.pts.push(p);else parts.push({low,pts:i?[track[i-1],p]:[p]})});
 map.getSource('route').setData({type:'FeatureCollection',features:parts.map(r=>line(r.pts,r.low))});
 marks.forEach(m=>m.remove());marks=[];
 const add=(p,html,title,o={})=>{const el=document.createElement('div');el.innerHTML=html;el.style.cssText='color:#fff;font:700 12px sans-serif;text-shadow:0 0 3px #000,0 0 3px #000;text-align:center;white-space:nowrap';
  marks.push(new maplibregl.Marker({element:el,...o}).setLngLat([p.lon,p.lat]).setPopup(new maplibregl.Popup().setHTML(`<div style="color:#111" dir="ltr">${x(title)}</div>`)).addTo(map))};
 P.forEach((p,i)=>{if(p.spd!=null&&i%2&&i<P.length-1)add(p,`<div style="font-size:26px;line-height:1;color:${p.spd>=30?'#ff6b6b':p.spd>=15?'#ffe066':'#7CFC9A'};transform:rotate(${p.dir+180}deg)">↑</div>${wt(p)}`,info(p),{offset:[0,-24]});
  if(hz(p).length)add(p,`<div style="font-size:18px">${[p.ts&&'⚡',p.turb&&'≋',p.ice&&'❄',p.vis!=null&&p.vis<5000&&'🌫',p.rain>=.1&&'🌧'].filter(Boolean).join('')}</div>`,info(p),{offset:[0,14]})});
 [[P[0],route.A],[P[P.length-1],route.B]].forEach(([p,t])=>add(p,`<div style="background:#ff1493;border-radius:6px;padding:2px 6px">${x(t)}</div>`,info(p)))}
window.satMap=async(box,d)=>{data=d;
 let wrap=box.querySelector('.sat3d');
 if(!wrap){wrap=document.createElement('div');wrap.className='sat3d';
  wrap.innerHTML=`<h4>Real ground (satellite) / الأرض الحقيقية</h4><div class="m" style="height:460px;border-radius:8px;overflow:hidden;direction:ltr"></div><p><small>Two fingers move, zoom and tilt. The path is drawn on the ground; tap an arrow for height, time (Z) and weather. Ground height is stretched 2 times. Satellite picture from 2016-2017. / المسار مرسوم على الأرض، والصورة من 2016-2017</small></p><button type="button" style="float:none;min-height:40px">⬇ Open in Google Earth (KML) / ملف جوجل إيرث</button><p><small>Import the file in the Google Earth app or earth.google.com: it shows the path at its height with wind and hazards. A snapshot: it does not update.</small></p>`;
  box.querySelector('.ctl').after(wrap);
  wrap.querySelector('button').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([kml(data)],{type:'application/vnd.google-earth.kml+xml'}));a.download=`route_${data.route.A}_${data.route.B}.kml`.replace(/[^\w.-]+/g,'_');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}}
 try{await lib();
  const lons=data.track.map(p=>p.lon),lats=data.track.map(p=>p.lat),bounds=[[Math.min(...lons),Math.min(...lats)],[Math.max(...lons),Math.max(...lats)]];
  if(!map){const el=wrap.querySelector('.m'),dem={type:'raster-dem',tiles:[DEM],encoding:'terrarium',tileSize:256,maxzoom:12};
   map=new maplibregl.Map({container:el,bounds,fitBoundsOptions:{padding:40},maxPitch:80,cooperativeGestures:true,attributionControl:{compact:false,customAttribution:CREDIT},
    style:{version:8,sources:{img:{type:'raster',tiles:[IMG],tileSize:256,maxzoom:14},dem,shade:dem,route:{type:'geojson',data:line([],false)}},terrain:{source:'dem',exaggeration:2},
     layers:[{id:'img',type:'raster',source:'img'},{id:'shade',type:'hillshade',source:'shade',paint:{'hillshade-exaggeration':.25}},{id:'route',type:'line',source:'route',layout:{'line-join':'round','line-cap':'round'},paint:{'line-width':4,'line-color':['case',['get','low'],'#ff2d2d','#ff1493']}}]}});
   map.addControl(new maplibregl.NavigationControl({visualizePitch:true}));
   await new Promise(ok=>map.once('load',ok));map.easeTo({pitch:55,duration:0})}
  else map.fitBounds(bounds,{padding:40,duration:0});
  paint();
 }catch(e){wrap.querySelector('.m').textContent='Satellite map could not be shown: '+e.message}};
// the fly-along slider of the 3D view moves this map too, looking forward along the track
window.satFly=(p,q)=>{if(map)map.jumpTo({center:[p.lon,p.lat],zoom:9,pitch:65,bearing:Math.atan2((q.lon-p.lon)*Math.cos(p.lat*Math.PI/180),q.lat-p.lat)*180/Math.PI})};
})();
