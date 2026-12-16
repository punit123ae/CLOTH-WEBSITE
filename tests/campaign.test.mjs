import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
import {environment} from './adapter.mjs';

function client(env){
 let cookie='',csrf='';
 return async(path,data,opts={})=>{
  const response=await worker.fetch(new Request('https://store.test/api/'+path,{
   method:data===undefined?'GET':'POST',
   headers:{Cookie:cookie,Origin:'https://store.test','X-CSRF-Token':csrf,'Content-Type':'application/json',...opts},
   body:data===undefined?undefined:JSON.stringify(data)
  }),env);
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
  const out=await response.json();if(out.csrf)csrf=out.csrf;
  return {status:response.status,out};
 };
}
async function owner(env){
 const admin=client(env);await admin('session');
 await admin('setup',{token:env.SETUP_TOKEN,email:'campaign-owner@example.com',password:'long-owner-password'});
 return admin;
}
const transparentPng='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6L8AAAAASUVORK5CYII=';
function content(image,video,productId=''){
 return {mode:'custom',rightsConfirmed:true,hero:{desktopImage:image,mobileImage:'',video,title:'An evening study',description:'A campaign made for movement.',ctaLabel:'Explore the edit',ctaTarget:'#shop',productId,focalX:52,focalY:38,mobileFocalX:54,mobileFocalY:27},categories:['seasonal','lookbook','studio','rail'].map(collection=>({collection,image:'',headline:'',description:'',ctaLabel:'Explore',ctaTarget:'#shop',productId:'',focalX:50,focalY:50}))};
}

test('campaign drafts stay private, publish validates rights and links real products, reset restores fallback',async()=>{
 const env=environment(),admin=await owner(env),guest=client(env);await guest('session');
 const uploaded=await admin('admin/upload',{data:transparentPng});
 assert.equal(uploaded.status,200);
 const product={name:'Campaign coat',collection:'seasonal',price:14500,color:'#5c4335',kind:'coat',stock:{M:3},active:true,description:'A test garment.',image:'',pair_image:''};
 const {out:{id}}=await admin('admin/product',product);
 const draft=content(uploaded.out.image,'',id);
 assert.equal((await guest('admin/campaign',{action:'publish',campaign:draft})).status,401);
 assert.equal((await admin('admin/campaign',{action:'draft',campaign:draft},{'X-CSRF-Token':'wrong'})).status,403);
 assert.equal((await admin('admin/campaign',{action:'draft',campaign:draft})).status,200);
 assert.equal((await guest('store')).out.campaign,null);
 assert.equal((await guest('admin')).status,401);
 const unapproved={...draft,rightsConfirmed:false};
 assert.equal((await admin('admin/campaign',{action:'publish',campaign:unapproved})).status,400);
 const published=await admin('admin/campaign',{action:'publish',campaign:draft});
 assert.equal(published.status,200);
 assert.equal(published.out.published.hero.productId,id);
 const live=(await guest('store')).out.campaign;
 assert.equal(live.hero.title,'An evening study');
 assert.equal(live.hero.desktopImage,uploaded.out.image);
 assert.equal(live.categories.length,4);
 const wrongType=content(uploaded.out.image,'',id);wrongType.hero.video=uploaded.out.image;
 assert.equal((await admin('admin/campaign',{action:'draft',campaign:wrongType})).status,400);
 const badFocal=content(uploaded.out.image,'',id);badFocal.hero.focalX=101;
 assert.equal((await admin('admin/campaign',{action:'draft',campaign:badFocal})).status,400);
 const sample=content(uploaded.out.image,'','demo-not-real');assert.equal((await admin('admin/campaign',{action:'draft',campaign:sample})).status,400);
 assert.deepEqual((await admin('admin/campaign',{action:'reset'})).out.published,null);
 assert.equal((await guest('store')).out.campaign,null);
 assert.equal((await admin('admin')).out.campaign.draft.mode,'default');
 assert.equal((await admin('admin/media-cleanup',{})).out.removed,1);
 assert.equal(env.db.prepare('SELECT COUNT(*) AS n FROM media').get().n,0);
});

test('campaign video uploads are authenticated, MIME-sniffed, bounded, and retained until unreferenced',async()=>{
 const env=environment(),admin=await owner(env),guest=client(env);await guest('session');
 const mp4=Buffer.concat([Buffer.from([0,0,0,16]),Buffer.from('ftypisom'),Buffer.from('FORM FOUR')]);
 const data=mp4.toString('base64');
 assert.equal((await guest('admin/upload',{data})).status,401);
 assert.equal((await admin('admin/upload',{data:Buffer.from('<svg>nope</svg>').toString('base64')})).status,400);
 const upload=await admin('admin/upload',{data});assert.equal(upload.status,200);
 const videoPath=upload.out.image;
 assert.equal((await worker.fetch(new Request('https://store.test'+videoPath),env)).status,404);
 const png=(await admin('admin/upload',{data:transparentPng})).out.image;
 const campaign=content(png,videoPath);
 assert.equal((await admin('admin/campaign',{action:'draft',campaign})).status,200);
 assert.equal((await admin('admin/media-cleanup',{})).out.removed,0);
 await admin('admin/campaign',{action:'publish',campaign});
 assert.equal((await guest('store')).out.campaign.hero.video,videoPath);
 const response=await worker.fetch(new Request('https://store.test'+videoPath),env);
 assert.equal(response.headers.get('content-type'),'video/mp4');
 assert.deepEqual(Buffer.from(await response.arrayBuffer()),mp4);
 await admin('admin/campaign',{action:'reset'});
 assert.equal((await worker.fetch(new Request('https://store.test'+videoPath),env)).status,404);
 assert.equal((await admin('admin/media-cleanup',{})).out.removed,2);
});

test('published campaign never rewrites the original catalogue photograph',async()=>{
 const env=environment(),admin=await owner(env),customer=client(env);
 const original=Buffer.concat([Buffer.from([0xff,0xd8,0xff]),Buffer.from('original catalogue photograph'),Buffer.from([0xff,0xd9])]);
 const photo=await admin('admin/upload',{data:original.toString('base64')});
 const product={name:'Original image product',collection:'lookbook',price:23000,color:'#4b433a',kind:'shirt',stock:{S:2},active:true,description:'Original product photo remains intact.',image:photo.out.image,pair_image:''};
 const {out:{id}}=await admin('admin/product',product);
 const campaignPhoto=await admin('admin/upload',{data:transparentPng});
 const campaign=content(campaignPhoto.out.image,'',id);
 campaign.categories[1].productId=id;campaign.categories[1].image=campaignPhoto.out.image;
 await admin('admin/campaign',{action:'publish',campaign});
 const response=await worker.fetch(new Request('https://store.test'+photo.out.image),env);
 assert.deepEqual(Buffer.from(await response.arrayBuffer()),original);
 assert.equal((await customer('store')).out.products.find(p=>p.id===id).image,photo.out.image);
 assert.equal((await admin('admin/media-cleanup',{})).out.removed,0);
});
