// node test_levels.js — level plan helpers from flight.js
const fs=require('fs'),assert=require('assert');
const {levelCuts:cutsF,legXs:xsF,flAt:atF,planLevels:planF}=new Function(fs.readFileSync(__dirname+'/flight.js','utf8')+';return {levelCuts,legXs,flAt,planLevels}')();
const levelCuts=cutsF,legXs=xsF,flAt=atF,planLevels=planF;
const cuts=levelCuts([200,200.5],[50,205,400,590],600);assert.deepStrictEqual(cuts,[0,200,400]);
const X=legXs(cuts,4,600);assert.deepStrictEqual(X,[0,150,200,300,400,450,600]);
const segs=planLevels([{x0:0,x1:200,fl:350,cands:[330]},{x0:200,x1:400,fl:null,cands:[310,370]},{x0:400,x1:600,fl:null,cands:[350,370]}],(f,s)=>s.x0===200?(f===370?10:20):(f===370?10.5:10));
assert.deepStrictEqual(segs.map(s=>s.fl),[350,370,370]); // fixed kept; best picked; no change for half a minute
assert.strictEqual(flAt(segs,100),350);assert.strictEqual(flAt(segs,600),370);
console.log('ok');
