import test from 'node:test';
import assert from 'node:assert/strict';
import {environment} from './adapter.mjs';
import worker from '../src/worker.mjs';
import {STATES,statesForPin,pinsForState} from '../src/delivery.mjs';

const origin='https://store.test',password='synthetic-fixture-password';
function client(env){
 let cookie='',csrf='';
 return async(path,data,headers={})=>{
  const r=await worker.fetch(new Request(origin+'/api/'+path,{method:data===undefined?'GET':'POST',headers:{Cookie:cookie,Origin:origin,'X-CSRF-Token':csrf,'Content-Type':'application/json',...headers},body:data===undefined?undefined:JSON.stringify(data)}),env);
  if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
  const out=await r.json();if(out.csrf)csrf=out.csrf;return {status:r.status,out};
 };
}
async function owner(e){const c=client(e);await c('session');assert.equal((await c('setup',{email:'owner@example.test',password,token:e.SETUP_TOKEN})).status,200);return c}
async function customer(e,email){const c=client(e);await c('session');assert.equal((await c('register',{email,password})).status,200);return c}
const item={name:'Synthetic shirt',collection:'rail',price:10000,color:'#123456',kind:'shirt',stock:{M:8,L:3},active:true,description:'Fixture',image:''};
const address={name:'Fixture',line:'Synthetic address',city:'Pune',state:'Maharashtra',postal:'411001',phone:'0000000000',country:'India'};
const cart=(id,request_id='test-delivery-reference-01',qty=2,addr=address)=>({items:[{id,size:'M',qty}],request_id,expected_total:10000*qty,currency:'INR',address:addr});
async function addOrder(admin,buyer,reference='test-return-order-0001'){
 await admin('admin/settings',{checkout:'cod'});
 const p=await admin('admin/product',{...item,name:'Fixture '+reference});assert.equal(p.status,200);
 const o=await buyer('checkout',cart(p.out.id,reference));assert.equal(o.status,201,JSON.stringify(o.out));return {order:o.out,product:p.out.id};
}
async function deliver(admin,id,paid=true){
 for(const status of ['processing','shipped','delivered'])assert.equal((await admin('admin/order',{id,status})).status,200);
 if(paid)assert.equal((await admin('admin/payment',{id,collected:true})).status,200);
}
const req=(orderId,more={})=>({orderId,lineIndex:0,qty:1,kind:'return',reason:'fit',note:'Synthetic note',replacementSize:'',...more});
const demo={name:'FORM FOUR TEST',account:'000000000000',ifsc:'TEST0000000'};

