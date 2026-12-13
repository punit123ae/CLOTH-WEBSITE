(() => {
'use strict';
let rendered=false;
const byId=id=>document.getElementById(id);
window.FormFourWardrobe={update({products,scenes}){
 if(rendered){
  const byProduct=new Map(products.map(p=>[p.id,p]));
  document.querySelectorAll('[data-price-of]').forEach(node=>{
   const p=byProduct.get(node.dataset.priceOf);
   node.textContent=p?(p.id.startsWith('demo-')?'Sample':money(p.price)):'Unavailable';
  });
  return;
 }
 rendered=true;
 mount(products,scenes);
}};
function mount(products,scenes){
const media=(kind,id)=>'/scene-test/'+kind+'-'+id+'.webp';
const scenesByProduct=new Map((scenes?.garments||[]).map(row=>[row.productId,row]));
const wornByProduct=new Map((scenes?.outfits||[]).flatMap(look=>look.items.map(item=>[item.productId,look.image])));
const catalogue=products.map(p=>{
 const scene=scenesByProduct.get(p.id);
 return {...p,image:scene?.cutout||p.pair_image||p.original_image||p.image||garment(p).src,worn:p.studio_image||scene?.model||wornByProduct.get(p.id)||p.worn||''};
});
const byProduct=new Map(catalogue.map(p=>[p.id,p]));
const rail=[...new Set([...(scenes?.garments||[]).map(x=>x.productId),...products.filter(p=>p.collection==='rail'&&p.image).map(p=>p.id)])]
  .map(id=>byProduct.get(id)).filter(p=>p&&!p.id.startsWith('demo-')&&['hood','coat','shirt','dress'].includes(p.kind));
const shirts=rail.length?rail:["Signature Oversized Tee","Essential Cotton Tee","Urban Hoodie","Studio Overshirt","Classic Polo","Studio Overshirt — Layered"]
  .map((name,i)=>({name,image:media('shirt',i+1),worn:media('model',i+1),demo:true}));
byId('rack-source').hidden=rail.length>0;
const trousers=catalogue.filter(p=>p.kind==='trouser').map(p=>({...p,packshot:p.image}));
const fittings=trousers.length?trousers:[[1,'Relaxed Cargo'],[2,'Wide Leg Denim'],[3,'Relaxed Cargo'],[4,'Wide Leg Denim'],[5,'Relaxed Cargo'],[6,'Wide Leg Denim']]
  .map(([i,name])=>({name,demo:true,image:media('trouser',i),worn:media('model',i),packshot:media('trouser',i)}));
const rackOrder=rail.length?Array.from({length:Math.max(8,shirts.length)},(_,i)=>i%shirts.length):[0,2,1,4,5,1,3,0];
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const scrollBehavior=()=>reducedMotion.matches?'instant':'smooth';
const wrap=(n,length)=>(n%length+length)%length;
const imageFor=(src,alt='')=>{
 const image=Object.assign(document.createElement('img'),{src,alt,draggable:false});
 image.onerror=()=>{image.hidden=true};
 return image;
};
const make=(tag,className,text)=>{
 const element=document.createElement(tag);
 if(className)element.className=className;
 if(text)element.textContent=text;
 return element;
};
let activeRack=-1,activeFit=-1,scrollFit=-1,selectedAtPress=-1;
const hangerButtons = rackOrder.map((shirtIndex, slot) => {
  const shirt = shirts[shirtIndex];
  const button = make('button', 'wardrobe-hanger');
  button.type = 'button';
  button.setAttribute('aria-label', 'Hanger ' + (slot + 1) + ', ' + shirt.name);
  const plane = make('span', 'garment-plane');
  // All three pieces pivot around the hook, so the collar stays attached as it turns.
  plane.innerHTML = '<svg aria-hidden="true" viewBox="0 0 100 42" preserveAspectRatio="none"><path d="M45 6 C45 -3 56 -3 55 5 C55 9 50 10 50 15" fill="none" stroke="#545957" stroke-width="2.3" vector-effect="non-scaling-stroke"/><path d="M48 14 Q50 12 52 14 L94 33 Q97 36 94 38 L56 26 Q50 21 44 26 L6 38 Q3 36 6 33Z" fill="#825b3d" stroke="#533b2a" stroke-width=".9"/></svg>';
  plane.append(imageFor(shirt.image));
  button.append(plane);
  button.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && !dragging) selectRack(slot);
  });
  button.addEventListener('focus', () => selectRack(slot));
  button.addEventListener('click', event => {
    if (suppressClick) return;
    if (event.detail > 0 && selectedAtPress === slot) openProduct(shirt);
    else selectRack(slot);
  });
  button.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      selectRack(slot + (event.key === 'ArrowRight' ? 1 : -1));
      hangerButtons[activeRack].focus();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      openProduct(shirt);
    }
  });
  byId('hang-points').append(button);
  return button;
});

