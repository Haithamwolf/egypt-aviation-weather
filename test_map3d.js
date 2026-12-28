const assert=require('assert'),{kml}=require('./map3d.js');
const p=(lat,lon,o)=>({lat,lon,s:0,alt:3281,temp:20,spd:6,dir:306,time:new Date('2026-12-29T10:00Z'),...o});
const out=kml({route:{A:'HECA',B:'<HESN>'},track:[p(30,31),p(24,33)],P:[p(30,31),p(24,33,{turb:true,spd:null})]});
assert(out.includes('31.00000,30.00000,1000'),'lon,lat,metres');
assert(out.includes('<heading>126</heading>'),'arrow points downwind');
assert(out.includes('&lt;HESN&gt;')&&!out.includes('<HESN>'),'names escaped');
assert(out.includes('<name>Turbulence</name>')&&out.includes('10:00Z'));
require('fs').writeFileSync('/tmp/t.kml',out);
console.log('map3d ok')
