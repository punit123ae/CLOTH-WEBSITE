import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../src/worker.mjs';
import {environment} from './adapter.mjs';

const origin = 'https://store.test';
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6L8AAAAASUVORK5CYII=';
const product = {
  name:'Blue trousers', description:'Inventory fixture', collection:'rail', price:190000,
  color:'#243d49', image:'', kind:'trouser', stock:{M:3,L:0}, active:true
};
function client(env) {
  let cookie = '', csrf = '';
  async function request(path, data, options = {}) {
    const headers = {Cookie:cookie,Origin:origin,'X-CSRF-Token':csrf,'Content-Type':'application/json',...options.headers};
    const response = await worker.fetch(new Request(origin+path,{
      method:options.method ?? (data === undefined ? 'GET' : 'POST'), headers,
      body:data === undefined ? undefined : JSON.stringify(data)
    }),env);
    if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    return response;
  }
  async function api(path,data,options) {
    const response = await request('/api/'+path,data,options);
    const out = await response.json();
    if (out.csrf) csrf = out.csrf;
    return {status:response.status,out};
  }
  return {request,api};
}
async function fixture() {
  const env = environment(), admin = client(env), guest = client(env);
  await admin.api('session');
  await guest.api('session');
  assert.equal((await admin.api('setup',{
    token:env.SETUP_TOKEN,email:'scene-owner@example.test',password:'local-fixture-password'
  })).status,200);
  return {env,admin,guest};
}
const blank = () => ({rightsConfirmed:false,garments:[],outfits:[],editorial:[]});
const sceneWith = (productId, cutout, image) => ({
  rightsConfirmed:true,
  garments:[{productId,cutout,model:image,background:'#729479'}],
  outfits:[{name:'Rain wardrobe',image,background:'#212524',items:[{productId,x:47.5,y:21}]}],
  editorial:[]
});

test('scene uploads are private until publish and cleanup retains draft and live images',async()=>{
  const {env,admin,guest} = await fixture();
  const item = await admin.api('admin/product',product);
  assert.equal(item.status,200);
  const denied = await guest.api('admin/scene-upload',{kind:'model',data:png});
  assert.equal(denied.status,401);
  assert.equal((await guest.api('admin/scenes')).status,401);
  const customer = client(env);
  await customer.api('session');
  assert.equal((await customer.api('register',{email:'scene-customer@example.test',password:'local-customer-password'})).status,200);
  assert.equal((await customer.api('admin/scenes')).status,403);
  assert.equal((await customer.api('admin/scene-upload',{kind:'model',data:png})).status,403);
  assert.equal((await admin.api('admin/scene-upload',{kind:'cutout',data:png.slice(0,45)})).status,400);
  assert.equal((await admin.api('admin/scene-upload',{kind:'cutout',data:png},{headers:{Origin:'https://other.test'}})).status,403);
  const upload = async kind => {
    const result = await admin.api('admin/scene-upload',{kind,data:png});
    assert.equal(result.status,200,result.out.error);
    return result.out.image;
  };
  const cutout = await upload('cutout'), image = await upload('model'), staged = await upload('editorial');
  assert.equal((await guest.request(image)).status,404);
  assert.equal((await customer.request(image)).status,404);
  assert.equal((await admin.request(image)).headers.get('content-type'),'image/png');
  assert.equal((await guest.request(image.replace('/scene-media/','/uploads/'))).status,404);
  const scenes = sceneWith(item.out.id,cutout,image);
  const placeholder = {...blank(),outfits:[{name:'',image:'',background:'',items:[]}]};
  assert.equal((await admin.api('admin/scenes',{action:'draft',scenes:placeholder})).status,200);
  assert.equal((await admin.api('admin/scenes',{action:'publish',scenes:{...scenes,rightsConfirmed:false}})).status,400);
  assert.equal((await admin.api('admin/scenes',{action:'publish',scenes:{
    ...scenes, outfits:[{...scenes.outfits[0],items:[{productId:item.out.id,x:-1,y:50}]}]
  }})).status,400);
  assert.equal((await admin.api('admin/scenes',{action:'publish',scenes:{
    ...scenes, garments:[{...scenes.garments[0],cutout:image}]
  }})).status,400);
  assert.equal((await admin.api('admin/scenes',{action:'draft',scenes})).status,200);
  assert.equal((await guest.api('store')).out.scenes,null);
  assert.equal((await guest.request(cutout)).status,404);
  const nameOnly={...scenes,outfits:[{...scenes.outfits[0],name:staged}]};
  assert.equal((await admin.api('admin/scenes',{action:'publish',scenes:nameOnly})).status,200);
  assert.equal((await guest.request(staged)).status,404);
  assert.equal((await admin.api('admin/media-cleanup',{})).out.removed,0);
  env.db.exec('UPDATE scene_media SET created=0');
  assert.equal((await admin.api('admin/media-cleanup',{})).out.removed,1);
  assert.equal((await admin.request(staged)).status,404);
  assert.equal((await admin.request(cutout)).status,200);
  assert.equal((await admin.api('admin/scenes',{action:'publish',scenes})).status,200);
  assert.deepEqual((await guest.api('store')).out.scenes,scenes);
  const reset = await admin.api('admin/scenes',{action:'reset'});
  assert.deepEqual(reset.out.draft,scenes);
  assert.equal((await guest.request(image)).status,404);
  assert.equal((await admin.api('admin/scenes',{action:'publish',scenes})).status,200);
  const publicImage = await guest.request(image);
  assert.equal(publicImage.status,200);
  assert.match(publicImage.headers.get('cache-control'),/no-store/);
  const head = await guest.request(image,undefined,{method:'HEAD'});
  assert.equal(head.status,200);
  assert.equal((await head.arrayBuffer()).byteLength,0);
  assert.equal((await admin.api('admin/scenes',{action:'draft',scenes:blank()})).status,200);
  assert.equal((await admin.api('admin/media-cleanup',{})).out.removed,0);
  assert.equal((await guest.request(cutout)).status,200);
  assert.deepEqual((await admin.api('admin/scenes',{action:'reset'})).out.published,null);
  assert.equal((await guest.request(image)).status,404);
  assert.equal((await admin.api('admin/media-cleanup',{})).out.removed,2);
  assert.equal((await admin.request(image)).status,404);
  assert.equal((await admin.api('admin/scenes',{action:'publish',scenes})).status,400);
});

