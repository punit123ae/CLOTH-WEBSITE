'use strict';
// Section 04 only. Overrides rail() from app.js and owns its animation loop (app.js railItems stays empty).
// Pause button, speed slider, railStatus() and resume-on-close remain in app.js.
(()=>{
const stage=$('#railStage'),track=$('#railTrack'),section=$('#rail');section.classList.add('classic-rail');const label=el('div','04 / FORM FOUR — THE RAIL','classic-rail-label'),title=el('h2','Pieces in motion.','classic-rail-title');section.prepend(label,title);stage.setAttribute('role','region');stage.setAttribute('aria-label','Moving clothing rack');const progress=el('progress');progress.max=1;progress.value=0;progress.setAttribute('aria-label','Rail cycle position');section.querySelector('.rail-footer').append(progress);
// V1 Maison Verrel: a curved gold rail rather than a dark straight display.
const ns='http://www.w3.org/2000/svg',curve=document.createElementNS(ns,'svg'),line=document.createElementNS(ns,'path');curve.setAttribute('viewBox','0 0 1000 100');curve.setAttribute('preserveAspectRatio','none');curve.setAttribute('aria-hidden','true');curve.classList.add('classic-rail-curve');line.setAttribute('d','M0 5 Q500 145 1000 5');line.setAttribute('fill','none');line.setAttribute('stroke','#ad9568');line.setAttribute('stroke-width','4');line.setAttribute('vector-effect','non-scaling-stroke');curve.append(line);stage.append(curve);
const hanger='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 66"><defs><linearGradient id="w" x2="0" y2="1"><stop stop-color="#d6a56c"/><stop offset=".5" stop-color="#a4703f"/><stop offset="1" stop-color="#6b4322"/></linearGradient><linearGradient id="m" x2="1"><stop stop-color="#6f7274"/><stop offset=".45" stop-color="#f4f5f5"/><stop offset="1" stop-color="#7c8083"/></linearGradient></defs><path d="M80 38V28C80 22 92 21 92 12C92 2 69 1 69 13" fill="none" stroke="url(#m)" stroke-width="3.4" stroke-linecap="round"/><path d="M74 34H86C100 38 135 46 152 56Q158 63 149 64C128 55 104 49 80 49S32 55 11 64Q2 63 8 56C25 46 60 38 74 34Z" fill="url(#w)"/><path d="M16 56C40 45 62 39 80 39S120 45 144 56" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.5"/><rect x="75" y="32" width="10" height="7" rx="2" fill="url(#m)"/></svg>');
// The storefront API returns active products only. Keep image-less products in
// the rack too: garment() supplies the existing product-kind fallback.
const railCatalog=()=>group('rail');
let pieces=[],gap=205,offset=0,velocity=0,lastVelocity=0,width=0,key='',frame=0,previous=0,visible=true,drag=null,suppress=false,focusHold=false;
const cutCache=new Map();
// Cut a near-uniform edge-connected background without removing inner garment pixels.
function cutPhoto(url){return Promise.resolve(url)} // Preserve source pixels; transparent rack artwork is supplied explicitly.


function piece(p,i){
  const b=btn('',()=>{if(!suppress)preview(p)},'rp '+(p.image?'rp-photo':'rp-'+p.kind));b.setAttribute('aria-label','Inspect '+p.name);
  const hook=el('img',undefined,'rp-hanger'),cloth=el('span',undefined,'rp-cloth'),img=garment(p),shade=img.cloneNode(),tag=el('span',undefined,'rp-tag');
  hook.src=hanger;hook.alt='';shade.alt='';img.alt='';shade.className='rp-shade';img.className='rp-garment';
  for(const x of [hook,img,shade])x.draggable=false;
  cloth.append(img);const main=p.pair_image||p.image,alternate=p.images?.find(u=>u&&u!==p.image);let wanted=main;const show=url=>{wanted=url;cutPhoto(url).then(out=>{if(wanted===url&&b.isConnected){img.style.visibility='';img.src=out}})};if(main)show(main);if(alternate){b.addEventListener('pointerenter',()=>show(alternate));b.addEventListener('pointerleave',()=>show(main))}img.onerror=()=>{const fallback=garment({...p,image:''});fallback.className='rp-garment';fallback.draggable=false;fallback.alt='';img.replaceWith(fallback);shade.remove();b.classList.remove('rp-photo');tag.querySelector('small').textContent=money(p.price)};tag.append(el('strong',p.name),el('small',money(p.price)));
  b.addEventListener('keydown',e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;e.preventDefault();const available=pieces.filter(x=>x.shown),at=available.findIndex(x=>x.node===b);if(at>=0)available[(at+(e.key==='ArrowRight'?1:-1)+available.length)%available.length]?.node.focus()});
  b.addEventListener('focus',()=>{focusHold=true;$('#railState').textContent='Ⅱ PAUSED'});
  b.append(shade,hook,cloth,tag);b.addEventListener('pointerenter',()=>section.querySelector('.rail-footer>span').textContent=p.name);b.addEventListener('pointerleave',()=>section.querySelector('.rail-footer>span').textContent='Drag or swipe · Tab to browse · Enter to inspect');
  return {node:b,cloth,angle:0,spin:0,phase:i*1.7,shown:true};
}

