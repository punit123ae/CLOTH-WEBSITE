'use strict';
// Section 02 only. Overrides showLook() from app.js; arrows, keyboard and swipe handlers stay there.
(()=>{
const stage=$('#lookStage'),view=$('#lookImage'),counter=$('#lookNumber'),caption=$('#lookCaption');
const word=el('div',undefined,'look-word'),ticks=el('div',undefined,'look-ticks');
word.setAttribute('aria-hidden','true');caption.setAttribute('aria-live','polite');
const zoomBtn=btn('＋ Zoom',()=>setZoom(!zoomed),'look-zoom-btn');
stage.prepend(word);stage.append(ticks,zoomBtn);
const SPOTS={hood:[[50,25],[50,62],[18,45]],coat:[[50,23],[64,57],[15,45]],shirt:[[50,24],[50,55],[16,38]],dress:[[50,27],[50,48],[63,76]],photo:[[48,28],[58,52],[42,74]]};
const ease='cubic-bezier(.76,0,.18,1)';
let zoomed=false,shownKey='',shownIndex=0,dir=1;

function setZoom(on){
  zoomed=on&&!!view.querySelector('.look-slide');stage.classList.toggle('zoomed',zoomed);
  zoomBtn.textContent=zoomed?'− Zoom out':'＋ Zoom';zoomBtn.setAttribute('aria-pressed',String(zoomed));
  closeSpots();if(!zoomed){view.style.removeProperty('--zx');view.style.removeProperty('--zy')}
}
const card=el('div',undefined,'hotspot-pop');stage.append(card);
function closeSpots(){card.classList.remove('open');view.querySelectorAll('.hotspot.open').forEach(h=>{h.classList.remove('open');h.firstChild.setAttribute('aria-expanded','false')})}
function placeCard(dot){
  const s=stage.getBoundingClientRect(),d=dot.getBoundingClientRect(),w=card.offsetWidth,h=card.offsetHeight,x=d.left+d.width/2-s.left,y=d.top+d.height/2-s.top;
  const fit=(v,max)=>Math.max(10,Math.min(v,max-10));
  let left=x+24,top=y-20;
  if(left+w>s.width-10)left=x-24-w;
  if(left<10){left=x-w/2;top=y+24+h<s.height-10?y+24:y-24-h}
  card.style.left=fit(left,s.width-w)+'px';card.style.top=fit(top,s.height-h)+'px';
}
for(const type of ['pointerdown','pointerup'])card.addEventListener(type,e=>e.stopPropagation());
addEventListener('resize',closeSpots);

function roll(n){
  const digits=String(n).padStart(2,'0');
  if(counter.children.length!==digits.length)counter.replaceChildren(...[...digits].map(()=>{const r=el('span',undefined,'reel'),s=el('span');for(let i=0;i<10;i++)s.append(el('i',i));r.append(s);r.setAttribute('aria-hidden','true');return r}));
  [...digits].forEach((d,i)=>counter.children[i].firstChild.style.transform=`translateY(${-d*10}%)`);
  counter.setAttribute('aria-label','Look '+n);
}

function quickView(p){
  const b=open(p.name),art=el('div',undefined,'detail-art'),sizes=el('div',undefined,'quick-sizes'),demo=p.id.startsWith('demo-');
  art.style.setProperty('--product-color',p.color);art.append(garment(p));galleryStrip(p,art);
  let size=Object.keys(p.stock).find(k=>p.stock[k]>0);
  for(const [k,v] of Object.entries(p.stock)){
    const s=btn(k,()=>{size=k;[...sizes.children].forEach(c=>c.setAttribute('aria-pressed',String(c===s)))},'chip');
    s.disabled=!v;s.setAttribute('aria-pressed',String(k===size));sizes.append(s);
  }
  const buy=btn(demo?'Sample — not for sale':stock(p)?'Add to bag':'Sold out',()=>add(p,size,1),'primary');buy.disabled=demo||!stock(p);
  const save=btn(saved.includes(p.id)?'♥ Saved':'♡ Save',()=>{toggleSave(p);save.textContent=saved.includes(p.id)?'♥ Saved':'♡ Save'},'outline');
  b.append(art,el('h3',money(p.price)),sizes,buy,save,btn('Full details ↗',()=>detail(p),'plain'));
}

function hotspot([x,y],i,title,text,action){
  const h=el('div',undefined,'hotspot');
  h.style.left=x+'%';h.style.top=y+'%';h.style.setProperty('--d',i*.18+'s');
  const dot=btn('+',e=>{
    const was=h.classList.contains('open');closeSpots();if(was)return;
    h.classList.add('open');dot.setAttribute('aria-expanded','true');
    card.replaceChildren(el('strong',title),el('p',text));if(action)card.append(action);
    placeCard(dot);card.classList.add('open');if(!e.detail)action?.focus({preventScroll:true});
  },'hotspot-dot');
  dot.setAttribute('aria-label',title);dot.setAttribute('aria-expanded','false');
  h.append(dot);return h;
}

function slide(p){
  const s=el('div',undefined,'look-slide'),zoom=el('div',undefined,'look-zoom'),fig=el('div',undefined,'look-fig'),img=garment(p);
  s.style.setProperty('--product-color',p.color);img.draggable=false;
  if(p.image)img.addEventListener('load',()=>fig.style.setProperty('--ar',img.naturalWidth/img.naturalHeight));
  const at=SPOTS[p.image?'photo':p.kind]||SPOTS.photo,sizes=Object.keys(p.stock).filter(k=>p.stock[k]>0);
  const view3=()=>btn('Quick view',()=>quickView(p),'plain');
  // Positions set in the admin replace the garment-type defaults.
  fig.append(img,...(p.hotspots?.length?p.hotspots.map((h,i)=>hotspot([h.x,h.y],i,h.title||p.name,h.text||money(p.price),i?undefined:view3())):[
    hotspot(at[0],0,p.name,money(p.price),view3()),
    hotspot(at[1],1,'The details',p.description||'Part of the current edit.'),
    hotspot(at[2],2,'Sizes',sizes.length?sizes.join(' · '):'Currently sold out')]));
  zoom.append(fig);s.append(zoom);return s;
}

window.showLook=function(){
  const list=group('lookbook'),i=look%Math.max(1,list.length),p=list[i];
  const key=p?[p.id,p.image,p.color,p.kind,p.name,p.description,p.price,JSON.stringify([p.stock,p.hotspots])].join('|'):'';
  if(list.length>1&&i!==shownIndex)dir=(i-shownIndex+list.length)%list.length<=list.length/2?1:-1;
  const old=view.querySelector(':scope>.look-slide:not(.leaving)'),changed=key!==shownKey;
  shownKey=key;shownIndex=i;setZoom(false);
  caption.replaceChildren();ticks.replaceChildren();view.replaceChildren();
  roll(p?i+1:0);word.textContent=p?p.name:'';zoomBtn.hidden=!p;
  if(!p){caption.append(el('p','Add lookbook products in admin.'));return}
  stage.style.setProperty('--product-color',p.color);
  const next=slide(p);view.append(next);
  const actions=el('div',undefined,'look-actions');
  actions.append(btn('Quick view · '+money(p.price),()=>quickView(p),'primary'),btn('Inspect piece ↗',()=>detail(p),'plain'));
  caption.append(el('p','LOOK / '+(i+1)+' OF '+list.length,'kicker'),el('h3',p.name),el('p',p.description),actions);
  if(list.length>1)list.forEach((x,n)=>{const t=btn('',()=>{look=n;showLook()},n===i?'on':'');t.setAttribute('aria-label','Show '+x.name);t.setAttribute('aria-current',String(n===i));ticks.append(t)});
  if(!changed||reduced)return;
  if(old){
    old.classList.add('leaving');old.setAttribute('aria-hidden','true');old.inert=true;view.prepend(old);
    old.animate([{transform:'none',opacity:1},{transform:`translateX(${-18*dir}%) scale(.86)`,opacity:0}],{duration:900,easing:ease,fill:'forwards'}).onfinish=()=>old.remove();
  }
  next.animate([{clipPath:dir>0?'polygon(120% 0,120% 0,100% 100%,100% 100%)':'polygon(-20% 0,-20% 0,0 100%,0 100%)'},{clipPath:'polygon(-20% 0,120% 0,100% 100%,-40% 100%)'}],{duration:900,easing:ease});
  next.firstChild.animate([{translate:`${22*dir}% 0`,scale:1.25},{translate:'0 0',scale:1}],{duration:1100,easing:'cubic-bezier(.2,.8,.2,1)'});
  word.animate([{opacity:0,translate:`${30*dir}% 0`},{opacity:1,translate:'0 0'}],{duration:1100,easing:'cubic-bezier(.2,.8,.2,1)'});
  caption.animate([{opacity:0,transform:'translateY(24px)'},{opacity:1,transform:'none'}],{duration:600,delay:250,fill:'backwards'});
};

// While zoomed, dragging pans the garment and must not reach the swipe handler on the stage.
const pan=e=>{const r=view.getBoundingClientRect(),c=v=>Math.max(0,Math.min(100,v*100))+'%';view.style.setProperty('--zx',c((e.clientX-r.left)/r.width));view.style.setProperty('--zy',c((e.clientY-r.top)/r.height))};
for(const type of ['pointerdown','pointerup'])view.addEventListener(type,e=>{if(zoomed||e.target.closest('.hotspot'))e.stopPropagation()});
view.addEventListener('pointermove',e=>{if(zoomed)pan(e)});
view.addEventListener('dblclick',e=>{if(!e.target.closest('.hotspot')){pan(e);setZoom(!zoomed)}});
stage.addEventListener('keydown',e=>{if(e.key==='Escape'){setZoom(false);closeSpots()}});

if(!reduced){
  const tilt=(x,y)=>{stage.style.setProperty('--lx',x);stage.style.setProperty('--ly',y)};
  stage.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const r=stage.getBoundingClientRect();tilt((e.clientX-r.left)/r.width-.5,(e.clientY-r.top)/r.height-.5)});
  stage.addEventListener('pointerleave',()=>tilt(0,0));
}
})();
