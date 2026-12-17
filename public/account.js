'use strict';
// Profile, saved addresses, password flows and guest order recovery. Uses app.js dialogs and shared.js helpers.
const inputRow=(f,label,type='text',value='',attrs={})=>{const [l,i]=field(label,type,value);Object.assign(i,attrs);f.append(l);return i};
function actionForm(label,run){const f=el('form',undefined,'form'),err=el('p',undefined,'form-error'),send=el('button',label,'primary');err.setAttribute('role','alert');send.type='submit';
 f.onsubmit=async e=>{e.preventDefault();send.disabled=true;err.textContent='';try{await run()}catch(x){err.textContent=x.message}finally{send.disabled=false}};
 f.finish=()=>f.append(err,send);return f}
async function profilePage(){
 const b=open('Profile & addresses'),panel=el('div');panel.append(el('p','Loading…'));b.append(panel,btn('Back to account',()=>account(),'plain'));
 let data,states;try{[data,states]=await Promise.all([api('account'),api('delivery/states')])}catch(e){panel.replaceChildren(el('p',e.message,'no'),btn('Try again',profilePage,'outline'));return}
 if(!panel.isConnected)return;panel.replaceChildren();
 const pf=actionForm('Save profile',async()=>{await api('account/profile',{name:name.value,phone:phone.value});toast('Profile saved')});
 const name=inputRow(pf,'Full name','text',data.profile.name,{maxLength:100,autocomplete:'name'}),phone=inputRow(pf,'Phone','tel',data.profile.phone,{maxLength:20,autocomplete:'tel'});pf.finish();
 panel.append(el('p',session.email+(data.profile.verified?' · Email verified':'')),pf);
 if(!data.profile.verified&&data.mail){const vf=actionForm('Confirm email code',async()=>{await api('account/verify',{token:code.value.trim()});profilePage()});const code=inputRow(vf,'Verification code','text','',{required:true,maxLength:64});vf.finish();panel.append(btn('Create verification code (local test)',async()=>{try{await api('account/verify-send',{});toast('Written to the local test outbox. No email was sent.')}catch(e){toast(e.message)}},'outline'),vf)}
 panel.append(el('h3','Saved addresses'));
 if(!data.addresses.length)panel.append(el('p','No saved addresses yet.','empty'));
 for(const a of data.addresses){const card=el('div',undefined,'order-card');card.append(el('p',[a.name,a.line,a.city,a.state,a.postal].join(', ')),btn('Edit',()=>addressForm(states,a),'outline'),btn('Delete',async()=>{try{await api('account/address-delete',{id:a.id});profilePage()}catch(e){toast(e.message)}},'plain'));panel.append(card)}
 if(data.addresses.length<5)panel.append(btn('Add an address',()=>addressForm(states,{}),'outline'));
 const cf=actionForm('Change password',async()=>{session=await api('account/password',{current:cur.value,password:next.value});cur.value=next.value='';toast('Password changed. Other devices were signed out.')});
 const cur=inputRow(cf,'Current password','password','',{required:true,autocomplete:'current-password'}),next=inputRow(cf,'New password (12+ characters)','password','',{required:true,minLength:12,maxLength:128,autocomplete:'new-password'});cf.finish();
 panel.append(el('h3','Password'),cf);
}
function addressForm(states,a){
 const b=open(a.id?'Edit address':'Add address'),inputs={};
 const f=actionForm('Save address',async()=>{await api('account/address',{...(a.id?{id:a.id}:{}),...Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value]))});profilePage()});
 for(const [k,label] of [['name','Full name'],['line','Street address'],['city','City']])inputs[k]=inputRow(f,label,'text',a[k]||'',{required:true,maxLength:200});
 const [sl,state]=select('State / union territory',[['','Choose state'],...states.map(s=>[s,s])],a.state||'');state.required=true;inputs.state=state;f.append(sl);
 inputs.postal=inputRow(f,'PIN code','text',a.postal||'',{required:true,maxLength:6,inputMode:'numeric',pattern:'[1-9][0-9]{5}'});
 inputs.phone=inputRow(f,'Phone','tel',a.phone||'',{required:true,maxLength:20});f.finish();b.append(f,btn('Back',profilePage,'plain'));
}
function forgotPassword(){
 const b=open('Reset password');
 const ask=actionForm('Request reset code',async()=>{await api('password/forgot',{email:email.value});toast('If that account exists, a code is in the local test outbox. No email was sent.')});
 const email=inputRow(ask,'Email','email','',{required:true});ask.finish();
 const set=actionForm('Set new password',async()=>{await api('password/reset',{token:token.value.trim(),password:next.value});session=await api('session');account();toast('Password changed. Sign in with the new one.')});
 const token=inputRow(set,'Reset code','text','',{required:true,maxLength:64}),next=inputRow(set,'New password (12+ characters)','password','',{required:true,minLength:12,maxLength:128,autocomplete:'new-password'});set.finish();
 b.append(ask,el('h3','Have a code?'),set,btn('Back to sign in',()=>account(),'plain'));
}
function recoverGuestOrder(){
 const b=open('Find a guest order');
 const f=actionForm('Recover my order',async()=>{session=await api('guest/recover',{code:code.value});orders()});
 const code=inputRow(f,'Recovery code','text','',{required:true,maxLength:60,autocomplete:'off',spellcheck:false});f.finish();
 b.append(el('p','Enter the recovery code shown when the order was placed. An order number, email or phone number cannot open an order.'),f,btn('Back',()=>account(),'plain'));
}
function recoveryPanel(){
 const box=el('div',undefined,'recovery'),out=el('output');out.setAttribute('aria-live','polite');
 const get=btn('Show my recovery code',async()=>{get.disabled=true;try{out.textContent=(await api('guest/recovery-code',{})).code;get.textContent='Create a new code (replaces this one)'}catch(e){toast(e.message)}finally{get.disabled=false}},'outline');
 box.append(el('strong','Keep access to this order'),el('small','Save the code somewhere private. Anyone who has it can open your guest orders. It is shown only now and lasts 180 days.'),get,out);return box;
}
