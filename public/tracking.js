window.FormTracking=function(order){
 const node=(t,text,cls)=>{const n=document.createElement(t);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const box=node('div',undefined,'tracking'),cash=n=>money(n,order.currency),words=s=>s.replace(/_/g,' ');
 let c;try{c=JSON.parse(order.charges)}catch{}
 box.append(node('p',c?'Delivery '+cash(c.delivery)+', cash on delivery charge '+cash(c.cod):'Delivery charges '+cash(order.shipping)));
 const link=node('a','Order summary / printable invoice');link.href='/api/invoice?order='+encodeURIComponent(order.id);link.target='_blank';link.rel='noopener';
 const save=node('a','Download');save.href=link.href+'&download=1';box.append(link,document.createTextNode(' · '),save);
 api('tracking?order='+encodeURIComponent(order.id)).then(t=>{
  box.append(node('p','Current status: '+words(t.stage)));
  for(const key of [...new Set(t.events.map(e=>e.leg+'|'+e.ref).concat(t.shipments.map(s=>s.leg+'|'+s.ref)))]){
   const [leg,ref]=key.split('|'),mine=x=>x.leg===leg&&x.ref===ref,list=node('ol');
   box.append(node('strong',{order:'Order progress',pickup:'Return pickup',replacement:'Replacement shipment'}[leg]));
   for(const e of t.events.filter(mine))list.append(node('li',words(e.stage)+', '+new Date(e.at*1000).toLocaleString('en-IN')));
   box.append(list);
   for(const s of t.shipments.filter(mine)){const p=node('p',s.courier+' · '+s.number+' ');if(s.url){const a=node('a','Track parcel');a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';p.append(a)}box.append(p)}
  }
 }).catch(()=>box.append(node('p','Tracking is not available right now.')));
 return box;
};
const trackingStyle=document.createElement('style');trackingStyle.textContent='.tracking{overflow-wrap:anywhere}.tracking ol{border-left:2px solid currentColor;padding-left:1.4rem;margin:.4rem 0 .8rem}.tracking li{margin:.25rem 0;text-transform:capitalize}.tracking a{text-decoration:underline}';document.head.append(trackingStyle);
