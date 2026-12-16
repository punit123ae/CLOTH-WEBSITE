import test from 'node:test';
import assert from 'node:assert/strict';
import {environment} from './adapter.mjs';
import worker from '../src/worker.mjs';
import {quote} from '../src/shipping.mjs';
const origin='https://store.test',password='synthetic-fixture-password';
function client(env){let cookie='',csrf='';return async(path,data)=>{const r=await worker.fetch(new Request(origin+'/api/'+path,{method:data===undefined?'GET':'POST',headers:{Cookie:cookie,Origin:origin,'X-CSRF-Token':csrf,'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)}),env);if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];const out=await r.json();if(out.csrf)csrf=out.csrf;return {status:r.status,out}}}
const address={name:'Fixture',line:'Synthetic',city:'Pune',state:'Maharashtra',postal:'411001',phone:'0000000000',country:'India'};

test('PIN beats state beats nationwide; COD survives free delivery',()=>{
 const rows=[{state:'',pin:'',fee:900,cod_fee:500,free_over:20000},{state:'Maharashtra',pin:'',fee:700,eta_max:5},{state:'Maharashtra',pin:'411001',fee:400}];
 const q=quote(rows,100,'Maharashtra','411001',10000);
 assert.deepEqual([q.delivery,q.cod,q.total,q.eta.max],[400,500,10900,5]);
 assert.deepEqual([quote(rows,100,'Maharashtra','411001',20000).shipping,quote([],100,'Goa','403001',1).total],[500,101]);
});

test('admin-only validated rules; checkout charges them and rejects stale totals',async()=>{
 const e=environment(),admin=client(e),buyer=client(e);
 await admin('session');await admin('setup',{email:'owner@example.test',password,token:e.SETUP_TOKEN});
 await buyer('session');await buyer('register',{email:'buyer@example.test',password});
 assert.notEqual((await buyer('admin/shipping',{fee:0})).status,200);
 assert.notEqual((await buyer('admin/shipping')).status,200);
 for(const bad of [{fee:-1},{fee:1.5},{fee:'10'},{eta_min:5,eta_max:2},{state:'Atlantis'},{state:'Maharashtra',pin:'000000'},{state:'Maharashtra',free_over:5}])
  assert.equal((await admin('admin/shipping',bad)).status,400,JSON.stringify(bad));
 assert.equal((await admin('admin/shipping',{state:'Maharashtra',fee:700,cod_fee:300,eta_min:2,eta_max:4})).status,200);
 await admin('admin/settings',{checkout:'cod'});
 const p=await admin('admin/product',{name:'Synthetic shirt',collection:'rail',price:10000,color:'#123456',kind:'shirt',stock:{M:8},active:true,description:'Fixture',image:''});
 const q=await buyer('delivery/quote?state=Maharashtra&pin=411001&subtotal=10000');
 assert.equal(q.out.total,11000);
 const order={items:[{id:p.out.id,size:'M',qty:1}],request_id:'test-shipping-reference-01',expected_total:10000,currency:'INR',address};
 assert.equal((await buyer('checkout',order)).status,409);
 const placed=await buyer('checkout',{...order,expected_total:11000});
 assert.equal(placed.status,201,JSON.stringify(placed.out));
 assert.equal(placed.out.shipping,1000);
});
