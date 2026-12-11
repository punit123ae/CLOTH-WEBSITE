'use strict';
// Section 04 only. Overrides rail() from app.js and owns its animation loop (app.js railItems stays empty).
// Pause button, speed slider, railStatus() and resume-on-close remain in app.js.
(()=>{
const stage=$('#railStage'),track=$('#railTrack'),section=$('#rail');section.classList.add('classic-rail');const label=el('div','04 / MAISON VERREL — THE RAIL','classic-rail-label'),title=el('h2','Silhouettes that hang right.','classic-rail-title');section.prepend(label,title);const progress=el('progress');progress.max=1;progress.value=0;progress.setAttribute('aria-label','Rail cycle position');section.querySelector('.rail-footer').append(progress);
// V1 Maison Verrel: a curved gold rail rather than a dark straight display.
const ns='http://www.w3.org/2000/svg',curve=document.createElementNS(ns,'svg'),line=document.createElementNS(ns,'path');curve.setAttribute('viewBox','0 0 1000 100');curve.setAttribute('preserveAspectRatio','none');curve.setAttribute('aria-hidden','true');curve.classList.add('classic-rail-curve');line.setAttribute('d','M0 5 Q500 145 1000 5');line.setAttribute('fill','none');line.setAttribute('stroke','#ad9568');line.setAttribute('stroke-width','4');line.setAttribute('vector-effect','non-scaling-stroke');curve.append(line);stage.append(curve);
const hanger='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 66"><defs><linearGradient id="w" x2="0" y2="1"><stop stop-color="#d6a56c"/><stop offset=".5" stop-color="#a4703f"/><stop offset="1" stop-color="#6b4322"/></linearGradient><linearGradient id="m" x2="1"><stop stop-color="#6f7274"/><stop offset=".45" stop-color="#f4f5f5"/><stop offset="1" stop-color="#7c8083"/></linearGradient></defs><path d="M80 38V28C80 22 92 21 92 12C92 2 69 1 69 13" fill="none" stroke="url(#m)" stroke-width="3.4" stroke-linecap="round"/><path d="M74 34H86C100 38 135 46 152 56Q158 63 149 64C128 55 104 49 80 49S32 55 11 64Q2 63 8 56C25 46 60 38 74 34Z" fill="url(#w)"/><path d="M16 56C40 45 62 39 80 39S120 45 144 56" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.5"/><rect x="75" y="32" width="10" height="7" rx="2" fill="url(#m)"/></svg>');
const credits=['YoussefTahoun — CC0','Paulinaela — CC0','Elkagye — public domain','Punker1999 — CC0','NikosLikomitros — CC0','Bestvintage — public domain','The Metropolitan Museum of Art — CC0','The Metropolitan Museum of Art — CC0'];
const sources=['Hoodie_m7agar.jpg','White-tshirt.jpg','T-shirt2.jpg',"Plaid_IZOD_men%27s_shirt.jpg",'Jean_jacket.jpg','Shirt_dress.jpg','Dress_MET_DP321109.jpg','Dress_MET_DP334102.jpg'];
const archive=[
 ['Graphic hoodie','hood','#37383a'],['White V-neck tee','shirt','#eae6df'],['Classic white tee','shirt','#e9e7e2'],['Plaid shirt','shirt','#403b36'],['Denim jacket','coat','#738da7'],['Vintage shirt dress','dress','#b8a056'],['Archive green dress','dress','#32654f'],['Archive black dress','dress','#29292b']
].map(([name,kind,color],i)=>({id:'demo-rail-static-'+i,name,kind,color,image:'/sample-photos/library-'+i+'.jpg',images:[],stock:{},price:0,description:'Bundled demonstration photograph. Not merchandise for sale.',credit:credits[i]+' · Wikimedia Commons',credit_url:'https://commons.wikimedia.org/wiki/File:'+sources[i],staticDemo:true}));
const railCatalog=()=>{const live=group('rail').filter(p=>p.image);return live.length?live:archive};
let pieces=[],gap=205,offset=0,velocity=0,lastVelocity=0,width=0,key='',frame=0,previous=0,visible=true,drag=null,suppress=false;
const cutCache=new Map();
// Cut a near-uniform edge-connected background without removing inner garment pixels.
function cutPhoto(url){if(cutCache.has(url))return cutCache.get(url);const promise=new Promise(resolve=>{const im=new Image();im.onload=()=>{try{const max=420,k=Math.min(1,max/Math.max(im.width,im.height)),w=Math.max(1,Math.round(im.width*k)),h=Math.max(1,Math.round(im.height*k)),cv=document.createElement('canvas');cv.width=w;cv.height=h;const cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(im,0,0,w,h);const pix=cx.getImageData(0,0,w,h),a=pix.data,points=[];for(let n=0;n<10;n++){const x=Math.round((w-1)*n/9),y=Math.round((h-1)*n/9);for(const i of [x,(h-1)*w+x,y*w,y*w+w-1])if(a[i*4+3]>245)points.push([a[i*4],a[i*4+1],a[i*4+2]])}if(!points.length)return resolve(url);const bg=[0,1,2].map(c=>points.map(p=>p[c]).sort((a,b)=>a-b)[Math.floor(points.length/2)]),dist=i=>Math.hypot(a[i*4]-bg[0],a[i*4+1]-bg[1],a[i*4+2]-bg[2]);if(points.filter(p=>Math.hypot(p[0]-bg[0],p[1]-bg[1],p[2]-bg[2])<36).length/points.length<.84)return resolve(url);const seen=new Uint8Array(w*h),q=new Int32Array(w*h);let head=0,tail=0;const add=i=>{if(seen[i])return;seen[i]=1;if(a[i*4+3]<12||dist(i)<40)q[tail++]=i};for(let x=0;x<w;x++){add(x);add((h-1)*w+x)}for(let y=0;y<h;y++){add(y*w);add(y*w+w-1)}while(head<tail){const i=q[head++],x=i%w;if(x)add(i-1);if(x<w-1)add(i+1);if(i>=w)add(i-w);if(i<(h-1)*w)add(i+w)}if(tail<w*h*.03||tail>w*h*.78)return resolve(url);for(let j=0;j<tail;j++)a[q[j]*4+3]=0;cx.putImageData(pix,0,0);resolve(cv.toDataURL('image/png'))}catch{resolve(url)}};im.onerror=()=>resolve(url);im.src=url});cutCache.set(url,promise);return promise}


function piece(p,i){
  const b=btn('',()=>{if(!suppress)preview(p)},'rp '+(p.image?'rp-photo':'rp-'+p.kind));b.setAttribute('aria-label','Inspect '+p.name);
  const hook=el('img',undefined,'rp-hanger'),cloth=el('span',undefined,'rp-cloth'),img=garment(p),shade=img.cloneNode(),tag=el('span',undefined,'rp-tag');
  hook.src=hanger;hook.alt='';shade.alt='';shade.className='rp-shade';img.className='rp-garment';
  for(const x of [hook,img,shade])x.draggable=false;
  cloth.append(img);const main=p.image,alternate=p.images?.find(u=>u&&u!==main);let wanted=main;const show=url=>{wanted=url;cutPhoto(url).then(out=>{if(wanted===url&&b.isConnected){img.style.visibility='';img.src=out}})};show(main);if(alternate){b.addEventListener('pointerenter',()=>show(alternate));b.addEventListener('pointerleave',()=>show(main))}img.onerror=()=>{img.style.visibility='hidden';b.setAttribute('aria-label',p.name+' — photograph unavailable');tag.querySelector('small').textContent='PHOTO UNAVAILABLE'};tag.append(el('strong',p.name),el('small',p.staticDemo?'VIEW':money(p.price)));
  b.append(shade,hook,cloth,tag);b.addEventListener('pointerenter',()=>section.querySelector('.rail-footer>span').textContent=p.name);b.addEventListener('pointerleave',()=>section.querySelector('.rail-footer>span').textContent='Drag to browse · hover to reveal · click to inspect');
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
  railStatus();draw(0,0);start();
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
  frame=0;if(!visible)return;
  const dt=Math.min(.05,(time-previous)/1000);previous=time;
  if(modalRail){velocity=lastVelocity=0}
  else{
    if(!drag?.moved){
      const target=railPaused||reduced?0:railSpeed;
      if(railPaused||reduced)velocity=0;else velocity+=(target-velocity)*Math.min(1,dt*3);offset+=velocity*dt;
    }
    draw(dt,time);
  }
  frame=requestAnimationFrame(tick);
}
function start(){if(!frame&&visible){previous=performance.now();frame=requestAnimationFrame(tick)}}
new IntersectionObserver(([e])=>{visible=e.isIntersecting;start()}).observe(stage);

stage.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button)return;suppress=false;drag={id:e.pointerId,x0:e.clientX,y0:e.clientY,x:e.clientX,t:e.timeStamp,v:0,moved:false}});
stage.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(e.pointerType==='mouse'&&!e.buttons){drag=null;return}
  if(!drag.moved){
    const dx=Math.abs(e.clientX-drag.x0);if(dx<6||dx<Math.abs(e.clientY-drag.y0))return;
    drag.moved=suppress=true;stage.setPointerCapture(e.pointerId);stage.classList.add('dragging');
  }
  const dx=e.clientX-drag.x,dt=Math.max(8,e.timeStamp-drag.t)/1000;
  offset+=dx;drag.v=drag.v*.4+dx/dt*.6;drag.x=e.clientX;drag.t=e.timeStamp;velocity=drag.v;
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
  if(p.staticDemo){const attribution=el('a',p.credit,'plain');attribution.href=p.credit_url;attribution.target='_blank';attribution.rel='noopener noreferrer';info.append(kicker,title,el('p',p.description),attribution,btn('Browse store',()=>{modal.close();location.hash='shop'},'primary'))}else info.append(kicker,title,el('h3',money(p.price)),el('p',p.description),sizes,buy,save,btn('Full details ↗',()=>{modal.classList.remove('rail-preview');detail(p)},'plain'));
  body.replaceChildren(art,info);
}
modal.addEventListener('close',()=>{modal.classList.remove('rail-preview');start()});rail();
})();
