'use strict';
// The catalogue is the entire default scroll path. Studio experiences remain
// accessible only when the visitor explicitly chooses one or follows a deep link.
(()=>{
 const rooms=[...document.querySelectorAll('.retail-room[data-room]')];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const shop=document.querySelector('#shop');
 const show=(hash,scroll=true)=>{
  const chosen=rooms.find(r=>'#'+r.dataset.room===hash);
  if(!chosen)return false;
  for(const room of rooms){
   room.hidden=room!==chosen;
   room.querySelector('section')?.classList.toggle('is-open',room===chosen);
  }
  dispatchEvent(new Event('resize'));
  if(scroll)chosen.scrollIntoView({behavior:reduced.matches?'auto':'smooth',block:'start'});
  return true;
 };
 const hide=()=>{
  for(const room of rooms){room.hidden=true;room.querySelector('section')?.classList.remove('is-open')}
  dispatchEvent(new Event('resize'));
 };
 document.addEventListener('click',e=>{
  const close=e.target.closest?.('[data-close-room]');
  if(close){hide();history.replaceState(null,'','#shop');shop?.scrollIntoView({behavior:reduced.matches?'auto':'smooth'});document.querySelector('#retailShopTitle')?.focus({preventScroll:true});return}
  const a=e.target.closest?.('a[href^="#"]');if(!a)return;
  if(show(a.getAttribute('href'))){e.preventDefault();history.replaceState(null,'',a.getAttribute('href'))}
  else if(['#shop','#home'].includes(a.getAttribute('href')))hide();
 });
 addEventListener('hashchange',()=>{if(!show(location.hash))hide()});
 const campaign=window.FormFourCampaign,original=campaign?.update;
 if(original)campaign.update=data=>{original(data);window.FormFourOpening?.update(data)};
 show(location.hash);
})();
