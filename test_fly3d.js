// every ground sample of the 3D view must be on a loaded terrain tile
const assert=require('assert'),src=require('fs').readFileSync(__dirname+'/fly3d.js','utf8');
const nearby=eval(src.match(/const nearby=(line=>.*);\nasync function draw/s)[1]);
const N=2**10,key=p=>Math.floor((p.lon+180)/360*N)+'/'+Math.floor((1-Math.asinh(Math.tan(p.lat*Math.PI/180))/Math.PI)/2*N);
const line=[...Array(700)].map((_,i)=>({lat:30.11-3*i/699,lon:31.4+16*i/699}));
const loaded=new Set(nearby(line).flat().map(key));
assert(nearby(line).every(n=>n.every(p=>loaded.has(key(p)))));
// the old way (tiles of the line points only) misses some on this route
const old=new Set(line.map(key)),missed=nearby(line).flat().filter(p=>!old.has(key(p))).length;
assert(missed>0);console.log('fly3d ok, old code would miss',missed);
// AGL line: never below the asked height, never steeper than the slope
const follow=eval(src.match(/const follow=(\(pts,agl,slope=200\)=>.*);\n/)[1]);
const hills=[...Array(200)].map((_,i)=>({s:i*.5,g:i%20<3?3000:200})),h=follow(hills,1000);
assert(hills.every((p,i)=>h[i]>=p.g+1000));
assert(h.every((v,i)=>!i||Math.abs(v-h[i-1])<=100.001));
console.log('follow ok');
