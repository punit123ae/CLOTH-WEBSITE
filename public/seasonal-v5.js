'use strict';
// V1 Pairwell: original eight looks, card geometry, drag ghost, and 1050 ms lightning wipe.
// Only the catalogue adapter and reliable photograph loading are new.
(()=>{
const section=$('#seasonal'),conveyor=$('#conveyor'),couple=$('#couple'),cur=$('#pairImg'),incoming=$('#incoming'),canvas=$('#bolt'),ctx=canvas.getContext('2d');
const seasons=['Spring','Summer','Resort','Autumn','Winter','Weekend','Evening','Holiday'],pairnames=['Orchard','Shoreline','Riviera','Harvest','Hearth','Saturday','Midnight','Fireside'],descs=['Sage field jackets over ecru linen.','Crisp white cotton and pale khaki.','Silk, satin and sky-blue linen.','Cable knits in clay and oat.','Camel and charcoal wool coats with soft grey scarves.','Cream and navy knits over washed denim.','A black slip dress and sharp black blazer.','Burgundy velvet, ivory and black.'];
const sceneKeys=['spring','summer','summer','autumn','winter','autumn','evening','winter'];
const defaults={spring:'/classic-photos/pairwell-0.webp',summer:'/classic-photos/pairwell-1.webp',autumn:'/classic-photos/pairwell-2.webp',winter:'/classic-photos/pairwell-3.webp'};
const base={...defaults,evening:defaults.winter};
let originalSprite='',pair=3,selected='look-3',worn='look-3',swapping=false,drag=null,offset=0,cards=[],list=[],key='',lastInteraction=performance.now(),last=performance.now(),active=false,frameId=0,scene=3,configReady=false,request=0,blobUrl='',photoRequest=0;
const cache=new Map();
const original=()=>seasons.map((season,i)=>({id:'look-'+i,name:'The '+pairnames[i]+' Set',description:descs[i],season,index:i,editorial:true,image:base[sceneKeys[i]]}));
const catalog=()=>[...original(),...products.filter(p=>p.active!==0&&typeof p.image==='string'&&p.image.length>0).map(p=>({...p,editorial:false}))];
const readImage=src=>{if(cache.has(src))return cache.get(src);const promise=new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Photograph unavailable'));im.src=src});cache.set(src,promise);promise.catch(()=>cache.delete(src));if(cache.size>32)cache.delete(cache.keys().next().value);return promise};
function sprite(p){
 const d=el('div',undefined,'sprite');
 if(p.editorial&&originalSprite){d.style.backgroundImage='url('+JSON.stringify(originalSprite)+')';d.style.backgroundPosition=(p.index%4*100/3)+'% '+(Math.floor(p.index/4)*100)+'%';return d}
 const im=el('img');im.alt=p.name;im.src=p.image;d.append(im);return d;
}
function item(id){return list.find(p=>p.id===id)}
function pairUI(){
 const p=item(selected)||list[3],w=item(worn)||list[scene]||p;if(!p||!w)return;
 pair=list.indexOf(p);
 $('#pairIndex').textContent=String(pair+1).padStart(2,'0')+' / '+String(list.length).padStart(2,'0')+(p.editorial?' '+p.season:'');
 $('#pairName').textContent=p.name;$('#pairDesc').textContent=p.description||'';$('#pairPrice').textContent=p.editorial?'':money(p.price);
 $('#wearName').textContent=w.name;const visual=sprite(w),target=$('#wearSprite');target.style.backgroundImage=visual.style.backgroundImage;target.style.backgroundPosition=visual.style.backgroundPosition;target.replaceChildren(...visual.childNodes);
 const button=$('#pairAdd');button.textContent=p.editorial?'Shop collection':'Add to bag';button.onclick=()=>p.editorial?location.hash='shop':detail(p);
 cards.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===selected)));
}
function disposeBlob(){if(blobUrl){const old=blobUrl;blobUrl='';setTimeout(()=>URL.revokeObjectURL(old),1500)}}
async function swapPhoto(src,p,objectURL=false){
 const seq=++photoRequest;swapping=true;
 try{await readImage(src)}catch(e){if(objectURL)URL.revokeObjectURL(src);if(seq===photoRequest){swapping=false;toast(e.message)}return false}
 if(seq!==photoRequest){if(objectURL)URL.revokeObjectURL(src);return false}
 if(cur.getAttribute('src')===src){swapping=false;worn=p.id;pairUI();return true}
 incoming.src=src;incoming.style.visibility='visible';incoming.style.clipPath='inset(0 100% 0 0)';
 let start=performance.now(),r=canvas.getBoundingClientRect();canvas.width=Math.max(1,r.width);canvas.height=Math.max(1,r.height);
 return new Promise(resolve=>{
 function finish(){if(seq!==photoRequest){resolve(false);return}disposeBlob();if(objectURL)blobUrl=src;cur.src=src;cur.alt=p.name;incoming.style.visibility='hidden';incoming.style.clipPath='';ctx?.clearRect(0,0,canvas.width,canvas.height);worn=p.id;pairUI();swapping=false;resolve(true)}
 if(reduced||!ctx||!cur.getAttribute('src'))return finish();
 function frame(t){if(seq!==photoRequest){resolve(false);return}let progress=Math.min(1,(t-start)/1050),x=(progress*progress*(3-2*progress)*1.12-.06)*canvas.width,pts=Array.from({length:27},(_,k)=>[x+(Math.random()-.5)*18,k/26*canvas.height]);incoming.style.clipPath='polygon(0 0,'+pts.map(([a,b])=>a+'px '+b+'px').join(',')+',0 100%)';ctx.clearRect(0,0,canvas.width,canvas.height);for(let [color,w] of [['#8f8cff88',12],['#aaa7ff',4],['white',1]]){ctx.beginPath();pts.forEach(([a,b],k)=>k?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.strokeStyle=color;ctx.lineWidth=w;ctx.shadowColor='#8f8cff';ctx.shadowBlur=15;ctx.stroke()}if(progress<1)requestAnimationFrame(frame);else finish()}
 requestAnimationFrame(frame)
 });
}
// Existing free saved previews remain usable without adding controls to the V1 design.
// When a product has no real model photo/preview, it is still browseable and shoppable.
async function savedPreview(p,side){
 const sc=sceneKeys[scene];if(!['spring','summer','autumn','winter'].includes(sc)||!p.image)return null;
 const sides=side===undefined?[0,1]:[side];
 const items=await Promise.all(sides.map(async s=>{try{const r=await api('tryon?'+new URLSearchParams({product_id:p.id,scene:sc,side:String(s)}));return r.status==='ready'&&r.base_image===base[sc]?{side:s,img:await readImage(r.image)}:null}catch{return null}}));
 if(!items.some(Boolean))return null;
 const photo=await readImage(base[sc]),c=document.createElement('canvas');c.width=photo.naturalWidth;c.height=photo.naturalHeight;const x=c.getContext('2d'),W=c.width,H=c.height;if(!x)return null;x.drawImage(photo,0,0);
 for(const item of items.filter(Boolean)){const s=item.side,left=s?Math.round(.42*W):0,right=s?W:Math.round(.58*W),w=right-left,t=document.createElement('canvas');t.width=w;t.height=H;const tx=t.getContext('2d'),im=item.img,scale=Math.min(w/im.naturalWidth,H/im.naturalHeight),dw=im.naturalWidth*scale,dh=im.naturalHeight*scale;tx.drawImage(im,(w-dw)/2,H-dh,dw,dh);const g=tx.createLinearGradient(.47*W-left,0,.53*W-left,0);g.addColorStop(0,s?'transparent':'black');g.addColorStop(1,s?'black':'transparent');tx.globalCompositeOperation='destination-in';tx.fillStyle=g;tx.fillRect(0,0,w,H);x.drawImage(t,left,0)}
 const blob=await new Promise(resolve=>c.toBlob(resolve,'image/webp',.95));return blob?URL.createObjectURL(blob):null;
}
async function swap(id,side){
 if(swapping||!configReady)return;const p=item(id);if(!p)return;lastInteraction=performance.now();const token=++request;selected=id;pairUI();
 if(p.editorial){scene=p.index;await swapPhoto(p.image,p);return}
 swapping=true;let url='',generated=false;
 try{if(p.pair_image){url=p.pair_image}else{url=await savedPreview(p,side);generated=!!url}
 if(token!==request||!item(id)){if(generated)URL.revokeObjectURL(url);swapping=false;return}
 if(url){await swapPhoto(url,p,generated)}else{swapping=false;toast('Product selected. Its model photograph has not been uploaded yet.')}
 }catch(e){swapping=false;if(generated&&url)URL.revokeObjectURL(url);toast('Model photograph unavailable.')}
}
function makeCard(p){
 let b=el('button',undefined,'paircard');b.type='button';b.dataset.id=p.id;b.append(sprite(p),el('span',p.editorial?p.season:p.name));b.setAttribute('aria-label','Select '+p.name);
 b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();swap(p.id)}};
 b.onpointerdown=e=>{if(drag||e.button!==0||e.isPrimary===false)return;e.preventDefault();b.setPointerCapture(e.pointerId);let g=b.cloneNode(true);g.classList.add('ff-pair-ghost');g.style.transform='none';document.body.append(g);drag={b,g,x:e.clientX,y:e.clientY,moved:false};lastInteraction=performance.now();b.style.opacity='.35';move(e)};
 function move(e){if(drag?.b!==b)return;drag.moved ||= Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5;let r=couple.getBoundingClientRect(),inside=e.clientX>r.left&&e.clientX<r.right&&e.clientY>r.top&&e.clientY<r.bottom;Object.assign(drag.g.style,{left:(e.clientX-65)+'px',top:(e.clientY-65)+'px',background:inside?'transparent':'#faf5f3'});drag.g.querySelector('span').style.opacity=inside?'0':'1';drag.inside=inside;drag.side=e.clientX<r.left+r.width/2?0:1}
 b.onpointermove=move;b.onpointerup=()=>{if(drag?.b!==b)return;let d=drag;drag=null;b.style.opacity='';d.g.remove();if(!d.moved||d.inside)swap(p.id,d.moved?d.side:undefined)};b.onpointercancel=()=>{if(drag?.b===b){drag.g.remove();drag=null;b.style.opacity=''}};
 return b;
}
function refresh(){
 const next=catalog(),ck=JSON.stringify(next.map(p=>[p.id,p.name,p.image,p.pair_image,p.price,p.description,originalSprite]));
 list=next;if(!item(selected))selected='look-'+scene;if(!item(worn)){worn='look-'+scene;disposeBlob();cur.src=base[sceneKeys[scene]]}
 if(ck!==key){key=ck;if(drag){drag.g.remove();drag=null}conveyor.replaceChildren();cards=[];const count=Math.max(16,list.length*2);for(let k=0;k<count;k++){const b=makeCard(list[k%list.length]);conveyor.append(b);cards.push(b)}offset%=cards.length*(section.clientWidth<750?104:146)}
 if(!cur.getAttribute('src')){cur.src=base[sceneKeys[scene]];cur.alt=list[scene].name}
 pairUI();positionCards();start();
}
window.seasonal=refresh;
$('#pairNext').onclick=()=>swap(list[(pair+1)%list.length].id);
function positionCards(){let w=section.clientWidth,m=w<750,step=m?104:146;cards.forEach((b,k)=>{let x=((k*step+offset)%(cards.length*step))-step*2,y=m?section.clientHeight-260:120+x*.46;b.style.transform='translate('+x+'px,'+y+'px)';let shown=x>-step&&x<w;b.style.visibility=shown?'visible':'hidden';b.tabIndex=shown?0:-1})}
function tick(t){frameId=0;if(!active)return;let dt=Math.min(50,t-last);last=t;let step=section.clientWidth<750?104:146;if(!drag&&!reduced&&!document.hidden&&!modal.open&&!conveyor.contains(document.activeElement))offset=(offset+dt*step/8000)%(cards.length*step);positionCards();
 if(configReady&&!reduced&&!drag&&!swapping&&!document.hidden&&!modal.open&&!section.matches(':hover')&&!section.contains(document.activeElement)&&item(selected)?.editorial&&t-lastInteraction>6500){lastInteraction=t;swap('look-'+((scene+1)%8))}
 frameId=requestAnimationFrame(tick)}
