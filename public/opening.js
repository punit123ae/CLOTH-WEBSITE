'use strict';
// Short, permanent brand film. Never reads product imagery or manufactures
// an orderable item; the actual catalogue lives immediately below the hero.
(()=>{
 const home=document.querySelector('#home.opening-hero');if(!home)return;
 const q=s=>home.querySelector(s),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const ambient=q('#openingAmbient'),video=q('#campaignVideo'),picture=q('.campaign-picture'),source=q('#campaignMobileSource'),image=q('#campaignImage');
 const motion=q('#openingMotion'),icon=q('#openingMotionIcon'),connection=navigator.connection;
 let visible=!('IntersectionObserver'in window),held=false,ambientFailed=false,campaignFailed=false,photoPending=false,photoReady=false;
 let campaignSrc='',desktopSrc='',mobileSrc='',revision=0,signature='';
 function selection(){
  if(campaignSrc&&!campaignFailed)return {node:video,src:campaignSrc};
  if(photoReady||photoPending)return null;
  if(!ambientFailed)return {node:ambient,src:ambient.dataset.src};
  return null;
 }
 const shouldPlay=()=>visible&&!document.hidden&&!held&&!reduced.matches&&!connection?.saveData;
 function sync(){
  const chosen=selection(),allowed=shouldPlay();
  for(const node of [ambient,video]){
   if(allowed&&chosen?.node===node&&chosen.src){
    if(node.getAttribute('src')!==chosen.src){node.src=chosen.src;node.load()}
    node.play().catch(error=>{if(error?.name==='NotAllowedError'&&shouldPlay()&&selection()?.node===node){held=true;sync()}});
   }else node.pause();
  }
  motion.hidden=!chosen||reduced.matches||Boolean(connection?.saveData);
  motion.setAttribute('aria-pressed',String(held));motion.setAttribute('aria-label',held?'Play background motion':'Pause background motion');
  icon.textContent=held?'▷':'Ⅱ';
 }
 const pause=()=>{ambient.pause();video.pause()};
 ambient.addEventListener('playing',()=>ambient.classList.add('ready'));
 ambient.addEventListener('error',()=>{ambientFailed=true;ambient.classList.remove('ready');sync()});
 video.addEventListener('playing',()=>{if(campaignSrc&&video.getAttribute('src')===campaignSrc&&!campaignFailed)video.classList.add('ready')});
 video.addEventListener('error',()=>{campaignFailed=true;video.classList.remove('ready');sync()});
 motion.addEventListener('click',()=>{held=!held;sync()});
 document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);connection?.addEventListener?.('change',sync);
 if('IntersectionObserver'in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()},{threshold:.12}).observe(home);
 addEventListener('pagehide',pause);
 addEventListener('pageshow',sync);
 function resetCampaign(){
  video.pause();video.classList.remove('ready');video.removeAttribute('src');video.removeAttribute('poster');
  video.load();campaignFailed=false;picture.hidden=true;photoPending=photoReady=false;
  image.onload=image.onerror=null;source.removeAttribute('srcset');image.removeAttribute('src');
 }
 function update(data={}){
  const hero=data.campaign?.mode==='custom'?(data.campaign.hero||{}):{};
  const headline=hero.title||data.settings?.tagline||'Made to be worn.';
  home.classList.toggle('opening-long',headline.length>48);
  const next=[hero.desktopImage||hero.mobileImage||'',hero.mobileImage||hero.desktopImage||'',hero.video||'',hero.focalX??50,hero.focalY??45,hero.mobileFocalX??50,hero.mobileFocalY??50];
  const key=JSON.stringify(next);if(key===signature)return;signature=key;
  const run=++revision;resetCampaign();
  [desktopSrc,mobileSrc,campaignSrc]=next;
  for(const el of [image,video]){
   el.style.setProperty('--hero-x',next[3]+'%');el.style.setProperty('--hero-y',next[4]+'%');
   el.style.setProperty('--hero-mobile-x',next[5]+'%');el.style.setProperty('--hero-mobile-y',next[6]+'%');
  }
  if(desktopSrc){
   photoPending=true;
   image.onload=()=>{if(run!==revision)return;photoPending=false;photoReady=true;picture.hidden=false;sync()};
   image.onerror=()=>{if(run!==revision)return;photoPending=photoReady=false;picture.hidden=true;sync()};
   source.srcset=mobileSrc;image.src=desktopSrc;
   if(campaignSrc)video.poster=desktopSrc;
  }
  sync();
 }
 window.FormFourOpening={update};
 sync();

 // One skippable, non-blocking session intro. Deep links and reduced motion bypass it.
 let seen=true;
 try{seen=sessionStorage.getItem('ff-opening-folio')==='1';if(!seen&&!reduced.matches&&!location.hash)sessionStorage.setItem('ff-opening-folio','1')}catch{}
 if(seen||reduced.matches||location.hash)return;
 const overlay=document.createElement('div');overlay.className='ff-opening';
 const inner=document.createElement('div');inner.className='ff-opening-inner';inner.setAttribute('aria-hidden','true');
 const mark=document.createElement('span');mark.className='ff-opening-brand';mark.dataset.brand='';mark.dataset.logo='';mark.textContent=document.querySelector('.site-nav [data-brand]')?.textContent||'FORM FOUR';
 const line=document.createElement('i');line.className='ff-opening-line';inner.append(mark,line);
 const skip=document.createElement('button');skip.type='button';skip.className='ff-opening-skip';skip.textContent='Skip opening ↗';overlay.append(inner,skip);document.body.append(overlay);
 const dismiss=()=>{q('.campaign-copy').classList.add('opening-copy-reveal');clearTimeout(leaving);clearTimeout(done);overlay.remove();document.removeEventListener('keydown',key);document.removeEventListener('focusin',focus);reduced.removeEventListener('change',dismiss);removeEventListener('pagehide',dismiss)};
 const key=e=>{if(e.key==='Escape'||e.key==='Tab')dismiss()},focus=e=>{if(!overlay.contains(e.target))dismiss()};
 skip.addEventListener('click',dismiss);document.addEventListener('keydown',key);document.addEventListener('focusin',focus);reduced.addEventListener('change',dismiss);addEventListener('pagehide',dismiss);
 const leaving=setTimeout(()=>overlay.classList.add('is-leaving'),650),done=setTimeout(dismiss,1500);
})();