window.rail=function(){
  const list=railCatalog();width=stage.clientWidth;
  if(!list.length){key='';pieces=[];track.replaceChildren(el('p','The next collection is coming soon.','empty'));$('#railState').textContent='COMING SOON';return}
  gap=matchMedia('(max-width:750px)').matches?90:120;
  // Enough copies that a piece only wraps while fully off stage; whole sets keep the order unbroken.
  const count=Math.max(list.length,Math.ceil((Math.ceil(width/gap)+4)/list.length)*list.length);
  const next=JSON.stringify([count,gap,settings.currency,list.map(p=>[p.id,p.name,p.price,p.image,p.color,p.kind,p.images])]);
  if(next!==key){
    key=next;pieces=Array.from({length:count},(_,i)=>piece(list[i%list.length],i));
    stage.style.setProperty('--w',(gap===90?108.8:146.2)+'px');track.replaceChildren(...pieces.map(x=>x.node));
  }
  railStatus();draw(0,performance.now());start();
};

function draw(dt,time){
  const cycle=pieces.length*gap;if(!cycle)return;
  offset=((offset%cycle)+cycle)%cycle;progress.value=offset/cycle;
  const kick=dt?Math.max(-900,Math.min(900,(velocity-lastVelocity)/dt)):0;lastVelocity=velocity;
  pieces.forEach((it,i)=>{
    const x=(i*gap+offset)%cycle-gap,shown=x>-gap&&x<width+gap*.5;
    if(shown!==it.shown){it.shown=shown;it.node.style.visibility=shown?'visible':'hidden';it.node.tabIndex=shown?0:-1}
    if(!shown)return;
    if(dt&&!reduced){ // damped pendulum: rail acceleration kicks it, a light draught keeps it alive
      it.spin+=(-14*it.angle-1.7*it.spin+kick*.09+Math.sin(time/900+it.phase)*9)*dt;
      it.angle=Math.max(-14,Math.min(14,it.angle+it.spin*dt));
    }
    const center=x+gap/2,side=(center-width/2)/(width/2||1),y=70*(1-side*side);
    it.node.style.transform=`translate3d(${center-(gap===90?54.4:73.1)}px,${y}px,0) rotate(${reduced?0:Math.max(-8,Math.min(8,it.angle*.4))}deg)`;
    it.cloth.style.transform='none';
  });
}

function tick(time){
  frame=0;if(!visible||document.hidden||modalRail||reduced)return;
  const dt=Math.min(.05,(time-previous)/1000);previous=time;
  if(!drag?.moved){
    const stopped=railPaused||reduced||focusHold,target=stopped?0:railSpeed;
    if(stopped)velocity=lastVelocity=0;else velocity+=(target-velocity)*Math.min(1,dt*3);offset+=velocity*dt;
  }
  draw(railPaused||focusHold?0:dt,time);
  frame=requestAnimationFrame(tick);
}
function start(){if(!frame&&visible&&!document.hidden&&!modalRail&&!reduced){previous=performance.now();frame=requestAnimationFrame(tick)}}
new IntersectionObserver(([e])=>{visible=e.isIntersecting;start()}).observe(stage);
document.addEventListener('visibilitychange',start);
stage.addEventListener('focusout',e=>{if(stage.contains(e.relatedTarget))return;focusHold=false;railStatus();start()});

