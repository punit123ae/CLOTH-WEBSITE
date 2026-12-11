'use strict';
// Section 01 only. Overrides seasonal() from app.js; upload, reset and catalog logic stay there.
(()=>{
const stage=$('#seasonStage'),image=$('#seasonImage'),choices=$('#seasonChoices');
let shownKey='',dragged=false,dragging=false,uploadKind='';
const kindPick=$('#uploadKind'),kindSelect=kindPick.querySelector('select');
kindSelect.onchange=()=>{uploadKind=kindSelect.value;seasonal()};
const choose=i=>{season=i;resetPreview();seasonal()};
const stepTo=d=>{const n=group('seasonal').length;if(n>1)choose((season+d+n)%n)};

function figure(p,i){const f=pairFigure(p,i),c=f.querySelector('.pair-garment').classList;if(localImage)c.add('is-upload');else if(!p.image)c.add('is-illustrated');return f}

let wipeFrame=0,wipeCanvas=null;
function transition(old){
  cancelAnimationFrame(wipeFrame);wipeCanvas?.remove();wipeCanvas=null;
  const incoming=image.firstChild;
  if(reduced||!incoming||!old)return;
  // V1 Pairwell: keep both full looks in place and reveal the next with a moving lightning seam.
  old.classList.add('look-out');old.setAttribute('aria-hidden','true');
  image.prepend(old);incoming.style.zIndex='2';old.style.zIndex='1';
  const canvas=el('canvas',undefined,'pair-lightning');canvas.setAttribute('aria-hidden','true');image.append(canvas);wipeCanvas=canvas;
  const ctx=canvas.getContext('2d'),r=image.getBoundingClientRect();
  if(!ctx||!r.width||!r.height){old.remove();canvas.remove();return}
  const w=r.width,h=r.height,ir=incoming.getBoundingClientRect(),dx=ir.left-r.left,dy=ir.top-r.top,dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.scale(dpr,dpr);
  incoming.style.clipPath='inset(0 100% 0 0)';
  const start=performance.now();
  function frame(t){
    const p=Math.min(1,(t-start)/1050),x=(p*p*(3-2*p)*1.12-.06)*w;
    const pts=Array.from({length:27},(_,k)=>[x+Math.sin(k*2.4+t*.025)*7,k/26*h]);
    incoming.style.clipPath='polygon(0 0,'+pts.map(([a,b])=>(a-dx)+'px '+(b-dy)+'px').join(',')+',0 100%)';
    ctx.clearRect(0,0,w,h);
    for(const [color,width] of [['#aaa0ff55',12],['#b4a8ff',3],['#fff',1]]){
      ctx.beginPath();pts.forEach(([a,b],k)=>k?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.shadowColor='#afa3ff';ctx.shadowBlur=10;ctx.stroke();
    }
    if(p<1)wipeFrame=requestAnimationFrame(frame);
    else{incoming.style.clipPath='';incoming.style.zIndex='';old.remove();canvas.remove();wipeCanvas=null}
  }
  wipeFrame=requestAnimationFrame(frame);
}
let conveyorFrame=0,conveyorLast=0,conveyorHold=0,conveyorCarry=0;
function conveyor(){
  if(conveyorFrame||reduced)return;
  function tick(t){
    conveyorFrame=requestAnimationFrame(tick);const dt=Math.min(40,t-conveyorLast||0);conveyorLast=t;
    if(document.hidden||dragging||choices.matches(':hover,:focus-within')||t<conveyorHold||choices.getBoundingClientRect().bottom<0||choices.getBoundingClientRect().top>innerHeight)return;
    if(choices.scrollWidth<=choices.clientWidth+1)return;
    if(choices.scrollLeft>=choices.scrollWidth-choices.clientWidth-1)choices.scrollLeft=0;
    else{conveyorCarry+=dt*.034;const step=Math.floor(conveyorCarry);if(step){choices.scrollLeft+=step;conveyorCarry-=step}}
  }
  conveyorFrame=requestAnimationFrame(tick);
}
choices.addEventListener('pointerdown',()=>{conveyorHold=performance.now()+5500});
choices.addEventListener('wheel',()=>{conveyorHold=performance.now()+5500},{passive:true});
conveyor();

window.seasonal=function(){
  const list=group('seasonal'),p=list[season%Math.max(1,list.length)],d=$('#seasonDetail');
  if(!localImage)uploadKind='';
  const kind=uploadKind||p?.kind||'hood';kindPick.hidden=!localImage;kindSelect.value=kind;
  const photo=p?.pair_image&&!localImage,key=[p?.id,p?.image,p?.pair_image,p?.color,p?.kind,localImage,localImage&&kind].join('|');
  const changed=key!==shownKey,hadFocus=choices.contains(document.activeElement);
  const old=changed&&shownKey?image.querySelector(':scope>:not(.look-out):not(canvas)'):null;
  if(old){old.style.clipPath='';old.style.zIndex='';}
  cancelAnimationFrame(wipeFrame);wipeCanvas=null;
  shownKey=key;d.replaceChildren();choices.replaceChildren();image.replaceChildren();
  if(p){
    d.append(el('p','CURRENT STUDY / '+String(season+1).padStart(2,'0')+' OF '+String(list.length).padStart(2,'0'),'kicker'),el('h3',p.name),el('p',p.description),btn('Shop piece · '+money(p.price),()=>detail(p),'primary'));
    list.forEach((x,i)=>{
      const b=btn('',()=>{if(!dragged)choose(i)},'choice'+(i===season?' selected':''));
      b.append(garment(x),el('span',x.name));b.title=x.name;
      b.setAttribute('aria-label','Style both models with '+x.name);b.setAttribute('aria-pressed',String(i===season));
      b.addEventListener('pointerdown',e=>startDrag(e,b,x.id));
      b.addEventListener('dragstart',e=>e.preventDefault());
      b.addEventListener('contextmenu',e=>e.preventDefault());
      choices.append(b);
    });
    if(hadFocus)choices.children[season]?.focus({preventScroll:true});
  }else d.append(el('p','No seasonal pieces. Add products in admin or test a local image.'));
  if(photo){
    const img=el('img',undefined,'pair-photo');img.src=p.pair_image;img.alt=p.name+' — paired styling photograph';image.append(img);
    $('#pairMode').textContent='PAIRED STYLING / PRODUCT PHOTOGRAPH';
  }else if(p||localImage){
    const models=el('div',undefined,'pair-models'),base=p||{name:'Test garment',color:'#888888'},item=localImage?{...base,kind}:base;
    models.append(figure(item,0),figure(item,1));image.append(models);
    $('#pairMode').textContent='ILLUSTRATED STYLING / NOT A FIT SIMULATION';
  }else $('#pairMode').textContent='ADD A PIECE TO BEGIN';
  stage.classList.toggle('has-photo',!!photo);
  $$('.season-arrow').forEach(a=>a.hidden=list.length<2);
  if(changed)transition(old);
};

// Mouse drags at once; touch and pen press and hold, so swipes still scroll.
function startDrag(e,source,id){
  if(dragging||!e.isPrimary||e.button)return;
  dragged=false;dragging=true;
  const x0=e.clientX,y0=e.clientY,mouse=e.pointerType==='mouse';let ghost,timer;
  const over=ev=>{const r=stage.getBoundingClientRect();return ev.clientX>=r.left&&ev.clientX<=r.right&&ev.clientY>=r.top&&ev.clientY<=r.bottom};
  const place=(x,y)=>ghost.style.transform=`translate3d(${x}px,${y}px,0) translate(-50%,-50%) rotate(${Math.max(-12,Math.min(12,(x-x0)/18))}deg)`;
  const lift=()=>{ghost=el('div',undefined,'drag-ghost');ghost.append(source.querySelector('img').cloneNode());document.body.append(ghost);place(x0,y0);stage.classList.add('drag-live');source.classList.add('lifted')};
  const block=ev=>{if(ghost&&ev.cancelable)ev.preventDefault()};
  const move=ev=>{
    if(ev.pointerId!==e.pointerId)return;
    const far=Math.hypot(ev.clientX-x0,ev.clientY-y0)>=8;
    if(!ghost){if(!far)return;if(!mouse)return stop();lift()}
    if(far)dragged=true;
    place(ev.clientX,ev.clientY);stage.classList.toggle('drop-ready',over(ev));
  };
  const end=ev=>{
    if(ev.pointerId!==e.pointerId)return;
    const drop=dragged&&ev.type==='pointerup'&&over(ev);
    stop();
    if(drop){const i=group('seasonal').findIndex(p=>p.id===id);if(i>=0)choose(i)}
  };
  function stop(){
    clearTimeout(timer);dragging=false;
    removeEventListener('pointermove',move);removeEventListener('pointerup',end);removeEventListener('pointercancel',end);source.removeEventListener('touchmove',block);
    ghost?.remove();source.classList.remove('lifted');stage.classList.remove('drag-live','drop-ready');
    setTimeout(()=>dragged=false);
  }
  addEventListener('pointermove',move);addEventListener('pointerup',end);addEventListener('pointercancel',end);
  if(!mouse){source.addEventListener('touchmove',block,{passive:false});timer=setTimeout(lift,250)}
}

// Ring parallax needs lengths; --rx/--ry from app.js are angles.
if(!reduced){
  const shift=(x,y)=>{stage.style.setProperty('--px',x+'px');stage.style.setProperty('--py',y+'px')};
  stage.addEventListener('pointermove',e=>{const r=stage.getBoundingClientRect();shift((.5-(e.clientX-r.left)/r.width)*20,(.5-(e.clientY-r.top)/r.height)*20)});
  stage.addEventListener('pointerleave',()=>shift(0,0));
}

// Image files dropped on the stage go through the existing upload validation.
stage.addEventListener('drop',e=>{const f=e.dataTransfer.files[0];if(f)$('#testImage').onchange({target:{files:[f]}})});

for(const [d,txt,name] of [[-1,'←','Previous piece'],[1,'→','Next piece']]){
  const a=btn(txt,()=>stepTo(d),'season-arrow '+(d<0?'prev':'next'));a.setAttribute('aria-label',name);a.hidden=true;stage.append(a);
}
})();
