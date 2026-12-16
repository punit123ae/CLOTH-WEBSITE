(() => {
'use strict';
let signature=null,dispose=()=>{};
const byId=id=>document.getElementById(id);
window.FormFourWardrobe={update({products}){
 const catalogue=sceneCatalogue(products);
 const next=JSON.stringify(catalogue);
 if(signature===next)return;
 dispose();signature=next;
 dispose=mount(catalogue);
}};
function mount(catalogue){
const listeners=new AbortController(),signal=listeners.signal,cleanups=[];
for(const id of ['hang-points','fit-pictures','arrivals','tops','footwear','journal-track'])byId(id).replaceChildren();
byId('selection').querySelector('.catalogue-empty')?.remove();
const shirts=catalogue.filter(p=>['hood','coat','shirt','dress'].includes(p.kind));
const fittings=catalogue.filter(p=>p.kind==='trouser').map(p=>({...p,packshot:p.image}));
const rackOrder=shirts.length?Array.from({length:Math.max(8,shirts.length)},(_,i)=>i%shirts.length):[];
byId('rack-source').hidden=shirts.length>0;
byId('rack').hidden=!shirts.length;
byId('rack-inspect').closest('.rack-controls').hidden=!shirts.length;
byId('fits').hidden=!fittings.length;
document.querySelector('.scroll-link').href=fittings.length?'#fits':'#selection';
document.querySelector('footer a[href="#fits"]').hidden=!fittings.length;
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
let activeFit=-1,scrollFit=-1;
const rackSection=byId('rail');
const toneOf=product=>/^#[a-f0-9]{6}$/i.test(product.color)?product.color:'#a58f78';
const rail=FormFourRail.create({
  rack:byId('rack'),track:byId('hang-points'),pieces:rackOrder.map(i=>shirts[i]),signal,
  onSelect(shirt){
    rackSection.style.setProperty('--tone',toneOf(shirt));
    rackSection.dataset.worn=shirt.worn||'';rackSection.dataset.wornName=shirt.name;
    byId('rack-name').textContent=shirt.name;
    const number=shirts.indexOf(shirt)+1;
    byId('rack-number').textContent=String(number).padStart(2,'0');
    byId('rack-count').textContent='/ '+String(shirts.length).padStart(2,'0');
    byId('rack-title').textContent=shirt.name;
    const price=byId('rack-price');
    price.textContent=money(shirt.price);
    price.dataset.priceOf=shirt.id;
    const info=byId('rack-info');
    info.classList.remove('is-changing');void info.offsetWidth;info.classList.add('is-changing');
  },
  onOpen:shirt=>openProduct(shirt),
  onEmpty(){
    byId('rack').hidden=true;byId('rack-info').hidden=true;byId('rack-source').hidden=false;
    byId('rack-inspect').closest('.rack-controls').hidden=true;
  }
});
byId('rack-info').hidden=!shirts.length;
byId('rack-prev').onclick = () => rail.step(-1);
byId('rack-next').onclick = () => rail.step(1);
byId('rack-inspect').onclick = () => openProduct(rail.current());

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
  if(!fittings.length)return;
  const next = wrap(index, fittings.length);
  if (activeFit === next) return;
  activeFit = next;
  fitLayers.forEach((layer, i) => {
    layer.classList.toggle('is-current', i === next);
    layer.classList.toggle('is-past', i < next);
  });
  byId('fits').style.setProperty('--tone', toneOf(fittings[next]));
  byId('fit-name').textContent = fittings[next].name;
  byId('fit-number').textContent = String(next + 1).padStart(2,'0') + ' / ' + String(fittings.length).padStart(2,'0');
  byId('fit-source').hidden = true;
}
showFit(0);
// One fitting needs one screen; more fittings earn one scroll step each.
byId('fits').style.height = Math.min(fittings.length, 8) * 90 + 10 + 'svh';
byId('fit-prev').disabled = byId('fit-next').disabled = fittings.length < 2;
const fitStage = byId('fits').firstElementChild;
fitStage.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
  const box = fitStage.getBoundingClientRect();
  fitStage.style.setProperty('--px', ((event.clientX - box.left) / box.width - .5).toFixed(3));
  fitStage.style.setProperty('--py', ((event.clientY - box.top) / box.height - .5).toFixed(3));
}, {signal});
let swipe = null;
byId('fit-pictures').addEventListener('pointerdown', event => { swipe = {x: event.clientX, y: event.clientY}; }, {signal});
byId('fit-pictures').addEventListener('pointerup', event => {
  if (!swipe) return;
  const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) showFit(activeFit + (dx < 0 ? 1 : -1));
}, {signal});
byId('fit-pictures').addEventListener('pointercancel', () => { swipe = null; }, {signal});
let scrollQueued = false;
let journalRange = 0;
const productRows = [];
function measureScroll() {
  scrollQueued = false;
  const chapter = byId('fits');
  if(fittings.length){
   const range = Math.max(1,chapter.offsetHeight - chapter.firstElementChild.offsetHeight);
   const progress = Math.min(1, Math.max(0, -chapter.getBoundingClientRect().top / range));
   const index = Math.min(fittings.length - 1, Math.floor(progress * fittings.length));
   if (index !== scrollFit) {showFit(index);scrollFit=index;}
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
  requestAnimationFrame(()=>{if(!signal.aborted)measureScroll()});
}
addEventListener('scroll', queueScroll, {passive:true,signal});
addEventListener('resize', queueScroll,{signal});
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
    cleanups.push(()=>{clearTimeout(timer);film?.ctrl.destroy();film=null});
    const enter=()=>{clearTimeout(timer);
      if(!film&&flat.naturalWidth&&worn.naturalWidth&&window.FormFourCinema){const ctrl=FormFourCinema.attach(photo,flat,worn,{pair:true,start:wornFirst?1:0,stage:button});if(ctrl)film={ctrl}}
      film?.ctrl.setMode(!wornFirst)};
    const leave=()=>{if(!film)return;film.ctrl.setMode(!!wornFirst);timer=setTimeout(()=>{film?.ctrl.destroy();film=null},900)};
    button.addEventListener('pointerenter',enter);button.addEventListener('focus',enter);
    button.addEventListener('pointerleave',leave);button.addEventListener('blur',leave);
  }
  const meta = make('span', 'product-meta', product.name);
  const price=make('small','',money(product.price));
  price.dataset.priceOf=product.id;
  meta.append(price);
  button.append(photo, meta);
  button.onclick = () => openProduct(product);
  return button;
}
function createProductRow(id, title, products, wornFirstSlots) {
  const section = byId(id);
  section.hidden=!products.length;
  if(!products.length)return;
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
  window.addEventListener('resize', measure,{signal});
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
  byId('spotlight-price').textContent=money(spotlight.price);
  byId('spotlight-price').dataset.priceOf=spotlight.id;
  spot.onclick=byId('spotlight-inspect').onclick=()=>openProduct(spotlight);
}
if(!catalogue.length)byId('selection').append(make('p','catalogue-empty','The collection will appear here when pieces are available.'));

