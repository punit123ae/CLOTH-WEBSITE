'use strict';
// Discount codes. Loaded after admin.js; every rule is enforced again on the server.
function discountsPage(){
 const panel=card('Discount codes',el('p','One code per order. Codes reduce item prices only; delivery and COD charges are unchanged. Cancelling an order releases its use.','muted')),body=el('div');panel.append(body);root.append(panel);
 const f=el('form',undefined,'form'),[cl,code]=field('Code','text'),[kl,kind]=select('Type',[['percent','Percentage off'],['fixed','Fixed amount off']],'percent'),[vl,value]=field('Value (% or '+settings.currency+')','number'),[ml,min]=field('Minimum order ('+settings.currency+')','number','0'),[el_,expiry]=field('Expires (optional)','date'),[ul,uses]=field('Total uses (blank = unlimited)','number'),[pl,per]=field('Uses per customer','number','1'),[sl,products]=select('Selected products (none = all)',state.products.filter(p=>!sample(p)).map(p=>[p.id,p.name]),''),send=el('button','Create code','btn solid'),err=el('p',undefined,'form-error');
 code.required=value.required=true;code.maxLength=24;value.min=1;value.step='0.01';min.min=0;min.step='0.01';uses.min=per.min=1;products.multiple=true;products.selectedIndex=-1;products.size=5;err.setAttribute('role','alert');send.type='submit';
 f.append(cl,kl,vl,ml,el_,ul,pl,sl,send,err);
 f.onsubmit=async e=>{e.preventDefault();send.disabled=true;err.textContent='';try{await api('admin/discount',{code:code.value,kind:kind.value,value:kind.value==='percent'?Number(value.value):Math.round(value.value*100),min_subtotal:Math.round(Number(min.value||0)*100),product_ids:[...products.selectedOptions].map(o=>o.value),expires:expiry.value?Math.floor(new Date(expiry.value+'T23:59:59+05:30')/1000):null,max_uses:uses.value?Number(uses.value):null,per_user:Number(per.value||1)});toast('Discount created');go('discounts')}catch(x){err.textContent=x.message;send.disabled=false}};
 root.append(card('New code',f));
 api('admin/discounts').then(d=>{if(!panel.isConnected)return;if(!d.ready)return body.replaceChildren(el('p','Apply database migration 0018 to use discounts.','notice'));
  body.replaceChildren(table(['Code','Offer','Limits','Used',''],d.rows.map(r=>[r.code,(r.kind==='percent'?r.value+'%':money(r.value))+(JSON.parse(r.product_ids).length?' · selected products':''),[r.min_subtotal?'Min '+money(r.min_subtotal):'',r.expires?'Ends '+new Date(r.expires*1000).toLocaleDateString('en-IN'):'',r.per_user+' per customer'].filter(Boolean).join(' · '),r.used+(r.max_uses?' / '+r.max_uses:''),btn(r.active?'Turn off':'Turn on',async()=>{try{await api('admin/discount',{action:'toggle',id:r.id,active:!r.active});go('discounts')}catch(x){toast(x.message)}},'btn')]),'No discount codes yet.'))}).catch(x=>body.replaceChildren(el('p',x.message,'notice')));
}
function restockControl(r){
 const box_=el('div'),note=el('p','Restock only items that are fit to sell again.','muted'),b=btn('Return items to stock',async()=>{b.disabled=true;try{await api('admin/restock',{id:r.id});toast('Stock updated');await load();b.textContent='Restocked'}catch(x){toast(x.message);b.disabled=false}},'btn');
 box_.append(note,b);api('admin/discounts').then(d=>{if(d.restocked?.includes(r.id)){b.disabled=true;b.textContent='Restocked'}}).catch(()=>{});return box_;
}
PAGES.discounts=discountsPage;