stage.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button)return;suppress=false;drag={id:e.pointerId,x0:e.clientX,y0:e.clientY,x:e.clientX,t:e.timeStamp,v:0,moved:false}});
stage.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(e.pointerType==='mouse'&&!e.buttons){drag=null;return}
  if(!drag.moved){
    const dx=Math.abs(e.clientX-drag.x0);if(dx<6||dx<Math.abs(e.clientY-drag.y0))return;
    drag.moved=suppress=true;stage.setPointerCapture(e.pointerId);stage.classList.add('dragging');
  }
  const dx=e.clientX-drag.x,dt=Math.max(8,e.timeStamp-drag.t)/1000;
  offset+=dx;drag.v=drag.v*.4+dx/dt*.6;drag.x=e.clientX;drag.t=e.timeStamp;velocity=drag.v;draw(0,e.timeStamp);
});
const release=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(drag.moved)velocity=reduced||e.timeStamp-drag.t>90?0:Math.max(-1600,Math.min(1600,drag.v));
  drag=null;stage.classList.remove('dragging');setTimeout(()=>suppress=false);
};
stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);stage.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)>Math.abs(e.deltaY)||e.shiftKey){e.preventDefault();offset-=e.deltaX||e.deltaY;draw(0,performance.now())}},{passive:false});

function preview(p){
  modalRail=true;velocity=0;railStatus();
  const list=railCatalog(),i=list.findIndex(x=>x.id===p.id),body=open(p.name),[kicker,title]=body.children,demo=p.id.startsWith('demo-');
  modal.classList.add('rail-preview');kicker.textContent=(settings.rail||'The Rail')+' / '+(i+1)+' of '+list.length;
  const art=el('div',undefined,'rv-art'),info=el('div',undefined,'rv-info'),img=garment(p),sizes=el('div',undefined,'quick-sizes');
  art.style.setProperty('--c',p.color);img.draggable=false;art.append(img);galleryStrip(p,art);
  if(!reduced){
    art.onpointermove=e=>{const r=art.getBoundingClientRect();img.style.transform=`perspective(900px) rotateY(${((e.clientX-r.left)/r.width-.5)*34}deg) rotateX(${((e.clientY-r.top)/r.height-.5)*-14}deg) scale(1.04)`};
    art.onpointerleave=()=>img.style.transform='';
  }
  if(list.length>1)for(const [d,txt,name] of [[-1,'←','Previous piece'],[1,'→','Next piece']]){
    const a=btn(txt,()=>preview(list[(i+d+list.length)%list.length]),'rv-step '+(d<0?'prev':'next'));a.setAttribute('aria-label',name);art.append(a);
  }
  let size=Object.keys(p.stock).find(k=>p.stock[k]>0);
  for(const [k,v] of Object.entries(p.stock)){
    const s=btn(k,()=>{size=k;[...sizes.children].forEach(c=>c.setAttribute('aria-pressed',String(c===s)))},'chip');
    s.disabled=!v;s.setAttribute('aria-pressed',String(k===size));sizes.append(s);
  }
  const buy=btn(demo?'Sample — not for sale':stock(p)?'Add to bag':'Sold out',()=>add(p,size,1),'primary');buy.disabled=demo||!stock(p);
  const label=()=>saved.includes(p.id)?'♥ Saved':'♡ Save for later',save=btn(label(),()=>{toggleSave(p);save.textContent=label()},'outline');
  info.append(kicker,title,el('h3',money(p.price)),el('p',p.description),sizes,buy,save,btn('Full details ↗',()=>{modal.classList.remove('rail-preview');detail(p)},'plain'));
  body.replaceChildren(art,info);
}
modal.addEventListener('close',()=>{modal.classList.remove('rail-preview');start()});rail();
})();
