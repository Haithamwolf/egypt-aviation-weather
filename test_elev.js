// node test_elev.js
const assert=require('assert'),fs=require('fs');eval(['flight.js','flightx.js','airways.js','route.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n;')+`
const DB={ap:{AAAA:['','','',30,31,382],PIN1:['','','',29,30,'–']}};
(async()=>{
 const pts=[{id:'AAAA',p:[30,31]},{id:'WPT',p:[29.5,30.5]},{id:'PIN1',p:[29,30]}];let url;
 assert.deepStrictEqual(await ptElev(DB,pts,async u=>{url=u;return {json:async()=>({elevation:[100,0]})}}),['382 ft','328 ft','0 ft']);
 assert(url.includes('latitude=29.5000,29.0000'),url);
 assert.deepStrictEqual(await ptElev(DB,pts,async()=>{throw 1}),['382 ft','–','–']);
 console.log('ok')})().catch(e=>{console.error(e);process.exit(1)})`);
