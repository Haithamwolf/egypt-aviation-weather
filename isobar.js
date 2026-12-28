/* Sea-level pressure (isobar) chart from the weather model, drawn on a map. Model guidance, not an official analysis. */
(function(){
const LAT0=15,LON0=15,STEP=2.5,NY=12,NX=13;
// contour segments of a grid[row][col] at one level (marching squares), points as [row,col]
function segments(g,v){const out=[];for(let y=0;y<g.length-1;y++)for(let x=0;x<g[0].length-1;x++){
 const c=[[y,x],[y,x+1],[y+1,x+1],[y+1,x]],p=[];
 for(let k=0;k<4;k++){const a=c[k],b=c[(k+1)%4],va=g[a[0]][a[1]],vb=g[b[0]][b[1]];
  if(va<v!=vb<v){const t=(v-va)/(vb-va);p.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}}
 for(let k=0;k+1<p.length;k+=2)out.push([p[k],p[k+1]])}return out}
// smooth the coarse model grid (Catmull-Rom) so the lines are not jagged
const cr=(a,i,t)=>{const p=k=>a[Math.max(0,Math.min(a.length-1,k))],p0=p(i-1),p1=p(i),p2=p(i+1),p3=p(i+2);return p1+.5*t*(p2-p0+t*(2*p0-5*p1+4*p2-p3+t*(3*(p1-p2)+p3-p0)))};
function refine(g,n){const along=r=>Array.from({length:(r.length-1)*n+1},(_,k)=>cr(r,Math.floor(k/n),k/n%1)),rows=g.map(along),
 cols=rows[0].map((_,x)=>along(rows.map(r=>r[x])));return cols[0].map((_,y)=>cols.map(c=>c[y]))}
// highs and lows: points that are the extreme of their surroundings, away from the edges
function centres(g,r=2){const out=[];for(let y=1;y<g.length-1;y++)for(let x=1;x<g[0].length-1;x++){const v=g[y][x],n=[];
 for(let j=Math.max(0,y-r);j<=Math.min(g.length-1,y+r);j++)for(let i=Math.max(0,x-r);i<=Math.min(g[0].length-1,x+r);i++)if(j!=y||i!=x)n.push(g[j][i]);
 if(v>Math.max(...n))out.push(['H',y,x,v]);else if(v<Math.min(...n))out.push(['L',y,x,v])}return out}
if(typeof window=='undefined'){module.exports={segments,refine,centres};return}

const pts=[];for(let y=0;y<NY;y++)for(let x=0;x<NX;x++)pts.push([LAT0+y*STEP,LON0+x*STEP]);
const box=document.createElement('details');box.className='box';box.id='isobox';
box.innerHTML=`<summary><b>Isobar chart / خريطة خطوط الضغط</b></summary>
<p><select></select></p><div style="height:420px;border-radius:8px;direction:ltr"></div>
<p><small>Sea-level pressure in hPa, lines every 2 hPa, from the weather model. H = high, L = low. Closer lines mean stronger wind. Not an official analysis chart. On a phone, move and zoom with two fingers.<br>ضغط سطح البحر بالهكتوباسكال، خط كل ٢، من النموذج العددي. H مرتفع، L منخفض. تقارب الخطوط يعني رياحاً أقوى. ليست خريطة تحليل رسمية. على الهاتف حرّك وكبّر بإصبعين.</small></p><p class="msg"></p>`;
const sel=box.querySelector('select'),div=box.querySelector('div'),msg=box.querySelector('.msg');
let map,layer,data,got=0;
function draw(){if(!data||!map)return;const h=+sel.value,vals=data.map(d=>d.hourly.pressure_msl[h]);
 if(vals.some(v=>v==null)){msg.textContent='No pressure data for this time. / لا توجد بيانات لهذا الوقت';return}
 const g=refine(Array.from({length:NY},(_,y)=>vals.slice(y*NX,(y+1)*NX)),5),ll=(y,x)=>[LAT0+y*STEP/5,LON0+x*STEP/5];
 layer.clearLayers();msg.textContent='';
 const all=g.flat(),lab=(at,html)=>L.marker(at,{interactive:false,icon:L.divIcon({className:'',html:`<div style="transform:translate(-50%,-50%);display:inline-block;white-space:nowrap;text-align:center;${html}`,iconSize:[0,0]})}).addTo(layer);
 for(let v=Math.ceil(Math.min(...all)/2)*2;v<=Math.max(...all);v+=2){const s=segments(g,v);if(!s.length)continue;
  L.polyline(s.map(p=>p.map(([y,x])=>ll(y,x))),{color:'#14243d',weight:v%8?1.3:2.4,interactive:false}).addTo(layer);
  // label the line near two longitudes so it can be read on a narrow screen
  for(const x of [28,50]){const near=s.reduce((a,b)=>Math.abs(b[0][1]-x)<Math.abs(a[0][1]-x)?b:a);if(Math.abs(near[0][1]-x)<3)lab(ll(...near[0]),`font:700 11px sans-serif;color:#14243d;background:#fff;border-radius:3px;padding:0 2px">${v}</div>`)}}
 for(const [k,y,x,v] of centres(g,8))lab(ll(y,x),`font:700 22px sans-serif;color:${k=='H'?'#0a46b4':'#c0392b'};text-shadow:0 0 3px #fff,0 0 3px #fff">${k}<br><span style="font-size:11px">${Math.round(v)}</span></div>`)}
async function load(){if(data&&Date.now()-got<3*36e5)return draw();msg.textContent='Loading… / جارٍ التحميل';
 try{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${pts.map(p=>p[0])}&longitude=${pts.map(p=>p[1])}&hourly=pressure_msl&forecast_days=3&timezone=GMT`);
  if(!r.ok)throw 0;const d=await r.json();if(d.length!=pts.length||!d[0].hourly?.pressure_msl)throw 0;data=d;got=Date.now();
  const t=d[0].hourly.time.map(s=>new Date(s+'Z')),n=Math.max(t.findIndex(x=>x>=Date.now()-18e5),0);
  sel.innerHTML=[0,6,12,18,24,36,48].filter(k=>n+k<t.length).map(k=>`<option value="${n+k}">${k?'+'+k+' h':'Now / الآن'} · ${t[n+k].toLocaleString('en-GB',{timeZone:'Africa/Cairo',weekday:'short',hour:'2-digit',minute:'2-digit'})} LT</option>`).join('');
  draw()}catch(e){msg.textContent='Pressure chart could not be loaded. Close and open again later. / تعذر تحميل خريطة الضغط'}}
// open like the other charts; data is asked for only when the chart scrolls into view (it is 156 points)
let busy=false;
async function show(){if(busy)return;if(typeof L=='undefined'){msg.textContent='Map library not loaded.';return}
 if(!map){map=L.map(div,{scrollWheelZoom:false,dragging:!L.Browser.mobile}).setView([28,31],4);L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',{attribution:'Map © Esri · Pressure: Open-Meteo'}).addTo(map);layer=L.layerGroup().addTo(map)}
 busy=true;map.invalidateSize();await load();busy=false}
sel.onchange=draw;
document.getElementById('charts').after(box);box.open=true;
new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting))show()},{rootMargin:'300px'}).observe(div);
})();
