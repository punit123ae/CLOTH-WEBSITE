'use strict';
// Lightweight WebGL textile sculpture. It uses no runtime library, image service,
// or asset fetch; the garment remains a graceful SVG fallback on unsupported GPUs.
(()=>{
 const scene=document.querySelector('.atelier-scene'),canvas=document.querySelector('#atelierCanvas');
 if(!scene||!canvas)return;
 let gl;try{gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,powerPreference:'low-power'})}catch{}
 if(!gl){scene.querySelector('.atelier-controls').hidden=true;return}
 const vertex=`
  attribute vec2 aUv;
  uniform float uTime,uYaw,uPitch,uAspect;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying float vFold;
  void main(){
   float u=aUv.x,v=aUv.y;
   float phase=u*6.2831853*1.45;
   float across=(v-.5)*1.22;
   float billow=sin(u*31.0+v*8.0-uTime*.55)*.075 + sin(u*13.0-v*7.0+uTime*.3)*.055;
   float x=(u-.5)*3.12 + sin(phase)*.16 + across*cos(phase*.65)*.25;
   float y=across*cos(phase*.84) + .16*sin(phase*1.15-uTime*.33) + billow*.45;
   float z=across*sin(phase*.84) + .36*cos(phase) + billow + .075*sin(u*76.0+v*34.0-uTime*.25);
   float cy=cos(uYaw),sy=sin(uYaw),cp=cos(uPitch),sp=sin(uPitch);
   float rx=x*cy+z*sy,rz=-x*sy+z*cy;
   float ry=y*cp-rz*sp,depth=y*sp+rz*cp;
   float perspective=2.5/(2.5+depth*.34);
   float fit=min(.56,.56*uAspect);
   gl_Position=vec4(rx*fit*perspective,ry*.78*perspective,clamp(depth*.12,-.5,.5),1.0);
   vUv=aUv;
   vFold=sin(u*27.0+v*9.0-uTime*.4)*.5+.5;
   vNormal=normalize(vec3(.36*sin(phase+across*2.4),.7+.15*cos(phase*2.0),.58*cos(phase-across)));
  }`;
 const fragment=`
  precision mediump float;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying float vFold;
  void main(){
   vec3 n=normalize(vNormal);
   vec3 light=normalize(vec3(-.42,.82,.56));
   float diffuse=max(dot(n,light),0.0);
   float sheen=pow(max(dot(reflect(-light,n),vec3(.0,.0,1.0)),0.0),24.0);
   float weave=sin(vUv.x*240.0)*sin(vUv.y*190.0)*.018;
   float folds=.84+vFold*.16+weave;
   vec3 color=uColor*(.43+diffuse*.65)*folds+vec3(.56,.43,.3)*sheen*.17;
   color+=vec3(.18,.14,.1)*pow(max(0.0,1.0-length(vUv-vec2(.5,.5))*1.2),3.0);
   gl_FragColor=vec4(color,1.0);
  }`;
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('WebGL shader compile failed')}return s}
 let program;
 try{program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('WebGL program link failed')}catch{scene.classList.remove('has-canvas');scene.querySelector('.atelier-controls').hidden=true;return}
 const cols=96,rows=42,uv=new Float32Array((cols+1)*(rows+1)*2),indices=new Uint16Array(cols*rows*6);let q=0,k=0;
 for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){uv[q++]=i/cols;uv[q++]=j/rows}
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const a=i*(rows+1)+j,b=(i+1)*(rows+1)+j,c=b+1,d=a+1;indices.set([a,b,d,b,c,d],k);k+=6}
 const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,uv,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
 gl.useProgram(program);const loc={uv:gl.getAttribLocation(program,'aUv'),time:gl.getUniformLocation(program,'uTime'),yaw:gl.getUniformLocation(program,'uYaw'),pitch:gl.getUniformLocation(program,'uPitch'),aspect:gl.getUniformLocation(program,'uAspect'),color:gl.getUniformLocation(program,'uColor')};gl.enableVertexAttribArray(loc.uv);gl.vertexAttribPointer(loc.uv,2,gl.FLOAT,false,0,0);gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
 const colors=[[.84,.73,.57],[.62,.31,.22],[.39,.49,.51]],buttons=[...scene.querySelectorAll('[data-finish]')],pause=scene.querySelector('#atelierPause'),rm=matchMedia('(prefers-reduced-motion: reduce)');
 let finish=0,paused=false,visible=false,raf=0,last=0,time=0,w=0,h=0,yaw=.1,target=.1,pitch=.08,targetPitch=.08,base=.1,dirty=true,pointer=null;
 function schedule(){if(!raf&&visible&&!document.hidden)raf=requestAnimationFrame(tick)}
 function size(){const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.5);w=r.width;h=r.height;if(!w||!h)return;canvas.width=Math.max(1,Math.round(w*d));canvas.height=Math.max(1,Math.round(h*d));gl.viewport(0,0,canvas.width,canvas.height);dirty=true;schedule()}
 function render(){if(!w||!h)return;gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);gl.uniform1f(loc.time,time);gl.uniform1f(loc.yaw,yaw);gl.uniform1f(loc.pitch,pitch);gl.uniform1f(loc.aspect,w/h);gl.uniform3fv(loc.color,colors[finish]);gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);scene.classList.add('has-canvas')}
 function tick(now){raf=0;if(!visible||document.hidden)return;if(now-last<32&&!dirty){if(!rm.matches&&!paused||Math.abs(yaw-target)>.002||Math.abs(pitch-targetPitch)>.002)schedule();return}const dt=Math.min(50,last?now-last:16);last=now;if(!rm.matches&&!paused)time+=dt*.001;if(rm.matches){yaw=target;pitch=targetPitch}else{yaw+=(target-yaw)*.085;pitch+=(targetPitch-pitch)*.085}render();dirty=false;if((!rm.matches&&!paused)||Math.abs(yaw-target)>.002||Math.abs(pitch-targetPitch)>.002)schedule()}
 buttons.forEach((b,i)=>b.addEventListener('click',()=>{finish=i;buttons.forEach((x,j)=>x.setAttribute('aria-pressed',String(i===j)));dirty=true;schedule()}));
 function rotate(n){base+=n;target=base;dirty=true;schedule()}
 scene.querySelector('#atelierLeft').addEventListener('click',()=>rotate(-.5));scene.querySelector('#atelierRight').addEventListener('click',()=>rotate(.5));
 function pauseUI(){pause.disabled=rm.matches;pause.setAttribute('aria-pressed',String(paused||rm.matches));pause.setAttribute('aria-label',rm.matches?'Movement disabled by reduced-motion preference':paused?'Resume textile movement':'Pause textile movement');pause.textContent=paused||rm.matches?'▶':'Ⅱ'}
 pause.addEventListener('click',()=>{paused=!paused;pauseUI();dirty=true;schedule()});pauseUI();
 scene.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||e.target.closest('button'))return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:base,pitch:targetPitch};scene.setPointerCapture?.(e.pointerId)});
 scene.addEventListener('pointermove',e=>{if(e.target.closest('button'))return;if(pointer?.id===e.pointerId){target=pointer.yaw+(e.clientX-pointer.x)*.009;targetPitch=Math.max(-.45,Math.min(.55,pointer.pitch+(e.clientY-pointer.y)*.006));base=target;dirty=true;schedule();return}if(rm.matches||paused||e.pointerType==='touch')return;const r=scene.getBoundingClientRect();target=base+(e.clientX-r.left-r.width/2)/r.width*.8;targetPitch=.08+(e.clientY-r.top-r.height/2)/r.height*.24;schedule()});
 const end=e=>{if(pointer?.id===e.pointerId){base=target;pointer=null}};scene.addEventListener('pointerup',end);scene.addEventListener('pointercancel',end);
 scene.addEventListener('pointerleave',()=>{if(!pointer&&!paused&&!rm.matches){target=base;targetPitch=.08;schedule()}});
 new ResizeObserver(size).observe(canvas);new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(!visible&&raf){cancelAnimationFrame(raf);raf=0}else{dirty=true;schedule()}},{threshold:.01}).observe(scene);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0}else{dirty=true;schedule()}});
 rm.addEventListener('change',()=>{pauseUI();dirty=true;schedule()});canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();scene.classList.remove('has-canvas');scene.querySelector('.atelier-controls').hidden=true;if(raf)cancelAnimationFrame(raf)});
 size();
})();
