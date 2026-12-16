'use strict';
// One product view for the Wardrobe and Fitting Room, matching the homepage:
// colour swatches, size chips, loupe zoom, sticky buy bar and store-setting notes.
// Used by the homepage, Wardrobe and Fitting Room. It replaces window.detail; bag, stock and wishlist actions are the store's own.
(()=>{
 if(typeof detail!=='function'||typeof open!=='function')return;
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches,isSample=p=>p.id.startsWith('demo-');
 const ORDER=['XXS','XS','S','M','L','XL','XXL','XXXL'],rank=s=>{const i=ORDER.indexOf(String(s).toUpperCase());return i<0?99:i};
 const label=k=>settings[k]||k;
 let current=null,listOf=null;
 function view(p,opts){
  if(opts!==undefined)listOf=opts&&opts.list||null;
  current=p;const b=open(p.name),sample=isSample(p),rows=listOf?listOf():[],at=rows.findIndex(x=>x.id===p.id);modal.classList.add('pv-open');
  b.querySelector('.kicker').textContent=label(p.collection)+(sample?' / Sample':'');
  const art=el('div',undefined,'pv-art'),img=garment(p),zoom=btn('Zoom',()=>setZoom(!art.classList.contains('zoomed')),'pv-zoom');
  art.style.setProperty('--product-color',p.color);art.append(img);galleryStrip(p,art);art.append(zoom);
  if(rows.length>1&&at>=0){const nav=el('div',undefined,'pv-nav'),pv=btn('←',()=>{view(rows[(at-1+rows.length)%rows.length]);mb.querySelector('.pv-nav button')?.focus()}),nx=btn('→',()=>{view(rows[(at+1)%rows.length]);mb.querySelector('.pv-nav button:last-child')?.focus()});pv.setAttribute('aria-label','Previous piece');nx.setAttribute('aria-label','Next piece');nav.append(pv,el('span',(at+1)+' / '+rows.length),nx);art.append(nav)}
  zoom.setAttribute('aria-pressed','false');zoom.setAttribute('aria-label','Zoom into the garment');
  // Loupe: the pointer (or a finger, once zoomed) steers the magnified area.
  function aim(e){const r=art.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*100,y=(e.clientY-r.top)/r.height*100;art.style.setProperty('--zx',x.toFixed(1)+'%');art.style.setProperty('--zy',y.toFixed(1)+'%')}
  function setZoom(on){art.classList.toggle('zoomed',on);zoom.setAttribute('aria-pressed',String(on));zoom.textContent=on?'Close zoom':'Zoom'}
  if(!reducedMotion){
   art.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||art.classList.contains('zoomed'))aim(e)});
   art.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){aim(e);setZoom(true)}});
   art.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')setZoom(false)});
   art.addEventListener('click',e=>{if(e.pointerType==='touch'&&!e.target.closest('button')){aim(e);setZoom(!art.classList.contains('zoomed'))}});
  }
  let size=Object.keys(p.stock).sort((x,y)=>rank(x)-rank(y)).find(k=>p.stock[k]>0)||'',qty=1;
  const chips=[],info=el('div',undefined,'pv-info'),sizes=el('div',undefined,'pv-sizes'),note=el('small',undefined,'pv-note'),out=el('output','1'),total=el('strong'),
   addB=btn('Add to bag',e=>add(p,size,qty,e.currentTarget),'primary'),minus=btn('−',()=>{qty--;sync()}),plus=btn('+',()=>{qty++;sync()});
  minus.setAttribute('aria-label','Decrease quantity');plus.setAttribute('aria-label','Increase quantity');sizes.setAttribute('role','group');sizes.setAttribute('aria-label','Size');
  Object.keys(p.stock).sort((x,y)=>rank(x)-rank(y)).forEach(k=>{const c=btn(k,()=>{size=k;qty=1;sync()},'size-chip');c.disabled=!p.stock[k];chips.push([k,c]);sizes.append(c)});
  const sv=btn('',()=>{toggleSave(p);view(p,undefined)},'outline');sv.textContent=saved.includes(p.id)?'Saved to wishlist ✓':'Save for later';
  function sync(){const max=Math.min(50,p.stock[size]||0);qty=max?Math.min(Math.max(1,qty),max):0;chips.forEach(([k,c])=>{c.classList.toggle('sel',k===size);c.setAttribute('aria-pressed',k===size)});out.textContent=qty;total.textContent=qty?money(p.price*qty):'';minus.disabled=qty<=1;plus.disabled=!max||qty>=max;addB.disabled=sample||!size||!qty;addB.textContent=sample?'Sample — not for sale':size?'Add to bag':'Sold out';note.textContent=sample?'This piece is part of the sample collection.':size&&p.stock[size]<=3?'Only '+p.stock[size]+' left in '+size:''}
  const variants=p.group_id?products.filter(v=>v.group_id===p.group_id):[],shades=el('div',undefined,'pv-shades');
  if(variants.length>1){shades.setAttribute('role','group');shades.setAttribute('aria-label','Colour');variants.forEach(v=>{const c=btn('',()=>{view(v);mb.querySelector('.pv-shade[aria-pressed="true"]')?.focus()},'pv-shade'),dot=el('i');dot.style.background=v.color;dot.setAttribute('aria-hidden','true');c.append(dot,v.colour_name||v.name);c.setAttribute('aria-pressed',v.id===p.id);shades.append(c)})}
  const help=el('div',undefined,'pv-help');for(const [key,name] of [['shipping','Shipping'],['returns','Returns'],['privacy','Privacy']]){const d=el('details');d.append(el('summary',name),el('p',settings[key]||'To be configured.'));if(key==='returns')d.append(el('small','Ordinary return/exchange requests: seven days from delivery. Product issues are reviewed separately.'));help.append(d)}
  const stepper=el('div',undefined,'pv-qty');stepper.append(minus,out,plus);const bar=el('div',undefined,'pv-buy');bar.append(total,addB);
  info.append(el('p',money(p.price),'pv-price'),el('p',p.description,'pv-desc'),...(variants.length>1?[el('span','Colour','flabel'),shades]:[]),el('span','Size','flabel'),sizes,el('span','Quantity','flabel'),stepper,note,bar,sv,...(sample?[]:[deliveryChecker()]),help);sync();
  const w=el('div',undefined,'pv');w.append(art,info);b.append(w);
 }
 document.addEventListener('keydown',e=>{const t=e.target;if(!modal.open||!current||!mb.querySelector('.pv')||t.closest?.('input,select,textarea')||!listOf)return;const rows=listOf(),i=rows.findIndex(x=>x.id===current.id);if(i<0||rows.length<2)return;if(e.key==='ArrowRight'){e.preventDefault();view(rows[(i+1)%rows.length])}if(e.key==='ArrowLeft'){e.preventDefault();view(rows[(i-1+rows.length)%rows.length])}});
 modal.addEventListener('close',()=>{modal.classList.remove('pv-open');listOf=null});
 window.detail=p=>view(p,null);
 window.FormFourProductView={show:(p,opts)=>view(p,opts)};
})();
