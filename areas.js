// Flight folder: danger, restricted and exercise areas from current NOTAMs, checked against the planned track.
// ponytail: only areas whose NOTAM carries coordinates can be placed; permanent AIP ENR 5.1 areas need their published limits
const AREA_RE=/DANGER|RESTRICTED|PROHIBITED|MIL EXER|FIRING|PARAGLID|PARACHUT|\bUAS\b|GUN|MISSILE|AEROBATIC|BALLOON/;
const nmBetween=(a,b)=>Math.hypot(b[0]-a[0],(b[1]-a[1])*Math.cos((a[0]+b[0])*Math.PI/360))*60;
function areaShape(text){
 const t=text.toUpperCase().replace(/\s+/g,''),pts=[...t.matchAll(/(\d\d)(\d\d)(\d\d)N(\d{3})(\d\d)(\d\d)E/g)].map(m=>[+m[1]+m[2]/60+m[3]/3600,+m[4]+m[5]/60+m[6]/3600]);
 if(!pts.length)return null;
 const r=t.match(/RADIUS(?:OF)?(\d+(?:\.\d+)?)(KM|NM)/);
 if(r)return {c:pts[0],r:+r[1]*(r[2]==='KM'?.54:1)};
 return pts.length>2?{poly:pts}:{c:pts[0],r:0}}
function areaTop(text){
 const t=text.toUpperCase().replace(/\s+/g,''),g=t.match(/G\)(UNL|FL(\d+)|(\d+)FT(AGL|AMSL)?)/);
 if(!g)return {s:'not given',ft:null};
 if(g[1]==='UNL')return {s:'unlimited',ft:1e9};
 return g[2]?{s:'FL'+g[2],ft:g[2]*100}:{s:g[3]+' ft'+(g[4]?' '+g[4]:''),ft:+g[3],agl:g[4]==='AGL'}}
// shortest distance in NM from the track to the area (0 = the track goes through it)
function areaDistance(shape,line){
 const track=[];for(let i=1;i<line.length;i++){const n=Math.max(1,Math.ceil(nmBetween(line[i-1],line[i])));for(let k=0;k<=n;k++)track.push(line[i-1].map((v,j)=>v+(line[i][j]-v)*k/n))}
 if(shape.c)return Math.max(0,Math.min(...track.map(p=>nmBetween(p,shape.c)))-shape.r);
 const P=shape.poly,edge=P.flatMap((a,i)=>{const b=P[(i+1)%P.length];return [...Array(40)].map((_,k)=>a.map((v,j)=>v+(b[j]-v)*k/40))});
 const inside=([y,x])=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [a,b]=P[i],[d,e]=P[j];if((a>y)!==(d>y)&&x<(e-b)*(y-a)/(d-a)+b)c=!c}return c};
 let best=1e9;for(const p of track){if(inside(p))return 0;for(const q of edge)best=Math.min(best,nmBetween(p,q))}return best}
// entries = [[id, notam]] already limited to the flight time; returns areas within 10 NM, and those with no position
function areaHits(entries,line,altFt){
 const near=[],unplaced=[],far=[];
 for(const [id,v] of entries){const text=v.t.replace(/\s+/g,' ');if(!AREA_RE.test(text.toUpperCase())||/CHECKLIST/.test(text))continue;
  const shape=areaShape(v.t),top=areaTop(v.t);
  if(!shape){unplaced.push({id,text,top});continue}
  const nm=areaDistance(shape,line);if(nm>10){far.push({id,shape});continue}
  // heights above ground are compared with a 3,000 ft margin because the ground height there is not known
  near.push({id,text,top,shape,nm,level:top.ft==null||altFt<=top.ft+(top.agl?3000:0)})}
 near.sort((a,b)=>b.level-a.level||a.nm-b.nm);return {near,unplaced,far}}
// outline of an area as points; a single position is drawn as a 1 NM circle
function areaRing(shape){if(shape.poly)return shape.poly;const r=Math.max(shape.r,1),[y,x]=shape.c,k=Math.cos(y*Math.PI/180);
 return [...Array(36)].map((_,i)=>[y+r*Math.cos(i*Math.PI/18)/60,x+r*Math.sin(i*Math.PI/18)/60/k])}
// the part of the track, in NM from departure, that is within 5 NM of the area (null if none)
function areaStretch(shape,line){let s=0,from=null,to=null;const at=[];
 for(let i=1;i<line.length;i++){const d=nmBetween(line[i-1],line[i]),n=Math.max(1,Math.ceil(d));for(let k=0;k<n;k++){const p=line[i-1].map((v,j)=>v+(line[i][j]-v)*k/n);
   if(areaDistance(shape,[p,p])<=5){if(from===null)from=s+d*k/n;to=s+d*k/n;at.push(p)}}s+=d}
 return from===null?null:{from,to,at}}
