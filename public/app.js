'use strict';
let products=[],bag=[],saved=[],filter='all',look=0,studioActive=0,checkoutKey=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches, modal=$('#modal'), mb=$('#modalBody');
function open(title){const again=modal.open,head=el('h2',title);head.id='modalTitle';head.tabIndex=-1;mb.replaceChildren(el('p',(settings.brand||'FORM / FOUR')+' / STORE','kicker'),head);modal.classList.remove('ff-commerce','ff-checkout','pv-open');modal.setAttribute?.('aria-labelledby','modalTitle');if(!again)modal.showModal();else if(!modal.contains(document.activeElement))head.focus?.({preventScroll:true});return mb}
$('#close').onclick=()=>modal.close();modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
const byId=id=>products.find(p=>p.id===id), group=k=>products.filter(p=>p.collection===k), stock=p=>Object.values(p.stock).reduce((a,b)=>a+b,0);
function persist(){try{localStorage.setItem('ff2-bag',JSON.stringify(bag));localStorage.setItem('ff2-saved',JSON.stringify(saved))}catch{}$('#bagCount').textContent=bag.reduce((n,r)=>n+r.qty,0);$('#savedCount').textContent=saved.length;if(document.body.classList.contains('retail-store')){$('#bag').setAttribute('aria-label','Shopping bag, '+$('#bagCount').textContent+' pieces');$('#wishlist').setAttribute('aria-label','Saved pieces, '+saved.length)}}
function cleanBag(){bag=bag.filter(r=>r&&byId(r.id)&&!r.id.startsWith('demo-')&&typeof r.size==='string'&&Number.isInteger(r.qty)&&r.qty>0&&r.qty<=50&&byId(r.id).stock[r.size]!==undefined);saved=saved.filter(id=>byId(id));persist()}
function toggleSave(p){saved=saved.includes(p.id)?saved.filter(x=>x!==p.id):[...saved,p.id];persist();if($('#shop'))renderGrid();toast(saved.includes(p.id)?'Saved to your wishlist':'Removed from wishlist')}
let bagWrites=Promise.resolve();
function addItems(items,{trigger}={}){
 const prices=new Map(items.map(({id})=>[id,byId(id)?.price]));
 const write=async()=>{
  if(trigger)trigger.disabled=true;
  try{
   if(!await sessionReady)throw Error('The store session is unavailable. Reload this page.');
   const next=bag.map(row=>({...row}));
   const previous=new Map(bag.map(row=>[JSON.stringify([row.id,row.size]),row.qty]));
   const changed=new Map();
   for(const {id,size,qty} of items){
    const p=byId(id);
    if(!p||p.id.startsWith('demo-'))throw Error('This piece is unavailable to order.');
    if(!Number.isSafeInteger(qty)||qty<1||!Object.hasOwn(p.stock,size))throw Error('Choose an available size.');
    let row=next.find(r=>r.id===id&&r.size===size);
    if(row)row.qty+=qty;
    else {row={id,size,qty};next.push(row)}
    changed.set(JSON.stringify([id,size]),row);
   }
   if(!changed.size||next.reduce((sum,row)=>sum+row.qty,0)>50)throw Error('The bag holds up to 50 pieces.');
   const quote=await api('bag/validate',{items:[...changed.values()]});
   if(quote.items.some(({id,price})=>price!==prices.get(id))){
    await loadStore();
    throw Error('A price changed. Review the current price before adding.');
   }
   // Merge against the latest bag in case its unrelated lines changed during validation.
   const quantities=new Map(bag.map(row=>[JSON.stringify([row.id,row.size]),row.qty]));
   if([...changed.keys()].some(key=>quantities.get(key)!==previous.get(key)))throw Error('The bag changed. Try adding again.');
   const latest=bag.filter(row=>!changed.has(JSON.stringify([row.id,row.size])));
   latest.push(...changed.values());
   if(latest.reduce((sum,row)=>sum+row.qty,0)>50)throw Error('The bag holds up to 50 pieces.');
   bag=latest;checkoutKey=null;persist();
   if(!reduced)$('#bag').animate([{transform:'scale(1)'},{transform:'scale(1.12)'},{transform:'scale(1)'}],{duration:350});
   if(!reduced&&items.length===1)window.flyToBag?.(byId(items[0].id));
   if(trigger&&modal.open&&modal.contains(trigger))modal.close();
   toast(items.length>1?'Look added to bag':'Added to bag');
   return true;
  }catch(error){toast(error.message);return false}
  finally{if(trigger)trigger.disabled=false}
 };
 const result=bagWrites.then(write);
 bagWrites=result;
 return result;
}
function add(p,size,qty,trigger){return addItems([{id:p.id,size,qty}],{trigger})}
function card(p){let c=el('article',undefined,'product-card'),visual=btn('',()=>detail(p),'product-art');visual.style.setProperty('--product-color',p.color);visual.append(garment(p));let sv=btn(saved.includes(p.id)?'♥':'♡',()=>toggleSave(p),'save');sv.setAttribute('aria-label','Save '+p.name);c.append(visual,sv);let row=el('div',undefined,'product-meta');let a=btn(p.name,()=>detail(p),'text-btn');row.append(a,el('strong',money(p.price)));const sizes=Object.entries(p.stock),left=sizes.filter(x=>x[1]>0).map(x=>x[0]),avail=el('small',left.length?'Sizes: '+left.join(' · ')+(stock(p)<=3?' · Low stock':''):'Sold out','card-sizes');c.append(row,avail,el('small',(settings[p.collection]||p.collection)+(p.id.startsWith('demo-')?' · Sample':stock(p)?' · '+stock(p)+' available':' · Sold out')));return c}
function detail(p){let b=open(p.name),a=el('div',undefined,'detail-art');a.style.setProperty('--product-color',p.color);a.append(garment(p));galleryStrip(p,a);let [ls,s]=select('Size',Object.entries(p.stock).map(([k,v])=>[k,k+' — '+v+' available']),Object.keys(p.stock).find(k=>p.stock[k]>0)||Object.keys(p.stock)[0]);[...s.options].forEach(o=>o.disabled=!p.stock[o.value]);let [lq,q]=field('Quantity','number','1');q.min=1;q.max=50;b.append(a,el('h3',money(p.price)),el('p',p.description),...[['Fit',p.fit],['Size guide',p.size_guide],['Care',p.care]].filter(x=>x[1]).map(([k,v])=>{const d=el('details');d.append(el('summary',k),el('p',v));return d}),ls,lq,btn(stock(p)?'Add to bag':'Sold out',e=>add(p,s.value,Number(q.value),e.currentTarget),'primary'),btn(saved.includes(p.id)?'Remove from wishlist':'Save for later',()=>{toggleSave(p);detail(p)},'outline'));const variants=p.group_id?products.filter(v=>v.group_id===p.group_id):[];
 if(variants.length>1){
  const [label,colors]=select('Colour',variants.map(v=>[v.id,v.colour_name||v.name]),p.id);
  colors.onchange=()=>{detail(byId(colors.value));mb.querySelector('select')?.focus()};
  b.insertBefore(label,ls);
 }
 b.querySelector('.primary').disabled=!stock(p)||p.id.startsWith('demo-');if(p.id.startsWith('demo-')){b.querySelector('.primary').textContent='Sample — not for sale';b.append(el('small','This piece is part of the sample collection.'))}}
