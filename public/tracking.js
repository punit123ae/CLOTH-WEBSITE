// Visual order / return / replacement timeline shared by the storefront and the admin drawer. DOM APIs only.
window.FormTracking=function(order){
 const node=(t,text,cls)=>{const n=document.createElement(t);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const box=node('section',undefined,'tracking'),cash=n=>money(n,order.currency),words=s=>s.replace(/_/g,' ');
 const stamp=t=>new Date(t*1000).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
 const LEGS={
  order:{title:'Order progress',steps:[['placed','Placed'],['confirmed','Confirmed'],['packed','Packed'],['shipped','Shipped'],['out_for_delivery','Out for delivery'],['delivered','Delivered']]},
  pickup:{title:'Return pickup',steps:[['approved','Approved'],['scheduled','Pickup scheduled'],['picked_up','Picked up'],['delivered','Back at the store']]},
  replacement:{title:'Replacement shipment',steps:[['packed','Packed'],['shipped','Shipped'],['out_for_delivery','Out for delivery'],['delivered','Delivered']]}};
 let c;try{c=JSON.parse(order.charges)}catch{}
 const head=node('div',undefined,'trk-head'),state=node('p',undefined,'trk-state');state.setAttribute('role','status');state.textContent='Loading tracking…';
 head.append(state);
 const links=node('p',undefined,'trk-links'),view=node('a','Order summary / printable invoice');view.href='/api/invoice?order='+encodeURIComponent(order.id);view.target='_blank';view.rel='noopener';
 const save=node('a','Download summary');save.href=view.href+'&download=1';links.append(view,save);
 const fees=node('p',c?'Delivery '+cash(c.delivery)+' · Cash on delivery charge '+cash(c.cod):'Delivery charges '+cash(order.shipping),'trk-fees');
 box.append(head,fees,links);
 function timeline(leg,events,terminal){
  const def=LEGS[leg],ol=node('ol',undefined,'trk-steps');ol.setAttribute('aria-label',def.title);
  const done=new Map(events.map(e=>[e.stage,e.at])),last=events.at(-1)?.stage;
  let steps=def.steps.slice();
  if(leg==='order'&&terminal==='cancelled'){const at=[...done.keys()];steps=steps.filter(([k])=>done.has(k));steps.push(['cancelled','Cancelled'])}
  if(leg==='order'&&terminal==='returned')steps.push(['returned','Returned']);
  const lastIndex=steps.reduce((n,[k],i)=>done.has(k)?i:n,-1);
  steps.forEach(([key,label],i)=>{
   const reached=done.has(key)||(leg==='order'&&i<=lastIndex),isCurrent=i===lastIndex,li=node('li',undefined,'trk-step'+(reached?' is-done':'')+(isCurrent?' is-current':'')+(key==='cancelled'?' is-stop':''));
   if(isCurrent)li.setAttribute('aria-current','step');
   li.append(node('span',undefined,'trk-dot'),node('strong',label),node('small',done.has(key)?stamp(done.get(key)):reached?'Completed':'Pending'));
   const sr=node('span',reached?(isCurrent?', current step':', completed'):', not reached yet','sr-only');li.append(sr);ol.append(li);
  });
  return ol;
 }
 api('tracking?order='+encodeURIComponent(order.id)).then(t=>{
  state.textContent='Current status: '+words(t.stage);state.dataset.stage=t.stage;
  const terminal=['cancelled','returned'].includes(t.stage)?t.stage:'';
  const keys=[...new Set(['order|'].concat(t.events.map(e=>e.leg+'|'+e.ref),t.shipments.map(s=>s.leg+'|'+s.ref)))];
  for(const key of keys){
   const [leg,ref]=key.split('|'),mine=x=>x.leg===leg&&x.ref===ref;let evs=t.events.filter(mine);
   if(leg==='pickup'&&!evs.some(e=>e.stage==='approved')){const q=t.requests.find(r=>r.id===ref);if(q)evs=[{stage:'approved',at:0},...evs]}
   const part=node('div',undefined,'trk-leg');part.append(node('h4',LEGS[leg].title),timeline(leg,evs,leg==='order'?terminal:''));
   for(const s of t.shipments.filter(mine)){const p=node('p',undefined,'trk-courier');p.append(node('span',s.courier+' · '+s.number));if(s.url){const a=node('a','Track parcel');a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';p.append(a)}part.append(p)}
   box.insertBefore(part,fees);
  }
 }).catch(()=>{state.textContent='Tracking is not available right now. Try again in a moment.';state.classList.add('is-error')});
 return box;
};
