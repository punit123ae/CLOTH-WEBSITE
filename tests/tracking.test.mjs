import test from 'node:test';
import assert from 'node:assert/strict';
import {environment} from './adapter.mjs';
import worker from '../src/worker.mjs';
const origin='https://store.test',password='synthetic-fixture-password';
function client(env){let cookie='',csrf='';return async(path,data)=>{const r=await worker.fetch(new Request(origin+'/api/'+path,{method:data===undefined?'GET':'POST',headers:{Cookie:cookie,Origin:origin,'X-CSRF-Token':csrf,'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)}),env);if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];const text=await r.text();let out=text;try{out=JSON.parse(text)}catch{}if(out.csrf)csrf=out.csrf;return {status:r.status,out,headers:r.headers}}}
async function store(){
 const e=environment(),admin=client(e),buyer=client(e),other=client(e);
 await admin('session');await admin('setup',{email:'owner@example.test',password,token:e.SETUP_TOKEN});
 for(const [c,n] of [[buyer,'a'],[other,'b']]){await c('session');await c('register',{email:n+'@example.test',password})}
 await admin('admin/settings',{checkout:'cod'});
 const p=await admin('admin/product',{name:'<b>Shirt</b>',collection:'rail',price:10000,color:'#123456',kind:'shirt',stock:{M:8},active:true,description:'Fixture',image:''});
 const order={items:[{id:p.out.id,size:'M',qty:1}],request_id:'test-tracking-reference-01',expected_total:10000,currency:'INR',address:{name:'Fixture',line:'Synthetic',city:'Pune',state:'Maharashtra',postal:'411001',phone:'0000000000',country:'India'}};
 return {e,admin,buyer,other,order};
}
test('a rule changed during checkout blocks the order without reserving stock',async()=>{
 const {e,buyer,order}=await store(),prepare=e.DB.prepare;
 e.DB.prepare=sql=>{if(sql.startsWith('INSERT INTO orders'))e.db.exec("INSERT INTO shipping_rules(state,pin,cod_fee) VALUES('','',500)");return prepare(sql)};
 assert.equal((await buyer('checkout',order)).status,409);
 assert.equal(e.db.prepare('SELECT count(*) n FROM orders').get().n,0);
 assert.match(e.db.prepare('SELECT stock FROM products').get().stock,/8/);
});
test('tracking transitions, ownership, invoice escaping and merchant access',async()=>{
 const {admin,buyer,other,order}=await store(),id=(await buyer('checkout',order)).out.id,set=d=>admin('admin/tracking',{order:id,...d});
 assert.equal((await set({stage:'delivered'})).status,409);
 assert.equal((await set({courier:'Test',number:'1',url:'javascript:alert(1)'})).status,400);
 assert.equal((await set({courier:'Test',number:'1',url:'https://synthetic:fixture@example.test/path'})).status,400);
 assert.equal((await set({courier:'Test'})).status,400);
 assert.equal((await set({leg:'pickup',ref:'nope',stage:'scheduled'})).status,404);
 assert.notEqual((await buyer('admin/tracking',{order:id,stage:'confirmed'})).status,200);
 assert.notEqual((await buyer('admin/merchant',{name:'x'})).status,200);
 for(const stage of ['confirmed','packed','shipped','out_for_delivery','delivered'])assert.equal((await set({stage})).status,200,stage);
 assert.equal((await set({stage:'returned'})).status,409);
 const t=(await buyer('tracking?order='+id)).out;
 assert.deepEqual(t.events.map(x=>x.stage),['placed','confirmed','packed','shipped','out_for_delivery','delivered']);
 for(const path of ['tracking?order=','invoice?order='])assert.equal((await other(path+id)).status,404);
 await admin('admin/merchant',{name:'Test Merchant'});
 const inv=await buyer('invoice?order='+id+'&download=1');
 assert.match(inv.headers.get('content-disposition'),/attachment/);
 assert.ok(inv.out.includes('Test Merchant')&&inv.out.includes('&#60;b&#62;Shirt')&&!inv.out.includes('<b>Shirt'));
 assert.ok(!/GSTIN/.test(inv.out));
});
test('exchange gets pickup and replacement tracking once the request is ready',async()=>{
 const {admin,buyer,order}=await store(),id=(await buyer('checkout',order)).out.id,set=d=>admin('admin/tracking',{order:id,...d});
 for(const status of ['processing','shipped','delivered'])await admin('admin/order',{id,status});
 const made=await buyer('return/request',{orderId:id,lineIndex:0,qty:1,kind:'exchange',reason:'fit',note:'',replacementSize:'M'});
 assert.ok(made.status<300,JSON.stringify(made.out));
 const ref=(await buyer('tracking?order='+id)).out.requests[0].id;
 assert.equal((await set({leg:'pickup',ref,stage:'scheduled'})).status,409);
 await admin('admin/return-status',{id:ref,status:'approved',response:'ok'});
 assert.equal((await set({leg:'pickup',ref,stage:'scheduled',courier:'Test',number:'P1'})).status,200);
 assert.equal((await set({leg:'replacement',ref,stage:'packed'})).status,409);
 await admin('admin/return-status',{id:ref,status:'received',response:'ok'});
 assert.equal((await set({leg:'replacement',ref,stage:'packed',courier:'Test',number:'R1'})).status,200);
 assert.equal((await buyer('tracking?order='+id)).out.shipments.length,2);
});

test('account export includes own shipment history and costs but never another customer’s tracking',async()=>{
 const {admin,buyer,other,order}=await store();
 await admin('admin/shipping',{fee:700,cod_fee:300});
 const a=(await buyer('checkout',{...order,expected_total:11000})).out,b=(await other('checkout',{...order,request_id:'other-tracking-reference-01',expected_total:11000})).out;
 assert.ok(a.id&&b.id);
 await admin('admin/tracking',{order:a.id,stage:'confirmed',courier:'Fixture courier',number:'OWN-TRACK-1'});
 await admin('admin/tracking',{order:b.id,stage:'confirmed',courier:'Other courier',number:'OTHER-TRACK-2'});
 const data=await buyer('privacy/export',{password});assert.equal(data.status,200);
 assert.deepEqual(data.out.orders.map(x=>x.id),[a.id]);
 assert.deepEqual(data.out.orders[0].charges,{delivery:700,cod:300,eta:null});
 assert.deepEqual(data.out.tracking.events.map(x=>x.stage),['placed','confirmed']);
 assert.deepEqual(data.out.tracking.shipments.map(x=>x.number),['OWN-TRACK-1']);
 assert.ok(!JSON.stringify(data.out).includes('OTHER-TRACK-2'));
});

test('flat-fee changes between checkout calculation and insert reject without reserve',async()=>{
 const {e,buyer,order}=await store(),prepare=e.DB.prepare;
 e.DB.prepare=sql=>{if(sql.startsWith('INSERT INTO orders'))e.db.exec("UPDATE settings SET value='500' WHERE key='shipping_fee'");return prepare(sql)};
 assert.equal((await buyer('checkout',order)).status,409);
 assert.equal(e.db.prepare('SELECT count(*) n FROM orders').get().n,0);
 assert.deepEqual(JSON.parse(e.db.prepare('SELECT stock FROM products').get().stock),{M:8});
});

test('shipping migration alone fails closed; upgrade preserves historical order and stock',async()=>{
 const e=environment({shipping:false}),admin=client(e),buyer=client(e);
 await admin('session');await admin('setup',{email:'owner@example.test',password,token:e.SETUP_TOKEN});
 await buyer('session');await buyer('register',{email:'buyer@example.test',password});
 await admin('admin/settings',{checkout:'cod'});
 const p=await admin('admin/product',{name:'Fixture',collection:'rail',price:10000,color:'#123456',kind:'shirt',stock:{M:8},active:true,description:'Fixture',image:''});
 const order={items:[{id:p.out.id,size:'M',qty:1}],request_id:'legacy-shipping-reference-01',expected_total:10000,currency:'INR',address:{name:'Fixture',line:'Synthetic',city:'Pune',state:'Maharashtra',postal:'411001',phone:'0000000000',country:'India'}};
 const placed=await buyer('checkout',order);assert.equal(placed.status,201);
 const {readFileSync}=await import('node:fs');const migrate=n=>e.db.exec(readFileSync(new URL('../migrations/'+n+'.sql',import.meta.url),'utf8'));
 const before=e.db.prepare('SELECT id,total,shipping,status FROM orders').get();
 migrate('0015_shipping');
 assert.equal((await buyer('delivery/quote?state=Maharashtra&pin=411001&subtotal=10000')).status,409);
 assert.equal((await buyer('checkout',{...order,request_id:'new-shipping-reference-02'})).status,409);
 migrate('0016_tracking_invoices');
 assert.deepEqual(e.db.prepare('SELECT id,total,shipping,status FROM orders').get(),before);
 assert.equal(JSON.parse(e.db.prepare('SELECT stock FROM products').get().stock).M,7);
 const t=await buyer('tracking?order='+placed.out.id);assert.equal(t.status,200);assert.deepEqual(t.out.events.map(x=>x.stage),['placed']);
 assert.equal((await buyer('delivery/quote?state=Maharashtra&pin=411001&subtotal=10000')).status,200);
});