function selectRack(slot) {
  const next = wrap(slot, rackOrder.length);
  if (next === activeRack) return;
  activeRack = next;
  hangerButtons.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === next));
    button.tabIndex = i === next ? 0 : -1;
  });
  byId('rack-name').textContent = shirts[rackOrder[next]].name;
}
selectRack(rackOrder.length - 1);
byId('rack-prev').onclick = () => selectRack(activeRack - 1);
byId('rack-next').onclick = () => selectRack(activeRack + 1);
byId('rack-inspect').onclick = () => openProduct(shirts[rackOrder[activeRack]]);

let pointerOrigin = null;
let dragging = false;
let suppressClick = false;
const rack = byId('rack');
rack.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  selectedAtPress = activeRack;
  pointerOrigin = {x: event.clientX, y: event.clientY, slot: activeRack};
  dragging = false;
  suppressClick = false;
});
rack.addEventListener('pointermove', event => {
  if (!pointerOrigin) return;
  const dx = event.clientX - pointerOrigin.x;
  const dy = event.clientY - pointerOrigin.y;
  if (!dragging && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
    dragging = true;
    rack.setPointerCapture(event.pointerId);
  }
  if (dragging) {
    const step = Math.max(28, rack.clientWidth / (rackOrder.length * 1.5));
    selectRack(pointerOrigin.slot + Math.round(dx / step));
  }
});
function releaseDrag() {
  if (!pointerOrigin) return;
  suppressClick = dragging;
  pointerOrigin = null;
  dragging = false;
}
window.addEventListener('pointerup', releaseDrag);
window.addEventListener('pointercancel', releaseDrag);

const fitLayers = fittings.map(fit => {
  const layer = make('div', 'fit-layer');
  const worn = make('div', 'trouser-cut' + (fit.worn ? '' : ' flat'));
  const silhouette = make('div', 'trouser-cut echo');
  worn.append(imageFor(fit.worn || fit.image));
  silhouette.append(imageFor(fit.packshot));
  layer.append(worn, silhouette);
  byId('fit-pictures').append(layer);
  return layer;
});
function showFit(index) {
  const next = wrap(index, fittings.length);
  if (activeFit === next) return;
  activeFit = next;
  fitLayers.forEach((layer, i) => layer.classList.toggle('is-current', i === next));
  byId('fit-name').textContent = fittings[next].name;
  byId('fit-number').textContent = String(next + 1).padStart(2,'0') + ' / ' + String(fittings.length).padStart(2,'0');
  byId('fit-source').hidden = !fittings[next].demo;
}
showFit(0);
let scrollQueued = false;
let journalRange = 0;
const productRows = [];
function measureScroll() {
  scrollQueued = false;
  const chapter = byId('fits');
  const range = chapter.offsetHeight - chapter.firstElementChild.offsetHeight;
  const progress = Math.min(1, Math.max(0, -chapter.getBoundingClientRect().top / range));
  const index = Math.min(fittings.length - 1, Math.floor(progress * fittings.length));
  if (index !== scrollFit) {
    showFit(index);
    scrollFit = index;
  }
  if (!reducedMotion.matches) {
    for (const row of productRows) {
      const top = row.section.getBoundingClientRect().top;
      const progress = Math.min(1, Math.max(0, (innerHeight * .08 - top) / row.travel));
      if (progress === row.progress) continue;
      row.track.scrollLeft = progress * (row.track.scrollWidth - row.track.clientWidth);
      row.progress = progress;
    }
  }
  if (journalRange && !reducedMotion.matches) {
    const galleryTop = byId('journal').getBoundingClientRect().top;
    const distance = Math.max(0, Math.min(journalRange, -galleryTop));
    if (galleryTop <= 0 && galleryTop >= -journalRange) journal.scrollLeft = distance;
  }
}
function queueScroll() {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(measureScroll);
}
addEventListener('scroll', queueScroll, {passive:true});
addEventListener('resize', queueScroll);
measureScroll();
byId('fit-prev').onclick = () => showFit(activeFit - 1);
byId('fit-next').onclick = () => showFit(activeFit + 1);
byId('fit-inspect').onclick = () => openProduct(fittings[activeFit]);

