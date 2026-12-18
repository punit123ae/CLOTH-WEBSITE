'use strict';
// A permanent still: the only alternative is an explicitly published campaign photo.
(()=>{
 const home=document.querySelector('#home.opening-hero');if(!home)return;
 const q=s=>home.querySelector(s),picture=q('.campaign-picture'),source=q('#campaignMobileSource'),image=q('#campaignImage');
 let revision=0,signature='';
 function update(data={}){
  const hero=data.campaign?.mode==='custom'?(data.campaign.hero||{}):{};
  home.classList.toggle('opening-long',(hero.title||data.settings?.tagline||'Made to be worn.').length>48);
  const next=[hero.desktopImage||hero.mobileImage||'',hero.mobileImage||hero.desktopImage||'',hero.focalX??50,hero.focalY??50,hero.mobileFocalX??50,hero.mobileFocalY??50];
  const key=JSON.stringify(next);if(key===signature)return;signature=key;
  const run=++revision;picture.hidden=true;image.onload=image.onerror=null;source.removeAttribute('srcset');image.removeAttribute('src');
  for(const [index,name] of [[2,'--hero-x'],[3,'--hero-y'],[4,'--hero-mobile-x'],[5,'--hero-mobile-y']])image.style.setProperty(name,next[index]+'%');
  if(!next[0])return;
  image.onload=()=>{if(run===revision)picture.hidden=false};
  image.onerror=()=>{if(run===revision)picture.hidden=true};
  source.srcset=next[1];image.src=next[0];
 }
 window.FormFourOpening={update};
})();
