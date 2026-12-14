import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';const ctx=vm.createContext({});vm.runInContext(readFileSync(new URL('../public/image-tools.js',import.meta.url),'utf8'),ctx);let cut=ctx.cutStudioBackground;
function fixture(w,h,fn){let data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++)data.set(fn(x,y),(y*w+x)*4);return {data}}
test('plain-background removal preserves central product and transparent pixels',()=>{let p=fixture(20,20,(x,y)=>x>=5&&x<15&&y>=4&&y<16?[30,60,80,255]:[250,250,250,255]);let r=cut(p,20,20);assert.equal(r.removed,280);assert.equal(p.data[3],0);assert.equal(p.data[(10*20+10)*4+3],255)});
test('uncertain and complex backgrounds remain unchanged',()=>{let p=fixture(20,20,()=>[255,255,255,255]);let before=p.data.slice();assert.equal(cut(p,20,20).removed,0);assert.deepEqual(p.data,before);p=fixture(20,20,(x,y)=>x<10?[220,60,20,255]:[10,30,200,255]);before=p.data.slice();assert.equal(cut(p,20,20).removed,0);assert.deepEqual(p.data,before)});
test('checkerboard preview backgrounds are detected and left intact',()=>{const p=fixture(64,64,(x,y)=>((Math.floor(x/8)+Math.floor(y/8))%2?[220,220,220,255]:[175,175,175,255]));const before=p.data.slice(),result=cut(p,64,64);assert.match(result.status,/Checkerboard/);assert.equal(result.removed,0);assert.deepEqual(p.data,before)});

test('low-contrast checkerboard around garment is never erased',()=>{const p=fixture(128,128,(x,y)=>x>24&&x<72&&y>24&&y<72?[90,100,110,255]:((Math.floor(x/16)+Math.floor(y/16))%2?[255,255,255,255]:[234,234,234,255]));const before=p.data.slice(),r=cut(p,128,128);assert.match(r.status,/Checkerboard/);assert.equal(r.removed,0);assert.deepEqual(p.data,before)});

test('cut edges are anti-aliased and freed of backdrop colour while the interior is untouched',()=>{
 const blend=[140,155,165,255],fabric=[30,60,80,255],back=[250,250,250,255];
 const p=fixture(40,40,(x,y)=>x>=10&&x<30&&y>=10&&y<30?(x===10?blend:fabric):back);
 assert.ok(cut(p,40,40).removed>0);
 const at=(x,y)=>Array.from(p.data.slice((y*40+x)*4,(y*40+x)*4+4));
 assert.ok(at(10,20)[3]>0&&at(10,20)[3]<255);assert.ok(at(10,20)[2]<120);
 assert.deepEqual(at(20,20),fabric);assert.equal(at(2,2)[3],0);
});
test('transparency is measured from real alpha, so painted checkerboards read as opaque',()=>{
 const checker=fixture(32,32,(x,y)=>((x>>3)+(y>>3))%2?[220,220,220,255]:[180,180,180,255]);
 assert.equal(ctx.transparencyReport(checker.data).clear,0);
 assert.equal(ctx.transparencyReport(fixture(10,10,x=>x<5?[0,0,0,0]:[9,9,9,255]).data).clear,.5);
});