window.FormFourStore={addItems,openProduct(id){let p=byId(id);if(p)detail(p);return Boolean(p)},selectCollection(key){if(!$('#shop')){location.href='/#shop';return}filter=['all','seasonal','lookbook','studio','rail'].includes(key)?key:'all';renderFilters();renderGrid();$('#shop').scrollIntoView({behavior:reduced?'instant':'smooth',block:'start'})}};
function renderGrid(){let q=$('#shopSearch').value.trim().toLowerCase(),rows=products.filter(p=>(filter==='all'||p.collection===filter)&&(p.name+' '+p.description+' '+p.kind+' '+(settings[p.collection]||p.collection)).toLowerCase().includes(q)&&(!$('#sizeFilter').value||p.stock[$('#sizeFilter').value]>0)),sort=$('#sort').value;if($('#stockOnly').checked)rows=rows.filter(p=>stock(p)>0&&!p.id.startsWith('demo-'));if(sort==='low')rows.sort((a,b)=>a.price-b.price);if(sort==='high')rows.sort((a,b)=>b.price-a.price);if(sort==='name')rows.sort((a,b)=>a.name.localeCompare(b.name));$('#grid').replaceChildren(...rows.map(card));if(!rows.length)$('#grid').append(el('p','No products found.','empty'))}
function renderSizes(){const s=$('#sizeFilter'),v=s.value,sizes=[...new Set(products.flatMap(p=>Object.keys(p.stock)))];s.replaceChildren(new Option('All sizes',''),...sizes.map(k=>new Option('Size '+k,k)));s.value=sizes.includes(v)?v:'';s.onchange=renderGrid}
function renderFilters(){renderSizes();let f=$('#filterButtons');f.replaceChildren();for(let k of ['all','seasonal','lookbook','studio','rail']){let b=btn(k==='all'?'All':settings[k],()=>{filter=k;renderFilters();renderGrid()},'chip'+(filter===k?' active':''));f.append(b)}}
if($('#shop')){$('#shopSearch').oninput=renderGrid;$('#sort').onchange=renderGrid;$('#stockOnly').onchange=renderGrid;$('#search').onclick=()=>{$('#shop').scrollIntoView({behavior:reduced?'instant':'smooth'});$('#shopSearch').focus()}}
$('#wishlist').onclick=()=>{let b=open('Your wishlist');if(!saved.length)b.append(el('p','No saved pieces yet.'));for(let id of saved){let p=byId(id);if(p)b.append(btn(p.name+' · '+money(p.price),()=>detail(p),'list-button'))}};
function deliveryChecker(){
 const f=el('form',undefined,'form'),[label,pin]=field('Check delivery PIN code','text'),go=el('button','Check delivery','outline'),result=el('p',undefined,'avail');
 pin.maxLength=6;pin.inputMode='numeric';pin.pattern='[1-9][0-9]{5}';pin.required=true;go.type='submit';result.setAttribute('role','status');
 f.append(label,go,result);
 f.onsubmit=async e=>{e.preventDefault();go.disabled=true;result.className='avail';result.textContent='Checking…';try{
  const data=await api('delivery/check?pin='+encodeURIComponent(pin.value.trim()));
  if(!data.known){result.className='avail no';result.textContent='✕ PIN not found in the directory. Contact the store to confirm delivery.'}
  else{result.className='avail '+(data.results.some(r=>r.available)?'ok':'no');result.textContent=data.results.map(r=>(r.available?'✓ ':'✕ ')+r.state+': '+(r.available?'Delivery available':'Not available')).join(' · ')+(data.ambiguous?' · Verify the correct state.':'')}
 }catch(err){result.className='avail no';result.textContent=err.message}finally{go.disabled=false}};
 return f;
}
function showBag(){
 const b=open('Your bag');modal.classList.add('ff-commerce');
 if(!bag.length){b.append(el('p','Your bag is empty.','ff-cart-empty'),btn('Continue shopping',()=>{modal.close();if($('#shop'))$('#shop').scrollIntoView({behavior:reduced?'instant':'smooth'});else location.href='/#shop'},'primary'));return}
 let total=0;
 const layout=el('div',undefined,'ff-cart-layout'),items=el('div',undefined,'ff-cart-items'),bill=el('aside',undefined,'ff-bill');
 items.append(el('p',bag.reduce((n,r)=>n+r.qty,0)+' pieces','ff-item-count'));
 for(let r of bag){
  let p=byId(r.id);if(!p)continue;
  total+=p.price*r.qty;
  const row=el('div',undefined,'bag-row'),img=garment(p),info=el('div',undefined,'ff-cart-info'),controls=el('div',undefined,'qty'),end=el('div',undefined,'ff-cart-end');
  const minus=btn('−',()=>{if(r.qty>1)r.qty--;else bag=bag.filter(x=>x!==r);checkoutKey=null;persist();showBag()});
  const plus=btn('+',()=>{if(r.qty<p.stock[r.size]&&bag.reduce((a,x)=>a+x.qty,0)<50){r.qty++;checkoutKey=null;persist();showBag()}else toast('Stock or bag limit reached')});
  minus.setAttribute('aria-label','Decrease quantity of '+p.name);plus.setAttribute('aria-label','Increase quantity of '+p.name);
  controls.append(minus,el('span',r.qty),plus);
  info.append(el('strong',p.name),el('small','Size '+r.size+' · '+money(p.price)+' each'),controls);
  end.append(el('strong',money(p.price*r.qty)),btn('Remove',()=>{bag=bag.filter(x=>x!==r);checkoutKey=null;persist();showBag()},'plain'));
  row.append(img,info,end);items.append(row);
 }
 const dl=el('dl',undefined,'ledger'),line=el('div'),delivery=el('div');
 line.append(el('dt','Subtotal'),el('dd',money(total)));delivery.append(el('dt','Delivery & COD fees'),el('dd','At checkout'));dl.append(line,delivery);
 bill.append(el('h3','Order summary'),dl,el('p',settings.checkout==='cod'?'Cash on delivery. Final charges are shown before you place your order.':'Ordering is currently closed.'));
 const check=el('details',undefined,'ff-delivery-check');check.append(el('summary','Check delivery'),deliveryChecker());bill.append(check);
 bill.append(btn('Checkout →',()=>settings.checkout!=='cod'?toast('Ordering is currently closed.'):session.email?checkout():checkoutChoice(),'primary'));
 layout.append(items,bill);b.append(layout);
}
$('#bag').onclick=showBag;
async function checkout(){let b=open('Delivery & payment'),f=el('form',undefined,'form ff-checkout-layout'),inputs={};modal.classList.add('ff-commerce','ff-checkout');if(!publishedPolicies(['privacy','terms','returns','shipping'])){b.append(el('p','Ordering is paused until the store publishes its policies.'),...['privacy','terms','returns','shipping'].map(k=>policyDetails(k,k[0].toUpperCase()+k.slice(1))));return}const fields=el('section',undefined,'ff-checkout-fields'),addressFields=el('div',undefined,'ff-address-grid'),bill=el('aside',undefined,'ff-bill'),policies=el('div',undefined,'ff-checkout-policies');
 fields.append(el('h3','Delivery address'),el('p','Your delivery details are used to arrange and fulfil this order.'),addressFields);
 policies.append(policyDetails('privacy','Privacy policy'),policyDetails('terms','Terms and conditions'),policyDetails('returns','Returns'),policyDetails('shipping','Shipping'));
 bill.append(el('h3','Order summary'));
 const mini=el('div',undefined,'ff-checkout-items');
 for(const r of bag){const p=byId(r.id);if(!p)continue;const row=el('div',undefined,'ff-checkout-item'),info=el('div');info.append(el('strong',p.name),el('small','Size '+r.size+' · Qty '+r.qty));row.append(garment(p),info,el('strong',money(p.price*r.qty)));mini.append(row)}
 bill.append(mini);const payment=el('div',undefined,'ff-payment-method');payment.append(el('strong','Cash on delivery'),el('small','Pay when your parcel arrives.'));bill.append(payment);
 f.append(fields,bill);for(let [key,name,val] of [['name','Full name',''],['line','Street address',''],['city','City',''],['postal','Postal code',''],['phone','Phone',''],['country','Country','India']]){let [l,i]=field(name,'text',val);i.required=true;i.maxLength=200;if(key==='country')i.readOnly=true;if(key==='postal'){i.inputMode='numeric';i.pattern='[1-9][0-9]{5}';i.maxLength=6;}inputs[key]=i;addressFields.append(l)}fields.append(policies);f.onsubmit=e=>e.preventDefault();b.append(f);const submit=el('button','Place order — cash on delivery','primary');submit.type='submit';submit.disabled=true;const [codeLabel,code]=field('Discount code (optional)','text');code.maxLength=24;code.autocomplete='off';let cost=null,refresh;try{const states=await api('delivery/states');if(!modal.open||!f.isConnected)return;const [stateLabel,state]=select('State / union territory',[['','Choose state'],...states.map(s=>[s,s])],'');state.required=true;inputs.state=state;addressFields.insertBefore(stateLabel,inputs.postal.parentNode);
const availability=el('p',undefined,'avail');availability.setAttribute('role','status');
const verify=btn('Check delivery',async()=>{if(!state.value||!inputs.postal.checkValidity()){availability.className='avail no';availability.textContent='Choose your state and enter a six-digit PIN.';return}verify.disabled=true;const pin=inputs.postal.value,selected=state.value;try{const result=await api('delivery/check?pin='+encodeURIComponent(pin));if(pin!==inputs.postal.value||selected!==state.value)return;{const ok=result.results.some(r=>r.state===selected&&r.available);availability.className='avail '+(ok?'ok':'no');availability.replaceChildren(el('span',ok?'✓':'✕','avail-mark'),el('span',ok?'Delivery available for this address.':'Delivery unavailable for this state and PIN.'))}}catch(err){availability.textContent=err.message}finally{verify.disabled=false}},'outline');
const codeMsg=el('p',undefined,'form-error');codeMsg.setAttribute('role','status');const summary=el('div');summary.setAttribute('role','status');let turn=0;
const subtotal=()=>bag.reduce((n,r)=>n+byId(r.id).price*r.qty,0);
refresh=async()=>{const t=++turn;cost=null;submit.disabled=true;availability.textContent='';availability.className='avail';const estimate=el('dl',undefined,'ledger'),row=el('div');row.append(el('dt','Subtotal'),el('dd',money(subtotal())));estimate.append(row);summary.replaceChildren(estimate,el('p','Enter your state and PIN code to see all charges.','ledger-empty'));if(!state.value||!/^[1-9][0-9]{5}$/.test(inputs.postal.value))return;summary.setAttribute('aria-busy','true');try{const q=await api('checkout/quote',{items:bag,state:state.value,pin:inputs.postal.value,code:code.value.trim()});if(t!==turn)return;cost=q;codeMsg.textContent=q.codeError||'';
const eta=q.eta?(q.eta.min===q.eta.max?q.eta.max:q.eta.min+'–'+q.eta.max)+' days':'';
availability.className='avail ok';availability.replaceChildren(el('span','✓','avail-mark'),el('span','Delivery available to '+inputs.postal.value+(eta?' · usually '+eta:'')));
const dl=el('dl',undefined,'ledger'),row=(k,v,c)=>{const d=el('div',undefined,c||'');d.append(el('dt',k),el('dd',v));dl.append(d)};
row('Items',money(q.subtotal));if(q.discount)row('Discount ('+code.value.trim().toUpperCase()+')','−'+money(q.discount));row('Delivery',q.delivery?money(q.delivery):'Free');row('Cash on delivery charge',money(q.cod));if(eta)row('Estimated delivery','in '+eta);row('Total to pay on delivery',money(q.total),'ledger-total');
summary.replaceChildren(dl);submit.disabled=false}catch(err){if(t===turn){cost=null;availability.className='avail no';availability.replaceChildren(el('span','✕','avail-mark'),el('span',err.message));summary.replaceChildren()}}finally{if(t===turn)summary.removeAttribute('aria-busy')}};
state.onchange=inputs.postal.oninput=refresh;fields.insertBefore(verify,policies);fields.insertBefore(availability,policies);const discount=el('div',undefined,'ff-discount-row');discount.append(codeLabel,btn('Apply',refresh,'outline'));bill.append(discount,codeMsg,summary);code.oninput=()=>{++turn;cost=null;submit.disabled=true;summary.removeAttribute('aria-busy');codeMsg.textContent='';summary.replaceChildren(el('p','Apply your discount code to refresh the total.','ledger-empty'))};code.onchange=refresh;refresh();
}catch(err){if(f.isConnected)fields.append(el('p',err.message));return}bill.append(submit);f.onsubmit=async e=>{e.preventDefault();if(!cost)return;submit.disabled=true;try{checkoutKey??=crypto.randomUUID();let o=await api('checkout',{items:bag,request_id:checkoutKey,expected_total:cost.total,...(cost.discount?{code:code.value.trim()}:{}),currency:settings.currency,address:Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value]))});bag=[];checkoutKey=null;persist();await loadStore();let x=open('Order placed');x.append(el('p','Order reference: '+o.id),el('h3',money(o.total,o.currency)),el('p','Payment due on delivery.'),btn('View orders',orders,'primary'),...(session.guest?[recoveryPanel(),el('small','Guest order: note the reference above. Create an account to keep it after this session.'),btn('Create an account to keep this order',claimGuest,'outline')]:[]))}catch(err){toast(err.message);refresh()}}}
function checkoutChoice(){const b=open('How would you like to check out?');b.append(el('p','You can order without an account. We only ask for delivery details.'),btn('Continue as guest',async()=>{try{session=await api('guest/start',{});checkout()}catch(e){toast(e.message)}},'primary'),btn('Sign in',()=>account(false,true),'outline'),btn('Create an account',()=>account(true,true),'outline'),el('small','Guest orders stay available in this browser while your session lasts. Create an account afterwards to keep them.'))}
function claimGuest(){const b=open('Create an account'),f=loginForm(true,async()=>{await loadStore();toast('Account created. Your orders were kept.');orders()},'guest/claim');b.append(el('p','Add an email and password to keep the orders from this guest session.'),f)}
async function notifications(){const b=open('Notifications');b.append(el('p','Loading…'));try{const r=await api('notifications');b.replaceChildren(...[...b.children].slice(0,2));if(!r.rows.length){b.append(el('p','Nothing yet. Order, shipment, return and exchange updates will appear here.','empty'));return}const list=el('ul',undefined,'notes');for(const n of r.rows){const li=el('li',undefined,'note'+(n.read?'':' unread')),t=el('strong',n.title),d=el('small',n.body),w=el('time',new Date(n.created*1000).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}));if(!n.read)t.append(el('span',' New','sr-only'));li.append(t,d,w);list.append(li)}b.append(list,btn('Mark all as read',async()=>{try{await api('notifications/read',{all:true});unreadBadge(0);notifications()}catch(e){toast(e.message)}},'outline'),btn('View orders',orders,'plain'));unreadBadge(r.unread)}catch(e){b.append(el('p','Notifications could not be loaded. '+e.message,'no'))}}
function unreadBadge(n){const a=document.querySelector('#account');if(!a)return;a.dataset.unread=n>0?String(n):'';a.setAttribute('aria-label',n>0?'Account, '+n+' unread notifications':'Account')}
async function pollNotifications(){if(!session?.email||session.role!=='customer'||document.hidden)return;try{unreadBadge((await api('notifications')).unread)}catch{}}
setInterval(pollNotifications,60000);setTimeout(pollNotifications,2500);
function account(register=false,returnToBag=false){let b=open(session.email?'Your account':register?'Create an account':'Sign in');if(session.email){b.append(el('p',session.email),btn('Order history',orders,'primary'));if(session.role==='customer'&&!session.guest)b.append(btn('Profile & addresses',profilePage,'outline'));if(session.role==='customer')b.append(btn('Notifications',notifications,'outline'));if(session.guest)b.append(el('small','You are checking out as a guest. Create an account to keep these orders after this session.'),btn('Create an account to keep orders',claimGuest,'outline'));if(session.role==='admin'){let a=el('a','Open admin dashboard ↗','outline link');a.href='/admin';b.append(a)}b.append(btn(session.role==='customer'?'Privacy & your data':'Browser storage',privacyControls,'outline'),btn('Sign out',async()=>{try{session=await api('logout',{});account()}catch(e){toast(e.message)}},'outline'));return}b.append(btn('Recover a guest order',recoverGuestOrder,'plain'),btn('Forgot password?',forgotPassword,'plain'));if(!register)b.append(el('small','Your email and password are used to sign you in.'),policyDetails('privacy','Privacy policy'));b.append(loginForm(register,()=>returnToBag?showBag():account()),btn(register?'Already registered? Sign in':'Create an account',()=>account(!register,returnToBag),'plain'),btn('Browser storage',privacyControls,'plain'))}
const privacyLabels={access:'Access / copy of data',correction:'Correction',erasure:'Erasure',grievance:'Privacy complaint'};
function privacyControls(){
 const b=open('Privacy & your data'),panel=el('section');
 const clear=btn('Clear this device’s bag and wishlist',async()=>{
  clear.disabled=true;
  try{
   await bagWrites;bag=[];saved=[];checkoutKey=null;persist();
   let removed=true;try{localStorage.removeItem('ff2-bag');localStorage.removeItem('ff2-saved')}catch{removed=false}
   if($('#shop'))renderGrid();toast(removed?'Bag and wishlist cleared on this device.':'Bag and wishlist cleared in this session; browser storage could not be cleared.');
  }finally{clear.disabled=false}
 },'outline');
 panel.append(el('h3','Browser storage'),el('p','The bag and wishlist are stored on this device. Clearing them does not delete orders or your account.'),clear);
 if(session.role==='customer'){
  const [label,password]=field('Confirm your password','password');password.autocomplete='current-password';password.required=true;password.maxLength=128;
  const form=el('form',undefined,'form'),download=el('button','Download my account data','primary');download.type='submit';
  form.append(label,download,el('small','Downloads your stored profile, orders, shipment tracking, return and privacy requests as a JSON file. Keep this file private; browser storage and infrastructure records are not included.'));
  form.onsubmit=async e=>{e.preventDefault();download.disabled=true;try{
   const result=await api('privacy/export',{password:password.value});
   if(!panel.isConnected||!modal.open)return;
   const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'})),a=el('a');a.href=url;a.download='form-four-account-data.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(err){toast(err.message)}finally{password.value='';download.disabled=false}};
  const requestForm=el('form',undefined,'form'),[kindLabel,kind]=select('Request type',Object.entries(privacyLabels),'access'),noteLabel=el('label','Short description (optional)'),note=el('textarea'),[passLabel,pass]=field('Confirm your password','password');
  note.maxLength=500;note.rows=3;noteLabel.append(note);pass.autocomplete='current-password';pass.required=true;pass.maxLength=128;
  const send=el('button','Submit request','primary');send.type='submit';
  requestForm.append(kindLabel,noteLabel,el('small','Do not include payment details, identity documents or passwords in the description.'),passLabel,send);
  const list=el('div'),scope=el('small','Requests go to the store owner for review. An erasure request does not immediately delete records or cancel orders. You can withdraw a pending request.');
  async function refreshRequests(){
   try{
    const rows=await api('privacy/requests');if(!panel.isConnected)return;
    list.replaceChildren();
    if(!rows.length)list.append(el('p','No requests yet.'));
    for(const r of rows){
     const article=el('article',undefined,'order-card');
     article.append(el('h3',privacyLabels[r.kind]||r.kind),el('p',r.status+' · '+new Date(r.created*1000).toLocaleDateString()),el('p',r.note));
     if(r.response)article.append(el('p','Store response: '+r.response));
     if(r.status==='pending')article.append(btn('Withdraw request',async e=>{
      e.currentTarget.disabled=true;try{await api('privacy/withdraw',{id:r.id});await refreshRequests()}catch(err){toast(err.message);await refreshRequests()}
     },'outline'));
     list.append(article);
    }
   }catch(err){list.replaceChildren(el('p',err.message))}
  }
  requestForm.onsubmit=async e=>{e.preventDefault();send.disabled=true;try{
   await api('privacy/request',{kind:kind.value,note:note.value,password:pass.value});note.value='';await refreshRequests();toast('Request submitted for owner review.');
  }catch(err){toast(err.message)}finally{pass.value='';send.disabled=false}};
  panel.append(el('h3','Your account data'),form,el('h3','Privacy requests'),scope,requestForm,list);
  b.append(panel,btn('Back to account',()=>account(),'plain'));refreshRequests();return;
 }
 panel.append(el('p','Sign in to a customer account to download account data or submit requests.'));
 const contact=[settings.support_email,settings.support_phone,settings.contact].filter(Boolean).join(' · ');
 panel.append(el('p',contact?'If you cannot sign in, contact the store: '+contact:'If you cannot sign in, store support details have not been configured yet.'));
 b.append(panel,btn('Back to account',()=>account(),'plain'));
}
$('#account').onclick=()=>account();
const RETURN_LABELS={fit:'Fit / size',changed_mind:'Changed mind',defective:'Defective item',wrong_item:'Wrong item',late_delivery:'Late delivery',other:'Other issue'};
function returnForm(order,line,index,remaining,delivered){
 const b=open('Return or exchange'),f=el('form',undefined,'form'),[kl,kind]=select('Request type',[['return','Return for refund'],['exchange','Exchange']],'return'),[ql,qty]=field('Quantity','number','1'),[rl,reason]=select('Reason',Object.entries(RETURN_LABELS),'fit'),[sl,size]=field('Requested replacement size','text'),nl=el('label','Short description (optional)'),note=el('textarea'),send=el('button','Submit request','primary');
 qty.min=1;qty.max=remaining;qty.required=true;note.maxLength=500;note.rows=3;nl.append(note);size.maxLength=12;send.type='submit';
 function update(){sl.hidden=kind.value!=='exchange';size.required=kind.value==='exchange'}kind.onchange=update;update();
 const closes=delivered?delivered+7*86400:0,inWindow=closes&&closes*1000>Date.now(),win=el('p',!delivered?'Delivery date not recorded yet. The store will review this request.':inWindow?'Within the seven-day window. Closes '+new Date(closes*1000).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})+'.':'The seven-day window ended on '+new Date(closes*1000).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})+'. You can still ask; the store reviews it as an exception.',inWindow?'window ok':'window late'),err=el('p',undefined,'form-error');err.setAttribute('role','alert');f.append(el('p',line.name+' · '+line.size),win,el('small','Requests are reviewed by the store. The ordinary return/exchange window is seven days from delivery; product problems may need separate review.'),kl,ql,rl,sl,nl,el('small','Never enter real bank information in this description.'),err,send);
 f.onsubmit=async e=>{e.preventDefault();send.disabled=true;try{await api('return/request',{orderId:order.id,lineIndex:index,qty:Number(qty.value),kind:kind.value,reason:reason.value,note:note.value,replacementSize:kind.value==='exchange'?size.value:''});toast('Request submitted');orders()}catch(e2){err.textContent=e2.message}finally{send.disabled=false}};
 b.append(f,btn('Back to orders',orders,'plain'));
}
function demoBankForm(r){
 const b=open('Test bank refund details'),f=el('form',undefined,'form'),[nl,name]=field('Test account holder','text'),[al,account]=field('Test account number','text'),[il,ifsc]=field('Test IFSC','text'),send=el('button','Save test details','primary');
 const example={name:'FORM FOUR TEST',account:'000000000000',ifsc:'TEST0000000'};
 name.value=example.name;account.value=example.account;ifsc.value=example.ifsc;for(const i of [name,account,ifsc])i.readOnly=true;send.type='submit';
 f.append(el('p','Simulation only. These are fictional, fixed details. No money will be transferred and real bank details are not accepted.'),nl,al,il,send);
 f.onsubmit=async e=>{e.preventDefault();send.disabled=true;try{await api('return/demo-bank',{id:r.id,...example});toast('Test bank details recorded');orders()}catch(err){toast(err.message)}finally{send.disabled=false}};
 b.append(f,btn('Back to orders',orders,'plain'));
}
async function orders(){
 const b=open('Order history'),panel=el('div');panel.setAttribute('aria-busy','true');panel.append(el('p','Loading your orders…'));b.append(panel);
 try{
  const rows=await api('orders');
  let history={rows:[],deliveries:[],testMode:false},ready=false;
  if(session.role==='customer')try{history=await api('returns');ready=true}catch(err){panel.append(el('p',err.message))}
  if(!panel.isConnected)return;panel.replaceChildren();panel.removeAttribute('aria-busy');
  if(!rows.length)panel.append(el('p','No orders yet. When you place one, its progress, tracking and returns appear here.','empty'));
  for(const r of rows){
   const x=el('article',undefined,'order-card');x.append(el('small',r.id+' · '+new Date(r.created*1000).toLocaleDateString()),el('h3',money(r.total,r.currency)),el('span',r.status.replaceAll('_',' '),'badge badge-'+r.status));
   const delivered=history.deliveries.find(d=>d.order_id===r.id)?.delivered_at;
   if(delivered)x.append(el('small','Delivered '+new Date(delivered*1000).toLocaleDateString()+' · ordinary request window: '+new Date((delivered+7*86400)*1000).toLocaleDateString()));
   x.append(FormTracking(r));
   r.items.forEach((item,index)=>{
    x.append(el('p',item.name+' · '+item.size+' × '+item.qty));
    if(r.status!=='delivered'||!ready)return;
    const requests=history.rows.filter(q=>q.order_id===r.id&&q.line_index===index);
    for(const q of requests){
     const card=el('div',undefined,'order-card');card.append(el('p',(q.kind==='return'?'Return':'Exchange')+' × '+q.qty),el('span',q.status.replaceAll('_',' '),'badge badge-'+q.status),el('small','Item value '+money(q.item_value,r.currency)));
     if(q.response)card.append(el('p','Store response: '+q.response));
     if(q.status==='pending')card.append(btn('Withdraw request',async()=>{try{await api('return/withdraw',{id:q.id});orders()}catch(err){toast(err.message)}},'outline'));
     if(q.kind==='return'&&['approved','received'].includes(q.status)&&history.testMode&&!q.demo_bank)card.append(btn('Enter test bank details',()=>demoBankForm(q),'outline'));
     if(q.demo_bank)card.append(el('small','Test details recorded. No real transfer.'));
     x.append(card);
    }
    const remaining=item.qty-requests.filter(q=>!['rejected','withdrawn'].includes(q.status)).reduce((n,q)=>n+q.qty,0);
    if(remaining>0)x.append(btn('Request return / exchange',()=>returnForm(r,item,index,remaining,delivered),'outline'));
   });
   if(r.status==='placed')x.append(btn('Cancel order',async()=>{try{await api('cancel',{id:r.id});await loadStore();orders()}catch(e){toast(e.message)}},'outline'));
   panel.append(x);
  }
 }catch(e){panel.replaceChildren(el('p',e.message,'no'),btn('Try again',orders,'outline'));panel.removeAttribute('aria-busy')}
}

