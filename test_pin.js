const fs=require('fs'),assert=require('assert');
const src=fs.readFileSync('flightui.js','utf8'),cut=src.slice(src.indexOf('function identify'),src.indexOf('async function setPin'));
const gc=(a,b)=>({nm:Math.hypot((a[0]-b[0])*60,(a[1]-b[1])*52)}),isPin=id=>/^PIN[1-4]$/.test(id);
const DB={ap:{HECA:['Cairo','Cairo','Egypt',30.12,31.41,0,0,13000],XXXX:['Strip','S','E',25,30,0,0,2000],PIN2:['p','p','E',27,30,0,0,0,'']},hp:[['City Hospital',29,31],['Near Field Hospital',30.135,31.41]]};
const {identify,landing}=new Function('gc','isPin','DB',cut+';return {identify,landing}')(gc,isPin,DB);
assert.deepStrictEqual(identify(DB,30.13,31.41),{ap:'HECA'});
assert.deepStrictEqual(identify(DB,29.001,31),{hp:'City Hospital'});
assert.deepStrictEqual(identify(DB,27,30),{});
assert.match(landing('HECA'),/Jets/);assert.match(landing('XXXX'),/Light aircraft and helicopters only/);assert.match(landing('PIN2'),/cannot be confirmed/);
console.log('ok')
