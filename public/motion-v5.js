'use strict';
// Motion layer is independent of shopping and authentication. No external scripts.
(()=>{
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const canvas=document.querySelector('#depthCanvas'),hero=document.querySelector('#heroArt');
 if(!canvas||!hero)return;
 const ctx=canvas.getContext('2d');let w=0,h=0,dpr=1,px=0,py=0,tx=0,ty=0,visible=true,frame=0;
 function size(){const r=hero.getBoundingClientRect();w=r.width;h=r.height;dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx?.setTransform(dpr,0,0,dpr,0,0)}
 new ResizeObserver(size).observe(hero);size();new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible&&!frame)frame=requestAnimationFrame(draw)}).observe(hero);
 hero.addEventListener('pointermove',e=>{let r=hero.getBoundingClientRect();tx=(e.clientX-r.left)/r.width-.5;ty=(e.clientY-r.top)/r.height-.5});hero.addEventListener('pointerleave',()=>{tx=ty=0});
 // Perspective projection of three sculptural wire loops, not a flat bitmap.
 function draw(t){frame=0;if(!ctx||!visible)return;ctx.clearRect(0,0,w,h);px+=(tx-px)*.055;py+=(ty-py)*.055;hero.style.setProperty('--mx',px.toFixed(3));hero.style.setProperty('--my',py.toFixed(3));let clock=motion.matches?0:t*.00013,unit=Math.min(w,h)*.36;
 for(let j=0;j<3;j++){ctx.beginPath();let n=110;for(let i=0;i<=n;i++){let a=i/n*Math.PI*2,r=unit*(1+j*.13),x=Math.cos(a)*r,y=Math.sin(a)*r*.72,z=Math.sin(a*2+j*.8)*unit*.23;let ry=clock+j*.9+px*.9,rx=.42+j*.28+py*.6;let xx=x*Math.cos(ry)+z*Math.sin(ry),zz=-x*Math.sin(ry)+z*Math.cos(ry),yy=y*Math.cos(rx)-zz*Math.sin(rx),depth=y*Math.sin(rx)+zz*Math.cos(rx);let scale=800/(800+depth);let X=w*.5+xx*scale,Y=h*.47+yy*scale;i?ctx.lineTo(X,Y):ctx.moveTo(X,Y)}ctx.strokeStyle=['rgba(255,250,240,.36)','rgba(255,250,240,.23)','rgba(90,67,47,.18)'][j];ctx.lineWidth=1;ctx.stroke()}
 if(!motion.matches)frame=requestAnimationFrame(draw)}
 frame=requestAnimationFrame(draw);motion.addEventListener('change',()=>{if(!frame)frame=requestAnimationFrame(draw)});
 const observer=new IntersectionObserver(entries=>{for(let e of entries)if(e.isIntersecting){e.target.classList.add('in-view');observer.unobserve(e.target)}},{threshold:.12});
 document.querySelectorAll('.section-head,.season-layout,.look-stage,.studio-grid,.rail-stage,.closing-note').forEach(n=>{if(!motion.matches){n.classList.add('motion-reveal');observer.observe(n)}});
 // Delegated pointer tilt also works on newly rendered search results.
 document.addEventListener('pointermove',e=>{if(motion.matches||e.pointerType==='touch')return;let n=e.target.closest('.product-art');if(!n)return;let r=n.getBoundingClientRect();n.style.setProperty('--tilt-y',((e.clientX-r.left)/r.width-.5)*16+'deg');n.style.setProperty('--tilt-x',(-((e.clientY-r.top)/r.height-.5)*12)+'deg')});document.addEventListener('pointerout',e=>{let n=e.target.closest?.('.product-art');if(n&&!n.contains(e.relatedTarget)){n.style.setProperty('--tilt-y','0deg');n.style.setProperty('--tilt-x','0deg')}});
 window.flyToBag=p=>{const from=document.querySelector('.detail-art img, .qv-art img'),to=document.querySelector('#bag');if(!from||!to||motion.matches)return;let a=from.getBoundingClientRect(),b=to.getBoundingClientRect(),ghost=from.cloneNode();ghost.className='fly-garment';let x=a.left+a.width/2,y=a.top+a.height/2,dx=b.left+b.width/2-x,dy=b.top+b.height/2-y;Object.assign(ghost.style,{left:x+'px',top:y+'px',width:Math.min(110,a.width)+'px'});document.body.append(ghost);let anim=ghost.animate([{transform:'translate(-50%,-50%) scale(1)',opacity:1},{transform:`translate(calc(-50% + ${dx*.45}px),calc(-50% + ${dy*.55-80}px)) rotate(-12deg) scale(.7)`,opacity:1},{transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.12)`,opacity:0}],{duration:700,easing:'cubic-bezier(.25,.65,.25,1)'});anim.finished.catch(()=>{}).finally(()=>ghost.remove())};
})();

// Hero V5: headline word reveal, scroll parallax progress, magnetic CTA, card spotlight. Presentation only.
(()=>{
 const home=document.querySelector('#home'),art=document.querySelector('#heroArt'),h1=document.querySelector('#tagline');
 if(!home||!art)return;
 const rm=matchMedia('(prefers-reduced-motion: reduce)');let shown=false,timer=0;
 function split(){if(!h1||h1.querySelector('.w'))return;const t=h1.textContent.trim();if(!t)return;clearTimeout(timer);h1.textContent='';t.split(/\s+/).forEach((w,i)=>{const o=document.createElement('span'),s=document.createElement('span');o.className='w';s.textContent=w;s.style.setProperty('--d',i);o.append(s);h1.append(o,' ')});h1.classList.add('split');h1.classList.toggle('static',shown);shown=true}
 if(h1){const first=new MutationObserver(()=>{if(!h1.querySelector('.w'))split()});first.observe(h1,{childList:true});timer=setTimeout(split,1200)}
 let tick=false,last='';
 const upd=()=>{tick=false;if(rm.matches)return;const r=home.getBoundingClientRect(),p=Math.min(1,Math.max(0,-r.top/r.height)).toFixed(3);if(p!==last){last=p;home.style.setProperty('--sp',p)}};
 addEventListener('scroll',()=>{if(!tick){tick=true;requestAnimationFrame(upd)}},{passive:true});upd();
 const cta=home.querySelector('.hero-copy .primary');
 if(cta&&!rm.matches){cta.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const r=cta.getBoundingClientRect();cta.style.setProperty('--bx',((e.clientX-r.left)/r.width-.5)*10+'px');cta.style.setProperty('--by',((e.clientY-r.top)/r.height-.5)*8+'px')});cta.addEventListener('pointerleave',()=>{cta.style.removeProperty('--bx');cta.style.removeProperty('--by')})}
 art.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const c=e.target.closest?.('.hero-card');if(!c)return;const r=c.getBoundingClientRect();c.style.setProperty('--gx',(e.clientX-r.left)/r.width*100+'%');c.style.setProperty('--gy',(e.clientY-r.top)/r.height*100+'%')});
})();
