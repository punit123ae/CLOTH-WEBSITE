'use strict';
// The Suspended Atelier: a scroll-driven WebGL walk past real catalogue photographs
// hung as silk prints. Presentation only — inspection reuses the store's detail(p).
// Falls back to a native scroll-snap strip without WebGL or with reduced motion.
(()=>{
 const section=document.querySelector('#showroom');if(!section)return;
 const sticky=section.querySelector('.sr-sticky'),canvas=section.querySelector('.sr-canvas'),fallback=section.querySelector('.sr-fallback');
 const hud={count:section.querySelector('.sr-count'),collection:section.querySelector('.sr-collection'),name:section.querySelector('.sr-name'),price:section.querySelector('.sr-price'),note:section.querySelector('.sr-note'),inspect:section.querySelector('.sr-inspect'),prev:section.querySelector('.sr-prev'),next:section.querySelector('.sr-next'),word:section.querySelector('.sr-word'),bar:section.querySelector('.sr-rail i')};
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const MAX=9,SPACING=2.6,TOP=1.2,FLOOR=-1.45;
 let items=[],focus=0,focusTarget=0,shown=-1,gl=null,prog=null,loc={},buf=null,count=0,raf=0,visible=false,pointer={x:0,y:0,px:-1,py:-1},hover=-1,pv=null,mode='pending';

 const isSample=p=>String(p.id||'').startsWith('demo-');
 const collectionName=p=>{try{return(typeof settings!=='undefined'&&settings[p.collection])||p.collection||''}catch{return p.collection||''}};
 const price=p=>{try{return typeof money==='function'?money(p.price):''}catch{return''}};
 const catalogue=()=>{try{return typeof products!=='undefined'&&Array.isArray(products)?products:[]}catch{return[]}};

 function pick(){
  const list=catalogue().filter(p=>p&&p.image),real=list.filter(p=>!isSample(p));
  return(real.length>=3?real:list).slice(0,MAX);
 }

 function setHud(i){
  const p=items[i]?.p;if(!p||i===shown)return;shown=i;
  hud.count.textContent=String(i+1).padStart(2,'0')+' / '+String(items.length).padStart(2,'0');
  hud.collection.textContent=collectionName(p);hud.name.textContent=p.name;
  hud.price.textContent=isSample(p)?'':price(p);
  hud.note.hidden=!isSample(p);
  hud.inspect.setAttribute('aria-label','Inspect '+p.name);
  hud.prev.disabled=i===0;hud.next.disabled=i===items.length-1;
  hud.word.classList.remove('sr-word-in');void hud.word.offsetWidth;hud.word.textContent=collectionName(p)||'FORM';hud.word.classList.add('sr-word-in');
 }
 const open=i=>{const p=items[i]?.p;if(p&&typeof detail==='function')detail(p)};

 // Scroll position <-> focused piece. The section is tall; the stage is sticky.
 const travel=()=>Math.max(1,section.offsetHeight-innerHeight);
 const progress=()=>Math.min(1,Math.max(0,-section.getBoundingClientRect().top/travel()));
 function scrollToPiece(i){
  if(mode!=='gl'){fallback.children[i]?.scrollIntoView({behavior:reduced.matches?'auto':'smooth',inline:'center',block:'nearest'});setHud(i);return}
  const top=section.getBoundingClientRect().top+scrollY+(items.length>1?i/(items.length-1):0)*travel();
  scrollTo({top,behavior:reduced.matches?'auto':'smooth'});
 }
 hud.prev.addEventListener('click',()=>scrollToPiece(Math.max(0,Math.round(mode==='gl'?focusTarget:shown)-1)));
 hud.next.addEventListener('click',()=>scrollToPiece(Math.min(items.length-1,Math.round(mode==='gl'?focusTarget:shown)+1)));
 hud.inspect.addEventListener('click',()=>open(shown));

 function buildFallback(){
  fallback.replaceChildren(...items.map((it,i)=>{const b=document.createElement('button'),img=document.createElement('img'),cap=document.createElement('span');b.type='button';b.className='sr-print';img.src=it.p.image;img.alt='';img.loading='lazy';img.decoding='async';img.onerror=()=>b.classList.add('sr-print-missing');cap.textContent=it.p.name;b.setAttribute('aria-label','Inspect '+it.p.name);b.append(img,cap);b.addEventListener('click',()=>open(i));b.addEventListener('focus',()=>setHud(i));return b}));
  if('IntersectionObserver'in window){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)setHud([...fallback.children].indexOf(e.target))}),{root:fallback,threshold:.6});[...fallback.children].forEach(c=>io.observe(c))}
 }

 // ---------- WebGL ----------
 const VS=`attribute vec2 a_uv;uniform mat4 u_pv;uniform vec3 u_pos;uniform vec2 u_size;uniform float u_time,u_seed,u_rot,u_gust,u_mode;varying vec2 v_uv;varying float v_shade,v_depth;
 vec3 disp(vec2 uv){float f=pow(uv.y,1.5);float z=(sin(uv.x*5.0+u_time*1.1+u_seed)*.05+sin(uv.y*3.5-u_time*1.6+u_seed*1.7)*.07)*f+u_gust*f*(.28+.12*sin(uv.x*6.0+u_time*3.2));float x=sin(u_time*.55+u_seed)*.06*f+u_gust*.05*f*sin(u_time*2.1);return vec3((uv.x-.5)*u_size.x+x,-uv.y*u_size.y,z);}
 void main(){vec3 p;vec3 n=vec3(0.,0.,1.);
  if(u_mode<.5){p=disp(a_uv);vec3 dx=disp(a_uv+vec2(.02,0.))-p;vec3 dy=disp(a_uv+vec2(0.,.02))-p;n=normalize(cross(dy,dx));}
  else if(u_mode<1.5){p=vec3((a_uv.x-.5)*u_size.x,0.,(a_uv.y-.5)*u_size.y);}
  else{p=vec3((a_uv.x-.5)*u_size.x,-a_uv.y*u_size.y,0.);}
  float c=cos(u_rot),s=sin(u_rot);vec3 r=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);vec3 rn=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);
  vec3 L=normalize(vec3(-.45,.55,.7));v_shade=.62+.5*abs(dot(rn,L))-.18*a_uv.y*a_uv.y;
  v_uv=a_uv;gl_Position=u_pv*vec4(r+u_pos,1.);v_depth=gl_Position.w;}`;
 const FS=`precision mediump float;uniform sampler2D u_tex;uniform float u_fmode,u_alpha,u_focus;uniform vec3 u_color,u_fog;varying vec2 v_uv;varying float v_shade,v_depth;
 void main(){vec3 c;float a=u_alpha;
  if(u_fmode<.5){vec4 t=texture2D(u_tex,v_uv);c=t.rgb*v_shade*(.82+.22*u_focus);float edge=smoothstep(0.,.012,v_uv.x)*smoothstep(1.,.988,v_uv.x)*smoothstep(1.,.99,v_uv.y);a*=t.a*edge;}
  else if(u_fmode<1.5){float d=length((v_uv-.5)*2.);a*=smoothstep(1.,.0,d)*.6;c=vec3(0.);}
  else{c=u_color;}
  c=mix(c,u_fog,smoothstep(3.5,15.,v_depth));gl_FragColor=vec4(c*a,a);}`;

 function initGL(){
  try{gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'high-performance'})}catch{gl=null}
  if(!gl)return false;
  const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x};
  try{prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error('link')}catch(e){console.warn('[showroom] WebGL unavailable',e);gl=null;return false}
  gl.useProgram(prog);
  for(const k of['u_pv','u_pos','u_size','u_time','u_seed','u_rot','u_gust','u_mode','u_fmode','u_tex','u_alpha','u_focus','u_color','u_fog'])loc[k]=gl.getUniformLocation(prog,k);
  const cols=innerWidth<760?22:36,rows=innerWidth<760?30:48,data=[];
  const v=(x,y)=>data.push(x/cols,y/rows);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){v(x,y);v(x+1,y);v(x,y+1);v(x+1,y);v(x+1,y+1);v(x,y+1)}
  count=data.length/2;buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(prog,'a_uv');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);
  gl.uniform3f(loc.u_fog,.094,.07,.055);gl.uniform1i(loc.u_tex,0);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();useFallback()});
  return true;
 }
 function hexColor(h){const m=/^#?([a-f\d]{6})$/i.exec(h||'');const n=m?parseInt(m[1],16):0xc8b8a4;return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}
 function makeTexture(it){
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
  const [r,g,b]=hexColor(it.p.color);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([r*255,g*255,b*255,255]));
  for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  it.tex=t;
  const img=new Image();img.crossOrigin='anonymous';img.decoding='async';
  img.onload=()=>{if(!gl)return;try{gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);const ar=img.naturalWidth/img.naturalHeight||.75;it.h=1.95;it.w=Math.max(.95,Math.min(1.75,it.h*ar));it.ready=1}catch{/* tainted cross-origin image: keep the colour swatch */}};
  img.src=it.p.image;
 }

 // Minimal column-major matrix helpers.
 function perspective(fov,a,n,f){const t=1/Math.tan(fov/2);return[t/a,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]}
 function lookAt(e,c){const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],nor=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)},cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];const z=nor(sub(e,c)),x=nor(cr([0,1,0],z)),y=cr(z,x);return[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1]}
 function mul(a,b){const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o}
 function project(m,x,y,z){const w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<=.01)return null;return[(m[0]*x+m[4]*y+m[8]*z+m[12])/w,(m[1]*x+m[5]*y+m[9]*z+m[13])/w,w]}

 const sideOf=i=>i%2?1:-1,xOf=i=>sideOf(i)*(innerWidth<760?.62:1.2),zOf=i=>-i*SPACING;
 const interp=(f,fn)=>{const a=Math.floor(f),b=Math.min(items.length-1,a+1),t=f-a;return fn(a)*(1-t)+fn(b)*t};

 function resize(){if(!gl)return;const d=Math.min(devicePixelRatio||1,innerWidth<760?1.5:2),w=sticky.clientWidth,h=sticky.clientHeight;canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);gl.viewport(0,0,canvas.width,canvas.height)}

 function draw(now){
  raf=0;if(!gl||!visible)return;
  const time=now/1000;focusTarget=progress()*(items.length-1);focus+=(focusTarget-focus)*.075;
  if(Math.abs(focusTarget-focus)<.0005)focus=focusTarget;
  setHud(Math.round(focus));section.style.setProperty('--srp',Math.min(1,focus*1.6).toFixed(3));hud.bar.style.transform='scaleX('+(items.length>1?focus/(items.length-1):1)+')';
  const mobile=innerWidth<760,fx=interp(focus,xOf),fz=-focus*SPACING;
  const eye=[fx*.5+pointer.x*.25,.3-pointer.y*.12+Math.sin(time*.4)*.03,fz+(mobile?5.2:4.5)],target=[fx*.85,.12,fz];
  pv=mul(perspective(mobile?.95:.78,canvas.width/canvas.height,.1,40),lookAt(eye,target));
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix4fv(loc.u_pv,false,new Float32Array(pv));gl.uniform1f(loc.u_time,time);
  const order=items.map((it,i)=>i).sort((a,b)=>zOf(a)-zOf(b));
  // Floor shadows first, without depth writes.
  gl.depthMask(false);setMode(1);gl.uniform1f(loc.u_rot,0);
  for(const i of order){const it=items[i],sw=Math.sin(time*.55+it.seed)*.05;gl.uniform3f(loc.u_pos,xOf(i)+sw,FLOOR,zOf(i)+.15);gl.uniform2f(loc.u_size,it.w*1.25,1.1);gl.uniform1f(loc.u_alpha,.85);gl.drawArrays(gl.TRIANGLES,0,count)}
  gl.depthMask(true);
  for(const i of order){
   const it=items[i],d=Math.min(1,Math.abs(i-focus)),rot=-sideOf(i)*.62*d+(i===hover?pointer.x*.08:0),fade=Math.max(0,Math.min(1,1-(focus-i-.35)*1.15));
   if(fade<=0)continue;
   it.gust+=((i===hover?1:0)-it.gust)*.06;
   gl.uniform1f(loc.u_rot,rot);gl.uniform1f(loc.u_gust,it.gust);gl.uniform1f(loc.u_seed,it.seed);
   // Brass hanger wire and bar.
   setMode(2);gl.uniform3f(loc.u_color,.62,.48,.33);gl.uniform1f(loc.u_alpha,.9*fade);
   gl.uniform3f(loc.u_pos,xOf(i),5,zOf(i));gl.uniform2f(loc.u_size,.008,5-TOP);gl.drawArrays(gl.TRIANGLES,0,count);
   gl.uniform3f(loc.u_pos,xOf(i),TOP+.03,zOf(i));gl.uniform2f(loc.u_size,it.w*1.06,.03);gl.drawArrays(gl.TRIANGLES,0,count);
   setMode(0);gl.uniform1f(loc.u_alpha,fade);gl.uniform1f(loc.u_focus,1-d);
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,it.tex);
   gl.uniform3f(loc.u_pos,xOf(i),TOP,zOf(i));gl.uniform2f(loc.u_size,it.w,it.h);gl.drawArrays(gl.TRIANGLES,0,count);
  }
  raf=requestAnimationFrame(draw);
 }
 function setMode(m){gl.uniform1f(loc.u_mode,m);gl.uniform1f(loc.u_fmode,m)}
 const start=()=>{if(!raf&&visible&&gl)raf=requestAnimationFrame(draw)};
 const stop=()=>{if(raf)cancelAnimationFrame(raf);raf=0};

 function hit(cx,cy){
  if(!pv)return-1;const r=canvas.getBoundingClientRect(),nx=(cx-r.left)/r.width*2-1,ny=-((cy-r.top)/r.height*2-1);let best=-1,bw=1e9;
  items.forEach((it,i)=>{const d=Math.min(1,Math.abs(i-focus)),a=-sideOf(i)*.62*d,c=Math.cos(a),s=Math.sin(a),x=xOf(i),z=zOf(i),pts=[[-.5,0],[.5,0],[.5,-1],[-.5,-1]].map(([u,v])=>project(pv,x+c*u*it.w,TOP+v*it.h,z-s*u*it.w));if(pts.some(p=>!p))return;
   const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);if(nx>=Math.min(...xs)&&nx<=Math.max(...xs)&&ny>=Math.min(...ys)&&ny<=Math.max(...ys)&&pts[0][2]<bw){bw=pts[0][2];best=i}});
  return best;
 }

 function useFallback(){mode='fallback';section.classList.remove('sr-gl');section.classList.add('sr-static');section.style.removeProperty('--sr-n');buildFallback();setHud(0)}

 const roomHost=section.closest('.retail-room');
 function build(){
  if(roomHost?.hidden)return;
  const next=pick();
  if(!next.length){section.hidden=true;section.dataset.key='';return}
  const key=next.map(p=>p.id+p.image).join('|');if(key===section.dataset.key)return;section.dataset.key=key;section.hidden=false;
  items=next.map((p,i)=>({p,w:1.4,h:1.95,seed:i*1.93+.7,gust:0,tex:null,ready:0}));shown=-1;
  if(mode==='pending')mode=!reduced.matches&&initGL()?'gl':'fallback';
  if(mode==='gl'){section.classList.add('sr-gl');section.style.setProperty('--sr-n',items.length);items.forEach(makeTexture);resize();focus=focusTarget=progress()*(items.length-1);setHud(Math.round(focus));start()}
  else useFallback();
 }

 new IntersectionObserver(es=>{visible=es[0].isIntersecting;visible?start():stop()},{rootMargin:'120px'}).observe(section);
 addEventListener('resize',()=>{resize()},{passive:true});
 document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
 reduced.addEventListener?.('change',()=>{if(reduced.matches&&mode==='gl'){stop();useFallback()}});
 canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();pointer.x=(e.clientX-r.left)/r.width*2-1;pointer.y=(e.clientY-r.top)/r.height*2-1;if(e.pointerType!=='touch'){hover=hit(e.clientX,e.clientY);canvas.style.cursor=hover>=0?'pointer':''}});
 canvas.addEventListener('pointerleave',()=>{pointer.x=pointer.y=0;hover=-1});
 canvas.addEventListener('click',e=>{const i=hit(e.clientX,e.clientY);if(i<0)return;Math.round(focus)===i?open(i):scrollToPiece(i)});
 section.addEventListener('keydown',e=>{if(e.target.closest('input,select,textarea'))return;if(e.key==='ArrowRight'){e.preventDefault();hud.next.click()}else if(e.key==='ArrowLeft'){e.preventDefault();hud.prev.click()}});

 const grid=document.querySelector('#grid');if(grid)new MutationObserver(build).observe(grid,{childList:true});
 if(roomHost)new MutationObserver(build).observe(roomHost,{attributes:true,attributeFilter:['hidden']});
 build();
})();