const journal = byId('journal-track');
const editorial=catalogue.filter(p=>p.worn).map(p=>({image:p.worn,caption:p.name,kind:'model'}));
byId('journal').hidden=!editorial.length;
byId('journal-source').hidden=true;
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
  journalRange = Math.max(0,journal.scrollWidth - journal.clientWidth);
  byId('journal').style.setProperty('--travel', (reducedMotion.matches ? 0 : journalRange) + 'px');
}
journal.addEventListener('scroll', galleryVisibility, {passive:true,signal});
window.addEventListener('resize', () => {measureJournal(); galleryVisibility();},{signal});
reducedMotion.addEventListener('change', measureJournal,{signal});
measureJournal();
galleryVisibility();

// Cards and portraits rise into place as they enter the viewport.
if (!reducedMotion.matches) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.add('is-in');
      reveal.unobserve(entry.target);
    }
  }, {threshold: .12});
  document.querySelectorAll('.wardrobe-page .product-card, .journal-photo, .spotlight').forEach((node, i) => {
    node.classList.add('reveal');
    node.style.setProperty('--order', i % 4);
    reveal.observe(node);
  });
  cleanups.push(() => reveal.disconnect());
}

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
  },{signal});
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  },{signal});
});
function preview(src,label){
  byId('editorial-image').hidden=false;
  byId('editorial-image').src=src;
  byId('editorial-image').alt=label;
  byId('editorial-caption').textContent=label;
  showDialog('editorial');
}
function openProduct(product){
  if(!product||!window.FormFourStore.openProduct(product.id))toast('This piece is currently unavailable.');
}
return ()=>{listeners.abort();cleanups.forEach(fn=>fn());};
}
})();
