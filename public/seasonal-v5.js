'use strict';
// V1 Pairwell layout and conveyor. Current catalog, upload and checkout stay in app.js.
(()=>{
const section=$('#seasonal'),stage=$('#seasonStage'),image=$('#seasonImage'),choices=$('#seasonChoices'),detailBox=$('#seasonDetail'),kindPick=$('#uploadKind'),kindSelect=kindPick.querySelector('select');
section.classList.add('classic-pairs');
const heading=el('h2',undefined,'classic-pair-heading');heading.append('One couple.',document.createElement('br'),'Every season.');
const label=el('div','01 / PAIRWELL — SEASONAL STUDIES','classic-label');
const wear=el('aside',undefined,'classic-wear'),wearTitle=el('small','NOW WEARING'),wearArt=el('div'),wearName=el('p');wear.append(wearTitle,wearArt,wearName);
section.prepend(label,heading);section.append(wear);
const looks=[
 {name:'The Orchard Set',seasonName:'Spring',description:'Olive utility layers and warm ivory trousers.',kind:'coat',color:'#6e7250'},
 {name:'The Shoreline Set',seasonName:'Summer',description:'Crisp white linen and pale khaki.',kind:'shirt',color:'#e2d9c6'},
 {name:'The Harvest Set',seasonName:'Autumn',description:'Earthy knitwear in oat and rust.',kind:'hood',color:'#a16c4a'},
 {name:'The Hearth Set',seasonName:'Winter',description:'Camel and charcoal coats with soft scarves.',kind:'coat',color:'#645950'}
].map((p,i)=>({...p,id:'editorial-'+i,image:'/classic-photos/pairwell-'+i+'.webp',pair_image:'/classic-photos/pairwell-'+i+'.webp',editorial:true}));
const scenes=['spring','summer','autumn','winter'],basePaths=looks.map(p=>p.pair_image);
const catalog=()=>[...looks,...products.filter(p=>(p.image||p.pair_image)&&['hood','shirt','coat','dress'].includes(p.kind))];
let scene=0,target=0,worn=[null,null],composite='',pairedPhoto='',selectedId=looks[0].id,working=false,activeKey=0,lastInteraction=performance.now(),photoReady=false;
const previewCache=new Map(),status=el('p','','classic-fit-status'),targets=el('div',undefined,'classic-fit-target');
status.setAttribute('role','status');
for(const [n,label] of [[0,'Left model'],[1,'Right model']]){const b=btn(label,()=>{target=n;lastInteraction=performance.now();[...targets.children].forEach((x,k)=>x.setAttribute('aria-pressed',String(k===n)))},'outline');b.setAttribute('aria-pressed',String(!n));targets.append(b)}
const loadPhoto=src=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('Photograph unavailable'));i.src=src});
async function combine(base,items){
 const photo=await loadPhoto(base),c=document.createElement('canvas');c.width=photo.naturalWidth;c.height=photo.naturalHeight;const x=c.getContext('2d'),W=c.width,H=c.height;
 x.drawImage(photo,0,0);
 for(const side of [0,1]){const item=items[side];if(!item)continue;const left=side?Math.round(.42*W):0,right=side?W:Math.round(.58*W),w=right-left,t=document.createElement('canvas');t.width=w;t.height=H;const tx=t.getContext('2d'),im=item.img,scale=Math.min(w/im.naturalWidth,H/im.naturalHeight),dw=im.naturalWidth*scale,dh=im.naturalHeight*scale;
 tx.drawImage(im,(w-dw)/2,H-dh,dw,dh);const g=tx.createLinearGradient(.47*W-left,0,.53*W-left,0);g.addColorStop(0,side?'transparent':'black');g.addColorStop(1,side?'black':'transparent');tx.globalCompositeOperation='destination-in';tx.fillStyle=g;tx.fillRect(0,0,w,H);x.drawImage(t,left,0)}
 const blob=await new Promise(resolve=>c.toBlob(resolve,'image/webp',.95));if(!blob)throw Error('Could not combine the outfit photographs');return URL.createObjectURL(blob);
}
function releaseComposite(){if(composite){const old=composite;setTimeout(()=>URL.revokeObjectURL(old),2500);composite=''}}
api('tryon?config=1').then(c=>{for(let i=0;i<scenes.length;i++)if(c.photos?.[scenes[i]])basePaths[i]=c.photos[scenes[i]]}).catch(()=>{}).finally(()=>{photoReady=true;seasonal()});
for(const p of looks){const im=new Image();im.src=p.pair_image}
let cards=[],drag=null,offset=0,last=performance.now(),kind='',key='',raf=0,canvas=null,cardKey='',visible=true,autoFrame=0,paused=reduced;const pause=btn(reduced?'Motion off':'Pause motion',()=>{paused=!paused;pause.textContent=paused?'Resume motion':'Pause motion'},'classic-pair-pause');if(reduced)pause.disabled=true;section.append(pause);
async function choose(i,side=target){
 lastInteraction=performance.now();if(working||!photoReady)return;const list=catalog(),p=list[i];if(!p)return;
 if(localImage){resetPreview();kind='';seasonal()}
 if(p.editorial){activeKey++;releaseComposite();worn=[null,null];pairedPhoto='';scene=i;season=i;selectedId=p.id;status.textContent='';seasonal();return}
 working=true;const request=++activeKey;status.textContent='Loading saved try-on preview…';
 try{
  const q=new URLSearchParams({product_id:p.id,scene:scenes[scene],side:String(side)}),r=await api('tryon?'+q);
  if(r.status!=='ready'||r.base_image!==basePaths[scene])throw Error('No saved preview for this garment and model yet.');
  if(!previewCache.has(r.image)){if(previewCache.size>=24)previewCache.delete(previewCache.keys().next().value);previewCache.set(r.image,await loadPhoto(r.image))}
  const next=[...worn];next[side]={p,img:previewCache.get(r.image)};const url=await combine(basePaths[scene],next);
  if(request!==activeKey){URL.revokeObjectURL(url);return}
  releaseComposite();composite=url;pairedPhoto='';worn=next;season=i;selectedId=p.id;status.textContent='';seasonal();
 }catch(e){status.textContent=e.message;if(p.pair_image){
   releaseComposite();worn=[null,null];pairedPhoto=p.pair_image;selectedId=p.id;seasonal();status.textContent='Saved try-on unavailable. Showing the product’s existing paired photograph instead.';
  }toast(e.message)}finally{working=false}
}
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
function makeCard(p,i){const b=btn('',()=>{},'classic-paircard');b.append(garment(p),el('span',p.seasonName||p.name));b.setAttribute('aria-label','Select '+p.name);b.setAttribute('aria-pressed',String(i===season));
 b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(i)}};
 b.onpointerdown=e=>{if(drag||!e.isPrimary||e.button)return;e.preventDefault();b.setPointerCapture(e.pointerId);const g=b.cloneNode(true);g.classList.add('classic-ghost');g.style.transform='none';document.body.append(g);drag={b,g,i,x:e.clientX,y:e.clientY,moved:false};b.style.opacity='.35';move(e)};
 function move(e){if(drag?.b!==b)return;drag.moved ||= Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5;const r=stage.getBoundingClientRect(),inside=e.clientX>r.left&&e.clientX<r.right&&e.clientY>r.top&&e.clientY<r.bottom;Object.assign(drag.g.style,{left:(e.clientX-65)+'px',top:(e.clientY-65)+'px',background:inside?'transparent':'#faf5f3'});drag.g.querySelector('span').style.opacity=inside?'0':'1';drag.inside=inside;drag.side=e.clientX<r.left+r.width/2?0:1}
 b.onpointermove=move;b.onpointerup=()=>{if(drag?.b!==b)return;const d=drag;drag=null;b.style.opacity='';d.g.remove();if(!d.moved||d.inside)choose(i,d.moved?d.side:target)};b.onpointercancel=()=>{if(drag?.b===b){drag.g.remove();drag=null;b.style.opacity=''}};
 return b
}
window.seasonal=function(){
 const list=catalog();if(!list.length)return;
 if(worn.some(w=>w&&!products.some(p=>p.id===w.p.id&&p.image===w.p.image))||(pairedPhoto&&!products.some(p=>p.id===selectedId&&p.pair_image===pairedPhoto))){activeKey++;releaseComposite();worn=[null,null];pairedPhoto='';selectedId=looks[scene].id}
 season=Math.max(0,list.findIndex(p=>p.id===selectedId));const p=list[season];if(!localImage)kind='';
 kindPick.hidden=!localImage;kindSelect.value=kind||p.kind||'hood';
 const src=localImage||composite||pairedPhoto||basePaths[scene],next=[src,localImage,kind].join('|'),changed=next!==key,old=changed?image.querySelector(':scope>:not(.classic-out):not(canvas)'):null;
 if(changed){key=next;cancelAnimationFrame(raf);canvas=null;image.replaceChildren()}
 detailBox.replaceChildren();wearArt.replaceChildren();
 detailBox.append(el('small',String(scene+1).padStart(2,'0')+' / '+String(looks.length).padStart(2,'0')+' · '+looks[scene].seasonName),el('h3',p.name),el('p',p.description));
 if(p.editorial){detailBox.append(el('small','AI-generated styling concept · not for sale'),btn('Shop collection',()=>location.hash='shop','primary'))}
 else{detailBox.append(el('p',money(p.price)),btn('Shop piece',()=>detail(p),'primary'))}
 detailBox.append(targets,btn('Next season →',()=>choose((scene+1)%looks.length),'outline'),status);
 wearArt.append(garment(p));wearName.textContent=worn.some(Boolean)?worn.map((w,i)=>w?(i?'Right: ':'Left: ')+w.p.name:'').filter(Boolean).join(' · '):p.name;wear.hidden=false;
 $('#pairMode').textContent=localImage?'LOCAL GARMENT PREVIEW · NOT A TRY-ON':composite?'SAVED VIRTUAL TRY-ON PREVIEW':pairedPhoto?'EXISTING PAIRED PHOTOGRAPH · NOT A MODEL TRY-ON':'EDITORIAL STYLING';
 if(changed){
 const incoming=el('img',undefined,'classic-pair-photo');incoming.alt=localImage?'Your uploaded garment preview':composite?'Saved outfit preview':pairedPhoto?p.name:looks[scene].name;incoming.src=src;incoming.classList.toggle('classic-editorial',!localImage&&!pairedPhoto);
 incoming.onerror=()=>{incoming.style.visibility='hidden';status.textContent='Photograph unavailable. Choose another season.'};
 image.append(incoming);
 if(old&&!paused){const run=()=>{if(incoming.isConnected&&key===next)wipe(old,incoming)};if(incoming.complete&&incoming.naturalWidth)run();else{old.style.clipPath='';old.style.zIndex='';old.classList.add('classic-out');image.prepend(old);incoming.style.visibility='hidden';incoming.addEventListener('load',()=>{if(!incoming.isConnected)return;incoming.style.visibility='';run()},{once:true});incoming.addEventListener('error',()=>{old.remove()},{once:true})}}
 }
 const ck=JSON.stringify(list.map(x=>[x.id,x.image,x.name]));if(ck!==cardKey){cardKey=ck;choices.replaceChildren();cards=[];const count=Math.max(16,Math.ceil(16/list.length)*list.length);for(let i=0;i<count;i++){const b=makeCard(list[i%list.length],i%list.length);choices.append(b);cards.push(b)}}
 cards.forEach((b,i)=>b.setAttribute('aria-pressed',String(i%list.length===season)));
};
section.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()});section.addEventListener('drop',e=>{const f=e.dataTransfer.files[0];if(f){e.preventDefault();$('#testImage').onchange({target:{files:[f]}})}});
function tick(t){autoFrame=0;if(!visible)return;const dt=Math.min(50,t-last);last=t;const w=section.clientWidth,m=w<750,step=m?104:146;if(!drag&&!paused&&!document.hidden&&!modal.open&&!choices.contains(document.activeElement)&&cards.length)offset=(offset+dt*step/8000)%(cards.length*step);cards.forEach((b,k)=>{const x=((k*step+offset)%(cards.length*step))-step*2,y=m?section.clientHeight-260:120+x*.46;const shown=x>-step&&x<w;b.style.transform='translate('+x+'px,'+y+'px)';b.style.visibility=shown?'visible':'hidden';b.tabIndex=shown?0:-1});if(photoReady&&visible&&!paused&&!drag&&!working&&!document.hidden&&!modal.open&&!localImage&&!pairedPhoto&&!worn.some(Boolean)&&!section.matches(':hover')&&!section.contains(document.activeElement)&&t-lastInteraction>6500){lastInteraction=t;choose((scene+1)%looks.length)}autoFrame=requestAnimationFrame(tick)}
function start(){if(!autoFrame&&visible){last=performance.now();autoFrame=requestAnimationFrame(tick)}}new IntersectionObserver(([e])=>{visible=e.isIntersecting;start()}).observe(section);start();seasonal();
})();