test('directory serves all 36 states/UTs, supports PIN pagination and has no inferred ranges',async()=>{
 const e=environment({delivery:false}),admin=await owner(e),guest=client(e);await guest('session');
 assert.equal(STATES.length,36);assert.equal(new Set(STATES.flatMap(pinsForState)).size,18839);
 assert.ok(statesForPin('411001').includes('Maharashtra'));assert.ok(statesForPin('751001').includes('Odisha'));
 assert.equal((await guest('delivery/states')).out.length,36);
 assert.equal((await guest('admin/delivery')).status,401);
 const stateList=(await admin('admin/delivery')).out;
 assert.equal(stateList.length,36);assert.ok(stateList.every(s=>s.mode==='off'));
 const first=(await admin('admin/delivery/pins?state=Maharashtra&page=0')).out;
 const second=(await admin('admin/delivery/pins?state=Maharashtra&page=1')).out;
 assert.equal(first.rows.length,100);assert.ok(first.total>100);assert.notEqual(first.rows[0].pin,second.rows[0].pin);
 assert.equal((await admin('admin/delivery/pins?state=Maharashtra&q=411001')).out.rows[0].pin,'411001');
 assert.equal((await guest('delivery/check?pin=000000')).status,400);
});
test('statewide / selected PIN coverage, exceptions, ambiguous mappings and roles',async()=>{
 const e=environment({delivery:false}),admin=await owner(e),buyer=await customer(e,'buyer@example.test'),guest=client(e);
 const available=async pin=>(await guest('delivery/check?pin='+pin)).out.results;
 assert.equal((await available('411001')).find(x=>x.state==='Maharashtra').available,false);
 assert.equal((await buyer('admin/delivery-state',{state:'Maharashtra',mode:'all'})).status,403);
 assert.equal((await admin('admin/delivery-state',{state:'Maharashtra',mode:'all'},{'X-CSRF-Token':'wrong'})).status,403);
 assert.equal((await admin('admin/delivery-state',{state:'Maharashtra',mode:'all'})).status,200);
 assert.equal((await available('411001')).find(x=>x.state==='Maharashtra').available,true);
 assert.equal((await admin('admin/delivery-pin',{state:'Maharashtra',pin:'751001',allowed:true})).status,400);
 assert.equal((await admin('admin/delivery-pin',{state:'Maharashtra',pin:'411001',allowed:false})).status,200);
 assert.equal((await available('411001')).find(x=>x.state==='Maharashtra').available,false);
 await admin('admin/delivery-pin',{state:'Maharashtra',pin:'411001',allowed:null});
 assert.equal((await available('411001')).find(x=>x.state==='Maharashtra').available,true);
 await admin('admin/delivery-state',{state:'Maharashtra',mode:'selected'});
 assert.equal((await available('411001')).find(x=>x.state==='Maharashtra').available,false);
 await admin('admin/delivery-pin',{state:'Maharashtra',pin:'411001',allowed:true});
 assert.equal((await available('411001')).find(x=>x.state==='Maharashtra').available,true);
 await admin('admin/delivery-state',{state:'Maharashtra',mode:'off'});
 assert.equal((await available('411001')).find(x=>x.state==='Maharashtra').available,false);
 assert.equal(e.db.prepare('SELECT count(*) AS n FROM delivery_pins').get().n,0);
 await admin('admin/delivery-state',{state:'Delhi',mode:'all'});
 assert.equal((await guest('delivery/check?pin=110025')).out.ambiguous,true);
 assert.equal((await available('110025')).find(x=>x.state==='Delhi').available,false);
 await admin('admin/delivery-pin',{state:'Delhi',pin:'110025',allowed:true});
 assert.equal((await available('110025')).find(x=>x.state==='Delhi').available,true);
});
test('server checkout rejects unsupported address and changed coverage without reserving stock',async()=>{
 const e=environment({delivery:false}),admin=await owner(e),buyer=await customer(e,'buyer@example.test');
 await admin('admin/settings',{checkout:'cod'});
 const id=(await admin('admin/product',item)).out.id;
 assert.equal((await buyer('checkout',cart(id))).status,409);
 await admin('admin/delivery-state',{state:'Maharashtra',mode:'all'});
 assert.equal((await buyer('checkout',cart(id,'test-delivery-reference-02',2,{...address,state:'Odisha'}))).status,400);
 await admin('admin/delivery-pin',{state:'Maharashtra',pin:'411001',allowed:false});
 assert.equal((await buyer('checkout',cart(id))).status,409);
 assert.equal(e.db.prepare('SELECT count(*) AS n FROM orders').get().n,0);
 assert.equal(JSON.parse(e.db.prepare('SELECT stock FROM products WHERE id=?').get(id).stock).M,8);
 await admin('admin/delivery-pin',{state:'Maharashtra',pin:'411001',allowed:null});
 // Simulate a carrier-coverage change immediately before the atomic insert.
 const prepare=e.DB.prepare.bind(e.DB);
 e.DB.prepare=sql=>{if(sql.startsWith('INSERT INTO orders('))e.db.exec("DELETE FROM delivery_states WHERE state='Maharashtra'");return prepare(sql)};
 assert.equal((await buyer('checkout',cart(id))).status,409);
 e.DB.prepare=prepare;
 assert.equal(e.db.prepare('SELECT count(*) AS n FROM orders').get().n,0);
 assert.equal(JSON.parse(e.db.prepare('SELECT stock FROM products WHERE id=?').get(id).stock).M,8);
 await admin('admin/delivery-state',{state:'Maharashtra',mode:'all'});
 const placed=await buyer('checkout',cart(id));assert.equal(placed.status,201);
 await admin('admin/delivery-state',{state:'Maharashtra',mode:'off'});
 assert.equal((await buyer('checkout',cart(id))).out.id,placed.out.id);
});
test('delivery time, seven-day window, legacy and exceptional cases preserve manual review',async()=>{
 const e=environment(),admin=await owner(e),buyer=await customer(e,'buyer@example.test');
 const {order}=await addOrder(admin,buyer);
 assert.equal((await buyer('return/request',req(order.id))).status,409);
 await deliver(admin,order.id);
 let time=e.db.prepare('SELECT delivered_at FROM order_deliveries WHERE order_id=?').get(order.id).delivered_at;
 assert.ok(Math.abs(time-Math.floor(Date.now()/1000))<5);
 e.db.prepare('UPDATE order_deliveries SET delivered_at=? WHERE order_id=?').run(time-8*86400,order.id);
 assert.equal((await buyer('return/request',req(order.id))).status,409);
 const exception=await buyer('return/request',req(order.id,{reason:'defective'}));assert.equal(exception.status,201);assert.equal(exception.out.eligibility,'exception_review');
 e.db.prepare('DELETE FROM order_deliveries WHERE order_id=?').run(order.id);
 const legacy=await buyer('return/request',req(order.id,{kind:'exchange',replacementSize:'L'}));assert.equal(legacy.status,201);assert.equal(legacy.out.eligibility,'unrecorded_delivery');
 assert.equal((await buyer('return/request',req(order.id))).status,409);
});
test('return quantity, account isolation, owner approval, fictional bank workflow and export',async()=>{
 const e=environment(),admin=await owner(e),buyer=await customer(e,'buyer@example.test'),other=await customer(e,'other@example.test');
 const {order,product}=await addOrder(admin,buyer);await deliver(admin,order.id,false);
 assert.equal((await other('return/request',req(order.id))).status,404);
 assert.equal((await buyer('admin/returns')).status,403);
 assert.equal((await buyer('return/request',req(order.id,{qty:3}))).status,400);
 const created=await buyer('return/request',req(order.id,{qty:2}));assert.equal(created.status,201);assert.equal(created.out.eligibility,'within_window');const id=created.out.id;
 assert.equal((await buyer('return/request',req(order.id))).status,409);
 assert.equal((await other('returns')).out.rows.length,0);
 assert.equal((await other('return/withdraw',{id})).status,404);
 assert.equal((await buyer('return/demo-bank',{id,...demo})).status,404);
 assert.equal((await buyer('admin/return-status',{id,status:'approved'})).status,403);
 assert.equal((await admin('admin/return-status',{id,status:'refunded_test'})).status,409);
 assert.equal((await admin('admin/return-status',{id,status:'approved',response:'Synthetic approval'})).status,200);
 assert.equal((await other('return/demo-bank',{id,...demo})).status,404);
 assert.equal((await buyer('return/demo-bank',{id,...demo,account:'123456789012'})).status,400);
 assert.equal((await buyer('return/demo-bank',{id,...demo})).status,200);
 const columns=e.db.prepare('PRAGMA table_info(return_requests)').all().map(c=>c.name);
 assert.ok(!columns.includes('account')&&!columns.includes('ifsc'));
 assert.equal((await admin('admin/return-status',{id,status:'received'})).status,200);
 assert.equal((await admin('admin/return-status',{id,status:'refunded_test'})).status,409);
 await admin('admin/payment',{id:order.id,collected:true});
 assert.equal((await admin('admin/return-status',{id,status:'refunded_test'})).status,200);
 assert.equal((await admin('admin/return-status',{id,status:'refunded_test'})).status,409);
 assert.equal((await buyer('return/request',req(order.id))).status,409);
 const exported=(await buyer('privacy/export',{password})).out;
 assert.equal(exported.returns.length,1);assert.equal(exported.returns[0].status,'refunded_test');assert.ok(!JSON.stringify(exported).includes(demo.account));
 assert.equal(JSON.parse(e.db.prepare('SELECT stock FROM products WHERE id=?').get(product).stock).M,6); // no automatic restocking
});
test('exchange lifecycle does not accept bank details; rejected/withdrawn items can be requested again',async()=>{
 const e=environment({refundTest:false}),admin=await owner(e),buyer=await customer(e,'buyer@example.test');
 const {order}=await addOrder(admin,buyer);await deliver(admin,order.id);
 const r=await buyer('return/request',req(order.id,{kind:'exchange',replacementSize:'L',qty:2}));assert.equal(r.status,201);
 assert.equal((await admin('admin/return-status',{id:r.out.id,status:'rejected'})).status,400);
 assert.equal((await admin('admin/return-status',{id:r.out.id,status:'rejected',response:'Synthetic response'})).status,200);
 const retry=await buyer('return/request',req(order.id,{kind:'exchange',replacementSize:'L'}));assert.equal(retry.status,201);
 assert.equal((await buyer('return/withdraw',{id:retry.out.id})).status,200);
 const x=await buyer('return/request',req(order.id,{kind:'exchange',replacementSize:'L'}));await admin('admin/return-status',{id:x.out.id,status:'approved'});
 assert.equal((await buyer('return/demo-bank',{id:x.out.id,...demo})).status,409);
 await admin('admin/return-status',{id:x.out.id,status:'received'});
 assert.equal((await admin('admin/return-status',{id:x.out.id,status:'exchanged'})).status,200);
 const y=await buyer('return/request',req(order.id));await admin('admin/return-status',{id:y.out.id,status:'approved'});await admin('admin/return-status',{id:y.out.id,status:'received'});
 assert.equal((await admin('admin/return-status',{id:y.out.id,status:'refunded_test'})).status,409);
});
test('0013 and 0014 admin upgrades are additive, idempotent and closed by default',async()=>{
 const e=environment(),admin=await owner(e);
 e.db.exec('DROP TRIGGER record_order_delivery; DROP TABLE order_deliveries; DROP TABLE return_requests; DROP TABLE delivery_pins; DROP TABLE delivery_states;');
 assert.equal((await admin('admin/delivery')).status,409);
 assert.equal((await admin('admin/returns')).status,409);
 assert.equal((await admin('admin')).out.upgrade,true);
 assert.equal((await admin('admin/upgrade',{})).status,200);
 assert.equal((await admin('admin/upgrade',{})).status,200);
 assert.ok((await admin('admin/delivery')).out.every(r=>r.mode==='off'));
 assert.equal((await admin('admin')).out.upgrade,false);
 assert.equal((await admin('admin/returns')).out.rows.length,0);
});