function start(){if(active&&!frameId&&cards.length){last=performance.now();frameId=requestAnimationFrame(tick)}}
new IntersectionObserver(([entry])=>{active=entry.isIntersecting;start()}).observe(section);window.addEventListener('resize',positionCards);
refresh();
// The original ZIP referenced remote photographs and a remote sprite, not bundled files.
// Optional licensed V1 assets can be placed on the same origin using the manifest documented below.
// Until those are available, keep the four already-bundled production photos; never load broken third-party URLs.
Promise.all([
 api('tryon?config=1').catch(()=>({})),
 fetch('/pairwell-v1-assets.json').then(r=>r.ok?r.json():{}).catch(()=>({}))
]).then(async([cfg,manifest])=>{
 const photos=cfg.photos||{};
 for(const sc of Object.keys(defaults))if(typeof photos[sc]==='string'&&photos[sc].startsWith('/uploads/')){try{await readImage(photos[sc]);base[sc]=photos[sc]}catch{}}
 const local=p=>typeof p==='string'&&/^\/pairwell-v1\/[a-z0-9_.-]+$/i.test(p);
 for(const sc of ['spring','summer','autumn','winter','evening']){const src=manifest.photos?.[sc];if(local(src)){try{await readImage(src);base[sc]=src}catch{}}}
 if(local(manifest.sprite)){try{await readImage(manifest.sprite);originalSprite=manifest.sprite}catch{}}
 if(base.evening===defaults.winter)base.evening=base.winter;
 configReady=true;cur.src=base[sceneKeys[scene]];refresh()
}).catch(()=>{configReady=true;refresh()});
})();
