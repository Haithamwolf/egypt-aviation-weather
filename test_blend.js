const assert=require('assert'),{blend,modelsAt,nearStations}=require('./blend.js');
const green={list:[],colour:'#2f9e44'},ms=(...c)=>c.map(code=>({code,rain:null,gust:null}));
assert.deepStrictEqual(blend(green,ms(0,0,0),[],true),green);
let r=blend(green,ms(95,0,0,null),[],false);assert.deepStrictEqual(r.list,['thunderstorm (1 of 3 models)']);assert.strictEqual(r.colour,'#f59f00');
assert.strictEqual(blend(green,ms(95,96,0),[],false).colour,'#d32f2f');
r=blend({list:['thunderstorm'],colour:'#d32f2f'},ms(0,0),[],false);assert.deepStrictEqual(r,{list:['thunderstorm (0 of 2 models)'],colour:'#d32f2f'});
assert.strictEqual(blend(green,[{code:null,rain:null,gust:40}],[],false).list.length,0);
assert.strictEqual(blend(green,[{code:null,rain:null,gust:40}],[],true).list[0],'strong surface gusts (1 of 1 models)');
r=blend(green,[],[{id:'HEMA',tokens:['TSRA']},{id:'HELX',tokens:[]}],true);assert.deepStrictEqual(r,{list:['HEMA reports TSRA'],colour:'#d32f2f'});
assert.strictEqual(modelsAt({weather_code_gfs_seamless:[3]},0).filter(m=>m.code===3).length,1);
const flat=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])*60;
const n=nearStations([['C',0,1.1],['A',0,0],['B',5,5]],[{x:0,p:[0,0]},{x:60,p:[0,1]}],flat,30);assert.deepStrictEqual(n.map(s=>[s.id,s.x,Math.round(s.off)]),[['A',0,0],['C',60,6]]);
console.log('blend ok')