function createProductCard(product, wornFirst) {
  const button = make('button', 'product-card');
  const photo = make('span', 'product-photo');
  const flat = imageFor(product.packshot || product.image);
  const worn = product.worn ? imageFor(product.worn) : null;
  flat.loading='lazy';
  if(worn)worn.loading='lazy';
  flat.className = 'flat';
  photo.append(flat);
  if(worn){worn.className='worn';photo.append(worn);if(wornFirst)photo.classList.add('worn-first')}
  else photo.classList.add('flat-only');
  if(worn){
    let film=null,timer=0;
    const enter=()=>{clearTimeout(timer);
      if(!film&&flat.naturalWidth&&worn.naturalWidth&&window.FormFourCinema){const ctrl=FormFourCinema.attach(photo,flat,worn,{pair:true,start:wornFirst?1:0,stage:button});if(ctrl)film={ctrl}}
      film?.ctrl.setMode(!wornFirst)};
    const leave=()=>{if(!film)return;film.ctrl.setMode(!!wornFirst);timer=setTimeout(()=>{film?.ctrl.destroy();film=null},900)};
    button.addEventListener('pointerenter',enter);button.addEventListener('focus',enter);
    button.addEventListener('pointerleave',leave);button.addEventListener('blur',leave);
  }
  const meta = make('span', 'product-meta', product.name);
  const price=make('small','',product.id.startsWith('demo-')?'Sample':money(product.price));
  price.dataset.priceOf=product.id;
  meta.append(price);
  button.append(photo, meta);
  button.onclick = () => openProduct(product);
  return button;
}
function createProductRow(id, title, products, wornFirstSlots) {
  const section = byId(id);
  if(!products.length){section.hidden=true;return}
  section.className = 'shelf';
  const stage = make('div', 'shelf-stage');
  const heading = make('div', 'section-heading');
  const titleNode = make('h2', '', title);
  const controls = make('div', 'gallery-controls');
  const track = make('div', 'product-track');
  track.setAttribute('role', 'group');
  track.setAttribute('aria-label', title);
  const arrows = [-1, 1].map(direction => {
    const button = make('button', 'arrow', direction < 0 ? '←' : '→');
    button.setAttribute('aria-label', (direction < 0 ? 'Previous ' : 'Next ') + title.toLowerCase());
    button.onclick = () => {
      const step = track.children[1] ? track.children[1].offsetLeft - track.children[0].offsetLeft : track.clientWidth;
      track.scrollBy({left:direction * step, behavior:scrollBehavior()});
    };
    controls.append(button);
    return button;
  });
  products.forEach((product, i) => track.append(createProductCard(product, wornFirstSlots.includes(i))));
  const updateArrows = () => {
    arrows[0].disabled = track.scrollLeft < 2;
    arrows[1].disabled = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
  };
  heading.append(titleNode, controls);
  stage.append(heading, track);
  section.append(stage);
  const row = {section, track, progress:null, travel:1};
  const measure = () => {
    row.travel = Math.max(1, section.offsetHeight - stage.offsetHeight);
    row.progress = null;
    updateArrows();
  };
  track.addEventListener('scroll', updateArrows, {passive:true});
  window.addEventListener('resize', measure);
  measure();
  productRows.push(row);
}
createProductRow('arrivals','New arrivals',catalogue,[1,3,5]);
createProductRow('tops','Shirts and layers',catalogue.filter(p=>['hood','coat','shirt','dress'].includes(p.kind)),[2,4]);
createProductRow('footwear','Footwear',catalogue.filter(p=>p.kind==='footwear'),[]);
const spotlight=catalogue.find(p=>p.worn);
const spot=byId('spotlight-photo');
spot.closest('.spotlight').hidden=!spotlight;
if(spotlight){
  spot.firstElementChild.src=spotlight.worn;
  spot.firstElementChild.alt=spotlight.name+' worn';
  spot.setAttribute('aria-label','Inspect '+spotlight.name);
  byId('spotlight-title').textContent=spotlight.name;
  byId('spotlight-price').textContent=spotlight.id.startsWith('demo-')?'Sample · '+money(spotlight.price):money(spotlight.price);
  byId('spotlight-price').dataset.priceOf=spotlight.id;
  spot.onclick=byId('spotlight-inspect').onclick=()=>openProduct(spotlight);
}
if(!catalogue.length)byId('selection').append(make('p','','The collection will appear here when pieces are available.'));

