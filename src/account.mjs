// Customer profile, saved addresses, recovery and local-test email flows, plus discount administration.
import {randomBytes} from 'node:crypto';
import {knownPair} from './delivery.mjs';
import {normalizeCode} from './discounts.mjs';
export const GUEST=/^guest-[a-f0-9]{16}@guest\.invalid$/;
const ALPHABET='ABCDEFGHJKMNPQRSTVWXYZ0123456789'; // 32 symbols, no I/L/O/U
const recoveryCode=()=>Array.from(randomBytes(32),b=>ALPHABET[b&31]).join('').match(/.{4}/g).join('-');
const cleanCode=v=>String(v??'').toUpperCase().replace(/[^A-Z0-9]/g,'');
export const ACCOUNT_PATHS=['account/profile','account/address','account/address-delete','account/password','account/verify-send','account/verify','password/forgot','password/reset','guest/recovery-code','guest/recover','admin/discount','admin/restock'];
// The only mail provider is an in-memory test outbox. Nothing is ever sent.
const mailer=e=>e.MAIL_TEST_MODE==='1'&&Array.isArray(e.MAIL_OUTBOX)?m=>e.MAIL_OUTBOX.push(m):null;
export async function accountRead(c,path){
 const {e,s,check,first,all,tables,json}=c,ready=(await tables(e)).has('profiles');
 if(path==='admin/discounts'){check(s?.role==='admin','Administrator access required',403);if(!ready)return json({ready:false,rows:[]});return json({ready:true,rows:await all(e,'SELECT d.*,(SELECT count(*) FROM discount_redemptions r WHERE r.discount_id=d.id AND r.released=0) AS used FROM discounts d ORDER BY d.created DESC LIMIT 200'),restocked:(await all(e,'SELECT return_id FROM restocks')).map(r=>r.return_id)})}
 check(s?.user_id&&s.role==='customer','Sign in first',401);
 check(ready,'Account features require a database update.',409);
 const p=await first(e,'SELECT name,phone,verified FROM profiles WHERE user_id=?',s.user_id);
 const addresses=(await all(e,'SELECT id,data FROM addresses WHERE user_id=? ORDER BY created,id',s.user_id)).map(r=>({id:r.id,...JSON.parse(r.data)}));
 return json({profile:{name:p?.name||'',phone:p?.phone||'',verified:Boolean(p?.verified)},addresses,mail:Boolean(mailer(e))},200,{'Cache-Control':'private, no-store'});
}
export async function accountWrite(c,path,d){
 const {e,req,s,check,txt,emailOf,passwordOf,pw,eq,hex,hash,now,first,run,stmt,rate,json,tables,newSession,only}=c;
 check((await tables(e)).has('profiles'),'This feature requires a database update.',409);
 const customer=()=>{check(s?.user_id&&s.role==='customer','Sign in first',401);check(!GUEST.test(s.email),'Create an account first.',409)};
 const issue=async(user,kind,ttl)=>{const t=hex(32);await e.DB.batch([stmt(e,'DELETE FROM auth_tokens WHERE (user_id=? AND kind=?) OR expires<?',user,kind,now()),stmt(e,'INSERT INTO auth_tokens VALUES(?,?,?,?)',hash(t),user,kind,now()+ttl)]);return t};
 const redeem=async(token,kind)=>{const row=await first(e,'DELETE FROM auth_tokens WHERE hash=? AND kind=? AND expires>? RETURNING user_id',hash(txt(token,64)),kind,now());check(row,'That code is invalid or has expired.',400);return row.user_id};
 if(path==='admin/restock'){only(d,['id']);try{await run(e,'INSERT INTO restocks VALUES(?,?)',txt(d.id,48),now())}catch(err){if(/UNIQUE|PRIMARY/i.test(String(err)))check(false,'This return was already restocked.',409);if(/restock_not_allowed/.test(String(err)))check(false,'Only received items can be restocked.',409);throw err}return json({restocked:true})}
 if(path==='admin/discount'){
  if(d.action==='toggle'){only(d,['action','id','active']);const r=await run(e,'UPDATE discounts SET active=? WHERE id=?',d.active===true?1:0,txt(d.id,48));check(r.meta.changes===1,'Discount not found',404);return json({saved:true})}
  only(d,['code','kind','value','min_subtotal','product_ids','expires','max_uses','per_user']);
  const code=normalizeCode(d.code),int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  check(/^[A-Z0-9-]{4,24}$/.test(code),'Use 4–24 letters, numbers or hyphens.');
  check(['fixed','percent'].includes(d.kind)&&int(d.value,1,d.kind==='percent'?90:100000000),'Percentages must be 1–90; fixed amounts must be above zero.');
  const min=d.min_subtotal??0,ids=d.product_ids??[],expires=d.expires??null,uses=d.max_uses??null,per=d.per_user??1;
  check(int(min,0,100000000)&&(uses===null||int(uses,1,1000000))&&int(per,1,100),'Check the minimum value and usage limits.');
  check(expires===null||int(expires,now(),4102444800),'Choose an expiry in the future.');
  check(Array.isArray(ids)&&ids.length<=90&&ids.every(i=>typeof i==='string'&&i.length<=64),'Select up to 90 products.');
  try{await run(e,'INSERT INTO discounts(id,code,kind,value,min_subtotal,product_ids,expires,max_uses,per_user,created) VALUES(?,?,?,?,?,?,?,?,?,?)',hex(),code,d.kind,d.value,min,JSON.stringify(ids),expires,uses,per,now())}catch{check(false,'That code already exists.',409)}
  return json({saved:true},201);
 }
 if(path==='guest/recovery-code'){
  check(s?.user_id&&GUEST.test(s.email??''),'Recovery codes are for guest orders only.',409);
  check(await first(e,'SELECT id FROM orders WHERE user_id=? LIMIT 1',s.user_id),'Place an order first.',409);
  const code=recoveryCode();
  await run(e,'INSERT INTO guest_recovery VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET hash=excluded.hash,expires=excluded.expires',s.user_id,hash(cleanCode(code)),now()+180*86400);
  return json({code},200,{'Cache-Control':'private, no-store'});
 }
 if(path==='guest/recover'){
  only(d,['code']);check(!s?.user_id,'Sign out before recovering a guest order.',409);
  await rate(e,req,'guest-recover',8,600);
  const u=await first(e,"SELECT u.id,u.email,u.role FROM guest_recovery g JOIN users u ON u.id=g.user_id WHERE g.hash=? AND g.expires>? AND u.role='customer'",hash(cleanCode(txt(d.code,60))),now());
  check(u&&GUEST.test(u.email),'That recovery code is not valid.',404);
  return newSession(e,req,u,s);
 }
 if(path==='password/forgot'){
  only(d,['email']);const send=mailer(e);check(send,'Email recovery is not configured for this store.',409);
  await rate(e,req,'password-forgot',5,3600);
  const u=await first(e,"SELECT id,email FROM users WHERE email=? AND role='customer'",emailOf(d.email));
  if(u&&!GUEST.test(u.email))send({to:u.email,kind:'reset',token:await issue(u.id,'reset',1800)});
  return json({sent:true});
 }
 if(path==='password/reset'){
  only(d,['token','password']);await rate(e,req,'password-reset',10,3600);
  const p=passwordOf(d.password),user=await redeem(d.token,'reset'),salt=hex(16);
  await e.DB.batch([stmt(e,"UPDATE users SET salt=?,pw=? WHERE id=? AND role='customer'",salt,await pw(p,salt),user),stmt(e,'DELETE FROM sessions WHERE user_id=?',user)]);
  return json({reset:true});
 }
 customer();
 if(path==='account/profile'){only(d,['name','phone']);const name=txt(d.name??'',100,false),phone=txt(d.phone??'',20,false);check(!phone||/^[+0-9 ()-]{7,20}$/.test(phone),'Enter a valid phone number');await run(e,'INSERT INTO profiles(user_id,name,phone) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET name=excluded.name,phone=excluded.phone',s.user_id,name,phone);return json({saved:true})}
 if(path==='account/address'){
  only(d,['id','name','line','city','state','postal','phone']);
  const a=Object.fromEntries(['name','line','city','state','postal','phone'].map(k=>[k,txt(d[k],200)]));
  check(knownPair(a.state,a.postal),'Choose a listed state and matching six-digit PIN code.');
  if(d.id){const r=await run(e,'UPDATE addresses SET data=? WHERE id=? AND user_id=?',JSON.stringify(a),txt(d.id,48),s.user_id);check(r.meta.changes===1,'Address not found',404)}
  else{const r=await run(e,'INSERT INTO addresses SELECT ?,?,?,? WHERE (SELECT count(*) FROM addresses WHERE user_id=?)<5',hex(),s.user_id,JSON.stringify(a),now(),s.user_id);check(r.meta.changes===1,'You can save up to five addresses.',409)}
  return json({saved:true});
 }
 if(path==='account/address-delete'){only(d,['id']);const r=await run(e,'DELETE FROM addresses WHERE id=? AND user_id=?',txt(d.id,48),s.user_id);check(r.meta.changes===1,'Address not found',404);return json({deleted:true})}
 if(path==='account/password'){
  only(d,['current','password']);await rate(e,req,'password-change',8,600,s.user_id);
  const u=await first(e,'SELECT * FROM users WHERE id=?',s.user_id),next=passwordOf(d.password);
  check(eq(await pw(passwordOf(d.current),u.salt),u.pw),'Current password is incorrect',401);
  const salt=hex(16);
  await e.DB.batch([stmt(e,'UPDATE users SET salt=?,pw=? WHERE id=?',salt,await pw(next,salt),u.id),stmt(e,'DELETE FROM sessions WHERE user_id=?',u.id),stmt(e,'DELETE FROM auth_tokens WHERE user_id=?',u.id)]);
  return newSession(e,req,u,null);
 }
 if(path==='account/verify-send'){const send=mailer(e);check(send,'Email verification is not configured for this store.',409);await rate(e,req,'verify-send',5,3600,s.user_id);send({to:s.email,kind:'verify',token:await issue(s.user_id,'verify',86400)});return json({sent:true})}
 only(d,['token']);await rate(e,req,'verify',20,3600,s.user_id);
 const owner=await first(e,"SELECT user_id FROM auth_tokens WHERE hash=? AND kind='verify'",hash(txt(d.token,64)));check(owner?.user_id===s.user_id,'That code is invalid or has expired.',400);
 await redeem(d.token,'verify');await run(e,'INSERT INTO profiles(user_id,verified) VALUES(?,1) ON CONFLICT(user_id) DO UPDATE SET verified=1',s.user_id);
 return json({verified:true});
}
