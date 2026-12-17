import {scrypt,timingSafeEqual,randomBytes,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {UPDATES,REQUIRED} from './schema.mjs';
import * as photos from './photos.mjs';
import {STATES,validPin,statesForPin,knownPair,pinsForState,explicitNeeded,effective} from './delivery.mjs';
import {FIELDS,quote} from './shipping.mjs';
import {accountRead,accountWrite,ACCOUNT_PATHS} from './account.mjs';
import {evaluate,normalizeCode} from './discounts.mjs';
import {NEXT,STATUS,current,invoice} from './tracking.mjs';
import {StudioError, studioAvailable, studioPreference, studioAdmin, studioRunner, studioPublicImage, applyStudioImages} from './ai-studio.mjs';
import {SceneError, scenesState, saveScenes, uploadSceneMedia, sceneMedia, cleanSceneMedia} from './scenes.mjs';
const derive=promisify(scrypt), hex=(n=24)=>randomBytes(n).toString('hex'), hash=x=>createHash('sha256').update(x).digest('hex'), now=()=>Math.floor(Date.now()/1000);
const groups=['seasonal','lookbook','studio','rail'], currencies=['INR','USD','EUR','GBP'];
class Bad extends Error{constructor(message,status=400){super(message);this.status=status}}
const check=(ok,msg='Invalid input',status=400)=>{if(!ok)throw new Bad(msg,status)};
const txt=(v,max=200,required=true)=>{check(typeof v==='string'&&v.length<=max&&(!required||v.trim()),'Invalid text field');return v.trim()};
const eq=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const emailOf=v=>{let e=txt(v,254).toLowerCase();check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e),'Enter a valid email');return e};
const passwordOf=v=>{check(typeof v==='string'&&v.length>=12&&v.length<=128,'Use a password of 12–128 characters');return v};
const pw=async(p,s)=>Buffer.from(await derive(p,Buffer.from(s,'hex'),64,{N:16384,r:8,p:1})).toString('hex');
const stmt=(e,q,...v)=>e.DB.prepare(q).bind(...v), first=(e,q,...v)=>stmt(e,q,...v).first(), all=async(e,q,...v)=>(await stmt(e,q,...v).all()).results, run=(e,q,...v)=>stmt(e,q,...v).run();
const settings=async e=>Object.fromEntries((await all(e,'SELECT * FROM settings')).map(r=>[r.key,r.value]));
const product=r=>({...r,stock:JSON.parse(r.stock)}), order=r=>({...r,items:JSON.parse(r.items),address:JSON.parse(r.address)});
const headers={'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://images.pexels.com; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",'Cache-Control':'no-store'};
const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8',...extra}});
async function rate(e,req,key,limit,seconds,scope){let ip=scope??req.headers.get('CF-Connecting-IP')??'local',time=now(),id=hash(ip+'|'+key+'|'+Math.floor(time/seconds));let r=await first(e,'INSERT INTO rates VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count',id,time+seconds);check(r.count<=limit,'Too many requests. Try again later.',429)}
const ADMIN_IDLE=15*60;
async function activityTable(e){return (await tables(e)).has('admin_session_activity')}
async function getSession(e,req){
 const t=(req.headers.get('Cookie')||'').match(/(?:^|;\s*)sid=([a-f0-9]{64})(?:;|$)/)?.[1];
 if(!t)return null;
 const s=await first(e,'SELECT s.*,u.email,u.role FROM sessions s LEFT JOIN users u ON u.id=s.user_id WHERE token=? AND expires>?',hash(t),now());
 if(!s||s.role!=='admin')return s;
 // Older schemas keep the existing absolute timeout until migration 0011.
 if(!await activityTable(e))return s;
 const a=await first(e,'SELECT last_seen FROM admin_session_activity WHERE token=?',s.token);
 if(!a||a.last_seen<=now()-ADMIN_IDLE)return null;
 return {...s,lastSeen:a.last_seen};
}
const GUEST=/^guest-[a-f0-9]{16}@guest\.invalid$/,view=s=>({csrf:s.csrf,email:GUEST.test(s.email??'')?'Guest checkout':s.email??null,role:s.role??null,...(GUEST.test(s.email??'')?{guest:true}:{}),...(s.role==='admin'&&s.lastSeen!=null?{idleExpires:Math.min(s.expires,s.lastSeen+ADMIN_IDLE)}:{})});
async function touchAdmin(e,s){
 if(s?.role!=='admin'||s.lastSeen==null)return s;
 const time=now();
 // A request arriving after expiry cannot revive the session.
 const r=await run(e,'UPDATE admin_session_activity SET last_seen=MAX(last_seen,?) WHERE token=? AND last_seen>? AND EXISTS(SELECT 1 FROM sessions WHERE token=? AND expires>?)',time,s.token,time-ADMIN_IDLE,s.token,time);
 check(r.meta.changes===1,'Session expired. Sign in again.',401);
 return {...s,lastSeen:time};
}
async function newSession(e,req,user=null,old=null){
 const t=hex(32),token=hash(t),csrf=hex(32),ttl=user?.role==='admin'?14400:86400,time=now(),expiry=time+ttl,track=user?.role==='admin'&&await activityTable(e);
 const batch=[stmt(e,'INSERT INTO sessions(token,user_id,csrf,expires) VALUES(?,?,?,?)',token,user?.id??null,csrf,expiry)];
 if(track)batch.push(stmt(e,'INSERT INTO admin_session_activity(token,last_seen) VALUES(?,?)',token,time));
 if(old)batch.push(stmt(e,'DELETE FROM sessions WHERE token=?',old.token));
 await e.DB.batch(batch);
 return json(view({csrf,email:user?.email,role:user?.role,expires:expiry,lastSeen:track?time:null}),200,{'Set-Cookie':`sid=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${ttl}${new URL(req.url).protocol==='https:'?'; Secure':''}`});
}
const auth=(s,admin=false)=>{check(s?.user_id,'Sign in first',401);if(admin)check(s.role==='admin','Administrator access required',403)};
async function body(req,max=5_600_000){check(req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()==='application/json','Expected JSON',415);check(Number(req.headers.get('Content-Length')||0)<=max,'Request too large',413);const reader=req.body?.getReader();check(reader,'Missing body');let chunks=[],n=0;while(true){let {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max){await reader.cancel();throw new Bad('Request too large',413)}chunks.push(value)}let d;try{d=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new Bad('Invalid JSON')}check(d&&typeof d==='object'&&!Array.isArray(d),'Expected object');return d}
async function imagePath(e,v){if(v==='')return v;check(typeof v==='string'&&/^\/uploads\/[a-f0-9]{48}$/.test(v),'Upload an image first');check(await first(e,'SELECT id FROM media WHERE id=?',v.slice(9)),'Unknown image');return v}
const emptyCampaign=()=>({mode:'default',rightsConfirmed:false,hero:{desktopImage:'',mobileImage:'',video:'',title:'',description:'',ctaLabel:'',ctaTarget:'#shop',productId:'',focalX:53,focalY:34,mobileFocalX:54,mobileFocalY:28},categories:groups.map(collection=>({collection,image:'',headline:'',description:'',ctaLabel:'Explore the collection',ctaTarget:'#shop',productId:'',focalX:50,focalY:50}))});
async function campaignState(e){if(!(await tables(e)).has('campaign_content'))return {draft:emptyCampaign(),published:null,updated:0};const row=await first(e,'SELECT draft,published,updated FROM campaign_content WHERE id=1');if(!row)return {draft:emptyCampaign(),published:null,updated:0};try{return {draft:JSON.parse(row.draft),published:row.published?JSON.parse(row.published):null,updated:row.updated}}catch{return {draft:emptyCampaign(),published:null,updated:row.updated||0}}}
async function campaignAsset(e,value,types){check(typeof value==='string'&&value.length<=60&&(value===''||/^\/uploads\/[a-f0-9]{48}$/.test(value)),'Campaign media must be uploaded through the admin');if(!value)return '';const row=await first(e,'SELECT type FROM media WHERE id=?',value.slice(9));check(row&&types.includes(row.type),'Campaign media type is invalid');return value}
async function campaignProduct(e,value){check(typeof value==='string'&&value.length<=64,'Invalid campaign product');if(!value)return '';check(!value.startsWith('demo-')&&await first(e,'SELECT id FROM products WHERE id=? AND active=1',value),'Choose an active registered product');return value}
const campaignTarget=value=>{check(typeof value==='string'&&['#shop','#runway','#lookbook','#studio','#rail'].includes(value),'Campaign links must point to a store section');return value};
const focal=(x,y)=>{check(Number.isSafeInteger(x)&&x>=0&&x<=100&&Number.isSafeInteger(y)&&y>=0&&y<=100,'Focal points must be whole percentages from 0 to 100');return [x,y]};
async function campaignData(e,d,publishing=false){check(d&&typeof d==='object'&&!Array.isArray(d)&&['default','custom'].includes(d.mode),'Invalid campaign mode');const src=d.hero||{},f=focal(src.focalX??53,src.focalY??34),mf=focal(src.mobileFocalX??54,src.mobileFocalY??28);check(!publishing||d.mode!=='custom'||d.rightsConfirmed===true,'Confirm rights to the campaign photography before publishing');const hero={desktopImage:await campaignAsset(e,src.desktopImage??'', ['image/jpeg','image/png','image/webp']),mobileImage:await campaignAsset(e,src.mobileImage??'', ['image/jpeg','image/png','image/webp']),video:await campaignAsset(e,src.video??'', ['video/mp4','video/webm']),title:txt(src.title??'',120,false),description:txt(src.description??'',500,false),ctaLabel:txt(src.ctaLabel??'',70,false),ctaTarget:campaignTarget(src.ctaTarget??'#shop'),productId:await campaignProduct(e,src.productId??''),focalX:f[0],focalY:f[1],mobileFocalX:mf[0],mobileFocalY:mf[1]};check(!hero.productId||hero.desktopImage||hero.mobileImage||hero.video,'Upload a campaign image or video before linking a product');check(Array.isArray(d.categories)&&d.categories.length===groups.length,'Include all four store collections');const categories=[];for(let i=0;i<groups.length;i++){const row=d.categories[i]||{},collection=groups[i];check(row.collection===collection,'Campaign collections cannot be changed');const fp=focal(row.focalX??50,row.focalY??50),image=await campaignAsset(e,row.image??'', ['image/jpeg','image/png','image/webp']),productId=await campaignProduct(e,row.productId??'');check(!productId||image,'Upload a campaign photograph before linking a product');categories.push({collection,image,headline:txt(row.headline??'',100,false),description:txt(row.description??'',300,false),ctaLabel:txt(row.ctaLabel??'',70,false),ctaTarget:campaignTarget(row.ctaTarget??'#shop'),productId,focalX:fp[0],focalY:fp[1]})}return {mode:d.mode,rightsConfirmed:d.rightsConfirmed===true,hero,categories}}
async function campaignAssetsInUse(e,used){if(!(await tables(e)).has('campaign_content'))return;const row=await first(e,'SELECT draft,published FROM campaign_content WHERE id=1');if(!row)return;const addCampaign=raw=>{if(!raw)return;try{const c=JSON.parse(raw),add=v=>{if(typeof v==='string'&&/^\/uploads\/[a-f0-9]{48}$/.test(v))used.add(v.slice(9))};for(const k of ['desktopImage','mobileImage','video'])add(c.hero?.[k]);for(const x of c.categories||[])add(x.image)}catch{}};addCampaign(row.draft);addCampaign(row.published)}
// Authorization is checked against current publication state, not a guessable
// content hash or a previous cache entry. Drafts and archived-only media stay private.
async function publicUpload(e,path){
 if(await first(e,"SELECT 1 FROM settings WHERE key IN ('logo','share_image') AND value=? LIMIT 1",path))return true;
 if(await first(e,'SELECT 1 FROM products WHERE active=1 AND (image=? OR pair_image=?) LIMIT 1',path,path))return true;
 const t=await tables(e);
 if(t.has('product_extras')&&await first(e,'SELECT 1 FROM product_extras x JOIN products p ON p.id=x.product_id,json_each(x.images) i WHERE p.active=1 AND i.value=? LIMIT 1',path))return true;
 if(t.has('campaign_content')){
  const {published}=await campaignState(e);
  if(published?.mode==='custom'&&[published.hero?.desktopImage,published.hero?.mobileImage,published.hero?.video,...(published.categories||[]).map(x=>x.image)].includes(path))return true;
 }
 return false;
}
async function productData(e,d){let name=txt(d.name,100),description=txt(d.description??'',2000,false),collection=d.collection,price=d.price,color=d.color,kind=d.kind,stock=d.stock;check(groups.includes(collection)&&Number.isSafeInteger(price)&&price>=0&&price<=100000000&&/^#[a-f0-9]{6}$/i.test(color)&&['hood','coat','shirt','dress','trouser','footwear'].includes(kind)&&typeof d.active==='boolean','Invalid product details');check(stock&&typeof stock==='object'&&!Array.isArray(stock)&&Object.keys(stock).length>=1&&Object.keys(stock).length<=12&&Object.entries(stock).every(([k,v])=>/^[A-Za-z0-9 /.-]{1,12}$/.test(k)&&Number.isSafeInteger(v)&&v>=0&&v<=100000),'Invalid size / inventory');return [name,collection,description,price,color,await imagePath(e,d.image??''),kind,JSON.stringify(stock),Number(d.active),await imagePath(e,d.pair_image??'')]}
// product_extras arrives with migration 0004. Until it is applied the store keeps working without it.
async function extrasRows(e){try{return await all(e,'SELECT * FROM product_extras')}catch(err){if(/no such table/i.test(String(err?.message)))return null;throw err}}
const tables=async e=>new Set((await all(e,"SELECT name FROM sqlite_master WHERE type='table'")).map(r=>r.name));
async function catalogRows(e,where=''){let rows=(await all(e,'SELECT * FROM products '+where+' ORDER BY rowid')).map(product),x=await extrasRows(e),map=new Map((x||[]).map(r=>[r.product_id,r]));rows=rows.map(p=>{let r=map.get(p.id);return {...p,images:r?JSON.parse(r.images):[],hotspots:r?JSON.parse(r.hotspots):[],position:r?.position??null}});if((await tables(e)).has('product_info')){const info=new Map((await all(e,'SELECT * FROM product_info')).map(({product_id,...v})=>[product_id,v]));rows=rows.map(p=>({...p,...info.get(p.id)}))}rows.sort((a,b)=>(a.position??1e9)-(b.position??1e9));const t=await tables(e);if(t.has('product_meta')){const meta=new Map((await all(e,'SELECT * FROM product_meta')).map(r=>[r.product_id,r]));rows=rows.map(p=>{const m=meta.get(p.id);return {...p,group_id:m?.group_id||'',colour_name:m?.colour_name||'',credit:m?.credit||'',credit_url:m?.credit_url||''}})}return {products:rows,extras:x!==null,upgrade:REQUIRED.some(n=>!t.has(n))}}
async function metaData(e,d){if(d.credit===undefined)return null;const credit=txt(d.credit,200,false),url=txt(d.credit_url??'',500,false);check(!url||/^https:\/\/[^\s"<>]+$/.test(url),'Invalid credit link');return (await tables(e)).has('product_meta')?[credit,url]:null}
async function extraData(e,d){if(d.images===undefined&&d.hotspots===undefined)return null;let images=d.images??[],spots=d.hotspots??[];check(Array.isArray(images)&&images.length<=8,'Up to 8 gallery images');check(Array.isArray(spots)&&spots.length<=5,'Up to 5 hotspots');for(let i of images)check(i!==''&&await imagePath(e,i),'Invalid gallery image');let percent=n=>typeof n==='number'&&n>=0&&n<=100;spots=spots.map(h=>{check(h&&percent(h.x)&&percent(h.y),'Invalid hotspot position');return {x:h.x,y:h.y,title:txt(h.title??'',60,false),text:txt(h.text??'',300,false)}});if(await extrasRows(e)===null){check(!images.length&&!spots.length,'Apply database migration 0004 to use galleries and hotspots',409);return null}return [JSON.stringify(images),JSON.stringify(spots)]}
const ctx=(e,req,s)=>({e,req,s,check,txt,emailOf,passwordOf,pw,eq,hex,hash,now,first,all,run,stmt,rate,json,tables,newSession,only:(d,k)=>privacyInput(d,k)});
async function discountFor(e,s,code,rows){
 if(!code)return {amount:0};
 if(!(await tables(e)).has('discounts'))return {amount:0,error:'Discount codes are not available.'};
 const d=await first(e,'SELECT * FROM discounts WHERE code=?',normalizeCode(code));
 const count=async(q,...a)=>(await first(e,'SELECT count(*) n FROM discount_redemptions WHERE discount_id=? AND released=0'+q,d.id,...a)).n;
 const r=evaluate(d,rows,{now:now(),used:d?await count(''):0,mine:d&&s?.user_id?await count(' AND user_id=?',s.user_id):0});
 if(r.error)return {amount:0,error:r.error==='minimum'?'Your bag is below the minimum order value for this code.':r.error};
 return {...r,id:d.id,code:d.code};
}
function cartItems(items) {
 check(Array.isArray(items)&&items.length>0&&items.length<=50,'Invalid cart');
 const clean=new Map();
 let quantity=0;
 for(const item of items){
  check(item&&typeof item.id==='string'&&typeof item.size==='string'&&Number.isSafeInteger(item.qty)&&item.qty>0&&item.qty<=50,'Invalid cart item');
  const key=JSON.stringify([item.id,item.size]);
  clean.set(key,(clean.get(key)||0)+item.qty);
  quantity+=item.qty;
 }
 check(quantity<=50,'Cart limit is 50 items');
 return clean;
}
async function pricedCart(e,items) {
 const lines=[...items].map(([key,qty])=>[...JSON.parse(key),qty]);
 const ids=JSON.stringify([...new Set(lines.map(([id])=>id))]);
 const catalog=new Map((await all(e,'SELECT id,name,price,stock FROM products WHERE active=1 AND id IN (SELECT value FROM json_each(?))',ids)).map(row=>[row.id,product(row)]));
 return lines.map(([id,size,qty])=>{
  const p=catalog.get(id);
  check(p&&Object.hasOwn(p.stock,size)&&p.stock[size]>=qty,'Stock changed',409);
  check(!id.startsWith('demo-'),'Sample products cannot be ordered',409);
  return {id,name:p.name,size,qty,price:p.price};
 });
}
const privacyKinds=['access','correction','erasure','grievance'];
const privacyFields='id,kind,note,status,response,created,updated';
function customerAuth(s){auth(s);check(s.role==='customer','Customer account required',403)}
async function privacyReady(e){check((await tables(e)).has('privacy_requests'),'Privacy requests require the store database update.',409)}
function privacyInput(d,fields){check(Object.keys(d).every(k=>fields.includes(k)),'Unexpected privacy request field')}
async function confirmCustomerPassword(e,req,s,d){
 customerAuth(s);
 await rate(e,req,'privacy-confirm',8,600,s.user_id);
 const u=await first(e,"SELECT id,email,salt,pw FROM users WHERE id=? AND role='customer'",s.user_id);
 check(u&&eq(await pw(passwordOf(d.password),u.salt),u.pw),'Password confirmation failed',401);
 return {id:u.id,email:u.email};
}
async function ownPrivacyRequests(e,s,max){
 return all(e,`SELECT ${privacyFields} FROM privacy_requests WHERE user_id=? ORDER BY created DESC,id DESC LIMIT ?`,s.user_id,max);
}
async function privacyRead(e,s,path){
 if(path==='admin/privacy-requests'){
  auth(s,true);await privacyReady(e);
  return json(await all(e,`SELECT r.id,r.kind,r.note,r.status,r.response,r.created,r.updated,u.email
  FROM privacy_requests r JOIN users u ON u.id=r.user_id
  ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END,CASE WHEN r.status='pending' THEN r.created END ASC,r.updated DESC,r.id LIMIT 200`));
 }
 customerAuth(s);await privacyReady(e);
 return json(await ownPrivacyRequests(e,s,100));
}
async function privacyWrite(e,req,s,path,d){
 if(path==='admin/privacy-response'){
  auth(s,true);await privacyReady(e);
  privacyInput(d,['id','response']);
  const id=txt(d.id,48),response=txt(d.response,1000);
  const r=await run(e,"UPDATE privacy_requests SET response=?,status='responded',updated=? WHERE id=? AND status='pending'",response,now(),id);
  check(r.meta.changes===1,'Request is no longer pending.',409);return json({saved:true});
 }
 customerAuth(s);await privacyReady(e);
 if(path==='privacy/export'){
  privacyInput(d,['password']);
  const profile=await confirmCustomerPassword(e,req,s,d);
  const features=await tables(e),hasShipping=features.has('shipping_rules'),hasTracking=features.has('order_events')&&features.has('shipments');
  const orders=await all(e,`SELECT id,items,total,currency,created,status,address,shipping,payment_status${hasShipping?',charges':''} FROM orders WHERE user_id=? ORDER BY created DESC,id DESC LIMIT 501`,s.user_id);
  const requests=await ownPrivacyRequests(e,s,501),returns=await returnsReady(e)?await ownReturns(e,s,501):[];
  const events=hasTracking?await all(e,'SELECT t.order_id,t.ref,t.leg,t.stage,t.at FROM order_events t JOIN orders o ON o.id=t.order_id WHERE o.user_id=? ORDER BY t.id LIMIT 10001',s.user_id):[];
  const shipments=hasTracking?await all(e,'SELECT t.order_id,t.ref,t.leg,t.courier,t.number,t.url FROM shipments t JOIN orders o ON o.id=t.order_id WHERE o.user_id=? ORDER BY t.order_id,t.ref,t.leg LIMIT 5001',s.user_id):[];
  check(orders.length<=500&&requests.length<=500&&returns.length<=500&&events.length<=10000&&shipments.length<=5000,'This account requires an assisted export. Submit an access request.',409);
  const saved=features.has('profiles'),contact=saved?await first(e,'SELECT name,phone,verified FROM profiles WHERE user_id=?',s.user_id):null,addresses=saved?(await all(e,'SELECT data FROM addresses WHERE user_id=?',s.user_id)).map(r=>JSON.parse(r.data)):[];
  return json({contact,addresses,scope:'Account profile, saved addresses, order records, shipment tracking, return requests and privacy requests stored by the application; not infrastructure logs or browser storage.',exported:now(),profile,orders:orders.map(r=>({...order(r),...(hasShipping?{charges:r.charges?JSON.parse(r.charges):null}:{})})),requests,returns,tracking:{events,shipments}},200,{'Cache-Control':'private, no-store'});
 }
 if(path==='privacy/request'){
  privacyInput(d,['kind','note','password']);
  check(privacyKinds.includes(d.kind),'Choose a valid request type');
  const note=txt(d.note??'',500,false);
  await confirmCustomerPassword(e,req,s,d);
  await rate(e,req,'privacy-request',10,86400,s.user_id);
  const stamp=now(),id=hex();
  const r=await run(e,"INSERT INTO privacy_requests(id,user_id,kind,note,created,updated) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING",id,s.user_id,d.kind,note,stamp,stamp);
  check(r.meta.changes===1,'You already have a pending request of this type.',409);
  return json({id,status:'pending'},201);
 }
 privacyInput(d,['id']);
 const result=await run(e,"UPDATE privacy_requests SET status='withdrawn',updated=? WHERE id=? AND user_id=? AND status='pending'",now(),txt(d.id,48),s.user_id);
 check(result.meta.changes===1,'Pending request not found.',404);
 return json({withdrawn:true});
}
const shippingReady=async e=>(await tables(e)).has('shipping_rules');
async function charges(e,set,state,pin,subtotal){const features=await tables(e),ready=features.has('shipping_rules');check(!ready||features.has('shipping_revision'),'Shipping setup is incomplete. Apply the remaining database migration.',409);const rev=ready?(await first(e,'SELECT n FROM shipping_revision'))?.n:null;check(!ready||Number.isSafeInteger(rev),'Shipping setup is incomplete.',409);const rows=ready?await all(e,"SELECT * FROM shipping_rules WHERE (state='' OR state=?) AND (pin='' OR pin=?)",state,pin):[];return {...quote(rows,Number(set.shipping_fee),state,pin,subtotal),rev}}
async function shippingWrite(e,d){
 const features=await tables(e);check(features.has('shipping_rules')&&features.has('shipping_revision'),'Apply shipping and tracking migrations first.',409);
 const state=d.state||'',pin=d.pin||'';
 check(state===''||STATES.includes(state),'Choose a state or union territory');
 check(pin===''||knownPair(state,pin),'Choose a matching state and PIN code');
 if(d.remove===true){await run(e,'DELETE FROM shipping_rules WHERE state=? AND pin=?',state,pin);return json({saved:true})}
 const v=FIELDS.map(k=>d[k]??null);
 check(v.every((n,i)=>n===null||(Number.isInteger(n)&&n>=(i===2?1:0)&&n<=(i>2?60:99999999))),'Enter whole, non-negative values within range');
 check(v[2]===null||state==='','Free shipping threshold is nationwide only');
 check((v[3]===null||v[4]!==null)&&(v[3]===null||v[3]<=v[4]),'Delivery estimate needs a maximum not below the minimum');
 await run(e,`INSERT INTO shipping_rules(state,pin,${FIELDS}) VALUES(?,?,?,?,?,?,?) ON CONFLICT(state,pin) DO UPDATE SET ${FIELDS.map(k=>k+'=excluded.'+k)}`,state,pin,...v);
 return json({saved:true});
}
const trackingReady=async e=>(await tables(e)).has('order_events');
async function orderFor(e,s,id){auth(s);check(await trackingReady(e),'Apply the tracking migration first.',409);const o=await first(e,'SELECT * FROM orders WHERE id=?',String(id||''));check(o&&(s.role==='admin'||o.user_id===s.user_id),'Order not found',404);return o}
const stagesOf=async(e,id,ref,leg)=>(await all(e,'SELECT stage FROM order_events WHERE order_id=? AND ref=? AND leg=? ORDER BY id',id,ref,leg)).map(r=>r.stage);
async function trackingWrite(e,s,d){
 const o=await orderFor(e,s,d.order),leg=d.leg||'order',ref=leg==='order'?'':String(d.ref||'');
 check(Object.hasOwn(NEXT,leg),'Unknown shipment type');
 if(leg!=='order'){const r=await first(e,'SELECT kind,status FROM return_requests WHERE id=? AND order_id=?',ref,o.id);check(r,'Request not found',404);check(leg==='pickup'?['approved','received'].includes(r.status):r.kind==='exchange'&&['received','exchanged'].includes(r.status),'The request is not ready for this shipment',409)}
 const courier=txt(d.courier??'',80,false),number=txt(d.number??'',80,false),url=txt(d.url??'',300,false);
 check(!courier===!number&&(!url||courier),'Enter both courier and tracking number');
 check(!url||(/^https:\/\/[^\s]+$/.test(url)&&URL.canParse(url)&&!new URL(url).username&&!new URL(url).password),'Tracking link must be an https address without embedded credentials');
 check(courier||d.stage,'Nothing to save');
 if(d.stage){
  const history=await stagesOf(e,o.id,ref,leg),now_=leg==='order'?current(o.status,history):history.at(-1)||'';
  check(NEXT[leg][now_].includes(d.stage),'Invalid status transition',409);
  if(d.stage==='returned'){const total=JSON.parse(o.items).reduce((n,i)=>n+i.qty,0),back=(await first(e,"SELECT COALESCE(sum(qty),0) AS n FROM return_requests WHERE order_id=? AND kind='return' AND status IN ('received','refunded_test')",o.id)).n;check(back>=total,'Every item must be received back first',409)}
  const status=leg==='order'&&STATUS[d.stage];
  const r=status?await run(e,'UPDATE orders SET status=? WHERE id=? AND status=?',status,o.id,o.status):await run(e,"INSERT INTO order_events(order_id,ref,leg,stage,at) SELECT ?,?,?,?,? WHERE COALESCE((SELECT stage FROM order_events WHERE order_id=? AND ref=? AND leg=? ORDER BY id DESC LIMIT 1),'')=?",o.id,ref,leg,d.stage,now(),o.id,ref,leg,history.at(-1)||'');
  check(r.meta.changes>=1,'Order changed. Reload.',409);
 }
 if(courier)await run(e,'INSERT INTO shipments(order_id,ref,leg,courier,number,url) VALUES(?,?,?,?,?,?) ON CONFLICT(order_id,ref,leg) DO UPDATE SET courier=excluded.courier,number=excluded.number,url=excluded.url',o.id,ref,leg,courier,number,url);
 return json({saved:true});
}
const merchantOf=async e=>(await trackingReady(e))?JSON.parse((await first(e,'SELECT data FROM merchant WHERE id=1'))?.data||'{}'):{};
async function deliveryReady(e){const t=await tables(e);return t.has('delivery_states')&&t.has('delivery_pins')}
async function requireDelivery(e){check(await deliveryReady(e),'Delivery coverage is not configured yet.',409)}
async function deliveryRule(e,state,pin){
 const row=await first(e,'SELECT d.mode,p.allowed FROM delivery_states d LEFT JOIN delivery_pins p ON p.state=d.state AND p.pin=? WHERE d.state=?',pin,state);
 return effective(row?.mode??'off',pin,row?.allowed??undefined);
}
async function deliveryRead(e,req,s,path){
 const q=new URL(req.url).searchParams;
 if(path==='delivery/states')return json(STATES);
 if(path==='delivery/check'){
  const pin=q.get('pin');check(validPin(pin),'Enter a valid six-digit PIN code.');
  await rate(e,req,'delivery-check',120,600);
  const matches=statesForPin(pin),ready=await deliveryReady(e),results=[];
  for(const state of matches)results.push({state,available:ready&&await deliveryRule(e,state,pin)});
  return json({pin,known:matches.length>0,ambiguous:explicitNeeded(pin),results});
 }
 auth(s,true);await requireDelivery(e);
 if(path==='admin/delivery'){
  const modes=new Map((await all(e,'SELECT state,mode FROM delivery_states')).map(r=>[r.state,r.mode]));
  const counts=await all(e,'SELECT state,allowed,count(*) AS n FROM delivery_pins GROUP BY state,allowed');
  return json(STATES.map(state=>({state,mode:modes.get(state)||'off',total:pinsForState(state).length,allowed:counts.find(r=>r.state===state&&r.allowed===1)?.n||0,excluded:counts.find(r=>r.state===state&&r.allowed===0)?.n||0})));
 }
 const state=q.get('state');check(STATES.includes(state),'Choose a state or union territory');
 const prefix=q.get('q')??'',page=Number(q.get('page')??0);
 check(/^\d{0,6}$/.test(prefix)&&Number.isSafeInteger(page)&&page>=0&&page<=100,'Invalid PIN search');
 const mode=(await first(e,'SELECT mode FROM delivery_states WHERE state=?',state))?.mode||'off';
 const rules=new Map((await all(e,'SELECT pin,allowed FROM delivery_pins WHERE state=?',state)).map(r=>[r.pin,r.allowed]));
 const matches=pinsForState(state).filter(p=>p.startsWith(prefix));
 return json({state,mode,total:matches.length,page,rows:matches.slice(page*100,page*100+100).map(pin=>({pin,ambiguous:explicitNeeded(pin),available:effective(mode,pin,rules.get(pin)),override:rules.has(pin)?Boolean(rules.get(pin)):null}))});
}
async function deliveryWrite(e,path,d){
 await requireDelivery(e);check(STATES.includes(d.state),'Choose a state or union territory');
 if(path==='admin/delivery-state'){
  check(['off','all','selected'].includes(d.mode),'Choose a coverage mode');
  if(d.mode==='off'){await run(e,'DELETE FROM delivery_states WHERE state=?',d.state);return json({saved:true})}
  // Retain PIN rules when changing between enabled modes; removing a state resets them.
  await run(e,'INSERT INTO delivery_states(state,mode) VALUES(?,?) ON CONFLICT(state) DO UPDATE SET mode=excluded.mode',d.state,d.mode);return json({saved:true});
 }
 check(validPin(d.pin)&&knownPair(d.state,d.pin)&&[true,false,null].includes(d.allowed),'Choose a listed PIN and allow, exclude or reset it');
 check(await first(e,'SELECT state FROM delivery_states WHERE state=?',d.state),'Enable this state first',409);
 if(d.allowed===null)await run(e,'DELETE FROM delivery_pins WHERE state=? AND pin=?',d.state,d.pin);
 else await run(e,'INSERT INTO delivery_pins(state,pin,allowed) VALUES(?,?,?) ON CONFLICT(state,pin) DO UPDATE SET allowed=excluded.allowed',d.state,d.pin,Number(d.allowed));
 return json({saved:true});
}
const returnReasons=['fit','changed_mind','defective','wrong_item','late_delivery','other'];
const returnFields='r.id,r.order_id,r.line_index,r.qty,r.kind,r.reason,r.note,r.replacement_size,r.eligibility,r.status,r.item_value,r.demo_bank,r.response,r.created,r.updated';
const demoBank={name:'FORM FOUR TEST',account:'000000000000',ifsc:'TEST0000000'};
async function returnsReady(e){const t=await tables(e);return t.has('return_requests')&&t.has('order_deliveries')}
async function requireReturns(e){check(await returnsReady(e),'Return requests require a database update.',409)}
async function ownReturns(e,s,max=200){return all(e,`SELECT ${returnFields} FROM return_requests r JOIN orders o ON o.id=r.order_id WHERE o.user_id=? ORDER BY r.created DESC,r.id DESC LIMIT ?`,s.user_id,max)}
async function returnsRead(e,s,path){
 if(path==='admin/returns'){
  auth(s,true);await requireReturns(e);
  const rows=await all(e,`SELECT ${returnFields},u.email,o.payment_status,o.currency,json_extract(o.items,'$['||r.line_index||'].name') AS item_name,json_extract(o.items,'$['||r.line_index||'].size') AS item_size FROM return_requests r JOIN orders o ON o.id=r.order_id JOIN users u ON u.id=o.user_id ORDER BY CASE WHEN r.status IN ('pending','approved','received') THEN 0 ELSE 1 END,r.created DESC LIMIT 200`);
  return json({rows,testMode:e.REFUND_TEST_MODE==='1'});
 }
 customerAuth(s);await requireReturns(e);
 const deliveries=await all(e,'SELECT d.order_id,d.delivered_at FROM order_deliveries d JOIN orders o ON o.id=d.order_id WHERE o.user_id=? ORDER BY d.delivered_at DESC LIMIT 200',s.user_id);
 return json({rows:await ownReturns(e,s),deliveries,days:7,testMode:e.REFUND_TEST_MODE==='1'});
}
async function returnsWrite(e,req,s,path,d){
 await requireReturns(e);
 if(path==='admin/return-status'){
  auth(s,true);
  const id=txt(d.id,48),target=d.status,response=txt(d.response??'',1000,false);
  const r=await first(e,'SELECT r.*,o.payment_status FROM return_requests r JOIN orders o ON o.id=r.order_id WHERE r.id=?',id);
  check(r,'Request not found',404);
  const allowed={pending:['approved','rejected'],approved:['received'],received:r.kind==='exchange'?['exchanged']:['refunded_test']};
  check(allowed[r.status]?.includes(target),'Invalid return transition',409);
  if(target==='rejected')check(response,'Enter a reason for rejecting the request');
  if(target==='refunded_test')check(e.REFUND_TEST_MODE==='1'&&r.demo_bank===1&&r.payment_status==='collected','Demo refund requires test mode, received item, recorded collection and test bank details.',409);
  const result=await run(e,'UPDATE return_requests SET status=?,response=?,updated=? WHERE id=? AND status=?',target,response,now(),id,r.status).catch(err=>{check(!/replacement_unavailable/.test(String(err)),'The replacement size is out of stock.',409);throw err});
  check(result.meta.changes===1,'Request changed. Refresh.',409);return json({status:target});
 }
 customerAuth(s);
 if(path==='return/request'){
  privacyInput(d,['orderId','lineIndex','qty','kind','reason','note','replacementSize']);
  check(['return','exchange'].includes(d.kind)&&returnReasons.includes(d.reason),'Invalid request type or reason');
  check(Number.isSafeInteger(d.lineIndex)&&d.lineIndex>=0&&Number.isSafeInteger(d.qty)&&d.qty>=1,'Choose the item and quantity');
  const o=await first(e,'SELECT o.*,d.delivered_at FROM orders o LEFT JOIN order_deliveries d ON d.order_id=o.id WHERE o.id=? AND o.user_id=?',txt(d.orderId,48),s.user_id);
  check(o,'Order not found',404);check(o.status==='delivered','Only delivered orders can be requested for return or exchange',409);
  const item=JSON.parse(o.items)[d.lineIndex];check(item&&d.qty<=item.qty,'Invalid return quantity');
  const note=txt(d.note??'',500,false),replacement=txt(d.replacementSize??'',12,d.kind==='exchange');
  check(d.kind==='exchange'||!replacement,'Replacement size is only for exchanges');
  const stamp=now(),within=o.delivered_at!=null&&stamp<=o.delivered_at+7*86400;
  const exceptional=['defective','wrong_item','late_delivery','other'].includes(d.reason);
  check(within||o.delivered_at==null||exceptional,'The seven-day change-of-mind/fit window has ended. For product problems or other circumstances, request owner review.',409);
  const eligibility=o.delivered_at==null?'unrecorded_delivery':within?'within_window':'exception_review',id=hex();
  const r=await run(e,`INSERT INTO return_requests(id,order_id,line_index,qty,kind,reason,note,replacement_size,eligibility,item_value,created,updated)
  SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE COALESCE((SELECT sum(qty) FROM return_requests WHERE order_id=? AND line_index=? AND status NOT IN ('rejected','withdrawn')),0)+?<=?`,
  id,o.id,d.lineIndex,d.qty,d.kind,d.reason,note,replacement,eligibility,item.price*d.qty-Math.ceil((item.off||0)*d.qty/item.qty),stamp,stamp,o.id,d.lineIndex,d.qty,item.qty);
  check(r.meta.changes===1,'This quantity already has a return or exchange request.',409);return json({id,eligibility,status:'pending'},201);
 }
 if(path==='return/demo-bank'){
  privacyInput(d,['id','name','account','ifsc']);
  check(e.REFUND_TEST_MODE==='1','Bank refund testing is not enabled.',409);
  check(d.name===demoBank.name&&d.account===demoBank.account&&d.ifsc===demoBank.ifsc,'Use the displayed fictional bank details only.');
  const r=await run(e,`UPDATE return_requests SET demo_bank=1,updated=? WHERE id=? AND kind='return' AND status IN ('approved','received') AND EXISTS(SELECT 1 FROM orders o WHERE o.id=return_requests.order_id AND o.user_id=?)`,now(),txt(d.id,48),s.user_id);
  check(r.meta.changes===1,'Eligible refund request not found',404);return json({saved:true,test:true});
 }
 privacyInput(d,['id']);
 const r=await run(e,`UPDATE return_requests SET status='withdrawn',updated=? WHERE id=? AND status='pending' AND EXISTS(SELECT 1 FROM orders o WHERE o.id=return_requests.order_id AND o.user_id=?)`,now(),txt(d.id,48),s.user_id);
 check(r.meta.changes===1,'Pending request not found',404);return json({withdrawn:true});
}
async function api(e,req,path){
 if(path.startsWith('studio-runner/')){
  const action=path.slice(14),token=e.STUDIO_WORKER_TOKEN;
  check(typeof token==='string'&&/^[a-f0-9]{64}$/.test(token)&&eq(req.headers.get('Authorization'),'Bearer '+token),'Runner authentication required',401);
  check(req.method==='POST','Method not allowed',405);
  const result=await studioRunner(e,action,await body(req,action==='complete'?5_600_000:4096));
  return result instanceof Response?result:json(result);
 }
 let s=await getSession(e,req);if(req.method==='GET'){
 if(path.startsWith('admin/ai-studio/')){
  auth(s,true);const action=path.slice(16);
  check(['list','model-image','candidate'].includes(action),'Not found',404);
  const result=await studioAdmin(e,action,Object.fromEntries(new URL(req.url).searchParams));
  return result instanceof Response?result:json(result);
 }
 if(path==='delivery/quote'){
   await rate(e,req,'delivery-quote',120,600);const q=new URL(req.url).searchParams,state=q.get('state')||'',pin=q.get('pin')||'',subtotal=Number(q.get('subtotal'));
   await requireDelivery(e);check(knownPair(state,pin)&&Number.isSafeInteger(subtotal)&&subtotal>=0,'Choose a listed state and matching PIN code.');
   check(await deliveryRule(e,state,pin),'Delivery is unavailable for this PIN code.',409);
   return json(await charges(e,await settings(e),state,pin,subtotal));
  }
  if(path==='notifications'){customerAuth(s);if(!(await tables(e)).has('notifications'))return json({unread:0,rows:[],ready:false});const rows=await all(e,'SELECT id,kind,ref,title,body,created,read_at FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 50',s.user_id),n=await first(e,'SELECT count(*) AS n FROM notifications WHERE user_id=? AND read_at IS NULL',s.user_id);return json({unread:n.n,rows:rows.map(r=>({...r,read:r.read_at!==null,read_at:undefined})),ready:true},200,{'Cache-Control':'private, no-store'})}
  if(path==='tracking'){
   const q=new URL(req.url).searchParams,o=await orderFor(e,s,q.get('order')),events=await all(e,'SELECT ref,leg,stage,at FROM order_events WHERE order_id=? ORDER BY id',o.id);
   const stage=current(o.status,events.filter(x=>x.leg==='order').map(x=>x.stage));
   const requests=await all(e,'SELECT id,kind,status FROM return_requests WHERE order_id=?',o.id),legs=[{leg:'order',ref:'',stage,next:NEXT.order[stage]}];
   for(const r of requests){const hist=events.filter(x=>x.ref===r.id);
    const pick=hist.filter(x=>x.leg==='pickup').at(-1)?.stage??'',rep=hist.filter(x=>x.leg==='replacement').at(-1)?.stage??'';
    if(['approved','received'].includes(r.status))legs.push({leg:'pickup',ref:r.id,stage:pick,next:NEXT.pickup[pick]});
    if(r.kind==='exchange'&&['received','exchanged'].includes(r.status))legs.push({leg:'replacement',ref:r.id,stage:rep,next:NEXT.replacement[rep]})}
   return json({stage,next:NEXT.order[stage],legs,events,shipments:await all(e,'SELECT ref,leg,courier,number,url FROM shipments WHERE order_id=?',o.id),requests:await all(e,'SELECT id,kind,status FROM return_requests WHERE order_id=?',o.id)},200,{'Cache-Control':'private, no-store'});
  }
  if(path==='invoice'){
   const q=new URL(req.url).searchParams,o=await orderFor(e,s,q.get('order'));let c=null;try{c=JSON.parse(o.charges)}catch{}
   return new Response(invoice({...order(o),charges:c},await merchantOf(e),await all(e,'SELECT leg,courier,number,url FROM shipments WHERE order_id=?',o.id)),{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'",...(q.get('download')?{'Content-Disposition':`attachment; filename="order-${o.id.replace(/[^a-z0-9]/gi,'')}.html"`}:{})}});
  }
  if(path==='admin/merchant'&&req.method==='GET'){auth(s,true);return json(await merchantOf(e))}
  if(path==='admin/shipping'&&req.method==='GET'){auth(s,true);return json(await shippingReady(e)?await all(e,'SELECT * FROM shipping_rules ORDER BY state,pin'):[])}
  if(['delivery/states','delivery/check','admin/delivery','admin/delivery/pins'].includes(path))return deliveryRead(e,req,s,path);
 if(['returns','admin/returns'].includes(path))return returnsRead(e,s,path);
 if(['privacy/requests','admin/privacy-requests'].includes(path))return privacyRead(e,s,path);
 if(path==='account'||path==='admin/discounts')return accountRead(ctx(e,req,s),path);
 if(path==='store'){const campaign=await campaignState(e);return json({settings:await settings(e),products:await applyStudioImages(e,(await catalogRows(e,'WHERE active=1')).products),campaign:campaign.published,scenes:await scenesState(e,true)})}
 if(path==='session'){if(s)return json(view(s));await rate(e,req,'session',90,600);return newSession(e,req)}
 if(path==='setup-status')return json({available:Boolean(e.SETUP_TOKEN)&&!await first(e,"SELECT id FROM users WHERE role='admin'")});
 if(path==='orders'){auth(s);return json((await all(e,'SELECT * FROM orders WHERE user_id=? ORDER BY created DESC LIMIT 200',s.user_id)).map(order))}
 if(path==='admin/scenes'){auth(s,true);return json(await scenesState(e))}
 if(path==='admin'){auth(s,true);return json({scenes:await scenesState(e),settings:await settings(e),campaign:await campaignState(e),...await catalogRows(e),studio:await studioAvailable(e)?await all(e,'SELECT product_id,gender,category FROM studio_products'):null,pexels:Boolean(e.PEXELS_API_KEY),orders:(await all(e,'SELECT orders.*,users.email FROM orders JOIN users ON users.id=orders.user_id ORDER BY created DESC LIMIT 500')).map(o=>order({...o,email:GUEST.test(o.email)?'Guest checkout':o.email})),customers:(await all(e,"SELECT id,email FROM users WHERE role='customer' LIMIT 5000")).map(c=>({...c,email:GUEST.test(c.email)?'Guest checkout · '+c.id.slice(0,6):c.email}))})}
 if(path==='admin/photos'){auth(s,true);await rate(e,req,'photo-search',60,600,s.user_id);const q=new URL(req.url).searchParams,provider=q.get('provider'),term=txt(q.get('q')??'',80),page=Math.min(10,Math.max(1,Number(q.get('page'))||1));check(provider==='openverse'||provider==='pexels'&&e.PEXELS_API_KEY,'Photo provider is not configured');const found=await photos.search(e,provider,term,page).catch(()=>null);check(found,'The photo provider did not respond. Try again later.',502);return json(found)}
 if(path==='admin/photo'){auth(s,true);await rate(e,req,'photo-read',240,600,s.user_id);const src=new URL(req.url).searchParams.get('src')||'';const local=photos.localAsset(src);if(local&&e.ASSETS){const cached=await e.ASSETS.fetch(new Request(new URL(local,req.url))).catch(()=>null);if(cached?.ok&&(cached.headers.get('Content-Type')||'').startsWith('image/jpeg'))return new Response(cached.body,{headers:{...headers,'Content-Type':'image/jpeg'}})}const found=await photos.image(src).catch(()=>null);check(found,'Photo source unavailable. Try a local upload or another photo.',502);return new Response(found.bytes,{headers:{...headers,'Content-Type':found.type}})}
 if(path==='admin/analytics'){auth(s,true);return json((await all(e,'SELECT id,user_id,items,total,shipping,currency,created,status,payment_status FROM orders ORDER BY created DESC LIMIT 20000')).map(r=>({...r,items:JSON.parse(r.items)})))}
 throw new Bad('Not found',404);
 }
 check(req.method==='POST','Method not allowed',405);check(req.headers.get('Origin')===new URL(req.url).origin,'Invalid origin',403);check(s&&eq(req.headers.get('X-CSRF-Token'),s.csrf),'Session expired. Reload this page.',403);if(path.startsWith('admin/'))auth(s,true);const bucket=['login','register','setup'].includes(path)?['auth',12]:path.startsWith('admin/')?['admin',900]:['write',180];await rate(e,req,...bucket,600);let d=await body(req,['admin/upload','admin/scene-upload','admin/ai-studio/reference','admin/ai-studio/manual'].includes(path)?5_600_000:65536);
 if(path.startsWith('admin/'))s=await touchAdmin(e,s);
 if(path==='admin/activity')return json(view(s));
 if(path==='admin/shipping'){auth(s,true);return shippingWrite(e,d)}
  if(path==='admin/tracking'){auth(s,true);return trackingWrite(e,s,d)}
  if(path==='admin/merchant'){auth(s,true);check(await trackingReady(e),'Apply the tracking migration first.',409);const m=Object.fromEntries(['name','address','email','phone'].map(k=>[k,txt(d[k]??'',k==='address'?400:120,false)]));await run(e,'INSERT INTO merchant(id,data) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',JSON.stringify(m));return json({saved:true})}
  if(['admin/delivery-state','admin/delivery-pin'].includes(path))return deliveryWrite(e,path,d);
 if(['return/request','return/demo-bank','return/withdraw','admin/return-status'].includes(path))return returnsWrite(e,req,s,path,d);
 if(['privacy/export','privacy/request','privacy/withdraw','admin/privacy-response'].includes(path))return privacyWrite(e,req,s,path,d);
 if(path.startsWith('admin/ai-studio/')){
  const action=path.slice(16);
  check(['reference','queue','approve','manual','restore'].includes(action),'Not found',404);
  return json(await studioAdmin(e,action,d));
 }
 if(ACCOUNT_PATHS.includes(path))return accountWrite(ctx(e,req,s),path,d);
 if(path==='checkout/quote'){await rate(e,req,'checkout-quote',120,600);const state=txt(d.state,100),pin=txt(d.pin,6);await requireDelivery(e);check(knownPair(state,pin),'Choose a listed state and matching PIN code.');check(await deliveryRule(e,state,pin),'Delivery is unavailable for this PIN code.',409);const rows=await pricedCart(e,cartItems(d.items)),subtotal=rows.reduce((n,r)=>n+r.price*r.qty,0),c=await charges(e,await settings(e),state,pin,subtotal),off=await discountFor(e,s,d.code,rows);return json({subtotal,delivery:c.delivery,cod:c.cod,eta:c.eta,discount:off.amount,codeError:off.error??null,total:c.total-off.amount})}
 if(path==='guest/start'){check((await settings(e)).privacy?.trim(),'Checkout is paused until the store publishes its privacy policy.',409);check(!s?.user_id,'Already signed in',409);await rate(e,req,'guest-start',12,3600);const salt=hex(16),u={id:hex(),email:'guest-'+hex(8)+'@guest.invalid',role:'customer',salt,pw:await pw(hex(32),salt)};await run(e,'INSERT INTO users VALUES(?,?,?,?,?)',u.id,u.email,u.salt,u.pw,u.role);return newSession(e,req,u,s)}
 if(path==='guest/claim'){customerAuth(s);check(GUEST.test(s.email??''),'Only guest checkout sessions can create an account here',409);privacyInput(d,['email','password']);const email=emailOf(d.email),p=passwordOf(d.password);check(!email.endsWith('@guest.invalid'),'Enter a valid email');check(!await first(e,'SELECT id FROM users WHERE email=?',email),'An account with this email already exists. Sign in instead.',409);const salt=hex(16),r=await run(e,"UPDATE users SET email=?,salt=?,pw=? WHERE id=? AND role='customer' AND email=?",email,salt,await pw(p,salt),s.user_id,s.email);check(r.meta.changes===1,'Account could not be created',409);return newSession(e,req,{id:s.user_id,email,role:'customer'},s)}
 if(path==='notifications/read'){customerAuth(s);check(await (async()=>(await tables(e)).has('notifications'))(),'Notifications are not configured yet.',409);privacyInput(d,['ids','all']);const stamp=now();if(d.all===true){await run(e,'UPDATE notifications SET read_at=? WHERE user_id=? AND read_at IS NULL',stamp,s.user_id)}else{check(Array.isArray(d.ids)&&d.ids.length>=1&&d.ids.length<=50&&d.ids.every(i=>Number.isSafeInteger(i)&&i>0),'Choose notifications to mark as read');for(const id of d.ids)await run(e,'UPDATE notifications SET read_at=? WHERE id=? AND user_id=? AND read_at IS NULL',stamp,id,s.user_id)}return json({read:true})}
 if(['login','register','setup'].includes(path)){let email=emailOf(d.email),p=passwordOf(d.password),u=await first(e,'SELECT * FROM users WHERE email=?',email);if(path==='login'){await rate(e,req,'account-login',24,600,hash(email));let test=await pw(p,u?.salt??'00'.repeat(16));check(u&&eq(test,u.pw),'Invalid email or password',401)}else{let role=path==='setup'?'admin':'customer';if(role==='customer')check((await settings(e)).privacy?.trim(),'Account registration is paused until the store publishes its privacy policy.',409);if(role==='admin'){check(e.SETUP_TOKEN&&eq(d.token,e.SETUP_TOKEN),'Invalid setup token',403);check(!await first(e,"SELECT id FROM users WHERE role='admin'"),'Administrator already created',409)}check(!u,'Account already exists',409);let salt=hex(16);u={id:hex(),email,role,salt,pw:await pw(p,salt)};try{await run(e,'INSERT INTO users VALUES(?,?,?,?,?)',u.id,u.email,u.salt,u.pw,u.role)}catch{throw new Bad('Account could not be created',409)}}return newSession(e,req,u,s)}
 if(path==='logout')return newSession(e,req,null,s);
 if(path==='admin/upload'){check(typeof d.data==='string'&&/^[A-Za-z0-9+/]+={0,2}$/.test(d.data),'Invalid media');let b=Buffer.from(d.data,'base64');check(b.length>12&&b.length<=4_000_000,'Image or video must be under 4 MB');let type=b[0]===255&&b[1]===216&&b[2]===255?'image/jpeg':b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'image/png':b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'?'image/webp':b.toString('ascii',4,8)==='ftyp'?'video/mp4':b.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]))?'video/webm':null;check(type,'Only JPEG, PNG, WebP, MP4 and WebM are allowed');let id=createHash('sha256').update(b).digest('hex').slice(0,48);if(!await first(e,'SELECT id FROM media WHERE id=?',id)){await e.MEDIA.put(id,Uint8Array.from(b).buffer,{metadata:{contentType:type}});await run(e,'INSERT OR IGNORE INTO media VALUES(?,?)',id,type)}return json({image:'/uploads/'+id})}
 if(path==='admin/scene-upload')return json(await uploadSceneMedia(e,d));
 if(path==='admin/scenes')return json(await saveScenes(e,d));
 if(path==='admin/upgrade'){await e.DB.batch(Object.values(UPDATES).flat().map(q=>stmt(e,q)));return json({upgraded:true})}
 if(path==='admin/campaign'){check((await tables(e)).has('campaign_content'),'Apply the database update before saving campaign content',409);const action=d.action,stamp=now();if(action==='reset'){const reset=emptyCampaign(),raw=JSON.stringify(reset);await run(e,'INSERT INTO campaign_content(id,draft,published,updated) VALUES(1,?,NULL,?) ON CONFLICT(id) DO UPDATE SET draft=excluded.draft,published=NULL,updated=excluded.updated',raw,stamp);return json({draft:reset,published:null,updated:stamp})}check(['draft','publish'].includes(action),'Invalid campaign action');const clean=await campaignData(e,d.campaign,action==='publish'),raw=JSON.stringify(clean),published=action==='publish'&&clean.mode==='custom'?raw:null;if(action==='draft')await run(e,'INSERT INTO campaign_content(id,draft,published,updated) VALUES(1,?,(SELECT published FROM campaign_content WHERE id=1),?) ON CONFLICT(id) DO UPDATE SET draft=excluded.draft,updated=excluded.updated',raw,stamp);else await run(e,'INSERT INTO campaign_content(id,draft,published,updated) VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET draft=excluded.draft,published=excluded.published,updated=excluded.updated',raw,published,stamp);return json({draft:clean,published:action==='publish'?clean.mode==='custom'?clean:null:(await campaignState(e)).published,updated:stamp})}
 if(path==='admin/media-cleanup'){const used=new Set(),add=v=>{if(v)used.add(String(v).slice(9))};for(const p of (await catalogRows(e)).products){add(p.image);add(p.pair_image);p.images.forEach(add)}const legacy=await tables(e);if(legacy.has('couple_photos'))for(const r of await all(e,'SELECT image FROM couple_photos'))add(r.image);if(legacy.has('tryon_previews'))for(const r of await all(e,'SELECT image,product_image,base_image FROM tryon_previews')){add(r.image);add(r.product_image);if(r.base_image.startsWith('/uploads/'))add(r.base_image)}const set=await settings(e);add(set.logo);add(set.share_image);await campaignAssetsInUse(e,used);const unused=(await all(e,'SELECT id FROM media')).filter(m=>!used.has(m.id));const now_=unused.slice(0,20);for(const m of now_){await e.MEDIA.delete(m.id);await run(e,'DELETE FROM media WHERE id=?',m.id)}const scene=await cleanSceneMedia(e,20-now_.length);return json({removed:now_.length+scene.removed,remaining:unused.length-now_.length+scene.remaining})}
 if(path==='admin/convert'){check(Array.isArray(d.ids)&&d.ids.length>0&&d.ids.length<=20&&d.ids.every(id=>typeof id==='string'&&/^demo-[\w-]{1,59}$/.test(id))&&typeof d.keep_stock==='boolean','Select 1–20 sample products');const t=await tables(e),batch=[];let n=0;for(const old of new Set(d.ids)){const p=await first(e,'SELECT * FROM products WHERE id=?',old);if(!p)continue;const id=hex(),stock=d.keep_stock?p.stock:JSON.stringify(Object.fromEntries(Object.keys(JSON.parse(p.stock)).map(k=>[k,0])));batch.push(stmt(e,'INSERT INTO products(id,name,collection,description,price,color,image,kind,stock,active,pair_image) SELECT ?,name,collection,description,price,color,image,kind,?,active,pair_image FROM products WHERE id=?',id,stock,old));if(t.has('product_extras'))batch.push(stmt(e,'UPDATE product_extras SET product_id=? WHERE product_id=?',id,old));if(t.has('product_meta'))batch.push(stmt(e,'UPDATE product_meta SET product_id=? WHERE product_id=?',id,old));batch.push(stmt(e,'DELETE FROM products WHERE id=?',old));n++}if(batch.length)await e.DB.batch(batch);return json({converted:n})}
 if(path==='admin/product'){let vals=await productData(e,d),extra=await extraData(e,d),meta=await metaData(e,d),id=d.id,write;const info=d.info&&(await tables(e)).has('product_info')?['fit','size_guide','care'].map(k=>txt(d.info[k]??'',2000,false)):null;
  if(id){check(Number.isSafeInteger(d.version),'Reload product before editing',409);write=stmt(e,'UPDATE products SET name=?,collection=?,description=?,price=?,color=?,image=?,kind=?,stock=?,active=?,pair_image=?,version=version+1 WHERE id=? AND version=?',...vals,id,d.version)}
  else{check(d.sample===undefined||typeof d.sample==='boolean');if(d.sample)check(!await first(e,'SELECT id FROM products WHERE lower(name)=lower(?)',vals[0]),'A product with this name already exists',409);id=d.sample?'demo-'+hex(12):hex();write=stmt(e,'INSERT INTO products(id,name,collection,description,price,color,image,kind,stock,active,pair_image) VALUES(?,?,?,?,?,?,?,?,?,?,?)',id,...vals)}
  if(d.studio!==undefined)check(typeof id==='string'&&!id.startsWith('demo-')&&await studioAvailable(e),'AI Studio requires migration 0009 and a real product',409);
  const preference=studioPreference(e,d,id),[r]=preference?await e.DB.batch([write,preference]):[await write.run()];
  check(r.meta.changes===1,'Product changed. Reload and try again.',409);if(info)await run(e,'INSERT INTO product_info VALUES(?,?,?,?) ON CONFLICT(product_id) DO UPDATE SET fit=excluded.fit,size_guide=excluded.size_guide,care=excluded.care',id,...info);if(extra)await run(e,'INSERT INTO product_extras(product_id,images,hotspots) VALUES(?,?,?) ON CONFLICT(product_id) DO UPDATE SET images=excluded.images,hotspots=excluded.hotspots',id,...extra);if(meta)await run(e,'INSERT INTO product_meta(product_id,credit,credit_url) VALUES(?,?,?) ON CONFLICT(product_id) DO UPDATE SET credit=excluded.credit,credit_url=excluded.credit_url',id,...meta);return json({id})}
 if(path==='admin/reorder'){check(Array.isArray(d.ids)&&d.ids.length>0&&d.ids.length<=500&&d.ids.every(id=>typeof id==='string'&&id.length<=64),'Invalid order list');check(await extrasRows(e)!==null,'Apply database migration 0004 to reorder products',409);await e.DB.batch([...new Set(d.ids)].map((id,i)=>stmt(e,'INSERT INTO product_extras(product_id,position) SELECT id,? FROM products WHERE id=? ON CONFLICT(product_id) DO UPDATE SET position=excluded.position',i+1,id)));return json({saved:true})}
 if(path==='admin/move'){check(groups.includes(d.collection)&&Array.isArray(d.ids)&&d.ids.length>0&&d.ids.length<=90&&d.ids.every(id=>typeof id==='string'&&id.length<=64),'Select 1–90 products and a collection');let r=await run(e,`UPDATE products SET collection=?,version=version+1 WHERE collection!=? AND id IN (${d.ids.map(()=>'?').join(',')})`,d.collection,d.collection,...d.ids);return json({changed:r.meta.changes})}
 if(path==='admin/delete'){await run(e,'UPDATE products SET active=0,version=version+1 WHERE id=?',txt(d.id,64));return json({deleted:true})}
 if(path==='admin/bulk-products'){
  const action=d.action;
  check(['archive-all','restore-all','remove-all','archive-selected','restore-selected','remove-selected','show-samples','hide-samples'].includes(action),'Unknown catalog action');
  if(action==='show-samples'||action==='hide-samples'){
   const active=action==='show-samples'?1:0;
   const r=await run(e,"UPDATE products SET active=?,version=version+1 WHERE id LIKE 'demo-%' AND active!=?",active,active);return json({changed:r.meta.changes});
  }
  let ids=null;
  if(action.endsWith('-all')){
   if(action!=='restore-all'){check(d.confirmation===(action==='remove-all'?'DELETE ALL':'ARCHIVE ALL'),'Type the exact confirmation');let count=(await first(e,'SELECT count(*) AS n FROM products')).n;check(d.count===count,'Catalog changed. Refresh before continuing.',409)}
  }else{
   check(Array.isArray(d.ids)&&d.ids.length>0&&d.ids.length<=90&&d.ids.every(id=>typeof id==='string'&&id.length<=64),'Select 1–90 products');ids=[...new Set(d.ids)];
  }
  const scope=ids?`id IN (${ids.map(()=>'?').join(',')})`:'1=1',args=ids||[];
  if(action.startsWith('remove-')){
   if(ids)check(d.confirmation==='DELETE','Type DELETE to confirm');
   let result=await e.DB.batch([stmt(e,`DELETE FROM products WHERE ${scope} AND NOT EXISTS (SELECT 1 FROM orders o,json_each(o.items) i WHERE json_extract(i.value,'$.id')=products.id)`,...args),stmt(e,`UPDATE products SET active=0,version=version+1 WHERE ${scope} AND active=1`,...args)]);return json({removed:result[0].meta.changes,archived:result[1].meta.changes});
  }
  const active=action.startsWith('restore-')?1:0;
  let r=await run(e,`UPDATE products SET active=?,version=version+1 WHERE active!=? AND ${scope}`,active,active,...args);return json(action==='archive-all'?{archived:r.meta.changes}:{changed:r.meta.changes});
 }
 if(path==='admin/settings'){let current=await settings(e),changes=[];for(let [k,v] of Object.entries(d)){check(Object.hasOwn(current,k),'Unknown setting');v=txt(v,5000,['brand','tagline',...groups].includes(k));if(k==='currency')check(currencies.includes(v)&& (v===current.currency||!await first(e,'SELECT id FROM orders LIMIT 1')),'Invalid currency or orders already exist');if(k==='accent')check(/^#[a-f0-9]{6}$/i.test(v),'Invalid colour');if(k==='logo'||k==='share_image')await imagePath(e,v);if(k==='checkout')check(['disabled','cod'].includes(v),'Invalid checkout mode');if(k==='shipping_fee')check(/^\d{1,8}$/.test(v),'Shipping fee must be minor currency units');changes.push(stmt(e,'UPDATE settings SET value=? WHERE key=?',v,k))}if(changes.length)await e.DB.batch(changes);return json(await settings(e))}
 if(path==='bag/validate'){const items=await pricedCart(e,cartItems(d.items));return json({items,currency:(await settings(e)).currency})}
 if(path==='checkout'){auth(s);let set=await settings(e);check(set.checkout==='cod','Ordering is not yet open',409);check(['privacy','terms','returns','shipping'].every(k=>set[k]?.trim()),'Ordering is paused until the store publishes its policies.',409);let rid=txt(d.request_id,80);check(/^[a-zA-Z0-9-]{16,80}$/.test(rid),'Invalid cart');let address=Object.fromEntries(['name','line','city','postal','phone','country'].map(k=>[k,txt(d.address?.[k],200)]));check(address.country.toLowerCase()==='india','Delivery is available within India only',400);address.country='India';if(d.address?.state!==undefined)address.state=txt(d.address.state,100);const clean=cartItems(d.items);let old=await first(e,'SELECT * FROM orders WHERE user_id=? AND request_id=?',s.user_id,rid);const repeat=r=>{let o=order(r);check(JSON.stringify(o.address)===JSON.stringify(address)&&o.items.length===clean.size&&o.items.every(i=>clean.get(JSON.stringify([i.id,i.size]))===i.qty),'Checkout reference already used',409);return json(o)};if(old)return repeat(old);await requireDelivery(e);check(knownPair(address.state,address.postal),'Choose a listed state and matching six-digit PIN code.',400);check(await deliveryRule(e,address.state,address.postal),'Delivery is unavailable for this PIN code.',409);const rows=await pricedCart(e,clean),cost=await charges(e,set,address.state,address.postal,rows.reduce((sum,row)=>sum+row.price*row.qty,0)),{shipping}=cost,off=await discountFor(e,s,d.code,rows),ready=await shippingReady(e);check(!off.error,off.error,409);const total=cost.total-off.amount;if(off.amount)rows.forEach((r,i)=>{r.off=off.off[i]});check(d.expected_total===total&&d.currency===set.currency,'Price changed. Refresh your bag before ordering.',409);let oid=hex();try{const inserted=await run(e,`INSERT INTO orders(id,user_id,items,total,currency,created,request_id,status,address,shipping${ready?',charges':''})
 SELECT ?,?,?,?,?,?,?,?,?,?${ready?',?':''} WHERE EXISTS(SELECT 1 FROM delivery_states d LEFT JOIN delivery_pins p ON p.state=d.state AND p.pin=? WHERE d.state=? AND COALESCE(p.allowed,CASE WHEN d.mode='all' AND ?=0 THEN 1 ELSE 0 END)=1)${cost.rev!==null?" AND (SELECT n FROM shipping_revision)=? AND (SELECT value FROM settings WHERE key='shipping_fee')=?":''}`,oid,s.user_id,JSON.stringify(rows),total,set.currency,now(),rid,'placed',JSON.stringify(address),shipping,...(ready?[JSON.stringify({delivery:cost.delivery,cod:cost.cod,eta:cost.eta,...(off.amount?{discount:off.amount,discount_id:off.id,code:off.code}:{})})]:[]),address.postal,address.state,Number(explicitNeeded(address.postal)),...(cost.rev!==null?[cost.rev,set.shipping_fee]:[]));check(inserted.meta.changes===1,'Delivery charges or coverage changed. Review your total.',409)}catch(err){old=await first(e,'SELECT * FROM orders WHERE user_id=? AND request_id=?',s.user_id,rid);if(old)return repeat(old);if(/discount_invalid|stock_or_price_changed|price_changed|checkout_disabled/.test(String(err)))throw new Bad('Stock or price changed. Refresh the store.',409);throw err}return json(order(await first(e,'SELECT * FROM orders WHERE id=?',oid)),201)}
 if(path==='admin/payment'){let id=txt(d.id,64);check(d.collected===true,'Invalid payment update');let r=await run(e,"UPDATE orders SET payment_status='collected' WHERE id=? AND status='delivered' AND payment_status='unpaid'",id);check(r.meta.changes===1,'Only delivered unpaid orders can be marked collected',409);return json({collected:true})}
 if(path==='cancel'||path==='admin/order'){auth(s,path==='admin/order');let oid=txt(d.id,64),o=await first(e,'SELECT * FROM orders WHERE id=?',oid),target=path==='cancel'?'cancelled':d.status;check(o&&(s.role==='admin'&&path==='admin/order'||o.user_id===s.user_id),'Order not found',404);let allowed={placed:['processing','cancelled'],processing:['shipped','cancelled'],shipped:['delivered'],delivered:[],cancelled:[]};check((path!=='cancel'||o.status==='placed')&&allowed[o.status]?.includes(target),'Invalid order transition',409);let r=await run(e,'UPDATE orders SET status=? WHERE id=? AND status=?',target,oid,o.status);check(r.meta.changes===1,'Order changed. Reload.',409);return json({status:target})}
 throw new Bad('Not found',404);
}
async function handle(req,e){try{let url=new URL(req.url),p=url.pathname;if(p.startsWith('/api/'))return await api(e,req,p.slice(5));if(p.startsWith('/studio-image/')&&['GET','HEAD'].includes(req.method)){const res=await studioPublicImage(e,p.slice(14));return req.method==='HEAD'?new Response(null,{headers:res.headers}):res}if(/^\/scene-media\/[a-f0-9]{48}$/.test(p)&&['GET','HEAD'].includes(req.method))return await sceneMedia(e,p,(await getSession(e,req))?.role==='admin',req.method);if(/^\/uploads\/[a-f0-9]{48}$/.test(p)&&['GET','HEAD'].includes(req.method)){if(!await publicUpload(e,p)&&(await getSession(e,req))?.role!=='admin')return new Response('Not found',{status:404,headers:{'Cache-Control':'private, no-store'}});let {value,metadata}=await e.MEDIA.getWithMetadata(p.slice(9),'arrayBuffer');if(value===null||!['image/jpeg','image/png','image/webp','video/mp4','video/webm'].includes(metadata?.contentType))return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});return new Response(req.method==='HEAD'?null:value,{headers:{...headers,'Content-Type':metadata.contentType,'Content-Length':String(value.byteLength),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})}if(!['GET','HEAD'].includes(req.method))return json({error:'Method not allowed'},405);if(p==='/'||p==='/admin'||p==='/admin/')url.pathname=p==='/'?'/index.html':'/admin.html';if(p==='/wardrobe'||p==='/wardrobe/')url.pathname='/wardrobe.html';if(p==='/fitting-room'||p==='/fitting-room/')url.pathname='/fitting-room.html';let res=await e.ASSETS.fetch(new Request(url,req)),h=new Headers(res.headers);for(let [k,v] of Object.entries(headers))h.set(k,v);if(url.protocol==='https:')h.set('Strict-Transport-Security','max-age=31536000');return new Response(res.body,{status:res.status,headers:h})}catch(err){if(err instanceof Bad||err instanceof SceneError||err instanceof StudioError)return json({error:err.message},err.status);console.error('Store operation failed',err?.name);return json({error:'Store service unavailable. Check deployment and database configuration.'},503)}}
export default {async fetch(req,e){const res=await handle(req,e),h=new Headers(res.headers);for(const [k,v] of Object.entries(headers))if(!h.has(k))h.set(k,v);if(new URL(req.url).protocol==='https:')h.set('Strict-Transport-Security','max-age=31536000');return new Response(res.body,{status:res.status,statusText:res.statusText,headers:h})},async scheduled(event,e,ctx){ctx.waitUntil(e.DB.batch([stmt(e,'DELETE FROM notifications WHERE created<?',now()-180*86400),stmt(e,"DELETE FROM sessions WHERE expires<? AND user_id IN(SELECT id FROM users WHERE role='customer' AND email LIKE 'guest-%@guest.invalid' AND NOT EXISTS(SELECT 1 FROM orders WHERE user_id=users.id))",now()),stmt(e,"DELETE FROM users WHERE role='customer' AND email LIKE 'guest-%@guest.invalid' AND NOT EXISTS(SELECT 1 FROM orders WHERE user_id=users.id) AND NOT EXISTS(SELECT 1 FROM sessions WHERE user_id=users.id AND expires>=?)",now())]).catch(()=>{}));ctx.waitUntil(e.DB.batch([stmt(e,'DELETE FROM sessions WHERE expires<?',now()),stmt(e,'DELETE FROM rates WHERE expires<?',now())]))}};
