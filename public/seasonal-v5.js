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

function transition(old){
  if(reduced||!image.firstChild)return;
  const ease='cubic-bezier(.16,.84,.24,1)';
  if(old){old.classList.add('look-out');old.setAttribute('aria-hidden','true');image.append(old);
    old.animate([{opacity:1,transform:'none',filter:'blur(0)'},{opacity:0,transform:'translateX(-7%) scale(.94)',filter:'blur(8px)'}],{duration:480,easing:'ease-in',fill:'forwards'}).onfinish=()=>old.remove()}
  image.firstChild.animate([{opacity:0,transform:'translateX(6%) scale(1.06)'},{opacity:1,transform:'none'}],{duration:800,easing:ease});
  image.firstChild.querySelectorAll('.pair-garment').forEach((g,i)=>g.animate([{opacity:0,translate:'0 -34px',clipPath:'inset(0 0 100% 0)'},{opacity:1,translate:'0 0',clipPath:'inset(-10% -10% -10% -10%)'}],{duration:760,delay:180+i*140,easing:ease,fill:'backwards'}));
  stage.classList.remove('pair-swap');void stage.offsetWidth;stage.classList.add('pair-swap');
}

window.seasonal=function(){
  const list=group('seasonal'),p=list[season%Math.max(1,list.length)],d=$('#seasonDetail');
  if(!localImage)uploadKind='';
  const kind=uploadKind||p?.kind||'hood';kindPick.hidden=!localImage;kindSelect.value=kind;
  const photo=p?.pair_image&&!localImage,key=[p?.id,p?.image,p?.pair_image,p?.color,p?.kind,localImage,localImage&&kind].join('|');
  const changed=key!==shownKey,hadFocus=choices.contains(document.activeElement);
  const old=changed&&shownKey?image.querySelector(':scope>:not(.look-out)'):null;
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
