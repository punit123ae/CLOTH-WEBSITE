'use strict';
// Shop V5: premium cards, filters, sort, search, quick view. Presentation layer over app.js; cart/API/auth untouched.
(()=>{
 const S={size:'',max:0,saved:false},isSample=p=>p.id.startsWith('demo-'),buyable=p=>!isSample(p)&&stock(p)>0,grid=$('#grid');
 let list=[],lastSig='',lim={min:0,max:0},timer=0,pop='',io=null;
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
 document.addEventListener('keydown',e=>{const t=e.target;if(e.key==='/'&&!modal.open&&!t.closest?.('input,select,textarea')){e.preventDefault();$('#shop').scrollIntoView({behavior:reduced?'instant':'smooth'});$('#shopSearch').focus();return}});
  const qv=p=>window.FormFourProductView.show(p,{list:()=>list});
 if(products.length)refresh();
})();
