'use strict';
// Editorial motion layer. It enriches existing catalogue-backed sections and leaves
// product, account, bag, checkout and admin actions in their original modules.
(()=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),nav=document.querySelector('.nav'),navLinks=nav?.querySelector('nav'),runway=document.querySelector('#runway'),rail=document.querySelector('#rail');
 if(!nav||!navLinks)return;

 // A brief first-visit brand opening, with an explicit skip and reduced-motion bypass.
 let openingSeen=false;try{openingSeen=sessionStorage.getItem('ff-atelier-opening')==='1';if(!reduced.matches&&!location.hash)sessionStorage.setItem('ff-atelier-opening','1')}catch{}
 if(!openingSeen&&!reduced.matches&&!location.hash){
  const opening=document.createElement('div'),inner=document.createElement('div'),mark=document.createElement('span'),sub=document.createElement('p'),skip=document.createElement('button');
  opening.className='atelier-opening';inner.className='atelier-opening-inner';mark.className='atelier-mark';mark.dataset.brand='';mark.dataset.logo='';mark.textContent='FORM / FOUR';sub.textContent='THE DIGITAL ATELIER';skip.type='button';skip.textContent='Skip opening ↗';inner.append(mark,sub);opening.append(inner,skip);document.body.append(opening);
  const dismiss=()=>{clearTimeout(timer);opening.remove();document.removeEventListener('keydown',key);document.removeEventListener('focusin',focus);reduced.removeEventListener('change',dismiss);removeEventListener('pagehide',dismiss)};
  const key=e=>{if(e.key==='Escape'||e.key==='Tab')dismiss()},focus=e=>{if(!opening.contains(e.target))dismiss()};
  skip.addEventListener('click',dismiss);document.addEventListener('keydown',key);document.addEventListener('focusin',focus);reduced.addEventListener('change',dismiss);addEventListener('pagehide',dismiss);
  const timer=setTimeout(dismiss,1650),brand=nav.querySelector('[data-brand]');if(brand?.querySelector('img'))mark.replaceChildren(brand.querySelector('img').cloneNode(true));
 }

 // Keep a subtle page-position cue while section transitions carry the story.
 const readingProgress=document.createElement('div');readingProgress.className='atelier-progress';readingProgress.setAttribute('aria-hidden','true');document.body.append(readingProgress);
 let progressFrame=0;const updateProgress=()=>{progressFrame=0;const max=document.documentElement.scrollHeight-innerHeight;readingProgress.style.setProperty('--atelier-scroll',max>0?Math.max(0,Math.min(1,scrollY/max)):0)};
 addEventListener('scroll',()=>{if(!progressFrame)progressFrame=requestAnimationFrame(updateProgress)},{passive:true});addEventListener('resize',updateProgress);updateProgress();

 // A compact mobile drawer, while keeping the same navigation anchors.
 navLinks.id='primaryNav';
 const menu=document.createElement('button');menu.type='button';menu.className='experience-menu';menu.textContent='☰';menu.setAttribute('aria-label','Open navigation');menu.setAttribute('aria-controls','primaryNav');menu.setAttribute('aria-expanded','false');
 nav.querySelector('.nav-actions')?.prepend(menu);
 menu.addEventListener('click',()=>{const open=nav.classList.toggle('menu-open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Close navigation':'Open navigation');menu.textContent=open?'×':'☰'});
 navLinks.addEventListener('click',e=>{if(e.target.closest('a')){nav.classList.remove('menu-open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open navigation');menu.textContent='☰'}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('menu-open')){nav.classList.remove('menu-open');menu.setAttribute('aria-expanded','false');menu.focus()}});

 // Pull one genuine, active catalogue photograph into each category row when present.
 const targets=[...document.querySelectorAll('.atelier-chapter-links a')];
 function refreshCategoryPhotographs(){
  if(typeof products==='undefined'||!Array.isArray(products))return;
  for(const link of targets){
   const category=link.getAttribute('href')==='#shop'?'seasonal':link.getAttribute('href')?.slice(1),product=products.find(p=>p.collection===category&&p.image);
   if(!product)continue;
   let frame=link.querySelector('.chapter-float');if(!frame){frame=document.createElement('span');frame.className='chapter-float';frame.setAttribute('aria-hidden','true');link.append(frame)}
   let img=frame.querySelector('img');if(!img){img=document.createElement('img');img.alt='';img.loading='lazy';img.decoding='async';frame.append(img)}
   if(img.src!==new URL(product.image,location.href).href)img.src=product.image;
  }
 }
 const grid=document.querySelector('#grid');if(grid)new MutationObserver(refreshCategoryPhotographs).observe(grid,{childList:true});
 refreshCategoryPhotographs();

 if(runway){
 // Keep the spatial archive's catalogue and controls; add a sticky editorial frame
 // on wide screens so scrolling through this chapter changes the focused product.
 const frame=document.createElement('div');frame.className='runway-frame';
 const progress=document.createElement('span');progress.className='runway-progress';progress.setAttribute('aria-hidden','true');frame.append(progress);
 [...runway.children].forEach(n=>frame.append(n));runway.append(frame);
 let scrollRaf=0,lastRunwayIndex=-1,manualUntil=0;
 const scrollRunway=()=>{
  scrollRaf=0;if(reduced.matches||innerWidth<=760||performance.now()<manualUntil||typeof window.setRunwayIndex!=='function')return;
  const r=runway.getBoundingClientRect(),travel=Math.max(1,runway.offsetHeight-innerHeight),t=Math.max(0,Math.min(1,-r.top/travel));
  const choices=products.filter(p=>document.querySelector('#runwayFilter').value==='all'||p.collection===document.querySelector('#runwayFilter').value);
  if(!choices.length)return;const index=Math.min(choices.length-1,Math.floor(t*choices.length));
  if(index!==lastRunwayIndex){lastRunwayIndex=index;window.setRunwayIndex(index)}
  progress.style.setProperty('--progress',(t*100)+'%');
 };
 addEventListener('scroll',()=>{if(!scrollRaf)scrollRaf=requestAnimationFrame(scrollRunway)},{passive:true});
 addEventListener('resize',scrollRunway);document.querySelector('#runwayPrev')?.addEventListener('click',()=>{manualUntil=performance.now()+1200});document.querySelector('#runwayNext')?.addEventListener('click',()=>{manualUntil=performance.now()+1200});document.querySelector('#runwayFilter')?.addEventListener('change',()=>{lastRunwayIndex=-1;scrollRunway()});
 runway.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')manualUntil=performance.now()+1200});

 }

 // In-view reveals are applied only to presentational blocks. No content or controls
 // are hidden from assistive technology, and reduced-motion users see the final state.
 const reveal=document.querySelectorAll('.atelier-chapters,.runway-head,.look-stage,.studio-grid,.rail-stage,.closing-note');
 if(!reduced.matches&&'IntersectionObserver'in window){const io=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('chapter-visible');io.unobserve(entry.target)}}),{threshold:.08,rootMargin:'0px 0px -4% 0px'});reveal.forEach(el=>io.observe(el))}else reveal.forEach(el=>el.classList.add('chapter-visible'));
})();