// chart: route with every positioned area; red = at your level and within 5 NM, orange = other areas near the track, grey = farther away
function areaChart({near,far},line,f,svg,ends){
 const poly=(shape,colour,label)=>{const p=areaRing(shape),x=p.map(q=>f.X(q[1])),y=p.map(q=>f.Y(q[0])),cx=(Math.min(...x)+Math.max(...x))/2,cy=(Math.min(...y)+Math.max(...y))/2;
  return `<polygon points="${p.map(q=>f.xy(q)).join(' ')}" fill="${colour}" fill-opacity=".35" stroke="${colour}" stroke-width="2"/>`+(label?`<circle cx="${cx}" cy="${cy}" r="11" fill="none" stroke="${colour}" stroke-width="3"/><text x="${cx+13}" y="${cy-8}" font-size="17" font-weight="700" fill="${colour}" stroke="#fff" stroke-width="4" paint-order="stroke">${label}</text>`:'')};
 const hit=near.map(a=>a.level?areaStretch(a.shape,line):null);
 let body=far.map(a=>poly(a.shape,'#777')).join('')+near.map((a,i)=>poly(a.shape,hit[i]?'#d32f2f':'#e8890c',i+1)).join('');
 body+=`<polyline points="${line.map(p=>f.xy(p)).join(' ')}" fill="none" stroke="#14243d" stroke-width="3"/>`;
 body+=hit.map(h=>h?h.at.map(p=>`<circle cx="${f.X(p[1])}" cy="${f.Y(p[0])}" r="4" fill="#d32f2f"/>`).join(''):'').join('');
 body+=ends.map(([p,t])=>`<circle cx="${f.X(p[1])}" cy="${f.Y(p[0])}" r="5" fill="#14243d"/><text x="${f.X(p[1])+8}" y="${f.Y(p[0])+5}" font-size="17" font-weight="700" fill="#14243d">${t}</text>`).join('');
 const rows=near.map((a,i)=>`<tr><td>${i+1}</td><td>${a.id}</td><td>${hit[i]?`${Math.round(hit[i].from)}–${Math.round(hit[i].to)} NM from departure`:a.level?`${Math.ceil(a.nm)} NM off track`:'below your level'}</td><td>${a.top.s}</td></tr>`).join('');
 return svg(f,body)+'<p><small>Red: at your level, within 5 NM (red dots on the route). Orange: near the track but not affecting cruise. Grey: farther away. / أحمر: يؤثر على خط السير.</small></p>'+(rows?`<table><tr><th>#</th><th>NOTAM</th><th>Effect on route</th><th>Top</th></tr>${rows}</table>`:'')}
function areaHtml({near,unplaced},chart=''){
 const x=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]),where=a=>a.nm<.5?'ON your track':`${Math.ceil(a.nm)} NM from your track`;
 return `<h3 id="areas">Danger, restricted and exercise areas / المناطق الخطرة والمقيدة</h3>`+chart+'<p><a href="https://www.nansceg.net/AIRAC%20AMDT%2001_27.pdf" target="_blank" rel="noopener">Official chart of all prohibited, restricted and danger areas: open the PDF and search ENR 6.3 / خريطة المناطق الرسمية</a><br><small>NANSC AIP amendment 01/27, in force from 21 January 2027: before that date it may differ from the areas in force today.</small></p>'+(near.length?near.map(a=>`<p style="margin-bottom:2px${a.level&&a.nm<.5?';background:#ffe066;color:#000':''}"><b>${a.level&&a.nm<.5?'⚠ ':''}${where(a)}</b> · top ${x(a.top.s)} · ${a.level?'at your level':'below your level, check climb and descent'}<br><small>${x(a.id)}: ${x(a.text)}</small></p>`).join(''):'<p>No area with a published position within 10 NM of your track in the NOTAMs received.</p>')+
 (unplaced.length?`<p><b>Position not given in the NOTAM, check these on your chart / راجع موقعها على الخريطة:</b></p><ul>${unplaced.map(a=>`<li><small>${x(a.id)}: ${x(a.text)}</small></li>`).join('')}</ul>`:'')+
 `<p><small>From a partial NOTAM list, for your flight time; daily hours inside each NOTAM are not checked. Permanent areas in AIP Egypt ENR 5.1 are shown only when a NOTAM gives their position: check ENR 5.1 and your chart. / قائمة جزئية: راجع ENR 5.1.</small></p>`}
