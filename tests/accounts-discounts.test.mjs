import test from 'node:test';
import assert from 'node:assert/strict';
import {environment} from './adapter.mjs';
import worker from '../src/worker.mjs';
const origin='https://store.test',password='synthetic-fixture-password';
function client(env){let cookie='',csrf='';return async(path,data)=>{const r=await worker.fetch(new Request(origin+'/api/'+path,{method:data===undefined?'GET':'POST',headers:{Cookie:cookie,Origin:origin,'X-CSRF-Token':csrf,'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)}),env);if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];const text=await r.text();let out=text;try{out=JSON.parse(text)}catch{}if(out.csrf)csrf=out.csrf;return {status:r.status,out}}}
let n=0;
async function store(stock={M:8,L:2}){
 const e=environment(),admin=client(e),buyer=client(e),other=client(e);
 await admin('session');await admin('setup',{email:'owner@example.test',password,token:e.SETUP_TOKEN});
 for(const [c,x] of [[buyer,'a'],[other,'b']]){await c('session');await c('register',{email:x+'@example.test',password})}
 await admin('admin/settings',{checkout:'cod'});
 const add=async(name,price)=>(await admin('admin/product',{name,collection:'rail',price,color:'#123456',kind:'shirt',stock,active:true,description:'Fixture',image:''})).out.id;
 const a=await add('Shirt A',10000),b=await add('Shirt B',5000);
 const address={name:'Fixture',line:'Synthetic',city:'Pune',state:'Maharashtra',postal:'411001',phone:'0000000000',country:'India'};
 const place=(c,items,total,code)=>c('checkout',{items,request_id:'synthetic-reference-'+String(++n).padStart(4,'0'),expected_total:total,currency:'INR',address,...(code?{code}:{})});
 const stockOf=id=>JSON.parse(e.db.prepare('SELECT stock FROM products WHERE id=?').get(id).stock);
 return {e,admin,buyer,other,a,b,place,stockOf,address};
}
const line=(id,qty=1,size='M')=>({id,size,qty});
const quote=(c,items,code)=>c('checkout/quote',{items,state:'Maharashtra',pin:'411001',code});

test('discounts: server arithmetic, product limits, minimum and expiry',async()=>{
 const {e,admin,buyer,a,b,place}=await store();
 assert.equal((await buyer('admin/discount',{code:'NOPE1',kind:'fixed',value:1})).status,403);
 assert.equal((await admin('admin/discount',{code:'BIG1',kind:'percent',value:95})).status,400);
 assert.equal((await admin('admin/discount',{code:'ten-a',kind:'percent',value:10,product_ids:[a],min_subtotal:12000})).status,201);
 assert.equal((await admin('admin/discount',{code:'TEN-A',kind:'fixed',value:100})).status,409);
 let q=await quote(buyer,[line(a)],'ten-a');assert.equal(q.out.discount,0);assert.match(q.out.codeError,/minimum/);
 q=await quote(buyer,[line(a),line(b)],'ten-a');assert.equal(q.out.discount,1000);assert.equal(q.out.total,14000);
 assert.equal((await place(buyer,[line(a),line(b)],15000,'TEN-A')).status,409,'client total must match the server');
 const o=await place(buyer,[line(a),line(b)],14000,'TEN-A');assert.equal(o.status,201,JSON.stringify(o.out));
 assert.equal(o.out.items.find(i=>i.id===a).off,1000);
 assert.match((await buyer('invoice?order='+o.out.id)).out,/Discount \(TEN-A\)/);
 await admin('admin/discount',{code:'OLD1',kind:'fixed',value:100});
 e.db.prepare("UPDATE discounts SET expires=1 WHERE code='OLD1'").run();
 assert.match((await quote(buyer,[line(a)],'OLD1')).out.codeError,/expired/);
});
test('discounts: one redemption per customer, total limit, released on cancel',async()=>{
 const {e,admin,buyer,other,a,place}=await store();
 await admin('admin/discount',{code:'ONCE',kind:'fixed',value:1000,max_uses:1});
 const first=await place(buyer,[line(a)],9000,'ONCE');assert.equal(first.status,201,JSON.stringify(first.out));
 assert.equal((await place(buyer,[line(a)],9000,'ONCE')).status,409);
 assert.equal((await place(other,[line(a)],9000,'ONCE')).status,409);
 // The database rejects it even if application checks were bypassed.
 assert.throws(()=>e.db.prepare("INSERT INTO orders(id,user_id,items,total,currency,created,request_id,status,address,shipping,charges) SELECT 'x',user_id,items,total,currency,created,'y','placed',address,shipping,charges FROM orders WHERE id=?").run(first.out.id),/discount_invalid/);
 await buyer('cancel',{id:first.out.id});
 assert.equal((await place(other,[line(a)],9000,'ONCE')).status,201);
});
test('cancel restocks once; returns restock only once and only after receipt',async()=>{
 const {admin,buyer,a,place,stockOf}=await store();
 const o1=(await place(buyer,[line(a,2)],20000)).out.id;assert.equal(stockOf(a).M,6);
 await buyer('cancel',{id:o1});await buyer('cancel',{id:o1});assert.equal(stockOf(a).M,8);
 const o2=(await place(buyer,[line(a,2)],20000)).out.id;
 for(const stage of ['confirmed','packed','shipped','delivered'])await admin('admin/tracking',{order:o2,leg:'order',ref:'',stage});
 const r=(await buyer('return/request',{orderId:o2,lineIndex:0,qty:1,kind:'return',reason:'fit',note:''})).out.id;
 assert.equal((await admin('admin/restock',{id:r})).status,409);
 await admin('admin/return-status',{id:r,status:'approved'});await admin('admin/return-status',{id:r,status:'received'});
 assert.equal(stockOf(a).M,6,'receipt alone does not restock');
 assert.equal((await buyer('admin/restock',{id:r})).status,403);
 assert.equal((await admin('admin/restock',{id:r})).status,200);assert.equal(stockOf(a).M,7);
 assert.equal((await admin('admin/restock',{id:r})).status,409);assert.equal(stockOf(a).M,7);
});
test('approved exchanges hold the replacement size and cannot oversell',async()=>{
 const {admin,buyer,a,place,stockOf}=await store({M:8,L:1});
 const o=(await place(buyer,[line(a,2)],20000)).out.id;
 for(const stage of ['confirmed','packed','shipped','delivered'])await admin('admin/tracking',{order:o,leg:'order',ref:'',stage});
 const ask=()=>buyer('return/request',{orderId:o,lineIndex:0,qty:1,kind:'exchange',reason:'fit',note:'',replacementSize:'L'});
 const x=(await ask()).out.id,y=(await ask()).out.id;
 assert.equal((await admin('admin/return-status',{id:x,status:'approved'})).status,200);assert.equal(stockOf(a).L,0);
 assert.equal((await admin('admin/return-status',{id:y,status:'approved'})).status,409);assert.equal(stockOf(a).L,0);
});
test('discounted returns never refund more than was paid',async()=>{
 const {admin,buyer,a,place}=await store();
 await admin('admin/discount',{code:'HALF',kind:'percent',value:50});
 const o=(await place(buyer,[line(a,2)],10000,'HALF')).out.id;
 for(const stage of ['confirmed','packed','shipped','delivered'])await admin('admin/tracking',{order:o,leg:'order',ref:'',stage});
 await buyer('return/request',{orderId:o,lineIndex:0,qty:1,kind:'return',reason:'fit',note:''});
 assert.equal((await buyer('returns')).out.rows[0].item_value,5000);
});
test('guest recovery needs the secret code; code is hashed, rotates and dies on claim',async()=>{
 const {e,a,place}=await store(),g=client(e);await g('session');await g('guest/start',{});
 assert.equal((await g('guest/recovery-code',{})).status,409);
 const id=(await place(g,[line(a)],10000)).out.id;
 const old=(await g('guest/recovery-code',{})).out.code,code=(await g('guest/recovery-code',{})).out.code;
 assert.match(code,/^([A-Z0-9]{4}-){7}[A-Z0-9]{4}$/);
 assert.ok(!JSON.stringify(e.db.prepare('SELECT * FROM guest_recovery').all()).includes(code.replaceAll('-','')));
 const h=client(e);await h('session');
 for(const bad of [old,id,'owner@example.test','0000000000'])assert.equal((await h('guest/recover',{code:bad})).status,404);
 assert.equal((await h('guest/recover',{code:code.toLowerCase()})).status,200);
 assert.equal((await h('orders')).out[0].id,id);
 await h('guest/claim',{email:'kept@example.test',password});
 const i=client(e);await i('session');assert.equal((await i('guest/recover',{code})).status,404);
});
test('guest recovery attempts are rate limited',async()=>{
 const {e}=await store(),h=client(e);await h('session');let last;
 for(let i=0;i<10;i++)last=await h('guest/recover',{code:'AAAA'});
 assert.equal(last.status,429);
});
test('profile and addresses are private, validated and capped',async()=>{
 const {buyer,other,address}=await store(),{country,...fields}=address;
 assert.equal((await buyer('account/profile',{name:'Test Person',phone:'0000000000'})).status,200);
 assert.equal((await buyer('account/address',{...fields,postal:'000000'})).status,400);
 for(let i=0;i<5;i++)assert.equal((await buyer('account/address',fields)).status,200);
 assert.equal((await buyer('account/address',fields)).status,409);
 const mine=(await buyer('account')).out;assert.equal(mine.addresses.length,5);
 assert.equal((await other('account')).out.addresses.length,0);
 assert.equal((await other('account/address-delete',{id:mine.addresses[0].id})).status,404);
 assert.equal((await other('account/address',{...fields,id:mine.addresses[0].id})).status,404);
 const out=(await buyer('privacy/export',{password})).out;assert.equal(out.addresses.length,5);assert.equal(out.contact.name,'Test Person');
});
test('verification and reset use single-use tokens in the local outbox',async()=>{
 const {e,buyer,other}=await store(),token=()=>e.MAIL_OUTBOX.at(-1).token;
 await buyer('account/verify-send',{});
 assert.equal((await other('account/verify',{token:token()})).status,400);
 assert.equal((await buyer('account/verify',{token:token()})).status,200);
 assert.equal((await buyer('account')).out.profile.verified,true);
 const g=client(e);await g('session');
 const count=e.MAIL_OUTBOX.length;
 assert.deepEqual((await g('password/forgot',{email:'nobody@example.test'})).out,{sent:true});
 assert.deepEqual((await g('password/forgot',{email:'owner@example.test'})).out,{sent:true});
 assert.equal(e.MAIL_OUTBOX.length,count,'unknown and admin addresses get nothing');
 await g('password/forgot',{email:'a@example.test'});const t=token(),next='a-brand-new-password';
 assert.equal((await g('password/reset',{token:t,password:next})).status,200);
 assert.equal((await g('password/reset',{token:t,password:next})).status,400);
 assert.equal((await buyer('account')).status,401,'old sessions are ended');
 assert.equal((await g('login',{email:'a@example.test',password:next})).status,200);
 delete e.MAIL_TEST_MODE;
 const h=client(e);await h('session');assert.equal((await h('password/forgot',{email:'a@example.test'})).status,409);
});
test('password change requires the current password and ends other sessions',async()=>{
 const {e,buyer}=await store(),second=client(e);await second('session');await second('login',{email:'a@example.test',password});
 assert.equal((await buyer('account/password',{current:'wrong-password-here',password:'a-brand-new-password'})).status,401);
 assert.equal((await buyer('account/password',{current:password,password:'a-brand-new-password'})).status,200);
 assert.equal((await buyer('account')).status,200);assert.equal((await second('account')).status,401);
});
test('product fit, size guide and care are managed by admin and public',async()=>{
 const {admin,buyer,a}=await store(),p=(await admin('admin')).out.products.find(x=>x.id===a);
 const data={id:a,version:p.version,name:p.name,collection:p.collection,price:p.price,color:p.color,kind:p.kind,description:p.description,stock:p.stock,image:'',pair_image:'',active:true};
 assert.equal((await admin('admin/product',{...data,info:{fit:'Relaxed',size_guide:'M: chest 100 cm',care:'Cold wash'}})).status,200);
 assert.equal((await admin('admin/product',{...data,version:p.version+1})).status,200);
 const seen=(await buyer('store')).out.products.find(x=>x.id===a);assert.equal(seen.care,'Cold wash');assert.equal(seen.size_guide,'M: chest 100 cm');
});
test('before migration 0018 ordering still works and new features fail closed',async()=>{
 const e=environment({extras:false}),admin=client(e),buyer=client(e);
 await admin('session');await admin('setup',{email:'owner@example.test',password,token:e.SETUP_TOKEN});
 await buyer('session');await buyer('register',{email:'a@example.test',password});await admin('admin/settings',{checkout:'cod'});
 const id=(await admin('admin/product',{name:'Shirt',collection:'rail',price:10000,color:'#123456',kind:'shirt',stock:{M:2},active:true,description:'Fixture',image:'',info:{care:'x'}})).out.id;
 assert.equal((await quote(buyer,[line(id)],'ANY1')).out.discount,0);
 assert.equal((await buyer('account')).status,409);
 const address={name:'Fixture',line:'Synthetic',city:'Pune',state:'Maharashtra',postal:'411001',phone:'0000000000',country:'India'};
 const o=await buyer('checkout',{items:[line(id)],request_id:'synthetic-reference-old1',expected_total:10000,currency:'INR',address});
 assert.equal(o.status,201,JSON.stringify(o.out));
 assert.equal((await buyer('privacy/export',{password})).status,200);
});
