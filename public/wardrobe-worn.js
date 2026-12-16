'use strict';
// "See it worn": the selected garment opens like an iris into its approved studio
// photograph. Both images are the same real product; nothing is generated here.
(()=>{
 const section=document.querySelector('#rail'),controls=document.querySelector('.rack-controls');
 if(!section||!controls)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),node=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n};
 const open=node('button','worn-open','See it worn');open.type='button';open.hidden=true;open.setAttribute('aria-haspopup','dialog');
 controls.insertBefore(open,controls.querySelector('#rack-next'));
 const veil=node('div','worn-veil'),img=node('img'),cap=node('p'),shut=node('button','worn-shut','Back to the rail ×');
 veil.setAttribute('role','dialog');veil.setAttribute('aria-label','Worn by a model');veil.hidden=true;img.alt='';img.draggable=false;shut.type='button';
 veil.append(img,cap,shut);section.append(veil);
 let from=null;
 function sync(){const src=section.dataset.worn;open.hidden=!src;if(!veil.hidden&&!src)close()}
 new MutationObserver(sync).observe(section,{attributes:true,attributeFilter:['data-worn']});sync();
 function origin(){const b=document.querySelector('.wardrobe-hanger[aria-pressed="true"]')?.getBoundingClientRect(),r=section.getBoundingClientRect();return b?((b.left+b.width/2-r.left)/r.width*100).toFixed(1)+'% '+((b.top+b.height*.45-r.top)/r.height*100).toFixed(1)+'%':'50% 50%'}
 function show(){
  const src=section.dataset.worn;if(!src)return;
  const probe=new Image();probe.onerror=()=>{open.hidden=true};probe.onload=()=>reveal(src);probe.src=src;
 }
 function reveal(src){
  img.src=src;img.alt=section.dataset.wornName+' on a model';cap.textContent=section.dataset.wornName;from=document.activeElement;
  veil.style.setProperty('--at',origin());veil.hidden=false;section.classList.add('is-worn');
  if(reduced.matches){veil.classList.add('on')}else requestAnimationFrame(()=>requestAnimationFrame(()=>veil.classList.add('on')));
  shut.focus({preventScroll:true});
 }
 function close(){
  veil.classList.remove('on');section.classList.remove('is-worn');
  const done=()=>{veil.hidden=true};if(reduced.matches)done();else setTimeout(done,800);
  (from&&document.contains(from)?from:open).focus?.({preventScroll:true});
 }
 open.addEventListener('click',show);shut.addEventListener('click',close);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!veil.hidden&&!document.querySelector('dialog[open]'))close()});
 img.addEventListener('error',()=>{close();open.hidden=true});
})();
