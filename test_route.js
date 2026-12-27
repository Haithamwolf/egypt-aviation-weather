// node test_route.js
const fs=require('fs');eval(['flight.js','flightx.js','airways.js','route.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n;')+`
const assert=require('assert'),DB=JSON.parse(fs.readFileSync('fldata.json'));
(async()=>{
 const near=(a,b)=>assert(Math.abs(a[0]-b[0])<0.01&&Math.abs(a[1]-b[1])<0.01,a+' '+b);
 for(const t of ['30.5 31.25','30.5, 31.25','3030N03115E','3030N 03115E','N30 30 E031 15'])near(parseCoord(t),[30.5,31.25]);
 for(const t of ['3075N03115E','95 31','hello',''])assert.strictEqual(parseCoord(t),null,t);
 const C=[30.1,31.4];
 assert.strictEqual(parsePoint('HELX',DB,{},C).kind,'airport');
 assert.strictEqual(parsePoint('nabed',DB,{},C).kind,'fix');
 assert.strictEqual(parsePoint('CVO',DB,{},C).kind,'VOR');
 assert.strictEqual(parsePoint('PIN1',DB,{},C),null);
 assert.strictEqual(parsePoint('ZZZZZ',DB,{},C),null);
 const A=[30.12,31.4],B=[23.96,32.82],mine=[{id:'X1',p:[27.3,32.3]},{id:'X2',p:[25.7,32.7]}],o={vors:DB.vor};
 const m=await buildRoute('mine',A,B,mine,o),a=await buildRoute('auto',A,B,mine,o),x=await buildRoute('both',A,B,mine,o);
 assert.deepStrictEqual(m.stops.map(s=>s.id),['X1','X2']);
 assert(a.stops.every(s=>!s.own));
 assert.deepStrictEqual(x.stops.filter(s=>s.own).map(s=>s.id),['X1','X2']);
 for(const r of [m,a,x]){near(r.path[0],A);near(r.path[r.path.length-1],B)}
 const w=parsePoint('L550',DB,{},C,'airway');assert(w.awy==='L550');assert.strictEqual(parsePoint('CVO',DB,{},C,'airport'),null);
 for(const md of ['mine','both']){const r=await buildRoute(md,A,B,[w],o);assert(r.stops.filter(s=>s.via==='L550').length>1,'airway')}
 const lx=parsePoint('LXR',DB,{},C),z=await buildRoute('both',[DB.ap.HECA[3],DB.ap.HECA[4]],[DB.ap.HESN[3],DB.ap.HESN[4]],[lx],o),ids=z.stops.map(s=>s.id);
 assert(!ids.includes('ORBIB')&&!ids.includes('DANOG'),'zigzag '+ids);
 // the suggestion follows the published airway through Luxor
 assert.deepStrictEqual(z.stops.filter(s=>s.via==='A727').map(s=>s.id),['SOLAM','RASMI','KUVRI','SEMRU','NABED','LXR','BOVAR']);
 console.log('ok',{auto:a.stops.map(s=>s.id+' '+s.via),both:x.stops.map(s=>s.id+' '+s.via)})
})().catch(e=>{console.error(e);process.exit(1)})`);
