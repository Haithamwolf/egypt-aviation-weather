// The weather fetch must survive a slow or broken main service. Run: node test_om.js
const assert=require('assert'),fs=require('fs');
const URLOM='https://api.open-meteo.com/v1/forecast?latitude=30&longitude=31&hourly=temperature_2m';
async function run(main){let n=0;global.window={fetch:async u=>{if(!String(u).includes('open-meteo'))throw new TypeError('backup down');return main(n++)}};
 global.document={createElement:()=>({style:{}}),body:{append(){}}};
 new Function(fs.readFileSync(__dirname+'/om.js','utf8').replace(/module\.exports=VIS/,''))();
 const r=await window.fetch(URLOM,{signal:AbortSignal.timeout(1000)});return [r.status,n]}
const slow=()=>{throw new DOMException('signal timed out','TimeoutError')},ok=()=>new Response('{}');
(async()=>{
 assert.deepStrictEqual(await run(i=>i?ok():slow()),[200,2]);                        // one hiccup: second try works
 assert.deepStrictEqual(await run(i=>i?ok():new Response('',{status:200})),[200,1]); // healthy: one request only
 await assert.rejects(run(slow),/timed out/);                                         // truly down: still an error
 assert.deepStrictEqual(await run(()=>new Response('',{status:503})),[503,1]);       // server error, nothing saved
 console.log('om ok');process.exit(0)})();