const journal = byId('journal-track');
const editorial=scenes?.editorial?.length ? scenes.editorial.map(x=>({...x,kind:'editorial'})) :
  [['model',2],['editorial',1],['editorial',2],['model',6],['editorial',3],['model',1],['model',4],['editorial',4],['model',5],['editorial',5],['model',3]].map(([kind,i],n)=>({image:media(kind,i),caption:'Generated study '+(n+1),kind}));
byId('journal-source').hidden=Boolean(scenes?.editorial?.length);
for(const {image,caption,kind} of editorial){
  const photo=make('button','journal-photo '+kind);
  const label=caption||'Editorial photograph';
  photo.setAttribute('aria-label','Enlarge '+label);
  photo.append(imageFor(image,label));
  photo.onclick=()=>preview(image,label);
  journal.append(photo);
}
function moveJournal(direction) {
  const distance = journal.children[1] ? journal.children[1].offsetLeft - journal.children[0].offsetLeft : journal.clientWidth;
  journal.scrollBy({left: direction * distance, behavior: scrollBehavior()});
}
byId('journal-prev').onclick = () => moveJournal(-1);
byId('journal-next').onclick = () => moveJournal(1);
const galleryVisibility = () => {
  byId('journal-prev').disabled = journal.scrollLeft < 2;
  byId('journal-next').disabled = journal.scrollLeft > journal.scrollWidth - journal.clientWidth - 2;
};
function measureJournal() {
  journalRange = journal.scrollWidth - journal.clientWidth;
  byId('journal').style.setProperty('--travel', (reducedMotion.matches ? 0 : journalRange) + 'px');
}
journal.addEventListener('scroll', galleryVisibility, {passive:true});
window.addEventListener('resize', () => {measureJournal(); galleryVisibility();});
reducedMotion.addEventListener('change', measureJournal);
measureJournal();
galleryVisibility();

function showDialog(id) {
  const dialog = byId(id);
  dialog.showModal();
  document.documentElement.style.overflow = 'hidden';
}
document.querySelectorAll('[data-close]').forEach(button => {
  button.onclick = () => byId(button.dataset.close).close();
});
document.querySelectorAll('#editorial').forEach(dialog => {
  dialog.addEventListener('close', () => {
    if (!document.querySelector('dialog[open]')) document.documentElement.style.overflow = '';
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
});
function preview(src,label){
  byId('editorial-image').hidden=false;
  byId('editorial-image').src=src;
  byId('editorial-image').alt=label;
  byId('editorial-caption').textContent=label;
  showDialog('editorial');
}
function openProduct(product){
  if(product.demo && !product.id)preview(product.worn||product.image,product.name+' · generated motion study');
  else if(!window.FormFourStore.openProduct(product.id))toast('This piece is currently unavailable.');
}
}
})();
