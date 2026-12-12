'use strict';
// Spatial catalogue: all product actions use the existing storefront detail flow.
(()=>{
 const stage=document.querySelector('#runwayStage'),panel=document.querySelector('#runwayInfo');if(!stage||!panel)return;
 const prev=document.querySelector('#runwayPrev'),next=document.querySelector('#runwayNext'),status=document.querySelector('#runwayStatus'),filter=document.querySelector('#runwayFilter');
 let list=[],selected=0,nodes=[],key='',pointer=null,suppressUntil=0;
 const wrap=(n,m)=>(n%m+m)%m;
 function paint(){
  if(!list.length){panel.replaceChildren(el('p','The next collection is coming soon.'));status.textContent='00 / 00';prev.disabled=next.disabled=true;return}
  const p=list[selected];prev.disabled=next.disabled=list.length<2;status.textContent=String(selected+1).padStart(2,'0')+' / '+String(list.length).padStart(2,'0');
  nodes.forEach((node,i)=>{let distance=wrap(i-selected,list.length);if(distance>list.length/2)distance-=list.length;const visible=Math.abs(distance)<=2;node.style.setProperty('--side',distance);node.style.setProperty('--depth',Math.abs(distance));node.style.zIndex=String(5-Math.abs(distance));node.toggleAttribute('inert',!visible);node.setAttribute('aria-hidden',String(!visible));node.tabIndex=distance===0?0:-1;node.classList.toggle('chosen',distance===0);node.classList.toggle('distant',!visible);node.setAttribute('aria-label',distance===0?'Inspect '+list[i].name:'Bring '+list[i].name+' into focus')});
  const sample=p.id.startsWith('demo-'),available=Object.values(p.stock||{}).some(n=>n>0);panel.replaceChildren(el('p',(settings[p.collection]||p.collection)+' / '+(sample?'Sample piece':available?'Available':'Sold out'),'kicker'),el('h3',p.name),el('p',sample?'Demonstration piece':money(p.price),'runway-price'),btn('Inspect piece ↗',()=>detail(p),'runway-inspect'));
 }
 function move(delta){if(list.length){selected=wrap(selected+delta,list.length);paint()}}
 globalThis.setRunwayIndex=index=>{if(!list.length)return;selected=Math.max(0,Math.min(list.length-1,Number(index)||0));paint()};
 function sync(){const all=products.filter(p=>filter.value==='all'||p.collection===filter.value),current=list[selected]?.id,newKey=JSON.stringify(all.map(p=>[p.id,p.version,p.name,p.image,p.color,p.price,p.stock]));if(newKey===key)return;key=newKey;list=all;selected=Math.max(0,list.findIndex(p=>p.id===current));nodes=list.map((p,i)=>{const b=btn('',()=>{if(performance.now()<suppressUntil)return;if(i===selected)detail(p);else{selected=i;paint()}},'runway-piece');b.style.setProperty('--piece-color',p.color);const im=garment(p);im.loading='lazy';im.decoding='async';im.draggable=false;im.addEventListener('error',()=>{im.removeAttribute('src');im.alt='Photograph unavailable';b.classList.add('missing-photo')},{once:true});b.append(el('span',String(i+1).padStart(2,'0'),'runway-number'),im,el('span',p.name,'runway-piece-name'));return b});stage.replaceChildren(...nodes);paint()}
 prev.onclick=()=>move(-1);next.onclick=()=>move(1);filter.onchange=()=>{key='';sync()};stage.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1);nodes[selected]?.focus()}});
 stage.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.pointerType==='touch')pointer={x:e.clientX,y:e.clientY,id:e.pointerId}});stage.addEventListener('pointercancel',()=>pointer=null);stage.addEventListener('pointerup',e=>{if(pointer?.id===e.pointerId){const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5){suppressUntil=performance.now()+400;move(dx<0?1:-1)}}pointer=null});
 // The grid updates after catalogue fetches, including order/stock updates; filters don't alter the catalogue.
 new MutationObserver(sync).observe(document.querySelector('#grid'),{childList:true});sync();
})();
