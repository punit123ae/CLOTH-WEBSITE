import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../src/worker.mjs';
import {environment} from './adapter.mjs';

const origin='https://store.test';
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6L8AAAAASUVORK5CYII=';
const studio='admin/ai-studio/';
function client(env){
  let cookie='',csrf='';
  return async(path,data,headers={})=>{
    const r=await worker.fetch(new Request(origin+(path.startsWith('/')?path:'/api/'+path),{
      method:data===undefined?'GET':'POST',headers:{Cookie:cookie,Origin:origin,'X-CSRF-Token':csrf,'Content-Type':'application/json',...headers},body:data===undefined?undefined:JSON.stringify(data)
    }),env);
    if(r.headers.has('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];
    const out=r.headers.get('Content-Type')?.startsWith('application/json')?await r.json():Buffer.from(await r.arrayBuffer());
    if(out?.csrf)csrf=out.csrf;
    return {status:r.status,out};
  };
}
async function fixture(){
  const e=environment(), admin=client(e), guest=client(e), customer=client(e);
  e.STUDIO_WORKER_TOKEN='1'.repeat(64);
  await admin('session');
  assert.equal((await admin('setup',{token:e.SETUP_TOKEN,email:'owner@example.test',password:'long-test-password'})).status,200);
  await customer('session');
  assert.equal((await customer('register',{email:'buyer@example.test',password:'long-test-password'})).status,200);
  const {out:{image}}=await admin('admin/upload',{data:png});
  const draft={name:'Test garment',kind:'shirt',collection:'rail',price:500,color:'#404040',active:true,stock:{S:1},image,pair_image:image,studio:{gender:'female',category:'upper'}};
  const {out:{id},status}=await admin('admin/product',draft);
  assert.equal(status,200);assert.ok(id);
  const row=()=>e.db.prepare('SELECT * FROM studio_products WHERE product_id=?').get(id);
  const product=()=>e.db.prepare('SELECT * FROM products WHERE id=?').get(id);
  const operation=()=>({productId:id,version:product().version,job:row().job});
  const runner=(action,data={})=>guest('studio-runner/'+action,data,{Authorization:'Bearer '+e.STUDIO_WORKER_TOKEN});
  const reference={gender:'female',rights:true,data:png};
  return {e,admin,guest,customer,draft,id,row,operation,runner,reference};
}

test('only an admin can publish private studio results; approved imagery is shared through the real catalog',async()=>{
  const {e,admin,guest,customer,draft,id,row,operation,runner,reference}=await fixture();
  assert.equal((await guest(studio+'list')).status,401);
  assert.equal((await customer(studio+'list')).status,403);
  assert.equal((await customer(studio+'reference',reference)).status,403);
  assert.equal((await admin(studio+'reference',reference,{Origin:'https://other.test'})).status,403);
  assert.equal((await admin(studio+'reference',{...reference,rights:false})).status,400);
  assert.equal((await admin(studio+'reference',reference)).status,200);
  assert.equal((await guest(studio+'model-image?gender=female')).status,401);
  assert.equal((await admin(studio+'model-image?gender=female')).status,200);
  const missingToken=e.STUDIO_WORKER_TOKEN;delete e.STUDIO_WORKER_TOKEN;
  assert.equal((await guest('studio-runner/claim',{}, {Authorization:'Bearer '+missingToken})).status,401);
  assert.equal((await admin(studio+'queue',operation())).status,409);
  e.STUDIO_WORKER_TOKEN=missingToken;
  assert.equal((await guest('studio-runner/claim',{})).status,401);
  assert.equal((await admin(studio+'queue',operation())).status,200);
  assert.equal((await admin(studio+'queue',operation())).status,409);
  const [first,second]=await Promise.all([runner('claim'),runner('claim')]);
  assert.equal([first,second].filter(r=>r.out.job).length,1);
  const {job,lease}=first.out.job||second.out.job;
  const ticket={job,lease};
  assert.equal((await runner('model',{job,lease:'a'.repeat(48)})).status,409);
  assert.equal((await runner('garment',ticket)).status,200);
  assert.equal((await runner('model',ticket)).status,200);
  assert.equal((await runner('heartbeat',ticket)).status,200);
  assert.equal((await runner('complete',{...ticket,data:'PHN2Zz4='})).status,400);
  assert.equal((await runner('complete',{...ticket,data:png})).status,200);
  assert.equal((await runner('complete',{...ticket,data:png})).status,409);
  const candidate='/studio-image/'+row().candidate;
  assert.equal((await guest(candidate)).status,404);
  assert.equal((await guest('store')).out.products[0].image,draft.image);
  assert.equal((await admin(studio+'candidate?productId='+id+'&job='+job)).status,200);
  assert.equal((await admin(studio+'approve',{...operation(),rights:true})).status,200);
  assert.equal((await guest(candidate)).status,200);
  const p=(await guest('store')).out.products[0];
  assert.equal(p.image,candidate);assert.equal(p.pair_image,draft.pair_image);assert.equal(p.original_image,draft.image);
  assert.equal((await admin(studio+'queue',operation())).status,200);
  assert.equal((await guest('store')).out.products[0].image,candidate);
  assert.equal((await admin(studio+'manual',{...operation(),rights:true,data:png})).status,200);
  assert.equal((await guest(candidate)).status,404);
  const manual=(await guest('store')).out.products[0].image;
  assert.equal((await guest(manual)).status,200);
  assert.equal((await admin('admin/delete',{id})).status,200);
  assert.equal((await guest(manual)).status,404);
  assert.deepEqual((await guest('store')).out.products,[]);
  assert.equal((await admin(studio+'restore',operation())).status,200);
  assert.equal(row().approved,null);
});

test('interrupted leases can resume, stale leases and results cannot mutate a newer job',async()=>{
  const {e,admin,id,row,operation,draft,runner,reference}=await fixture();
  assert.equal((await admin(studio+'reference',reference)).status,200);
  assert.equal((await admin(studio+'queue',operation())).status,200);
  const expire=()=>e.db.prepare('UPDATE studio_products SET expires=1 WHERE product_id=?').run(id);
  const claim=async()=>{const {out:{job}}=await runner('claim');assert.ok(job);return {job:job.job,lease:job.lease}};
  const old=await claim();expire();
  const current=await claim();assert.equal(current.job,old.job);assert.notEqual(current.lease,old.lease);
  assert.equal((await runner('complete',{...old,data:png})).status,409);
  expire();await claim();expire();
  assert.equal((await runner('claim')).out.job,null);
  assert.equal(row().status,'failed');
  assert.equal((await admin(studio+'queue',operation())).status,200);
  const retry=await claim();assert.notEqual(retry.job,old.job);
  const edit=await admin('admin/product',{...draft,id,version:operation().version,studio:{gender:'male',category:'lower'}});
  assert.equal(edit.status,200);
  assert.equal((await admin('admin/product',{...draft,id,version:operation().version-1})).status,409);
  assert.equal(row().gender,'male');
  assert.equal((await runner('complete',{...retry,data:png})).status,200);
  assert.equal((await admin(studio+'approve',{...operation(),rights:true})).status,409);
  assert.equal(row().approved,null);
});

test('job settings enforce unbenchmarked resolution limits and report local generation timing',async()=>{
  const {admin,guest,row,operation,runner,reference}=await fixture();
  assert.equal((await admin(studio+'reference',reference)).status,200);
  assert.equal((await admin(studio+'queue',{...operation(),resolution:'768x1152',seed:7})).status,409);
  assert.equal((await admin(studio+'queue',{...operation(),resolution:'384x576',seed:-1})).status,400);
  const queued=await admin(studio+'queue',{...operation(),resolution:'512x768',seed:123456});
  assert.equal(queued.status,200);assert.equal(queued.out.resolution,'512x768');assert.equal(queued.out.seed,123456);
  const {out:{job}}=await runner('claim');assert.equal(job.resolution,'512x768');assert.equal(job.seed,123456);
  assert.equal((await runner('heartbeat',{job:job.job,lease:job.lease,stage:'rendering'})).status,200);
  const during=(await admin(studio+'list')).out.products[0];assert.equal(during.stage,'rendering');assert.ok(during.started_at);
  assert.equal((await runner('complete',{job:job.job,lease:job.lease,data:png})).status,200);
  const finished=(await admin(studio+'list')).out.products[0];assert.equal(finished.stage,'complete');assert.ok(finished.duration_ms>=0);
  assert.equal(row().status,'review');
});

test('old schema serves the storefront and migration upgrades without altering existing products',async()=>{
  const {e,admin,guest,draft}=await fixture();
  e.db.exec('DROP TABLE studio_products; DROP TABLE studio_models');
  assert.equal((await guest('store')).out.products[0].image,draft.image);
  assert.equal((await admin(studio+'list')).status,409);
  assert.equal((await admin('admin/upgrade',{})).status,200);
  assert.equal((await admin('admin/upgrade',{})).status,200);
  e.db.exec(readFileSync(new URL('../migrations/0009_ai_studio.sql',import.meta.url),'utf8'));
  assert.equal((await guest('store')).out.products[0].image,draft.image);
  assert.deepEqual((await admin(studio+'list')).out.products,[]);
});

test('missing job migration does not hide already approved studio images',async()=>{
 const {e,admin,guest,operation}=await fixture();
 assert.equal((await admin(studio+'manual',{...operation(),rights:true,data:png})).status,200);
 const image=(await guest('store')).out.products[0].image;
 e.db.exec('DROP TABLE studio_job_details');
 assert.equal((await guest('store')).out.products[0].image,image);
 assert.equal((await guest(image)).status,200);
 assert.equal((await admin(studio+'list')).status,409);
 assert.equal((await admin('admin/upgrade',{})).status,200);
 assert.equal((await admin(studio+'list')).status,200);
});

test('runner check notes use fixed wording, record the retried seed and clear on approval',async()=>{
  const {admin,row,operation,runner,reference,e}=await fixture();
  await admin(studio+'reference',reference);
  await admin(studio+'queue',{...operation(),seed:7});
  const {job,lease}=(await runner('claim')).out.job;
  assert.equal((await runner('complete',{job,lease,data:png,notes:['<script>']})).status,400);
  assert.equal((await runner('complete',{job,lease,data:png,seed:-1})).status,400);
  assert.equal((await runner('complete',{job,lease,data:png,seed:8,notes:['colour','low_memory']})).status,200);
  assert.match(row().error,/colour may not match.*low-memory/);
  assert.equal(e.db.prepare('SELECT seed FROM studio_job_details WHERE job=?').get(job).seed,8);
  assert.equal((await admin(studio+'approve',{...operation(),rights:true})).status,200);
  assert.equal(row().error,null);
});
