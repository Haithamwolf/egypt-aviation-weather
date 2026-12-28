const assert=require('assert'),fs=require('fs');
const m={};new Function('m',fs.readFileSync('flight.js','utf8')+';m.gc=gc;m.course=course;m.corridor=corridor;m.lowRoute=lowRoute')(m);
const rows=m.corridor(m.gc([30.1,31.4],[24,32.8])),flat=rows.map(r=>r.map(()=>200));
assert.strictEqual(m.lowRoute(rows,flat,5000).turns.length,2,'flat ground: direct');
let seed=1;const noisy=rows.map(r=>r.map(()=>200+(seed=seed*16807%2147483647)%400));
assert(m.lowRoute(rows,noisy,5000).turns.length<=4,'small bumps do not make it zigzag');
// a ridge across the middle with one gap: go through the gap
const mid=rows.length>>1,ridge=flat.map(r=>r.slice());ridge[mid]=rows[mid].map((_,j)=>j===9?200:9000);
const r=m.lowRoute(rows,ridge,5000);
assert.deepStrictEqual(r.pts[mid].map(v=>v.toFixed(3)),rows[mid][9].map(v=>v.toFixed(3)),'through the gap');
assert.strictEqual(r.pts.length,rows.length);assert(r.turns.length<=4,'turns '+r.turns);
console.log('low route ok')
