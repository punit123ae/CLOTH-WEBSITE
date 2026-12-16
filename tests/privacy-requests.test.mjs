import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../src/worker.mjs';
import {environment} from './adapter.mjs';

const origin='https://store.test',password='synthetic-privacy-fixture';
function client(env){
 let cookie='',csrf='';
 return async(path,data,headers={})=>{
  const r=await worker.fetch(new Request(origin+'/api/'+path,{
   method:data===undefined?'GET':'POST',headers:{Cookie:cookie,Origin:origin,'X-CSRF-Token':csrf,'Content-Type':'application/json',...headers},
   body:data===undefined?undefined:JSON.stringify(data)
  }),env);
  if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
  const out=await r.json();if(out.csrf)csrf=out.csrf;
  return {status:r.status,out,headers:r.headers};
 };
}
async function customer(e,email){
 const c=client(e);await c('session');assert.equal((await c('register',{email,password})).status,200);return c;
}
async function owner(e){
 const c=client(e);await c('session');assert.equal((await c('setup',{token:e.SETUP_TOKEN,email:'owner@example.test',password})).status,200);return c;
}
const request=(kind,note='Synthetic request')=>({kind,note,password});

test('privacy request routes restrict roles, origins, CSRF and all client-supplied ownership fields',async()=>{
 const e=environment(),guest=client(e),admin=await owner(e),a=await customer(e,'a@example.test');
 await guest('session');
 assert.equal((await guest('privacy/requests')).status,401);
 assert.equal((await guest('privacy/request',request('access'))).status,401);
 assert.equal((await guest('admin/privacy-requests')).status,401);
 assert.equal((await a('admin/privacy-requests')).status,403);
 assert.equal((await a('admin/privacy-response',{id:'x',response:'No'})).status,403);
 assert.equal((await admin('privacy/request',request('access'))).status,403);
 assert.equal((await admin('privacy/export',{password})).status,403);
 assert.equal((await a('privacy/request',request('access'),{'Origin':'https://other.test'})).status,403);
 assert.equal((await a('privacy/request',request('access'),{'X-CSRF-Token':'incorrect'})).status,403);
 assert.equal((await a('privacy/request',{...request('access'),user_id:'not-mine'})).status,400);
 assert.equal((await a('privacy/request',request('other'))).status,400);
 assert.equal((await a('privacy/request',request('access','x'.repeat(501)))).status,400);
 assert.equal(e.db.prepare('SELECT count(*) AS n FROM privacy_requests').get().n,0);
});
test('private request lifecycle allows one pending request per type and prevents cross-account updates',async()=>{
 const e=environment(),admin=await owner(e),a=await customer(e,'a@example.test'),b=await customer(e,'b@example.test');
 let r=await a('privacy/request',{...request('erasure'),password:'incorrect-password'});assert.equal(r.status,401);
 r=await a('privacy/request',request('erasure','Synthetic erasure'));assert.equal(r.status,201);const id=r.out.id;
 assert.equal((await a('privacy/request',request('erasure'))).status,409);
 assert.equal((await a('privacy/request',request('correction'))).status,201);
 assert.equal((await b('privacy/requests')).out.length,0);
 assert.equal((await b('privacy/withdraw',{id})).status,404);
 assert.equal((await b('privacy/withdraw',{id:'unknown'})).status,404);
 const queue=(await admin('admin/privacy-requests')).out;
 assert.equal(queue.length,2);assert.ok(queue.every(x=>x.email==='a@example.test'));
 assert.equal((await admin('admin/privacy-response',{id,response:'x'.repeat(1001)})).status,400);
 assert.equal((await admin('admin/privacy-response',{id,response:'Owner reviewed this synthetic request.'})).status,200);
 assert.equal((await admin('admin/privacy-response',{id,response:'Overwrite'})).status,409);
 assert.equal((await a('privacy/withdraw',{id})).status,404);
 const own=(await a('privacy/requests')).out;assert.equal(own.find(x=>x.id===id).status,'responded');
 assert.equal(own.find(x=>x.id===id).response,'Owner reviewed this synthetic request.');
 assert.equal((await a('privacy/request',request('erasure'))).status,201);
 const pending=own.find(x=>x.kind==='correction').id;
 assert.equal((await a('privacy/withdraw',{id:pending})).status,200);
 assert.equal((await admin('admin/privacy-response',{id:pending,response:'Too late'})).status,409);
 assert.equal((await a('privacy/request',request('correction'))).status,201);
 assert.equal(e.db.prepare("SELECT count(*) AS n FROM users WHERE role='customer'").get().n,2);
});
test('password-confirmed export contains only the customer’s stored profile, orders and requests, without auth secrets',async()=>{
 const e=environment(),admin=await owner(e),a=await customer(e,'a@example.test'),b=await customer(e,'b@example.test');
 assert.equal((await admin('admin/settings',{checkout:'cod'})).status,200);
 const product=(await admin('admin/product',{name:'Fixture shirt',collection:'rail',price:100,color:'#123456',kind:'shirt',stock:{M:4},active:true,description:'Synthetic',image:''})).out.id;
 const cart=(name,ref)=>({items:[{id:product,size:'M',qty:1}],request_id:ref,expected_total:100,currency:'INR',address:{name,line:'Synthetic address',city:'Fixture',postal:'411001',state:'Maharashtra',phone:'000',country:'India'}});
 const o1=(await a('checkout',cart('Synthetic A','request-fixture-0001')));assert.equal(o1.status,201);
 const o2=(await b('checkout',cart('Synthetic B','request-fixture-0002')));assert.equal(o2.status,201);
 await a('privacy/request',request('access','A note'));await b('privacy/request',request('access','B note'));
 assert.equal((await a('privacy/export',{password:'incorrect-password'})).status,401);
 assert.equal((await a('privacy/export',{password,user_id:o2.out.user_id})).status,400);
 assert.equal((await a('privacy/export',{password},{'X-CSRF-Token':'wrong'})).status,403);
 assert.equal((await a('privacy/export')).status,404);
 const result=await a('privacy/export',{password});assert.equal(result.status,200);
 assert.equal(result.headers.get('cache-control'),'private, no-store');
 assert.deepEqual(Object.keys(result.out.profile).sort(),['email','id']);
 assert.equal(result.out.profile.email,'a@example.test');
 assert.deepEqual(result.out.orders.map(x=>x.id),[o1.out.id]);assert.equal(result.out.orders[0].address.name,'Synthetic A');
 assert.equal(result.out.requests.length,1);assert.equal(result.out.requests[0].note,'A note');
 const serialized=JSON.stringify(result.out);
 for(const forbidden of ['Synthetic B','b@example.test','B note','"pw"','"salt"','"csrf"','"token"','"password"'])assert.ok(!serialized.includes(forbidden),forbidden);
});
test('password-confirmation attempts are rate-limited per customer across sessions and IP addresses',async()=>{
 const e=environment(),a=await customer(e,'a@example.test');
 for(let i=0;i<8;i++)assert.equal((await a('privacy/export',{password:'incorrect-password'},{'CF-Connecting-IP':'192.0.2.'+(i+1)})).status,401);
 const a2=client(e);await a2('session');assert.equal((await a2('login',{email:'a@example.test',password})).status,200);
 assert.equal((await a2('privacy/export',{password})).status,429);
});
test('0012 is additive, idempotent and unavailable on an old schema until upgraded',async()=>{
 const e=environment(),admin=await owner(e),a=await customer(e,'a@example.test');
 e.db.exec('DROP TABLE privacy_requests');
 assert.equal((await a('privacy/requests')).status,409);
 assert.equal((await admin('admin/privacy-requests')).status,409);
 assert.equal((await a('privacy/export',{password})).status,409);
 assert.equal((await admin('admin')).out.upgrade,true);
 const users=e.db.prepare('SELECT id,email FROM users ORDER BY id').all();
 assert.equal((await admin('admin/upgrade',{})).status,200);
 assert.equal((await a('privacy/request',request('access'))).status,201);
 e.db.exec(readFileSync(new URL('../migrations/0012_privacy_requests.sql',import.meta.url),'utf8'));
 assert.equal((await admin('admin/upgrade',{})).status,200);
 assert.equal((await a('privacy/requests')).out.length,1);
 assert.deepEqual(e.db.prepare('SELECT id,email FROM users ORDER BY id').all(),users);
});
test('test-store checkout accepts India deliveries only without changing existing order history',async()=>{
 const e=environment(),admin=await owner(e),c=await customer(e,'buyer@example.test');
 assert.equal((await admin('admin/settings',{checkout:'cod'})).status,200);
 const id=(await admin('admin/product',{name:'Synthetic shirt',collection:'rail',price:100,color:'#123456',kind:'shirt',stock:{M:2},active:true,description:'Fixture',image:''})).out.id;
 const cart={items:[{id,size:'M',qty:1}],request_id:'fixture-address-0001',expected_total:100,currency:'INR',address:{name:'Synthetic Buyer',line:'Fixture',city:'Fixture',postal:'411001',state:'Maharashtra',phone:'0000000000',country:'Singapore'}};
 assert.equal((await c('checkout',cart)).status,400);
 assert.equal(e.db.prepare('SELECT count(*) AS n FROM orders').get().n,0);
 cart.address.country='india';
 const result=await c('checkout',cart);assert.equal(result.status,201);assert.equal(result.out.address.country,'India');
 assert.equal((await c('orders')).out.length,1);
});
test('account and admin privacy UI are wired to the protected API with text-only rendering',()=>{
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 const admin=readFileSync(new URL('../public/admin.js',import.meta.url),'utf8');
 for(const route of ['privacy/export','privacy/requests','privacy/request','privacy/withdraw'])assert.ok(app.includes("api('"+route+"'"));
 for(const route of ['admin/privacy-requests','admin/privacy-response'])assert.ok(admin.includes("api('"+route+"'"));
 assert.ok(app.includes('URL.revokeObjectURL(url)'));assert.ok(app.includes("localStorage.removeItem('ff2-bag')"));assert.ok(app.includes("localStorage.removeItem('ff2-saved')"));
 assert.ok(!app.slice(app.indexOf('function privacyControls'),app.indexOf("$('#account').onclick")).includes('innerHTML'));
 assert.ok(!admin.slice(admin.indexOf('function privacyInbox'),admin.indexOf('function support')).includes('innerHTML'));
});
