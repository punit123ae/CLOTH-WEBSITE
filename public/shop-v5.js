'use strict';
// Shop V5: premium cards, filters, sort, search, quick view. Presentation layer over app.js; cart/API/auth untouched.
(()=>{
 const S={size:'',max:0,saved:false},isSample=p=>p.id.startsWith('demo-'),buyable=p=>!isSample(p)&&stock(p)>0,grid=$('#grid');
 let list=[],lastSig='',lim={min:0,max:0},timer=0,pop='',cur=null,io=null;
 const label=k=>k==='all'?'All':(settings[k]||k),terms=()=>$('#shopSearch').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const ORDER=['XXS','XS','S','M','L','XL','XXL','XXXL'],rank=s=>{let i=ORDER.indexOf(String(s).toUpperCase());return i<0?99:i};
 function hl(text,T){const f=document.createDocumentFragment();if(!T.length){f.append(text);return f}const re=new RegExp('('+T.map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','ig');text.split(re).forEach((s,i)=>{if(i%2)f.append(el('mark',s));else if(s)f.append(s)});return f}
 function rows(){const T=terms(),only=$('#stockOnly').checked;let r=products.filter(p=>{if(filter!=='all'&&p.collection!==filter)return false;if(S.size&&!(p.stock[S.size]>0))return false;if(S.max&&p.price>S.max)return false;if(S.saved&&!saved.includes(p.id))return false;if(only&&!buyable(p))return false;if(!T.length)return true;const h=(p.name+' '+p.description+' '+label(p.collection)).toLowerCase();return T.every(t=>h.includes(t))}),s=$('#sort').value;
  if(s==='low')r.sort((a,b)=>a.price-b.price);if(s==='high')r.sort((a,b)=>b.price-a.price);if(s==='name')r.sort((a,b)=>a.name.localeCompare(b.name));if(s==='namez')r.sort((a,b)=>b.name.localeCompare(a.name));if(s==='stock')r.sort((a,b)=>buyable(b)-buyable(a));return r}
 const refresh=()=>{renderFilters();renderGrid()};
 function priceOut(){$('#priceOut').textContent=S.max?'up to '+money(S.max):'Any'}
 function buildPanel(){const sizes=[...new Set(products.flatMap(p=>Object.keys(p.stock)))].sort((a,b)=>rank(a)-rank(b)),sf=$('#sizeFilters');
  sf.replaceChildren(...sizes.map(s=>{const b=btn(s,()=>{S.size=S.size===s?'':s;refresh()},'chip sm'+(S.size===s?' active':''));b.setAttribute('aria-pressed',S.size===s);return b}));
  const ps=products.map(p=>p.price),r=$('#priceMax'),g=r.closest('.fgroup');lim.min=ps.length?Math.min(...ps):0;lim.max=ps.length?Math.max(...ps):0;g.hidden=!ps.length||lim.min===lim.max;
  if(!g.hidden){r.min=lim.min;r.max=lim.max;r.step=Math.max(1,Math.round((lim.max-lim.min)/40));if(S.max>=lim.max)S.max=0;r.value=S.max||lim.max}priceOut()}
 window.renderFilters=function(){const f=$('#filterButtons');f.replaceChildren();for(const k of ['all','seasonal','lookbook','studio','rail']){const b=btn('',()=>{filter=k;refresh()},'chip'+(filter===k?' active':'')),n=k==='all'?products.length:group(k).length;b.append(label(k),el('sup',String(n)));b.setAttribute('aria-pressed',filter===k);f.append(b)}buildPanel()};
 window.card=function(p,T=[]){const sample=isSample(p),n=stock(p),sold=!sample&&!n,low=!sample&&n>0&&n<=5,on=saved.includes(p.id),c=el('article',undefined,'product-card pcard'+(sold?' is-sold':'')),v=btn('',()=>qv(p),'product-art'),bd=el('span',undefined,'pbadges');
  v.style.setProperty('--product-color',p.color);v.setAttribute('aria-label','Quick view: '+p.name);if(sample)bd.append(el('em','Sample'));else if(sold)bd.append(el('em','Sold out','dark'));else if(low)bd.append(el('em','Only '+n+' left','warn'));
  v.append(garment(p),bd,el('span','Quick view','pquick'));
  const sv=btn(on?'♥':'♡',()=>{pop=p.id;toggleSave(p)},'save'+(on?' on':'')+(on&&pop===p.id?' pop':''));sv.setAttribute('aria-label',(on?'Remove from wishlist: ':'Save ')+p.name);sv.setAttribute('aria-pressed',on);
  const m=el('div',undefined,'product-meta'),a=btn('',()=>qv(p),'text-btn');a.append(hl(p.name,T));m.append(a,el('strong',money(p.price)));
  const sub=el('div',undefined,'psub');sub.append(el('span',label(p.collection)),el('span',Object.keys(p.stock).sort((x,y)=>rank(x)-rank(y)).filter(k=>p.stock[k]>0).join(' · '),'psizes'));c.append(v,sv,m,sub);return c};
 function tagList(){const a=[],q=$('#shopSearch').value.trim();if(filter!=='all')a.push([label(filter),()=>{filter='all'}]);if(S.size)a.push(['Size '+S.size,()=>{S.size=''}]);if(S.max)a.push(['Up to '+money(S.max),()=>{S.max=0}]);if($('#stockOnly').checked)a.push(['Available',()=>{$('#stockOnly').checked=false}]);if(S.saved)a.push(['Saved',()=>{S.saved=false;$('#savedOnly').checked=false}]);if(q)a.push(['“'+q+'”',()=>{$('#shopSearch').value=''}]);return a}
 function clearAll(){filter='all';S.size='';S.max=0;S.saved=false;$('#stockOnly').checked=$('#savedOnly').checked=false;$('#shopSearch').value='';refresh()}
 window.renderGrid=function(){list=rows();const T=terms(),sig=list.map(p=>p.id).join()+'|'+filter+T.join(' ');const still=sig===lastSig;lastSig=sig;io?.disconnect();io=null;
  const cards=list.map((p,i)=>{const c=card(p,T);c.style.setProperty('--c',i%4);return c});
  if(!still&&!reduced&&'IntersectionObserver'in window){io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -6% 0px'});cards.forEach(c=>{c.classList.add('rv');io.observe(c)})}
  grid.replaceChildren(...cards);
  if(!list.length){const e=el('div',undefined,'shop-empty');e.append(el('h3','Nothing matches yet.'),el('p','Try a broader search or clear a filter.'),btn('Clear all filters',clearAll,'outline'));grid.append(e)}
  $('#resultCount').textContent=list.length+(list.length===1?' piece':' pieces');
  const tg=tagList();$('#activeTags').replaceChildren(...tg.map(([t,fn])=>{const b=btn('',()=>{fn();refresh()},'tag');b.append(t,el('span','×'));b.setAttribute('aria-label','Remove filter: '+t);return b}));
  $('#clearFilters').hidden=!tg.length;$('#filterBadge').textContent=tg.length||'';pop=''};
 // controls (replace the handlers app.js bound to the old renderGrid)
 $('#shopSearch').oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>renderGrid(),120)};$('#sort').onchange=()=>renderGrid();$('#stockOnly').onchange=()=>refresh();
 $('#savedOnly').onchange=e=>{S.saved=e.target.checked;refresh()};$('#clearFilters').onclick=clearAll;
 $('#priceMax').oninput=e=>{const v=Number(e.target.value);S.max=v>=lim.max?0:v;priceOut();clearTimeout(timer);timer=setTimeout(()=>renderGrid(),80)};
 $('#filterToggle').onclick=e=>{const o=$('#shopPanel').classList.toggle('open');e.currentTarget.setAttribute('aria-expanded',o)};
 document.addEventListener('keydown',e=>{const t=e.target;if(e.key==='/'&&!modal.open&&!t.closest?.('input,select,textarea')){e.preventDefault();$('#shop').scrollIntoView({behavior:reduced?'instant':'smooth'});$('#shopSearch').focus();return}
  if(!modal.open||!cur||!mb.querySelector('.qv')||t.closest?.('input,select,textarea')||list.length<2)return;const i=list.findIndex(x=>x.id===cur.id);if(i<0)return;if(e.key==='ArrowRight'){e.preventDefault();qv(list[(i+1)%list.length])}if(e.key==='ArrowLeft'){e.preventDefault();qv(list[(i-1+list.length)%list.length])}});
 modal.addEventListener('close',()=>modal.classList.remove('qv-open'));
  // one product view for every entry point on the storefront
 window.detail=p=>qv(p);
 function qv(p){cur=p;const b=open(p.name),sample=isSample(p),i=list.findIndex(x=>x.id===p.id);modal.classList.add('qv-open');b.querySelector('.kicker').textContent=label(p.collection)+(sample?' / Sample':'');
  const art=el('div',undefined,'qv-art'),img=garment(p);art.style.setProperty('--product-color',p.color);art.append(img);galleryStrip(p,art);
  if(list.length>1&&i>=0){const nav=el('div',undefined,'qv-nav'),pv=btn('←',()=>{qv(list[(i-1+list.length)%list.length]);mb.querySelector('.qv-nav button')?.focus()}),nx=btn('→',()=>{qv(list[(i+1)%list.length]);mb.querySelector('.qv-nav button:last-child')?.focus()});pv.setAttribute('aria-label','Previous piece');nx.setAttribute('aria-label','Next piece');nav.append(pv,el('span',(i+1)+' / '+list.length),nx);art.append(nav)}
  if(!reduced){art.onpointermove=e=>{if(e.pointerType==='touch')return;const r=art.getBoundingClientRect();img.style.transform='rotateY('+((e.clientX-r.left)/r.width-.5)*14+'deg) rotateX('+(-((e.clientY-r.top)/r.height-.5)*10)+'deg)'};art.onpointerleave=()=>{img.style.transform=''}}
  let size=Object.keys(p.stock).sort((x,y)=>rank(x)-rank(y)).find(k=>p.stock[k]>0)||'',qty=1;const chips=[],info=el('div',undefined,'qv-info'),sizes=el('div',undefined,'qv-sizes'),note=el('small',undefined,'qv-note'),out=el('output','1'),total=el('strong'),addB=btn('Add to bag',()=>add(p,size,qty),'primary'),minus=btn('−',()=>{qty--;sync()}),plus=btn('+',()=>{qty++;sync()});
  minus.setAttribute('aria-label','Decrease quantity');plus.setAttribute('aria-label','Increase quantity');sizes.setAttribute('role','group');sizes.setAttribute('aria-label','Size');
  Object.keys(p.stock).sort((x,y)=>rank(x)-rank(y)).forEach(k=>{const c=btn(k,()=>{size=k;qty=1;sync()},'size-chip');c.disabled=!p.stock[k];chips.push([k,c]);sizes.append(c)});
  const sv=btn('',()=>{toggleSave(p);svl()},'outline'),svl=()=>{sv.textContent=saved.includes(p.id)?'♥ Saved to wishlist':'♡ Save for later'};svl();
  function sync(){const max=Math.min(50,p.stock[size]||0);qty=max?Math.min(Math.max(1,qty),max):0;chips.forEach(([k,c])=>{c.classList.toggle('sel',k===size);c.setAttribute('aria-pressed',k===size)});out.textContent=qty;total.textContent=qty?money(p.price*qty):'';minus.disabled=qty<=1;plus.disabled=!max||qty>=max;addB.disabled=sample||!size||!qty;addB.textContent=sample?'Sample — not for sale':size?'Add to bag':'Sold out';note.textContent=sample?'This piece is part of the sample collection.':size&&p.stock[size]<=3?'Only '+p.stock[size]+' left in '+size:''}
  const qrow=el('div',undefined,'qv-qrow'),stepper=el('div',undefined,'qv-qty');stepper.append(minus,out,plus);qrow.append(stepper);
  const variants=p.group_id?products.filter(v=>v.group_id===p.group_id):[],shades=el('div',undefined,'qv-shades');
  if(variants.length>1){shades.setAttribute('role','group');shades.setAttribute('aria-label','Colour');variants.forEach(v=>{const name=v.colour_name||v.name,c=btn('',()=>{qv(v);mb.querySelector('.qv-shade[aria-pressed="true"]')?.focus()},'qv-shade'),dot=el('i');dot.style.background=v.color;dot.setAttribute('aria-hidden','true');c.append(dot,name);c.setAttribute('aria-pressed',v.id===p.id);shades.append(c)})}
  const help=el('div',undefined,'qv-help');for(const[key,name]of[['shipping','Shipping'],['returns','Returns'],['privacy','Privacy']]){const d=el('details'),sum=el('summary',name);d.append(sum,el('p',settings[key]||'To be configured.'));help.append(d)}
  const bar=el('div',undefined,'qv-buy');bar.append(total,addB);
  info.append(el('p',money(p.price),'qv-price'),el('p',p.description,'qv-desc'),...(variants.length>1?[el('span','Colour','flabel'),shades]:[]),el('span','Size','flabel'),sizes,el('span','Quantity','flabel'),qrow,note,bar,sv,help);sync();
  const w=el('div',undefined,'qv');w.append(art,info);b.append(w)}
 if(products.length)refresh();
})();