function hero(){let a=$('#textilePieces');if(!a)return;a.replaceChildren();let list=[...group('rail').slice(0,1),...group('studio').slice(0,1),...group('seasonal').slice(0,1)];if(!list.length){a.append(el('div','The next collection is coming soon.','hero-empty'));return}list.forEach((p,i)=>{let b=btn('',()=>detail(p),'hero-card');b.style.setProperty('--i',i);b.style.setProperty('--product-color',p.color);b.append(el('small','PIECE / 0'+(i+1)),garment(p),el('span',p.name));a.append(b)})}
function showLook(){let list=group('lookbook'),p=list[look%Math.max(1,list.length)],a=$('#lookImage'),c=$('#lookCaption');a.replaceChildren();c.replaceChildren();if(!p){$('#lookNumber').textContent='00';c.append(el('p','Add lookbook products in admin.'));return}$('#lookNumber').textContent=String(look+1).padStart(2,'0');const photo=garment(p);photo.loading='lazy';a.append(photo);a.style.setProperty('--product-color',p.color);c.append(el('p','LOOK / '+(look+1)+' OF '+list.length,'kicker'),el('h3',p.name),el('p',p.description),btn('Inspect piece ↗',()=>detail(p),'primary'));if(!reduced)a.animate([{transform:'perspective(1000px) rotateY(65deg) translateX(70px)',opacity:0},{transform:'perspective(1000px) rotateY(0) translateX(0)',opacity:1}],{duration:650,easing:'cubic-bezier(.2,.7,.1,1)'})}
function moveLook(dir){let n=group('lookbook').length;if(n){look=(look+dir+n)%n;showLook()}}if($('#lookStage')){$('#prevLook').onclick=()=>moveLook(-1);$('#nextLook').onclick=()=>moveLook(1);document.addEventListener('keydown',e=>{if(modal.open||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;let r=$('#lookStage').getBoundingClientRect();if(r.top<innerHeight/2&&r.bottom>innerHeight/2){if(e.key==='ArrowLeft')moveLook(-1);if(e.key==='ArrowRight')moveLook(1)}});let sx;$('#lookStage').addEventListener('pointerdown',e=>sx=e.clientX);$('#lookStage').addEventListener('pointerup',e=>{if(Math.abs(e.clientX-sx)>60)moveLook(e.clientX<sx?1:-1)})}
function studio(){let a=$('#studioGrid');a.replaceChildren();let list=group('studio');if(!list.length)a.append(el('p','Add studio products in admin.'));list.forEach((p,i)=>{let b=btn('',()=>{studioActive=i;$$('.studio-wrap').forEach((w,j)=>{w.classList.toggle('expanded',j===i);let b=w.querySelector('.studio-tile');b.classList.toggle('expanded',j===i);b.setAttribute('aria-expanded',String(j===i))})},'studio-tile'+(studioActive===i?' expanded':''));b.style.setProperty('--product-color',p.color);b.setAttribute('aria-expanded',studioActive===i);const photo=garment(p);photo.loading='lazy';b.append(el('span','0'+(i+1)),photo,el('h3',p.name),el('small',money(p.price)));let wrap=el('div',undefined,'studio-wrap'+(studioActive===i?' expanded':''));wrap.append(b,btn('Shop piece ↗',()=>detail(p),'studio-shop'));a.append(wrap)})}
function tilt(node,max=9){if(!node||reduced)return;node.addEventListener('pointermove',e=>{let r=node.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;node.style.setProperty('--rx',(-y*max)+'deg');node.style.setProperty('--ry',(x*max)+'deg')});node.addEventListener('pointerleave',()=>{node.style.setProperty('--rx','0deg');node.style.setProperty('--ry','0deg')})}tilt($('#heroArt'),16);
$('#legalLinks')?.addEventListener('click',e=>{let k=e.target.dataset.page;if(k){let b=open(({faq:'Frequently asked questions',shipping:'Shipping',returns:'Returns',privacy:'Privacy policy',terms:'Terms and conditions',payment:'Payments'})[k]);b.append(el('p',settings[k]||'To be configured.','legal-text'));if(k==='shipping')b.append(deliveryChecker())}});
function copy(){const set=(n,v)=>{if(n&&v)n.textContent=v};$$('.ticker span').forEach(n=>set(n,settings.ticker&&settings.ticker+' · '));if(settings.hero_kicker&&$('.hero-copy .kicker'))$('.hero-copy .kicker').replaceChildren(el('span',undefined,'dot'),' '+settings.hero_kicker);if(settings.hero_cta)$('.hero-copy .primary').replaceChildren(settings.hero_cta+' ',el('span','↗'));set($('#footerTitle'),settings.closing_title);set($('#storeNotice'),settings.footer_note)}
// Fictional, client-side visual studies; never stored as real stock.
const formFourTestProducts=[
  {
    "id": "demo-test-signature-tee",
    "name": "Signature Oversized Tee",
    "colour_name": "Black",
    "color": "#272727",
    "kind": "shirt",
    "collection": "rail",
    "price": 99900,
    "description": "Black signature oversized tee. Fictional FORM FOUR test product with generated imagery. Display only; not for sale.",
    "stock": {
      "S": 0,
      "M": 0,
      "L": 0,
      "XL": 0
    },
    "image": "/scene-test/shirt-1.webp",
    "pair_image": "/scene-test/shirt-1.webp",
    "worn": "/scene-test/model-1.webp",
    "images": [],
    "hotspots": [],
    "group_id": "",
    "active": 1,
    "demo": true
  },
  {
    "id": "demo-test-essential-tee",
    "name": "Essential Cotton Tee",
    "colour_name": "Ivory",
    "color": "#e6e0d3",
    "kind": "shirt",
    "collection": "rail",
    "price": 89900,
    "description": "Ivory essential cotton tee. Fictional FORM FOUR test product with generated imagery. Display only; not for sale.",
    "stock": {
      "S": 0,
      "M": 0,
      "L": 0,
      "XL": 0
    },
    "image": "/scene-test/shirt-2.webp",
    "pair_image": "/scene-test/shirt-2.webp",
    "worn": "/scene-test/model-2.webp",
    "images": [],
    "hotspots": [],
    "group_id": "",
    "active": 1,
    "demo": true
  },
  {
    "id": "demo-test-urban-hoodie",
    "name": "Urban Hoodie",
    "colour_name": "Charcoal",
    "color": "#434340",
    "kind": "hood",
    "collection": "studio",
    "price": 189900,
    "description": "Charcoal urban hoodie. Fictional FORM FOUR test product with generated imagery. Display only; not for sale.",
    "stock": {
      "S": 0,
      "M": 0,
      "L": 0,
      "XL": 0
    },
    "image": "/scene-test/shirt-3.webp",
    "pair_image": "/scene-test/shirt-3.webp",
    "worn": "/scene-test/model-3.webp",
    "images": [],
    "hotspots": [],
    "group_id": "",
    "active": 1,
    "demo": true
  },
  {
    "id": "demo-test-studio-overshirt",
    "name": "Studio Overshirt",
    "colour_name": "Olive",
    "color": "#575b43",
    "kind": "coat",
    "collection": "rail",
    "price": 149900,
    "description": "Olive studio overshirt. Fictional FORM FOUR test product with generated imagery. Display only; not for sale.",
    "stock": {
      "S": 0,
      "M": 0,
      "L": 0,
      "XL": 0
    },
    "image": "/scene-test/shirt-4.webp",
    "pair_image": "/scene-test/shirt-4.webp",
    "worn": "/scene-test/model-4.webp",
    "images": [],
    "hotspots": [],
    "group_id": "",
    "active": 1,
    "demo": true
  },
  {
    "id": "demo-test-classic-polo",
    "name": "Classic Polo",
    "colour_name": "Burgundy",
    "color": "#672e3b",
    "kind": "shirt",
    "collection": "lookbook",
    "price": 129900,
    "description": "Burgundy classic polo. Fictional FORM FOUR test product with generated imagery. Display only; not for sale.",
    "stock": {
      "S": 0,
      "M": 0,
      "L": 0,
      "XL": 0
    },
    "image": "/scene-test/shirt-5.webp",
    "pair_image": "/scene-test/shirt-5.webp",
    "worn": "/scene-test/model-5.webp",
    "images": [],
    "hotspots": [],
    "group_id": "",
    "active": 1,
    "demo": true
  },
  {
    "id": "demo-test-relaxed-cargo",
    "name": "Relaxed Cargo",
    "colour_name": "Sand",
    "color": "#c3b298",
    "kind": "trouser",
    "collection": "seasonal",
    "price": 169900,
    "description": "Sand relaxed cargo. Fictional FORM FOUR test product with generated imagery. Display only; not for sale.",
    "stock": {
      "S": 0,
      "M": 0,
      "L": 0,
      "XL": 0
    },
    "image": "/scene-test/trouser-1.webp",
    "pair_image": "/scene-test/trouser-1.webp",
    "worn": "/scene-test/model-1.webp",
    "images": [],
    "hotspots": [],
    "group_id": "",
    "active": 1,
    "demo": true
  },
  {
    "id": "demo-test-wide-leg-denim",
    "name": "Wide Leg Denim",
    "colour_name": "Washed Blue",
    "color": "#526777",
    "kind": "trouser",
    "collection": "lookbook",
    "price": 199900,
    "description": "Washed Blue wide leg denim. Fictional FORM FOUR test product with generated imagery. Display only; not for sale.",
    "stock": {
      "S": 0,
      "M": 0,
      "L": 0,
      "XL": 0
    },
    "image": "/scene-test/trouser-2.webp",
    "pair_image": "/scene-test/trouser-2.webp",
    "worn": "/scene-test/model-2.webp",
    "images": [],
    "hotspots": [],
    "group_id": "",
    "active": 1,
    "demo": true
  },
  {
    "id": "demo-test-studio-sneakers",
    "name": "Studio Sneakers",
    "colour_name": "White",
    "color": "#eeede6",
    "kind": "footwear",
    "collection": "seasonal",
    "price": 249900,
    "description": "White studio sneakers. Fictional FORM FOUR test product with generated imagery. Display only; not for sale.",
    "stock": {
      "UK 6": 0,
      "UK 7": 0,
      "UK 8": 0,
      "UK 9": 0
    },
    "image": "/scene-test/shoe-1.webp",
    "pair_image": "/scene-test/shoe-1.webp",
    "worn": "/scene-test/model-1.webp",
    "images": [],
    "hotspots": [],
    "group_id": "",
    "active": 1,
    "demo": true
  }
];
function publicCatalogue(rows){const commercial=rows.filter(p=>!p.id.startsWith('demo-'));const showTest=rows.some(p=>p.id.startsWith('demo-'))||commercial.length===0;return showTest?[...commercial,...formFourTestProducts.map(p=>({...p,stock:{...p.stock}}))]:commercial;}
async function loadStore(){
 const out=await api('store');
 settings=out.settings;products=publicCatalogue(out.products);brand();cleanBag();
 if($('#shop')){
  look=look%Math.max(1,group('lookbook').length);
  studioActive=studioActive%Math.max(1,group('studio').length);
  $('#tagline').textContent=settings.tagline;$('#intro').textContent=settings.intro;
  $('#footerContact').textContent=[settings.contact||'Independent clothing studio.',settings.support_email,settings.support_phone,settings.support_hours].filter(Boolean).join(' · ');
  copy();$$('[data-collection]').forEach(n=>n.textContent=settings[n.dataset.collection]);
  renderFilters();renderGrid();hero();showLook();studio();
  window.FormFourCampaign?.update({settings,products,campaign:out.campaign});
 }
 const sceneData={settings,products,scenes:out.scenes};
 window.FormFourHangingRoom?.update(sceneData);
 window.FormFourWardrobe?.update(sceneData);
 window.FormFourFitting?.update(sceneData);
 document.title=settings.brand+' — '+(document.body.dataset.sceneTitle||'Clothing in motion');
}
const sessionReady=api('session').then(value=>{session=value;return true},()=>false);
(async()=>{
 try{
  try{const a=JSON.parse(localStorage.getItem('ff2-bag')||'[]'),b=JSON.parse(localStorage.getItem('ff2-saved')||'[]');if(Array.isArray(a))bag=a;if(Array.isArray(b))saved=b}catch{}
  await loadStore();
 }catch(error){toast(error.message)}
})();
