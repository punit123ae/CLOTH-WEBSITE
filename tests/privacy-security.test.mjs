import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../src/worker.mjs';
import {environment} from './adapter.mjs';
const origin='https://store.test',password='synthetic-test-password';
function client(env){
 let cookie='',csrf='';
 const request=async(path,options={})=>worker.fetch(new Request(origin+path,{...options,headers:{Cookie:cookie,Origin:origin,'X-CSRF-Token':csrf,'Content-Type':'application/json',...options.headers}}),env);
 const api=async(path,data,headers)=>{
  const r=await request('/api/'+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(data)});
  if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
  const out=await r.json();if(out.csrf)csrf=out.csrf;
  return {status:r.status,out};
 };
 return {api,request};
}
async function owner(e){
 const c=client(e);await c.api('session');
 assert.equal((await c.api('setup',{token:e.SETUP_TOKEN,email:'owner@test.example',password})).status,200);
 return c;
}
const seconds=()=>Math.floor(Date.now()/1000);
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6L8AAAAASUVORK5CYII=';
const item={name:'Synthetic garment',collection:'rail',price:100,color:'#123456',kind:'shirt',stock:{M:5},description:'Fixture',active:true,image:'',pair_image:''};

test('admin idle timeout is enforced at the server and background reads do not extend it',async()=>{
 const e=environment(),admin=await owner(e);
 const token=e.db.prepare("SELECT token FROM sessions WHERE user_id IS NOT NULL").get().token;
 const stamp=seconds()-800;
 e.db.prepare('UPDATE admin_session_activity SET last_seen=? WHERE token=?').run(stamp,token);
 const originalExpiry=e.db.prepare('SELECT expires FROM sessions WHERE token=?').get(token).expires;
 assert.equal((await admin.api('admin')).status,200);
 assert.equal((await admin.api('admin/ai-studio/list')).status,200);
 assert.equal(e.db.prepare('SELECT last_seen FROM admin_session_activity WHERE token=?').get(token).last_seen,stamp);
 assert.equal((await admin.api('admin/activity',{}, {'Origin':'https://other.test'})).status,403);
 assert.equal((await admin.api('admin/activity',{}, {'X-CSRF-Token':'invalid'})).status,403);
 assert.equal(e.db.prepare('SELECT last_seen FROM admin_session_activity WHERE token=?').get(token).last_seen,stamp);
 assert.equal((await admin.api('admin/activity',{})).status,200);
 assert.ok(e.db.prepare('SELECT last_seen FROM admin_session_activity WHERE token=?').get(token).last_seen>stamp);
 assert.equal(e.db.prepare('SELECT expires FROM sessions WHERE token=?').get(token).expires,originalExpiry);
 const media=(await admin.api('admin/upload',{data:png})).out.image;
 e.db.prepare('UPDATE admin_session_activity SET last_seen=? WHERE token=?').run(seconds()-901,token);
 assert.equal((await admin.api('admin')).status,401);
 assert.equal((await admin.api('admin/activity',{})).status,403);
 assert.equal((await admin.request(media)).status,404);
 assert.equal((await admin.api('session')).out.role,null);
 assert.equal((await admin.api('login',{email:'owner@test.example',password})).status,200);
 assert.equal((await admin.api('admin')).status,200);
});
test('admin activity cannot prolong absolute expiry; logout cascades activity deletion',async()=>{
 const e=environment(),admin=await owner(e);
 let token=e.db.prepare("SELECT token FROM sessions WHERE user_id IS NOT NULL").get().token;
 e.db.prepare('UPDATE sessions SET expires=? WHERE token=?').run(seconds()-1,token);
 assert.equal((await admin.api('admin')).status,401);
 assert.equal((await admin.api('session')).out.role,null);
 assert.equal((await admin.api('login',{email:'owner@test.example',password})).status,200);
 token=e.db.prepare("SELECT token FROM sessions WHERE user_id IS NOT NULL AND expires>?").get(seconds()).token;
 assert.equal((await admin.api('logout',{})).status,200);
 assert.equal(e.db.prepare('SELECT 1 FROM admin_session_activity WHERE token=?').get(token),undefined);
});
test('0011 migration is additive and idempotent; old owner sessions require sign-in after upgrade',async()=>{
 const e=environment();e.db.exec('DROP TABLE admin_session_activity');
 const admin=await owner(e);
 assert.equal((await admin.api('admin')).status,200);
 assert.equal((await admin.api('admin')).out.upgrade,true);
 const user=e.db.prepare('SELECT id FROM users').get().id;
 assert.equal((await admin.api('admin/upgrade',{})).status,200);
 assert.equal((await admin.api('admin')).status,401);
 await admin.api('session');
 assert.equal((await admin.api('login',{email:'owner@test.example',password})).status,200);
 assert.equal((await admin.api('admin/upgrade',{})).status,200);
 assert.equal((await admin.api('admin')).out.upgrade,false);
 e.db.exec(readFileSync(new URL('../migrations/0011_admin_session_activity.sql',import.meta.url),'utf8'));
 assert.equal(e.db.prepare('SELECT id FROM users').get().id,user);
});
test('generic media is private until referenced by an active product or public branding',async()=>{
 const e=environment(),admin=await owner(e),guest=client(e),customer=client(e);
 await guest.api('session');await customer.api('session');await customer.api('register',{email:'buyer@test.example',password});
 const uploaded=await admin.api('admin/upload',{data:png});assert.equal(uploaded.status,200);
 const path=uploaded.out.image;
 const status=async(c,method='GET')=>(await c.request(path,{method})).status;
 for(const method of ['GET','HEAD']){
  assert.equal(await status(admin,method),200);
  assert.equal(await status(guest,method),404);
  assert.equal(await status(customer,method),404);
 }
 assert.equal((await admin.request(path)).headers.get('cache-control'),'private, no-store');
 const hidden=await admin.api('admin/product',{...item,active:false,image:path});assert.equal(hidden.status,200);
 assert.equal(await status(guest),404);
 const live=await admin.api('admin/product',{...item,image:'',images:[path],hotspots:[]});assert.equal(live.status,200);
 assert.equal(await status(guest),200);
 await admin.api('admin/delete',{id:live.out.id});
 assert.equal(await status(customer),404);
 await admin.api('admin/settings',{logo:path});
 assert.equal(await status(guest),200);
 await admin.api('admin/settings',{logo:''});
 assert.equal(await status(guest),404);
 assert.equal(await status(admin),200);
});
test('registration and checkout fail closed when actual policy text is missing; existing access is preserved',async()=>{
 const e=environment({policies:false}),admin=await owner(e),customer=client(e);await customer.api('session');
 const credentials={email:'buyer@test.example',password};
 assert.equal((await customer.api('register',credentials)).status,409);
 assert.equal(e.db.prepare("SELECT count(*) AS n FROM users WHERE role='customer'").get().n,0);
 await admin.api('admin/settings',{privacy:'Synthetic privacy notice for the test.'});
 assert.equal((await customer.api('register',credentials)).status,200);
 await admin.api('admin/settings',{checkout:'cod'});
 const product=await admin.api('admin/product',item);
 const cart={items:[{id:product.out.id,size:'M',qty:1}],request_id:'synthetic-order-0001',expected_total:100,currency:'INR',address:{name:'Fixture',line:'Test',city:'Test',postal:'411001',state:'Maharashtra',phone:'000',country:'India'}};
 assert.equal((await customer.api('checkout',cart)).status,409);
 assert.equal(e.db.prepare('SELECT count(*) AS n FROM orders').get().n,0);
 await admin.api('admin/settings',{terms:'Synthetic terms',shipping:'Synthetic shipping',returns:'Synthetic returns'});
 assert.equal((await customer.api('checkout',cart)).status,201);
 await admin.api('admin/settings',{privacy:''});
 await customer.api('logout',{});
 assert.equal((await customer.api('login',credentials)).status,200);
 assert.equal((await customer.api('orders')).out.length,1);
});