test('existing catalogues and campaign defaults load before either campaign migration',async()=>{
  const {env,admin,guest} = await fixture();
  env.db.exec("DROP TABLE scene_media; DROP TABLE scene_content; DROP TABLE campaign_content; UPDATE settings SET value='Owner custom brand' WHERE key='brand'");
  const store = await guest.api('store');
  assert.equal(store.status,200);
  assert.equal(store.out.campaign,null);
  assert.equal(store.out.scenes,null);
  assert.equal((await admin.api('admin/scenes')).out.ready,false);
  assert.equal((await admin.api('admin/scenes',{action:'reset'})).status,409);
  assert.equal((await admin.api('admin/scene-upload',{kind:'model',data:png})).status,409);
  for (const migration of ['0007_campaign_studio','0008_storefront_scenes']) {
    const sql = readFileSync(new URL('../migrations/'+migration+'.sql',import.meta.url),'utf8');
    env.db.exec(sql);
    env.db.exec(sql);
  }
  const after = await admin.api('admin');
  assert.equal(after.out.scenes.ready,true);
  assert.equal(after.out.settings.brand,'Owner custom brand');
  assert.equal(after.out.campaign.published,null);
  assert.equal((await admin.api('admin/upgrade',{})).status,200);
});

test('bag quote uses server prices, combines quantities and never reserves stock',async()=>{
  const {env,admin,guest} = await fixture();
  const id = (await admin.api('admin/product',product)).out.id;
  const sample = (await admin.api('admin/product',{...product,name:'Sample only',sample:true})).out.id;
  const shoe = (await admin.api('admin/product',{...product,name:'Shoe',kind:'footwear',price:230000})).out.id;
  const quote = items => guest.api('bag/validate',{items});
  const valid = await quote([{id,size:'M',qty:1,price:1},{id,size:'M',qty:2},{id:shoe,size:'M',qty:1}]);
  assert.equal(valid.status,200);
  assert.deepEqual(valid.out.items,[{id,name:'Blue trousers',size:'M',qty:3,price:190000},
    {id:shoe,name:'Shoe',size:'M',qty:1,price:230000}]);
  assert.equal(valid.out.currency,'INR');
  assert.equal((await quote([{id,size:'M',qty:2},{id,size:'M',qty:2}])).status,409);
  assert.equal((await quote([{id,size:'L',qty:1}])).status,409);
  assert.equal((await quote([{id:sample,size:'M',qty:1}])).status,409);
  env.db.prepare('UPDATE products SET active=0 WHERE id=?').run(shoe);
  assert.equal((await quote([{id,size:'M',qty:1},{id:shoe,size:'M',qty:1}])).status,409);
  assert.equal(env.db.prepare('SELECT count(*) AS count FROM orders').get().count,0);
  assert.equal(JSON.parse(env.db.prepare('SELECT stock FROM products WHERE id=?').get(id).stock).M,3);
});
