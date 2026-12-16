'use strict';
// Admin v8: working-day layer over admin.js. Everything here reads real store data
// (orders, products, AI Studio records) and calls the same functions and endpoints;
// no new backend contract, no placeholder figures.
(()=>{
 if(typeof PAGES==='undefined'||typeof go!=='function')return;
 const main=$('#adminContent'),title=$('#adminTitle');
 main.tabIndex=-1;title.tabIndex=-1;
 const skip=el('a','Skip to content','skip-link');skip.href='#adminContent';skip.onclick=e=>{e.preventDefault();main.focus()};document.body.prepend(skip);
 main.setAttribute('aria-labelledby','adminTitle');

 /* Page changes move focus to the page heading; loading and failures are announced. */
 const baseGo=window.go;
 window.go=k=>{baseGo(k);requestAnimationFrame(()=>title.focus({preventScroll:true}))};
 const baseEnter=window.enter;
 window.enter=async()=>{
  main.setAttribute('aria-busy','true');
  try{await baseEnter()}
  catch(e){
   const retry=btn('Try again',()=>window.enter(),'btn solid'),msg=el('p',(e&&e.message)||'The store could not be reached.');msg.setAttribute('role','alert');
   main.replaceChildren(card('Could not load the admin',msg,el('p','Your data has not changed. Check the connection and try again.','muted'),retry));retry.focus();
  }finally{main.removeAttribute('aria-busy')}
 };

 /* Mobile tab bar: the four most used pages plus the full menu. */
 const tabs=el('nav',undefined,'admin-tabs');tabs.setAttribute('aria-label','Quick pages');
 const quick=[['dashboard','Home'],['orders','Orders'],['products','Products'],['aiStudio','Studio']];
 for(const [k,label] of quick){const b=btn('',()=>go(k),'');b.dataset.page=k;b.append(icon(k),el('span',label));const n=k==='orders'?el('em'):null;if(n)b.append(n);tabs.append(b)}
 const more=btn('',()=>{document.body.classList.add('menu-open')},'');more.append(el('b','☰'),el('span','Menu'));more.setAttribute('aria-label','Open full menu');tabs.append(more);document.body.append(tabs);
 function syncTabs(){tabs.hidden=document.body.classList.contains('signed-out');for(const b of tabs.querySelectorAll('[data-page]')){const on=b.dataset.page===page;b.classList.toggle('active',on);on?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');if(b.dataset.page==='orders'){const n=state.orders.filter(o=>o.status==='placed').length,e=b.querySelector('em');e.textContent=n||'';e.hidden=!n}}}
 const baseRender=window.render;
 window.render=()=>{baseRender();syncTabs()};
 new MutationObserver(syncTabs).observe(document.body,{attributes:true,attributeFilter:['class']});

 /* Dashboard: what needs attention today, from live data only. */
 function attention(){
  const rows=[],placed=state.orders.filter(o=>o.status==='placed').length,unpaid=state.orders.filter(o=>o.status==='delivered'&&o.payment_status==='unpaid').length,
   real=state.products.filter(p=>p.active&&!sample(p)),low=real.filter(isLow).length,noPhoto=real.filter(p=>!p.image).length;
  const item=(count,text,action,fn)=>rows.push([count,text,action,fn]);
  if(placed)item(placed,placed===1?'order is waiting to be processed':'orders are waiting to be processed','Open orders',()=>{orderFilter.status='placed';orderFilter.payment='all';go('orders')});
  if(unpaid)item(unpaid,unpaid===1?'delivered order has no cash recorded':'delivered orders have no cash recorded','Record payment',()=>{orderFilter.status='delivered';orderFilter.payment='unpaid';go('orders')});
  if(low)item(low,low===1?'live product is running low':'live products are running low','Restock',()=>{stockFilter='low';go('inventory')});
  if(noPhoto)item(noPhoto,noPhoto===1?'live product has no photograph':'live products have no photograph','Add photos',()=>go('products'));
  const list=el('ul',undefined,'attention-list'),section=card('Needs your attention');
  section.classList.add('attention');section.append(list);
  const draw=()=>{list.replaceChildren();for(const [count,text,action,fn] of rows){const li=el('li'),b=btn(action,fn,'btn');li.append(el('strong',String(count)),el('span',text),b);list.append(li)}if(!rows.length)list.append(el('li','Nothing needs attention right now.','calm'))};
  draw();
  if(Array.isArray(state.studio)){
   api('admin/ai-studio/list').then(d=>{
    if(!section.isConnected)return;
    const review=d.products.filter(r=>r.status==='review').length,failed=d.products.filter(r=>r.status==='failed').length;
    if(review)item(review,review===1?'AI Studio result is ready for approval':'AI Studio results are ready for approval','Review',()=>go('aiStudio'));
    if(failed)item(failed,failed===1?'AI Studio job failed':'AI Studio jobs failed','Retry',()=>go('aiStudio'));
    if(review||failed)draw();
   }).catch(()=>{});
  }
  return section;
 }
 const baseDashboard=PAGES.dashboard;
 PAGES.dashboard=()=>{baseDashboard();root.querySelector('.admin-readiness')?.after(attention())};

 /* Orders: status filter with live counts. */
 const baseOrders=PAGES.orders;
 PAGES.orders=()=>{
  baseOrders();
  const bar=el('div',undefined,'status-chips');bar.setAttribute('role','group');bar.setAttribute('aria-label','Filter by status');
  for(const status of ['all',...Object.keys(FLOW)]){
   const n=status==='all'?state.orders.length:state.orders.filter(o=>o.status===status).length;
   const b=btn('',()=>{orderFilter.status=status;render()},'chip');b.append(status==='all'?'All':status[0].toUpperCase()+status.slice(1),el('sup',String(n)));b.setAttribute('aria-pressed',String(orderFilter.status===status));bar.append(b);
  }
  root.prepend(bar);
 };
 const baseOrderDrawer=window.orderDrawer;
 window.orderDrawer=o=>{
  baseOrderDrawer(o);
  const head=eb.querySelector('.drawer-head');if(!head)return;
  if(o.status==='cancelled'){head.after(el('p','This order was cancelled and its stock returned.','notice'));return}
  const steps=['placed','processing','shipped','delivered'],at=steps.indexOf(o.status),list=el('ol',undefined,'order-steps');list.setAttribute('aria-label','Order progress');
  steps.forEach((s,i)=>{const li=el('li',s,i<at?'done':i===at?'now':'');if(i===at)li.setAttribute('aria-current','step');list.append(li)});
  head.after(list);
 };

 /* Product editor: a live storefront preview that follows the draft. */
 const baseProductDrawer=window.productDrawer;
 window.productDrawer=(p,copy)=>{
  baseProductDrawer(p,copy);
  const form=eb.querySelector('form');if(!form)return;
  const labelled=prefix=>[...form.querySelectorAll('label')].find(l=>l.firstChild?.textContent?.trim().startsWith(prefix))?.querySelector('input,select,textarea');
  const set=legend=>[...form.querySelectorAll('fieldset')].find(f=>f.querySelector('legend')?.textContent.startsWith(legend));
  const nameIn=labelled('Name'),priceIn=labelled('Price'),collection=labelled('Collection'),colour=form.querySelector('input[type=color]'),visibility=labelled('Visibility');
  const plate=el('div',undefined,'pre-plate'),img=el('img'),meta=el('div',undefined,'pre-meta'),rack=el('div',undefined,'pre-rack'),rackImg=el('img');
  img.alt='';rackImg.alt='';plate.append(img);rack.append(el('i'),rackImg);
  const strip=el('aside',undefined,'preview-strip');strip.setAttribute('aria-label','Storefront preview');
  strip.append(box('pre-card',plate,meta),box('pre-card small',rack,el('small','Rack')));
  eb.querySelector('.drawer-head').after(strip);
  const firstImg=legend=>set(legend)?.querySelector('.shot img')?.src||'';
  function paint(){
   const main=firstImg('Main photo'),cut=firstImg('Rack garment cutout');
   plate.style.setProperty('--tone',colour?.value||'#89908a');
   if(main){img.src=main;img.hidden=false}else img.hidden=true;plate.classList.toggle('blank',!main);
   const rackSrc=cut||main;if(rackSrc){rackImg.src=rackSrc;rackImg.hidden=false}else rackImg.hidden=true;
   const price=Number(priceIn?.value||0);
   meta.replaceChildren(el('strong',nameIn?.value||'Untitled piece'),el('span',money(Math.round(price*100))),el('small',(collection?.selectedOptions[0]?.textContent||'')+(visibility?.value==='no'?' · hidden':'')));
  }
  paint();form.addEventListener('input',paint);form.addEventListener('change',paint);
  new MutationObserver(paint).observe(form,{childList:true,subtree:true});
 };

 /* AI Studio: a live queue board above the product form. */
 const baseStudio=PAGES.aiStudio;
 PAGES.aiStudio=()=>{
  baseStudio();
  if(!Array.isArray(state.studio))return;
  const board=card('Queue'),list=el('div',undefined,'queue-list'),counts=el('div',undefined,'queue-counts');board.classList.add('queue-board');board.append(counts,list);
  root.prepend(board);
  const labels={queued:'Waiting for runner',processing:'Processing',review:'Ready for approval',failed:'Failed'},byId=new Map(state.products.map(p=>[p.id,p]));
  let timer=0,busy=false;
  async function draw(){
   if(busy||!board.isConnected){clearInterval(timer);return}busy=true;
   try{
    const d=await api('admin/ai-studio/list'),rows=d.products.filter(r=>labels[r.status]);
    counts.replaceChildren(...Object.entries(labels).map(([k,v])=>box('count '+k,el('strong',String(rows.filter(r=>r.status===k).length)),el('span',v))));
    list.replaceChildren();
    if(!rows.length)list.append(el('p',d.runnerConfigured?'No dressing jobs in the queue.':'The local runner is not configured, so jobs cannot be queued yet.','muted'));
    for(const r of rows){
     const prod=byId.get(r.product_id),stage=r.status==='processing'?(r.stage==='rendering'?'Rendering':r.stage==='preparing'?'Preparing inputs':'Starting'):'',elapsed=r.status==='processing'&&r.started_at?Math.max(0,Math.floor((Date.now()-r.started_at)/1000))+'s':'';
     const open=btn('Open',()=>{const s=root.querySelector('select');if(s){s.value=r.product_id;s.dispatchEvent(new Event('change'));s.scrollIntoView({block:'center'})}},'btn'),row=box('queue-row '+r.status,el('strong',prod?.name||'Removed product'),badge(labels[r.status],r.status==='review'?'live':r.status==='failed'?'hidden':'sample'),el('small',[stage,elapsed,r.resolution].filter(Boolean).join(' · ')),open);
     if(r.status==='processing'){const bar=el('i');bar.style.setProperty('--w',r.stage==='rendering'?'72%':r.stage==='preparing'?'30%':'8%');row.append(bar)}
     list.append(row);
    }
    const active=rows.some(r=>r.status==='queued'||r.status==='processing');if(!active)clearInterval(timer);
   }catch(e){list.replaceChildren(el('p',e.message,'notice'))}finally{busy=false}
  }
  draw();timer=setInterval(draw,8000);
 };
})();
