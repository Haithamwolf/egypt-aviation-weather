// The pilot's own route points and the three route choices. Pure functions, tested by test_route.js.
const awpList=()=>AWP.split(';').map(s=>{const [id,la,lo]=s.split(',');return {id,p:[+la,+lo]}});
function parseCoord(t){const s=t.toUpperCase().replace(/[°'"’]/g,' ').replace(/\s+/g,' ').trim();let m,la,lo;
 const dm=(d,min,h)=>(+d+ +min/60)*(h==='S'||h==='W'?-1:1),ok=(d)=>+d<60;
 if(m=s.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)$/)){la=+m[1];lo=+m[2]}
 else if(m=s.match(/^(\d\d)(\d\d(?:\.\d+)?) ?([NS])[ ,\/]*(\d{3})(\d\d(?:\.\d+)?) ?([EW])$/)){if(!ok(m[2])||!ok(m[5]))return null;la=dm(m[1],m[2],m[3]);lo=dm(m[4],m[5],m[6])}
 else if(m=s.match(/^([NS]) ?(\d{1,2}) (\d{1,2}(?:\.\d+)?)[ ,\/]*([EW]) ?(\d{1,3}) (\d{1,2}(?:\.\d+)?)$/)){if(!ok(m[3])||!ok(m[6]))return null;la=dm(m[2],m[3],m[1]);lo=dm(m[5],m[6],m[4])}
 else return null;
 return Math.abs(la)<=90&&Math.abs(lo)<=180?[la,lo]:null}
const airways=()=>[...new Set(AWP.split(';').flatMap(s=>s.split(',')[3].split(' ')))].sort();
// An airway between two places: its points from the one nearest `from` to the one nearest `to`.
function airwayLeg(r,from,to){const N={},names=[];for(const s of AWP.split(';')){const [n,la,lo,rs]=s.split(',');if(rs.split(' ').includes(r)){N[n]=[+la,+lo];names.push(n)}}
 const line=airwayOrder(names,N,(a,b)=>gc(a,b).nm),at=p=>line.reduce((m,n,k)=>gc(p,N[n]).nm<gc(p,N[line[m]]).nm?k:m,0),i=at(from),j=at(to);
 return (i<=j?line.slice(i,j+1):line.slice(j,i+1).reverse()).map(n=>({id:n,p:N[n],kind:'fix',via:r}))}
// Replace each chosen airway with its points. `far` lists airways whose nearest point is over 100 nm away.
function expand(mine,A,B){const out=[],far=[];mine.forEach((m,k)=>{if(!m.awy){out.push(m);return}
 const next=mine.slice(k+1).find(x=>x.p),from=out.length?out[out.length-1].p:A,to=next?next.p:B,leg=airwayLeg(m.awy,from,to);
 if(gc(from,leg[0].p).nm>100||gc(leg[leg.length-1].p,to).nm>100)far.push(m.awy);
 out.push(...leg.filter(x=>gc(x.p,from).nm>1&&gc(x.p,to).nm>1))});return {pts:out,far}}
// text -> {id,p,kind} or {id,awy}. `type` limits the search: airport, fix, vor, airway, coordinates; 'any' tries all.
// text -> {id,p,kind}. Order: coordinates, saved KML name, airport (4 letters), fix (5), VOR (2-3). Same VOR name: the one nearest to `near`.
function parsePoint(text,DB,kml,near,type='any'){const raw=text.trim(),is=t=>type==='any'||type===t;
 if(is('coordinates')){const c=parseCoord(raw);if(c)return {p:c,kind:'coordinates'}}
 if(type==='any'&&kml&&kml[raw])return {id:raw,p:kml[raw],kind:'saved'};
 const k=raw.split(/[\s,·]+/)[0].toUpperCase(),a=DB.ap[k];
 if(is('airport')&&a&&!/^PIN/.test(k))return {id:k,p:[a[3],a[4]],kind:'airport'};
 if(is('fix')){const f=k.length===5&&awpList().find(x=>x.id===k);if(f)return {id:k,p:f.p,kind:'fix'}}
 if(is('airway')&&airways().includes(k))return {id:k,awy:k,kind:'airway'};
 if(is('vor')){const v=DB.vor.filter(x=>x[0]===k).map(x=>({id:k,p:[x[1],x[2]],kind:'VOR'})).sort((x,y)=>gc(near,x.p).nm-gc(near,y.p).nm)[0];if(v)return v}
 return null}
