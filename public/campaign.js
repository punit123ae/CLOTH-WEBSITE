'use strict';
(()=>{
 const roots={
  hero:'https://images.pexels.com/photos/37233411/pexels-photo-37233411/free-photo-of-elegant-woman-posing-in-fashion-studio.jpeg?auto=compress&cs=tinysrgb&w=2200',
  mobile:'https://images.pexels.com/photos/34460726/pexels-photo-34460726.jpeg?auto=compress&cs=tinysrgb&w=900',
  one:'https://images.pexels.com/photos/13808617/pexels-photo-13808617.jpeg?auto=compress&cs=tinysrgb&w=1000',
  two:'https://images.pexels.com/photos/36976479/pexels-photo-36976479/free-photo-of-portrait-of-woman-in-fashion-studio-setting.jpeg?auto=compress&cs=tinysrgb&w=700'
 };
 const categoryDefaults=[
  {collection:'seasonal',image:'https://images.pexels.com/photos/28593649/pexels-photo-28593649/free-photo-of-fashion-editorial-modern-style-in-studio.jpeg?auto=compress&cs=tinysrgb&w=1300',credit:'David Mosquera / Pexels',creditUrl:'https://www.pexels.com/photo/fashion-editorial-modern-style-in-studio-28593649/',description:'A considered edit of pieces for everyday wear.'},
  {collection:'lookbook',image:'https://images.pexels.com/photos/13808617/pexels-photo-13808617.jpeg?auto=compress&cs=tinysrgb&w=900',credit:'Dennis Truong / Pexels',creditUrl:'https://www.pexels.com/photo/fashion-model-during-a-photo-shoot-in-a-dark-studio-13808617/',description:'A changing view of form, proportion and movement.'},
  {collection:'studio',image:'https://images.pexels.com/photos/36976479/pexels-photo-36976479/free-photo-of-portrait-of-woman-in-fashion-studio-setting.jpeg?auto=compress&cs=tinysrgb&w=900',credit:'Oscar Steiner / Pexels',creditUrl:'https://www.pexels.com/photo/portrait-of-woman-in-fashion-studio-setting-36976479/',description:'Explore colour and material through the collection.'},
  {collection:'rail',image:'https://images.pexels.com/photos/34460726/pexels-photo-34460726.jpeg?auto=compress&cs=tinysrgb&w=900',credit:'Alena Evseenko / Pexels',creditUrl:'https://www.pexels.com/photo/fashionable-woman-in-sunlit-outdoor-portrait-34460727/',description:'Discover the pieces moving through the wardrobe.'}
 ];
 const q=s=>document.querySelector(s),text=(node,value)=>{if(node&&value)node.textContent=value},media=matchMedia('(prefers-reduced-motion: reduce)');
 let latest=null;
 const productFor=id=>latest?.products?.find(p=>p.id===id&&p.active!==false)||null;
 function categoryTarget(key,target,productId){
  const product=productFor(productId);
  if(product&&productId){window.FormFourStore?.openProduct(product.id);return}
  if(target&&target!=='#shop'){q(target)?.scrollIntoView({behavior:media.matches?'instant':'smooth',block:'start'});return}
  window.FormFourStore?.selectCollection(key);
 }
 function imageWithFallback(img,src,backup){
  if(!img)return;
  img.onerror=()=>{img.onerror=null;img.src=backup};
  img.src=src||backup;
 }
 function update(data){
  latest=data||{};
  const settings=latest.settings||{},campaign=latest.campaign?.mode==='custom'?latest.campaign:null,hero=campaign?.hero||{};
  const newOpening=Boolean(q('#home.opening-hero'));
  const desktop=hero.desktopImage||roots.hero,mobileSrc=hero.mobileImage||hero.desktopImage||roots.mobile;
  const image=q('#campaignImage'),source=q('#campaignMobileSource'),video=q('#campaignVideo'),credit=q('#campaignPhotoCredit');
  if(!newOpening){
  if(image){imageWithFallback(image,desktop,roots.hero);image.alt=hero.desktopImage?'FORM FOUR campaign photograph':'Licensed editorial fashion portrait by Khánh LP for Pexels; the model is not FORM FOUR talent or an endorser';image.style.setProperty('--hero-x',(hero.focalX??55)+'%');image.style.setProperty('--hero-y',(hero.focalY??32)+'%');image.style.setProperty('--hero-mobile-x',(hero.mobileFocalX??54)+'%');image.style.setProperty('--hero-mobile-y',(hero.mobileFocalY??28)+'%')}
  if(source)source.srcset=mobileSrc;
  if(credit){credit.hidden=Boolean(hero.desktopImage);credit.href='https://www.pexels.com/photo/elegant-woman-posing-in-fashion-studio-37233411/';credit.textContent='Photo: Khánh LP / Pexels · Editorial stock image; model is not FORM FOUR talent or an endorser.'}
  imageWithFallback(q('#campaignPlateOne'),roots.one,roots.one);imageWithFallback(q('#campaignPlateTwo'),roots.two,roots.two);
  }
  const title=hero.title||settings.tagline||'Made to be worn.';
  text(q('#tagline'),title);text(q('#intro'),hero.description||settings.intro||'A considered wardrobe. Four perspectives on everyday dressing.');
  const cta=q('#campaignCta'),ctaLabel=hero.ctaLabel||settings.hero_cta||'Shop the collection';
  const linked=Boolean(hero.productId&&productFor(hero.productId)),target=['#categories','#new-arrivals'].includes(hero.ctaTarget)?'#shop':(hero.ctaTarget||'#shop');
  const setLabel=(node,label)=>node?.replaceChildren(document.createTextNode(label+' '),Object.assign(document.createElement('span'),{textContent:'↗'}));
  if(newOpening){
   const shopping=q('#openingShop'),customTarget=linked||target!=='#shop';
   if(shopping)setLabel(shopping,customTarget?'Shop the collection':ctaLabel);
   if(cta){cta.hidden=!customTarget;setLabel(cta,hero.ctaLabel||'Explore the campaign');cta.href=target;cta.onclick=e=>{if(linked){e.preventDefault();window.FormFourStore?.openProduct(hero.productId)}}}
  }else if(cta){setLabel(cta,ctaLabel);cta.href=target;cta.onclick=e=>{if(linked){e.preventDefault();window.FormFourStore?.openProduct(hero.productId)}}}
  if(video&&!newOpening){
   video.classList.remove('ready');video.pause();video.removeAttribute('src');video.load();
   if(hero.video){video.src=hero.video;video.poster=desktop;video.onloadeddata=()=>video.classList.add('ready');video.onerror=()=>video.classList.remove('ready')}
  }
  document.querySelectorAll('[data-collection]').forEach(n=>text(n,settings[n.dataset.collection]||n.textContent));
  const customRows=campaign?.categories||[];
  categoryDefaults.forEach(base=>{
   const row=customRows.find(x=>x.collection===base.collection)||{},key=base.collection,card=q('[data-category="'+key+'"]'),img=card?.querySelector('.category-image img'),caption=card?.querySelector('.category-caption'),button=card?.querySelector('.category-arrow'),creditNode=card?.querySelector('.category-credit');
   if(!card||!img)return;
   const fallback=base.image,usingUploaded=Boolean(row.image),currentLabel=settings[key]||key;
   imageWithFallback(img,row.image||fallback,fallback);
   img.alt=usingUploaded?(row.headline||currentLabel)+' campaign photograph for FORM FOUR':base.credit.split(' / ')[0]+' / Pexels editorial photograph; not a FORM FOUR product or endorsement';
   card.style.setProperty('--category-x',(row.focalX??50)+'%');card.style.setProperty('--category-y',(row.focalY??50)+'%');
   const heading=card.querySelector('h3');text(heading,row.headline||currentLabel);
   if(caption){let desc=card.querySelector('.category-description');if(!desc){desc=document.createElement('p');desc.className='category-description';caption.after(desc)}desc.textContent=row.description||base.description}
   if(button){const label=row.ctaLabel||'Explore';button.textContent=label+' ↗';button.setAttribute('aria-label',label+' '+(row.headline||currentLabel));button.onclick=()=>categoryTarget(key,row.ctaTarget,row.productId)}
   card.querySelectorAll('[data-collection-nav]').forEach(control=>{control.onclick=()=>categoryTarget(key,'#shop','')});
   if(creditNode){creditNode.hidden=usingUploaded;creditNode.href=base.creditUrl;creditNode.textContent=base.credit}
   let linked=card.querySelector('.category-product-link');
   const product=productFor(row.productId);
   if(product){if(!linked){linked=document.createElement('button');linked.type='button';linked.className='category-product-link';card.append(linked)}linked.textContent='View linked piece · '+product.name;linked.onclick=()=>window.FormFourStore?.openProduct(product.id)}
   else linked?.remove();
  });
  renderArrivals(latest.products||[],settings);
  const ioTarget=q('#home');
  if(!newOpening&&video&&hero.video&&ioTarget&&'IntersectionObserver'in window&&!media.matches){
   const io=new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting){if(!video.dataset.held)video.play().catch(()=>{})}else video.pause()}},{threshold:.12});io.observe(ioTarget);
  }
 }
 function money(value,currency='INR'){try{return new Intl.NumberFormat('en-IN',{style:'currency',currency,maximumFractionDigits:2}).format((Number(value)||0)/100)}catch{return String(value)}}
 function renderArrivals(products,settings){
  const host=q('#newArrivalGrid');if(!host)return;
  const rows=products.filter(p=>p&&p.active!==false&&(p.image||(p.images||[]).length)).slice(0,10);
  host.replaceChildren();
  if(!rows.length){const msg=document.createElement('p');msg.className='arrival-empty';msg.textContent='New product photography will appear here as the collection is added.';host.append(msg);return}
  for(const p of rows){
   const card=document.createElement('article');card.className='arrival-card';card.setAttribute('data-id',p.id);
   const open=document.createElement('button');open.type='button';open.className='arrival-open';open.setAttribute('aria-label','Inspect '+p.name);
   const img=document.createElement('img');img.src=p.image||(p.images||[])[0];img.alt=p.name+' — product photograph';img.loading='lazy';img.onerror=()=>{const next=(p.images||[]).find(x=>x!==img.src);if(next){img.src=next}else card.remove()};open.append(img);open.onclick=()=>window.FormFourStore?.openProduct(p.id);
   const meta=document.createElement('div');meta.className='arrival-meta';
   const name=document.createElement('button');name.type='button';name.textContent=p.name;name.onclick=()=>window.FormFourStore?.openProduct(p.id);
   const price=document.createElement('strong');price.textContent=money(p.price,settings.currency||'INR');meta.append(name,price);
   const detail=document.createElement('p');detail.className='arrival-detail';detail.textContent=(settings[p.collection]||p.collection)+(p.id.startsWith('demo-')?' · Sample':'');
   card.append(open,meta,detail);host.append(card);
  }
 }
 function motion(){
  const rm=media,home=q('#home');
  if(!home||home.classList.contains('opening-hero'))return;
  const updateShift=()=>{const r=home.getBoundingClientRect(),p=Math.min(1,Math.max(0,-r.top/Math.max(1,r.height)));home.style.setProperty('--campaign-shift',(-p*30)+'px')};
  let raf=0;addEventListener('scroll',()=>{if(!raf&&!rm.matches)raf=requestAnimationFrame(()=>{raf=0;updateShift()})},{passive:true});updateShift();
  if('IntersectionObserver'in window){const io=new IntersectionObserver(entries=>entries.forEach(e=>e.target.classList.toggle('is-visible',e.isIntersecting)),{threshold:.08,rootMargin:'0px 0px -7% 0px'});document.querySelectorAll('.chapter').forEach(n=>io.observe(n))}
 }
 window.FormFourCampaign={update};
 addEventListener('DOMContentLoaded',motion,{once:true});
})();
