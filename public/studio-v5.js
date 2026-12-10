'use strict';
// Section 03 only. Overrides studio() from app.js.
(()=>{
const grid=$('#studioGrid'),section=$('#studio');
const safe=c=>/^#[a-f0-9]{6}$/i.test(c)?c:'#888888';
const light=c=>{const [r,g,b]=[1,3,5].map(i=>{const v=parseInt(c.slice(i,i+2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b>.22};

function activate(i){
  studioActive=i;const list=group('studio');
  [...grid.children].forEach((panel,j)=>{
    panel.classList.toggle('active',j===i);
    panel.querySelector('.sp-toggle')?.setAttribute('aria-expanded',String(j===i));
    const s=panel.querySelector('.sp-save');if(s)s.textContent=saved.includes(list[j].id)?'♥ Saved':'♡ Save';
  });
  grid.classList.toggle('has-active',i>=0);
  if(list[i])section.style.setProperty('--studio-color',safe(list[i].color));else section.style.removeProperty('--studio-color');
}

function panel(p,i){
  const color=safe(p.color),a=el('article',undefined,'sp'+(light(color)?' pale':'')),n=String(i+1).padStart(2,'0');
  a.style.setProperty('--c',color);a.style.setProperty('--n',i);
  const toggle=btn('',()=>activate(i),'sp-toggle');toggle.setAttribute('aria-label','Open '+p.name);
  toggle.onkeydown=e=>{const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!d)return;e.preventDefault();const all=grid.querySelectorAll('.sp-toggle'),j=(i+d+all.length)%all.length;activate(j);all[j].focus()};
  const art=el('div',undefined,'sp-art'),object=el('div',undefined,'sp-object'),img=garment(p),echo=img.cloneNode();
  echo.alt='';echo.className='sp-echo';echo.setAttribute('aria-hidden','true');img.draggable=false;
  object.append(echo,img);art.append(object);
  const spine=el('div',undefined,'sp-spine');spine.setAttribute('aria-hidden','true');
  spine.append(el('span',n),el('strong',p.name),el('small',money(p.price)));
  const body=el('div',undefined,'sp-body'),title=el('h3'),actions=el('div',undefined,'sp-actions'),sizes=Object.keys(p.stock).filter(k=>p.stock[k]>0);
  p.name.split(/\s+/).forEach((w,k)=>{const s=el('span'),inner=el('i',w);inner.style.setProperty('--w',k);s.append(inner);title.append(s,' ')});
  const save=btn('',()=>{toggleSave(p);save.textContent=saved.includes(p.id)?'♥ Saved':'♡ Save'},'sp-save');
  save.textContent=saved.includes(p.id)?'♥ Saved':'♡ Save';
  actions.append(btn('Shop piece ↗',()=>detail(p),'sp-shop'),save);
  const meta=el('div',undefined,'sp-meta');
  meta.append(el('strong',money(p.price)),el('span',p.id.startsWith('demo-')?'Sample':sizes.length?sizes.join(' · '):'Sold out'));
  body.append(el('small','COLOUR '+n+' — '+color.toUpperCase()),title);
  if(p.description)body.append(el('p',p.description));
  body.append(meta,actions);
  [...body.children].forEach((c,k)=>c.style.setProperty('--i',k));
  const close=btn('−',()=>{activate(-1);toggle.focus()},'sp-close');close.setAttribute('aria-label','Collapse '+p.name);
  a.append(art,toggle,spine,body,close);
  if(!reduced){
    const tilt=(x,y)=>{a.style.setProperty('--sx',x);a.style.setProperty('--sy',y)};
    a.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const r=a.getBoundingClientRect();tilt((e.clientX-r.left)/r.width-.5,(e.clientY-r.top)/r.height-.5)});
    a.addEventListener('pointerleave',()=>tilt(0,0));
  }
  return a;
}

window.studio=function(){
  const list=group('studio');grid.replaceChildren();
  if(!list.length){grid.append(el('p','Add studio products in admin.'));activate(-1);return}
  grid.append(...list.map(panel));activate(studioActive);
};
})();