const straight=(a,b)=>{const G=gc(a,b);return G.nm<0.1?[a,b]:[...Array(31)].map((_,i)=>G.at(i/30))};
// One leg as the system would fly it. vfr(a,b) resolves to {pts,turns} (terrain and weather aware) or throws.
async function suggestLeg(a,b,o){
 if(o.vfr){try{const r=await o.vfr(a,b);return {pts:r.pts,stops:r.turns.slice(1,-1).map(t=>({p:r.pts[t],via:'DCT',wp:1}))}}catch(_){return {pts:straight(a,b),stops:[],failed:1}}}
 const s0=suggestRoute(o.vors,a,b),s=s0&&s0.fix.length?extendRoute(s0,o.vors,a,b):s0;
 if(!s||!s.fix.length)return {pts:straight(a,b),stops:[]};
 const f=noZigzag(a,b,s.fix.map(v=>({id:v.id,p:v.p,via:v.awy})));
 return {pts:[a,...f.map(v=>v.p),b],stops:f}}
// drop suggested points that bend the leg by more than 45°, sharpest first; the next one is then flown direct
function noZigzag(a,b,f){for(;;){const at=[a,...f.map(v=>v.p),b];let worst=45,k=-1;
 for(let i=0;i<f.length;i++){if(gc(at[i],at[i+1]).nm<1||gc(at[i+1],at[i+2]).nm<1)continue;const d=Math.abs((course(at[i+1],at[i+2])-course(at[i],at[i+1])+540)%360-180);if(d>worst){worst=d;k=i}}
 if(k<0)return f;f.splice(k,1);if(f[k])f[k].via='DCT'}}
// mode: 'mine' = only my points; 'auto' = the system's route, my points ignored; 'both' = my points, suggestions in between.
async function buildRoute(mode,A,B,mine,o){
 const {pts:own,far}=mode==='auto'?{pts:[],far:[]}:expand(mine,A,B),at=[A,...own.map(m=>m.p),B],path=[],stops=[];let failed=0;
 for(let k=0;k<at.length-1;k++){
  // consecutive points of one airway are flown along it, never re-routed
  const onAwy=own[k]&&own[k-1]&&own[k].via&&own[k].via===own[k-1].via;
  const leg=mode==='mine'||onAwy?{pts:straight(at[k],at[k+1]),stops:[]}:await suggestLeg(at[k],at[k+1],o);
  failed+=leg.failed||0;path.push(...(k?leg.pts.slice(1):leg.pts));
  const near=(p,q)=>gc(p,q).nm<1;
  stops.push(...leg.stops.filter(s=>!near(s.p,at[k])&&!near(s.p,at[k+1])));
  // your point keeps the airway the suggestion reaches it on
  const end=leg.stops.find(s=>near(s.p,at[k+1]));
  if(k<at.length-2)stops.push({...own[k],via:onAwy?own[k].via:end?end.via:'DCT',own:1})}
 let n=0;for(const s of stops)if(s.wp&&!s.own)s.id='WP'+(++n);
 return {path,stops,failed,far}}
// elevation in ft of each point in a plan: an airport's published figure, else the Open-Meteo ground model; '–' if unknown
// ponytail: one request, 100 points at most (the API limit)
async function ptElev(DB,pts,get=fetch){const known=pts.map(x=>{const a=DB.ap[x.id];return a&&Math.abs(a[3]-x.p[0])<.02&&Math.abs(a[4]-x.p[1])<.02&&a[5]!=null&&a[5]!==''&&isFinite(a[5])?+a[5]:null}),ask=pts.filter((_,i)=>known[i]==null);
 let got=[];if(ask.length)try{const r=await get(`https://api.open-meteo.com/v1/elevation?latitude=${ask.map(x=>x.p[0].toFixed(4))}&longitude=${ask.map(x=>x.p[1].toFixed(4))}`);got=(await r.json()).elevation||[]}catch(_){}
 let k=0;return known.map(v=>{if(v==null){const m=got[k++];v=Number.isFinite(m)?Math.round(m*3.2808):null}return v==null?'–':v.toLocaleString('en-GB')+' ft'})}
