import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
import {environment} from './adapter.mjs';
function client(env){let cookie='',csrf='';return async(path,data)=>{const r=await worker.fetch(new Request('https://store.test/api/'+path,{method:data===undefined?'GET':'POST',headers:{Cookie:cookie,Origin:'https://store.test','X-CSRF-Token':csrf,'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)}),env);if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];const out=await r.json();if(out.csrf)csrf=out.csrf;return {status:r.status,out}}}
test('stored try-on previews, permissions and photo invalidation',async()=>{
 const e=environment(),c=client(e),admin=client(e);await c('session');await admin('session');assert.equal((await admin('setup',{email:'owner@example.com',password:'test-password-123',token:e.SETUP_TOKEN})).status,200);
 const images=[];for(let i=0;i<4;i++){const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),Buffer.alloc(40,i+1)]);const r=await admin('admin/upload',{data:png.toString('base64')});assert.equal(r.status,200);images.push(r.out.image)}
 const [product,preview,base,replacement]=images;
 e.db.prepare("INSERT INTO products(id,name,collection,description,price,color,image,kind,stock,active) VALUES('p1','Coat','rail','',1000,'#111111',?,'coat',?,1)").run(product,JSON.stringify({M:1}));
 const q='tryon?product_id=p1&scene=autumn&side=0',d={product_id:'p1',scene:'autumn',side:0,product_image:product,base_image:'/classic-photos/pairwell-2.webp',image:preview};
 assert.equal((await c('tryon?config=1')).out.provider,'stored');assert.equal((await c(q)).out.status,'unavailable');
 assert.equal((await c('admin/tryon',d)).status,401);assert.equal((await c('admin/tryon')).status,401);
 assert.equal((await admin('admin/tryon',d)).status,409);
 assert.equal((await admin('admin/couple-photo',{scene:'autumn',image:base})).status,400);
 assert.equal((await admin('admin/couple-photo',{scene:'autumn',image:base,rights_confirmed:true})).status,200);assert.equal((await c(q)).out.status,'unavailable');
 assert.equal((await admin('admin/tryon',d)).status,409);assert.equal((await admin('admin/tryon',{...d,base_image:base})).status,200);
 assert.equal((await c(q)).out.status,'ready');e.db.prepare('UPDATE products SET image=? WHERE id=?').run(replacement,'p1');assert.equal((await c(q)).out.status,'unavailable');
});

test('try-on config never calls external services and obsolete auto routes are disabled',async()=>{
 const originalFetch=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw Error('Unexpected external request')};
 try{
  const e=environment(),admin=client(e);await admin('session');await admin('setup',{token:e.SETUP_TOKEN,email:'admin@example.com',password:'test-password-123'});
  const r=await admin('tryon?config=1');assert.deepEqual(r.out.photos,{});assert.equal(r.out.provider,'stored');
  assert.equal((await admin('admin/tryon-run',{})).status,404);assert.equal((await admin('tryon-request',{product_id:'p1'})).status,404);
  const asset=await worker.fetch(new Request('https://store.test/pairwell-v1/couple-autumn.webp'),e);assert.equal(asset.status,404);
  await worker.scheduled({},e,{waitUntil:p=>p});assert.equal(calls,0);
 }finally{globalThis.fetch=originalFetch}
});
