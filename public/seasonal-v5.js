'use strict';
// V1 Pairwell layout and conveyor. Current catalog, upload and checkout stay in app.js.
(()=>{
const section=$('#seasonal'),stage=$('#seasonStage'),image=$('#seasonImage'),choices=$('#seasonChoices'),detailBox=$('#seasonDetail'),kindPick=$('#uploadKind'),kindSelect=kindPick.querySelector('select');
section.classList.add('classic-pairs');
const heading=el('h2',undefined,'classic-pair-heading');heading.append('One couple.',document.createElement('br'),'Every season.');
const label=el('div','01 / PAIRWELL — SEASONAL STUDIES','classic-label');
const wear=el('aside',undefined,'classic-wear'),wearTitle=el('small','NOW WEARING'),wearArt=el('div'),wearName=el('p');wear.append(wearTitle,wearArt,wearName);
section.prepend(label,heading);const v1Link=el('a','Original V1 reference ↗','classic-reference-link');v1Link.href='/classic-v1.html#pairs';section.append(v1Link);section.append(wear);
let cards=[],drag=null,offset=0,last=performance.now(),kind='',key='',raf=0,canvas=null;
function choose(i){season=i;resetPreview();seasonal()}
kindSelect.onchange=()=>{kind=kindSelect.value;seasonal()};
function wipe(old,incoming){
 cancelAnimationFrame(raf);canvas?.remove();canvas=null;
 if(!old||reduced)return;
 old.style.clipPath='';old.classList.add('classic-out');old.setAttribute('aria-hidden','true');image.prepend(old);
 incoming.style.zIndex=2;old.style.zIndex=1;
 const cv=el('canvas',undefined,'classic-bolt');cv.setAttribute('aria-hidden','true');image.append(cv);canvas=cv;
 const r=image.getBoundingClientRect(),ir=incoming.getBoundingClientRect(),ctx=cv.getContext('2d');
 if(!ctx||!r.width||!r.height){old.remove();cv.remove();return}
 cv.width=Math.round(r.width);cv.height=Math.round(r.height);const dx=ir.left-r.left,dy=ir.top-r.top,start=performance.now();
 incoming.style.clipPath='inset(0 100% 0 0)';
 function frame(t){const p=Math.min(1,(t-start)/1050),x=(p*p*(3-2*p)*1.12-.06)*cv.width,pts=Array.from({length:27},(_,k)=>[x+(Math.random()-.5)*18,k/26*cv.height]);incoming.style.clipPath='polygon(0 0,'+pts.map(([a,b])=>(a-dx)+'px '+(b-dy)+'px').join(',')+',0 100%)';ctx.clearRect(0,0,cv.width,cv.height);for(const [color,w] of [['#8f8cff88',12],['#aaa7ff',4],['white',1]]){ctx.beginPath();pts.forEach(([a,b],k)=>k?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.strokeStyle=color;ctx.lineWidth=w;ctx.shadowColor='#8f8cff';ctx.shadowBlur=15;ctx.stroke()}if(p<1)raf=requestAnimationFrame(frame);else{incoming.style.clipPath='';incoming.style.zIndex='';old.remove();cv.remove();canvas=null}}
 raf=requestAnimationFrame(frame)
}
function makeCard(p,i){const b=btn('',()=>{},'classic-paircard');b.append(garment(p),el('span',p.name));b.setAttribute('aria-label','Select '+p.name);b.setAttribute('aria-pressed',String(i===season));
 b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(i)}};
 b.onpointerdown=e=>{if(drag||!e.isPrimary||e.button)return;e.preventDefault();b.setPointerCapture(e.pointerId);const g=b.cloneNode(true);g.classList.add('classic-ghost');g.style.transform='none';document.body.append(g);drag={b,g,i,x:e.clientX,y:e.clientY,moved:false};b.style.opacity='.35';move(e)};
 function move(e){if(drag?.b!==b)return;drag.moved ||= Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5;const r=stage.getBoundingClientRect(),inside=e.clientX>r.left&&e.clientX<r.right&&e.clientY>r.top&&e.clientY<r.bottom;Object.assign(drag.g.style,{left:(e.clientX-65)+'px',top:(e.clientY-65)+'px',background:inside?'transparent':'#faf5f3'});drag.g.querySelector('span').style.opacity=inside?'0':'1';drag.inside=inside}
 b.onpointermove=move;b.onpointerup=()=>{if(drag?.b!==b)return;const d=drag;drag=null;b.style.opacity='';d.g.remove();if(!d.moved||d.inside)choose(i)};b.onpointercancel=()=>{if(drag?.b===b){drag.g.remove();drag=null;b.style.opacity=''}};
 return b
}
window.seasonal=function(){
 const list=group('seasonal'),p=list[season%Math.max(1,list.length)];if(!localImage)kind='';
 kindPick.hidden=!localImage;kindSelect.value=kind||p?.kind||'hood';
 const next=[p?.id,p?.image,p?.pair_image,p?.color,localImage,kind].join('|'),changed=next!==key,old=changed?image.querySelector(':scope>:not(.classic-out):not(canvas)'):null;
 key=next;cancelAnimationFrame(raf);canvas=null;image.replaceChildren();detailBox.replaceChildren();wearArt.replaceChildren();
 if(p){detailBox.append(el('small',String(season+1).padStart(2,'0')+' / '+String(list.length).padStart(2,'0')),el('h3',p.name),el('p',p.description),el('p',money(p.price)),btn('Shop piece',()=>detail(p),'primary'),btn('Next →',()=>choose((season+1)%list.length),'outline'));wearArt.append(garment(p));wearName.textContent=p.name}
 else{detailBox.append(el('p','Add seasonal pieces in admin.'));wearName.textContent='No piece selected'}
 wear.hidden=!p;
 // The V1 art was made of complete paired photographs. Only show a real paired image when supplied for that product.
 let incoming;
 if(p?.pair_image&&!localImage){incoming=el('img',undefined,'classic-pair-photo');incoming.src=p.pair_image;incoming.alt=p.name+' — paired styling photograph';$('#pairMode').textContent='PAIRED STYLING / PRODUCT PHOTOGRAPH'}
 else if(p||localImage){incoming=el('div',undefined,'pair-models');const item={...(p||{name:'Preview',color:'#888888'}),kind:kind||p?.kind||'hood'};for(let i=0;i<2;i++)incoming.append(pairFigure(item,i));$('#pairMode').textContent='ILLUSTRATED STYLING / NOT A FIT SIMULATION'}
 else $('#pairMode').textContent='ADD A PIECE TO BEGIN';
 if(incoming){image.append(incoming);if(changed)wipe(old,incoming)}
 choices.replaceChildren();cards=[];if(list.length){const count=Math.max(16,Math.ceil(16/list.length)*list.length);for(let i=0;i<count;i++){const b=makeCard(list[i%list.length],i%list.length);choices.append(b);cards.push(b)}}
};
stage.addEventListener('drop',e=>{const f=e.dataTransfer.files[0];if(f)$('#testImage').onchange({target:{files:[f]}})});
function tick(t){const dt=Math.min(50,t-last);last=t;const w=section.clientWidth,m=w<750,step=m?104:146;if(!drag&&!reduced&&!document.hidden)offset+=dt*step/8000;cards.forEach((b,k)=>{const x=((k*step+offset)%(cards.length*step))-step*2,y=m?section.clientHeight-260:120+x*.46;b.style.transform='translate('+x+'px,'+y+'px)';b.tabIndex=x>-step&&x<w?0:-1});requestAnimationFrame(tick)}
requestAnimationFrame(tick)
})();
