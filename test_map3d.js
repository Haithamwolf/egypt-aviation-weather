const assert=require('assert'),{parent,heights}=require('./map3d.js');
assert.deepStrictEqual(parent(5,6,3),{z:3,x:5,y:6,size:256,px:0,py:0});
assert.deepStrictEqual(parent(4097,8195,14),{z:12,x:1024,y:2048,size:64,px:64,py:192});
const d=new Uint8ClampedArray(256*256*4);for(let k=0;k<d.length;k+=4){d[k]=128;d[k+1]=100}
assert.strictEqual(heights(d,parent(0,0,3),3)[4224],300,'metres, stretched');
d.fill(0);assert.strictEqual(heights(d,parent(0,0,3),1)[0],-135,'sea floor is cut off');
console.log('map3d ok')