// Atelier cursor: a decorative trailing ring that settles magnetically on controls.
// Native cursor stays visible; fine pointers only; disabled for reduced motion.
(()=>{
 if(document.body.classList.contains('retail-store')||!matchMedia('(pointer:fine)').matches||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const ring=document.createElement('div');ring.className='atelier-cursor';ring.setAttribute('aria-hidden','true');document.body.append(ring);
 const SEL='a,button,[role="button"],select,label,.sr-canvas';
 let x=-100,y=-100,tx=-100,ty=-100,s=1,ts=1,raf=0,target=null;
 const loop=()=>{x+=(tx-x)*.2;y+=(ty-y)*.2;s+=(ts-s)*.18;ring.style.transform=`translate3d(${x}px,${y}px,0) translate(-50%,-50%) scale(${s})`;raf=Math.abs(tx-x)+Math.abs(ty-y)+Math.abs(ts-s)>.1?requestAnimationFrame(loop):0};
 const kick=()=>{if(!raf)raf=requestAnimationFrame(loop)};
 addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;ring.classList.add('on');const t=e.target.closest?.(SEL);target=t&&!t.matches('.sr-canvas')?t:null;
  if(target){const r=target.getBoundingClientRect();if(r.width<240&&r.height<90){tx=r.left+r.width/2+(e.clientX-r.left-r.width/2)*.25;ty=r.top+r.height/2+(e.clientY-r.top-r.height/2)*.25;ts=Math.max(1.4,Math.min(2.6,Math.max(r.width,r.height)/26))}else{tx=e.clientX;ty=e.clientY;ts=1.6}}else{tx=e.clientX;ty=e.clientY;ts=t?.matches('.sr-canvas')&&t.style.cursor==='pointer'?2.2:1}
  ring.classList.toggle('lock',!!target);kick()},{passive:true});
 document.addEventListener('pointerleave',()=>ring.classList.remove('on'));
 addEventListener('pointerdown',()=>{ts*=.8;kick()},{passive:true});
})();
