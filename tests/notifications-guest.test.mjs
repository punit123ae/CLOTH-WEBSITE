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
 const p=await admin('admin/product',{name:'<b>Shirt</b>',collection:'rail',price:10000,color:'#123456',kind:'shirt',stock:{M:8,L:2},active:true,description:'Fixture',image:''});
 const order={items:[{id:p.out.id,size:'M',qty:1}],request_id:'test-tracking-reference-01',expected_total:10000,currency:'INR',address:{name:'Fixture',line:'Synthetic',city:'Pune',state:'Maharashtra',postal:'411001',phone:'0000000000',country:'India'}};
 return {e,admin,buyer,other,order};
}

test('notifications come only from real events, are private, and can be marked read',async()=>{
 const {admin,buyer,other,order}=await store(),id=(await buyer('checkout',order)).out.id;
 let n=await buyer('notifications');assert.equal(n.out.unread,1);assert.equal(n.out.rows[0].title,'Order placed');
 await admin('admin/tracking',{order:id,leg:'order',ref:'',stage:'confirmed'});
 await admin('admin/tracking',{order:id,leg:'order',ref:'',stage:'packed'});
 await admin('admin/tracking',{order:id,leg:'order',ref:'',stage:'shipped',courier:'Test courier',number:'T1',url:'https://example.com/t'});
 n=await buyer('notifications');assert.deepEqual(n.out.rows.map(r=>r.title).slice(0,3).sort(),['Order shipped','Tracking details added','Order packed'].sort());
 assert.equal((await other('notifications')).out.rows.length,0);
 assert.equal((await other('notifications/read',{ids:[n.out.rows[0].id]})).status,200);
 assert.equal((await buyer('notifications')).out.unread,n.out.unread);
 assert.equal((await buyer('notifications/read',{ids:'x'})).status,400);
 assert.equal((await buyer('notifications/read',{ids:[1],extra:1})).status,400);
 assert.equal((await buyer('notifications/read',{all:true})).status,200);
 assert.equal((await buyer('notifications')).out.unread,0);
 assert.equal((await admin('notifications')).status,403);
});
test('return and exchange events notify the owner',async()=>{
 const {admin,buyer,order}=await store(),id=(await buyer('checkout',order)).out.id;
 for(const stage of ['confirmed','packed','shipped','out_for_delivery','delivered'])await admin('admin/tracking',{order:id,leg:'order',ref:'',stage});
 const r=await buyer('return/request',{orderId:id,lineIndex:0,qty:1,kind:'exchange',reason:'fit',note:'',replacementSize:'L'});assert.equal(r.status,201,JSON.stringify(r.out));
 let n=await buyer('notifications');assert.ok(n.out.rows.some(x=>x.title==='Exchange request received'&&x.kind==='exchange'));
 const rid=(await buyer('returns')).out.rows[0].id;
 await admin('admin/return-status',{id:rid,status:'approved'});
 n=await buyer('notifications');assert.ok(n.out.rows.some(x=>x.title==='Request approved'));
 const t=await buyer('tracking?order='+id);assert.ok(t.out.legs.some(l=>l.leg==='pickup'&&l.next.length>0));
 assert.ok(!t.out.legs.some(l=>l.leg==='replacement'));
});
test('tracking legs offer only applicable next steps',async()=>{
 const {admin,buyer,order}=await store(),id=(await buyer('checkout',order)).out.id;
 let t=await admin('tracking?order='+id);assert.deepEqual(t.out.legs[0].next.includes('delivered'),false);
 assert.equal((await admin('admin/tracking',{order:id,leg:'order',ref:'',stage:'delivered'})).status,409);
 assert.equal((await admin('admin/tracking',{order:id,leg:'order',ref:'',stage:'cancelled'})).status,200);
 t=await buyer('tracking?order='+id);assert.deepEqual(t.out.legs[0].next,[]);
});
test('guest checkout keeps order access private and can be claimed',async()=>{
 const {e,admin,order}=await store(),g=client(e),h=client(e);
 await g('session');await h('session');
 const s=await g('guest/start',{});assert.equal(s.status,200);assert.equal(s.out.guest,true);assert.equal(s.out.email,'Guest checkout');
 await g('session');
 const placed=await g('checkout',{...order,request_id:'test-guest-reference-01'});assert.equal(placed.status,201,JSON.stringify(placed.out));
 const id=placed.out.id;
 assert.equal((await g('orders')).out.length,1);
 await h('guest/start',{});assert.equal((await h('orders')).out.length,0);
 assert.equal((await h('tracking?order='+id)).status,404);
 {const r=client(e);await r('session');await r('register',{email:'reg@example.test',password});assert.equal((await r('guest/claim',{email:'x@example.test',password})).status,409)}
 assert.equal((await g('guest/claim',{email:'owner@example.test',password})).status,409);
 assert.equal((await g('guest/claim',{email:'shortpw@example.test',password:'short'})).status,400);
 assert.equal((await g('guest/claim',{email:'kept@example.test',password})).status,200);
 assert.equal((await g('orders')).out.length,1);
 assert.equal((await g('guest/claim',{email:'again@example.test',password})).status,409);
 const list=await admin('admin');assert.ok(!JSON.stringify(list.out).includes('guest.invalid'));
});
test('guest sessions are not offered to signed-in users and masked in admin',async()=>{
 const {e,admin,buyer,order}=await store(),g=client(e);
 assert.equal((await buyer('guest/start',{})).status,409);
 await g('session');await g('guest/start',{});await g('checkout',{...order,request_id:'test-guest-reference-02'});
 const a=await admin('admin');assert.ok(a.out.orders.some(o=>o.email==='Guest checkout'));
});
test('order summary is not a tax invoice and shows charges',async()=>{
 const {admin,buyer,order}=await store(),id=(await buyer('checkout',order)).out.id;
 await admin('admin/merchant',{name:'Test Merchant',address:'1 Synthetic Road',email:'',phone:''});
 const inv=(await buyer('invoice?order='+id)).out;
 for(const t of ['Test Merchant','1 Synthetic Road','Cash on delivery charge','Delivery','Total','@page','not a tax invoice'])assert.ok(inv.includes(t),t);
 assert.ok(!/GSTIN|Tax invoice<|CGST|SGST|IGST/i.test(inv.replace('not a tax invoice','')));
});
