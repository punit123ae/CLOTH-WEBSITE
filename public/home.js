'use strict';
// Homepage editorial layer: navigation, opening scene, room story, product rail, footer.
// Product imagery comes only from the live catalogue and approved studio photographs.
(()=>{
 const q=(s,root=document)=>root.querySelector(s),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
 const button=(cls,text,fn)=>{const b=node('button',cls,text);b.type='button';if(fn)b.addEventListener('click',fn);return b};
 const picture=(src,alt='')=>{const i=node('img');i.src=src;i.alt=alt;i.decoding='async';i.draggable=false;return i};
 const colour=p=>/^#[a-f0-9]{6}$/i.test(p?.color||'')?p.color:'#8a6a52';
 const open=id=>window.FormFourStore?.openProduct(id);
 const header=q('.site-nav'),home=q('#home');
 if(!header||!home)return;
 const loads=src=>new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>resolve(null);i.src=src});
 // Opaque renders are framed; true cut-outs stand free.
 function framed(image){
  try{const c=node('canvas');c.width=c.height=24;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(image,0,0,24,24);const d=x.getImageData(0,0,24,24).data;return [0,23].every(col=>d[col*4+3]>200)}catch{return true}
 }

 /* Navigation: full-screen index and a thumb dock on phones. */
 const links=[['Shop the collection','#shop'],['New to the wardrobe','#new-arrivals'],['Collections','#categories'],['The lookbook','#lookbook'],['Hanging Room','#rail'],['Wardrobe','/wardrobe'],['Fitting Room','/fitting-room']];
 const menu=node('dialog','ff-menu');menu.setAttribute('aria-label','Site index');
 const top=node('div','ff-menu-top'),shut=button('', 'Close ×',()=>menu.close());top.append(node('span','','The index'),shut);
 const body=node('div','ff-menu-body'),list=node('ol','ff-menu-list'),preview=node('div','ff-menu-preview');preview.setAttribute('aria-hidden','true');preview.hidden=true;
 links.forEach(([label,href],i)=>{const li=node('li'),a=node('a','',label);a.href=href;li.style.setProperty('--i',i);a.addEventListener('click',()=>menu.close());const show=()=>previewAt(i);a.addEventListener('pointerenter',show);a.addEventListener('focus',show);li.append(a);list.append(li)});
 body.append(list,preview);
 const foot=node('div','ff-menu-foot');
 for(const [label,id] of [['Search','search'],['Account','account'],['Saved','wishlist'],['Bag','bag']])foot.append(button('',label,()=>{menu.close();q('#'+id)?.click()}));
 menu.append(top,body,foot);document.body.append(menu);
 let pieces=[],previewImages=[];
 function previewAt(i){const p=previewImages[i%previewImages.length];if(!p)return;preview.style.setProperty('--tone',colour(p));preview.replaceChildren(picture(p.worn||p.image))}
 const openMenu=()=>{header.classList.remove('ff-away');menu.showModal();previewAt(0)};
 const trigger=button('ff-menu-open','Menu',openMenu);trigger.prepend(node('i'));trigger.setAttribute('aria-haspopup','dialog');
 q('.nav-actions',header)?.append(trigger);

 const dock=node('nav','ff-dock');dock.setAttribute('aria-label','Quick actions');
 const shop=node('a','','Shop');shop.href='#shop';
 const proxy=(label,id,count)=>{const b=button('',label,()=>q('#'+id)?.click()),source=count&&q('#'+count);if(source){const n=node('em','',source.textContent);b.append(n);new MutationObserver(()=>n.textContent=source.textContent).observe(source,{childList:true,characterData:true,subtree:true})}return b};
 dock.append(shop,button('','Rooms',openMenu),proxy('Search','search'),proxy('Saved','wishlist','savedCount'),proxy('Bag','bag','bagCount'));
 document.body.append(dock);
 // The rooms have their own bottom controls, so the dock steps aside for them.
 const covered=new Set();
 if('IntersectionObserver'in window){const io=new IntersectionObserver(es=>{for(const e of es)e.isIntersecting?covered.add(e.target):covered.delete(e.target);onScroll()},{rootMargin:'-45% 0px -45% 0px'});['#showroom','#rail'].forEach(s=>q(s)&&io.observe(q(s)))}

 /* Scroll choreography */
 let lastY=scrollY,frame=0,rooms=null,manifesto=null,wantStep=-1;
 function paint(){
  frame=0;const y=scrollY,down=y>lastY+4,up=y<lastY-4;
  header.classList.toggle('ff-solid',y>60);
  if(down&&y>innerHeight*.6&&!header.contains(document.activeElement))header.classList.add('ff-away');else if(up||y<80)header.classList.remove('ff-away');
  dock.classList.toggle('ff-away',covered.size>0);
  if(down||up)lastY=y;
  if(reduced.matches)return;
  home.style.setProperty('--ff-scroll',Math.min(1,y/Math.max(1,home.offsetHeight)).toFixed(3));
  if(manifesto){
   const wrap=manifesto.closest('.ff-m'),r=wrap.getBoundingClientRect(),travel=Math.max(1,r.height-innerHeight),p=Math.min(1,Math.max(0,-r.top/travel)),t=Math.min(1,p*1.7),words=manifesto.querySelectorAll('span'),twin=wrap.querySelectorAll('.ff-m-iris span');
   words.forEach((w,i)=>{const on=i<t*words.length;w.classList.toggle('lit',on);twin[i]?.classList.toggle('lit',on)});
   wrap.style.setProperty('--ap',(Math.max(0,(p-.28)/.5)*160).toFixed(1));
  }
  if(rooms?.classList.contains('is-pinned')){const r=rooms.getBoundingClientRect(),travel=Math.max(1,r.height-innerHeight),steps=rooms.querySelectorAll('.ff-step');setStep(Math.min(steps.length-1,Math.max(0,Math.floor(-r.top/travel*steps.length))))}
 }
 function onScroll(){if(!frame)frame=requestAnimationFrame(paint)}
 addEventListener('scroll',onScroll,{passive:true});
 header.addEventListener('focusin',()=>header.classList.remove('ff-away'));
 home.addEventListener('pointermove',e=>{if(!reduced.matches&&e.pointerType==='mouse')home.style.setProperty('--ff-px',(e.clientX/innerWidth-.5).toFixed(3))});

 /* Opening: a pleated drape parts over the scene, once per visit. */
 let drapeOn=false;
 try{drapeOn=!reduced.matches&&!location.hash&&sessionStorage.getItem('ff-drape')!=='1';if(drapeOn)sessionStorage.setItem('ff-drape','1')}catch{}
 if(drapeOn){
  const drape=node('div','ff-drape'),skip=button('ff-drape-skip','Skip ↗',()=>done());drape.setAttribute('role','presentation');
  for(let i=0;i<9;i++){const s=node('i');s.style.setProperty('--n',i);drape.append(s)}
  const mark=node('b','',(q('[data-brand]',header)?.textContent||'FORM FOUR').trim());drape.append(mark,skip);document.body.append(drape);
  const done=()=>{clearTimeout(t1);clearTimeout(t2);drape.remove()},t1=setTimeout(()=>drape.classList.add('is-parting'),900),t2=setTimeout(done,2500);
 }

 /* Opening scene */
 let heroRun=0;
 function clearStage(){home.classList.remove('ff-staged');home.querySelectorAll('.ff-stage,.ff-giant,.ff-tag').forEach(n=>n.remove());home.style.removeProperty('--tone')}
 async function stage(data){
  const run=++heroRun,campaign=data.campaign?.mode==='custom'?data.campaign.hero||{}:{};
  const chosen=campaign.desktopImage||campaign.video;
  const looks=[];
  if(!chosen)for(const p of pieces){if(!p.worn)continue;const image=await loads(p.worn);if(run!==heroRun)return;if(image)looks.push({...p,framed:framed(image)});if(looks.length===5)break}
  clearStage();
  if(!looks.length)return;
  home.classList.add('ff-staged');
  const backdrop=q('.campaign-backdrop',home),giant=node('div','ff-giant');giant.setAttribute('aria-hidden','true');
  const brand=String(data.settings.brand||'FORM FOUR').trim().split(/\s+/),rows=brand.length>1?[brand.slice(0,Math.ceil(brand.length/2)).join(' '),brand.slice(Math.ceil(brand.length/2)).join(' ')]:[brand[0]];
  rows.forEach((w,i)=>giant.append(node('span','ff-row ff-row-'+i,w)));
  const art=node('div','ff-art');art.setAttribute('aria-hidden','true');
  const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 1000 1000');svg.setAttribute('preserveAspectRatio','xMidYMid slice');
  for(const [cls,d] of [['ff-thread','M-40 880C160 760 120 520 330 470S620 620 560 360 760 90 1040 150'],['ff-thread ff-thread-b','M-40 940C240 880 300 640 480 640S760 800 1040 560']]){const p=document.createElementNS(NS,'path');p.setAttribute('class',cls);p.setAttribute('pathLength','1');p.setAttribute('d',d);svg.append(p)}
  art.append(node('i','ff-disc'),node('i','ff-pleats'),svg);
  backdrop.append(art,giant);
  const set=node('div','ff-stage');set.setAttribute('role','group');set.setAttribute('aria-label','Featured looks');
  const tag=button('ff-tag');let active=0;
  const show=index=>{
   active=index;const n=looks.length,p=looks[active];
   [...set.children].forEach((f,i)=>{let d=(i-active+n)%n;if(d>n/2)d-=n;f.dataset.slot=Math.abs(d)>1?'x':String(d);f.tabIndex=Math.abs(d)>1?-1:0;f.setAttribute('aria-label',(d?'Bring forward ':'View ')+looks[i].name)});
   home.style.setProperty('--tone',colour(p));tag.replaceChildren(node('strong','',p.name),node('span','',money(p.price,data.settings.currency||'INR')+' ↗'));tag.setAttribute('aria-label','View '+p.name);
  };
  looks.forEach((p,i)=>{const f=button('ff-figure'+(p.framed?' is-framed':''),undefined,()=>i===active?open(p.id):show(i));f.append(picture(p.worn,p.name+' on a model'));set.append(f)});
  tag.addEventListener('click',()=>open(looks[active].id));
  home.append(set,tag);show(0);
  if(drapeOn)home.style.setProperty('--ff-delay','1.15s');
 }

 /* Manifesto and the walk through the three rooms */
 let story=null,pick=0;
 function setStep(index){
  if(!rooms)return;
  rooms.querySelectorAll('.ff-step').forEach((s,i)=>{s.classList.toggle('on',i===index);s.inert=rooms.classList.contains('is-pinned')&&i!==index});
  rooms.querySelectorAll('.ff-tabs button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
 }
 const wide=matchMedia('(min-width: 900px) and (min-height: 600px)');
 function pin(){if(!rooms)return;rooms.classList.toggle('is-pinned',wide.matches&&!reduced.matches);setStep(0);paint()}
 wide.addEventListener('change',pin);reduced.addEventListener('change',pin);
 function buildSteps(p){
  const flat=p.image,steps=[
   ['hang','01 — The Hanging Room','Off the ','rail.','Every piece starts on the hanger. Drag the rail, watch it swing, and take one down.','#rail','Enter the Hanging Room'],
   ['niche','02 — The Wardrobe','Make it ','yours.','Browse the wardrobe at your own pace and see each garment up close, in its own colour.','/wardrobe','Open the Wardrobe']];
  if(p.worn)steps.push(['worn','03 — The Fitting Room','Then, ','worn.','Full-length studio looks show how the piece sits, falls and moves on a model.','/fitting-room','Step into the Fitting Room']);
  return steps.map(([kind,kicker,lead,accent,text,href,label])=>{
   const step=node('article','ff-step'),copy=node('div','ff-text'),visual=node('div','ff-visual ff-'+kind),h=node('h3','',lead),a=node('a','',label+' ↗');
   h.append(node('i','',accent));a.href=href;copy.append(node('p','kicker',kicker),h,node('p','',text+' Shown: '+p.name+'.'),a);
   const image=picture(kind==='worn'?p.worn:flat,p.name+(kind==='worn'?' on a model':''));image.loading='lazy';
   if(kind==='worn')loads(p.worn).then(i=>{if(i&&framed(i))visual.classList.add('is-framed')});
   visual.append(image);step.append(copy,visual);return step;
  });
 }
 function showPick(index){
  pick=index;const p=story.choices[pick],pin_=q('.ff-pin',rooms);
  const current=[...rooms.querySelectorAll('.ff-step')].findIndex(s=>s.classList.contains('on'));
  pin_.querySelectorAll('.ff-step').forEach(s=>s.remove());pin_.prepend(...buildSteps(p));rooms.style.setProperty('--tone',colour(p));
  rooms.querySelectorAll('.ff-picks button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===pick)));
  setStep(Math.max(0,current));
 }
 async function renderStory(data){
  const run=data.run,choices=[];
  for(const p of [...pieces].sort((a,b)=>Boolean(b.worn)-Boolean(a.worn))){const flat=await loads(p.image);if(run!==storyRun)return;if(!flat)continue;const worn=p.worn&&await loads(p.worn)?p.worn:'';choices.push({...p,worn});if(choices.length===4)break}
  q('#ff-story')?.remove();rooms=manifesto=story=null;
  if(!choices.length)return;
  const section=node('section','ff-story');section.id='ff-story';section.setAttribute('aria-label','From hanger to model');
  manifesto=node('p','ff-manifesto');
  const words=String(data.settings.manifesto||'Clothes are not made to be stored. They are made to be chosen, pulled on, and worn into the shape of a day.').split(/\s+/);
  words.forEach((word,i)=>{manifesto.append(node('span','',word),' ');const thumb=i===5?choices[0]:i===13?choices[1]:null;if(thumb){const img=picture(thumb.image);img.style.setProperty('--tone',colour(thumb));manifesto.append(img,' ')}});
  const wrap=node('div','ff-m'),stick=node('div','ff-m-stick'),iris=node('div','ff-m-iris'),twin=manifesto.cloneNode(true);
  iris.setAttribute('aria-hidden','true');twin.className='ff-manifesto';twin.querySelectorAll('img').forEach(i=>i.alt='');iris.append(twin);stick.append(manifesto,iris);wrap.append(stick);
  rooms=node('div','ff-rooms');const pinned=node('div','ff-pin'),tabs=node('div','ff-tabs'),picks=node('div','ff-picks');
  tabs.setAttribute('aria-label','Choose a room');picks.setAttribute('aria-label','Choose a garment');
  const count=choices.some(p=>p.worn)?3:2;
  for(let i=0;i<count;i++)tabs.append(button('','0'+(i+1),()=>{const r=rooms.getBoundingClientRect(),travel=rooms.offsetHeight-innerHeight;scrollTo({top:scrollY+r.top+travel*(i+.5)/rooms.querySelectorAll('.ff-step').length,behavior:'smooth'})}));
  if(choices.length>1)choices.forEach((p,i)=>{const b=button('',undefined,()=>showPick(i));b.setAttribute('aria-label','Show '+p.name);b.append(picture(p.image));picks.append(b)});
  pinned.append(tabs,picks);rooms.append(pinned);section.append(wrap,rooms);
  (q('.ticker')||home).after(section);
  story={choices};showPick(0);pin();
 }

 /* Product rail */
 const gallery=q('#newArrivalGrid');let railBar=null;
 function updateRail(){
  if(!railBar)return;const cards=gallery.querySelectorAll('.arrival-card'),max=gallery.scrollWidth-gallery.clientWidth,at=max>0?gallery.scrollLeft/max:1;
  railBar.hidden=max<=2;
  railBar.style.setProperty('--p',max>0?(gallery.clientWidth+gallery.scrollLeft)/gallery.scrollWidth:1);
  const index=cards.length?Math.round(at*(cards.length-1))+1:0;
  q('output',railBar).textContent=String(index).padStart(2,'0')+' / '+String(cards.length).padStart(2,'0');
  const [prev,next]=railBar.querySelectorAll('button');prev.disabled=gallery.scrollLeft<4;next.disabled=gallery.scrollLeft>max-4;
 }
 if(gallery){
  const step=direction=>gallery.scrollBy({left:direction*(q('.arrival-card',gallery)?.offsetWidth+20||300),behavior:reduced.matches?'auto':'smooth'});
  railBar=node('div','ff-rail-bar');const track=node('i');track.append(node('b'));
  const prev=button('','←',()=>step(-1)),next=button('','→',()=>step(1));prev.setAttribute('aria-label','Previous pieces');next.setAttribute('aria-label','Next pieces');
  railBar.append(node('output'),track,prev,next);gallery.after(railBar);
  gallery.addEventListener('scroll',()=>requestAnimationFrame(updateRail),{passive:true});addEventListener('resize',updateRail);
  new MutationObserver(updateRail).observe(gallery,{childList:true});
  // Mouse drag; touch screens already swipe natively.
  let drag=null;
  gallery.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button===0)drag={x:e.clientX,left:gallery.scrollLeft,moved:false}});
  addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;if(Math.abs(dx)>6)drag.moved=true;if(drag.moved){gallery.classList.add('is-dragging');gallery.scrollLeft=drag.left-dx}});
  addEventListener('pointerup',()=>{if(!drag)return;const moved=drag.moved;drag=null;gallery.classList.remove('is-dragging');if(moved){const stop=e=>{e.stopPropagation();e.preventDefault()};gallery.addEventListener('click',stop,{capture:true,once:true});setTimeout(()=>gallery.removeEventListener('click',stop,{capture:true}),50)}});
 }
 function dressCards(products){
  if(!gallery)return;
  for(const card of gallery.querySelectorAll('.arrival-card')){
   const p=products.find(x=>x.id===card.getAttribute('data-id')),frame_=q('.arrival-open',card);if(!p||!frame_)continue;
   card.style.setProperty('--tone',colour(p));
   const other=[p.pair_image,p.original_image].find(src=>src&&src!==p.image);
   if(other){const alt=picture(other);alt.className='ff-alt';alt.loading='lazy';alt.onload=()=>frame_.classList.add('has-alt');alt.onerror=()=>alt.remove();frame_.append(alt)}
  }
  updateRail();
 }

 /* Footer wordmark fits the page whatever the brand is called. */
 const wordmark=q('.ff-wordmark');
 function fit(){if(!wordmark)return;wordmark.style.fontSize='100px';const text=q('span',wordmark)||wordmark.firstElementChild;const width=text?.offsetWidth;if(width)wordmark.style.fontSize=Math.min(360,100*wordmark.clientWidth/width*.98)+'px'}
 if(wordmark){
  addEventListener('resize',fit);document.fonts?.ready.then(fit);
  if('IntersectionObserver'in window&&!reduced.matches){const footer=wordmark.closest('footer');footer.classList.add('ff-foot-wait');const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){footer.classList.remove('ff-foot-wait');io.disconnect()}},{threshold:.2});io.observe(wordmark)}
 }
 // Stock plates that cannot load should not leave broken frames behind.
 document.querySelectorAll('.campaign-plate img').forEach(i=>i.addEventListener('error',()=>{i.closest('figure').hidden=true}));

 let storyRun=0;
 const campaign=window.FormFourCampaign,update=campaign?.update;
 if(update)campaign.update=data=>{
  update(data);
  pieces=sceneCatalogue(data.products||[]);
  previewImages=pieces.filter(p=>p.worn).concat(pieces.filter(p=>!p.worn)).slice(0,7);preview.hidden=!previewImages.length;
  dressCards(data.products||[]);countCollections(data.products||[]);
  if(wordmark){const name=q('[data-brand]',wordmark);if(name&&!q('img',name))name.textContent=data.settings.brand||'FORM FOUR'}
  fit();stage(data);renderStory({settings:data.settings||{},run:++storyRun});onScroll();
 };
 /* Two heavier rooms open on request instead of lengthening every visit. */
 const extras={'#showroom':'Close the atelier','#runway':'Close the rotating edit'};
 function reveal(hash,scroll){
  const section=extras[hash]&&q(hash);if(!section||section.hidden)return false;
  if(!q('.ff-close-room',section))section.prepend(button('ff-close-room',extras[hash]+' ×',()=>{section.classList.remove('is-open');history.replaceState(null,'',location.pathname);dispatchEvent(new Event('resize'));q('.ff-also a[href="'+hash+'"]')?.focus({preventScroll:true});q('.ff-also')?.scrollIntoView({block:'center'})}));
  section.classList.add('is-open','is-visible');dispatchEvent(new Event('resize'));
  if(scroll)section.scrollIntoView({behavior:reduced.matches?'auto':'smooth'});
  return true;
 }
 document.addEventListener('click',e=>{const a=e.target.closest?.('a[href="#showroom"],a[href="#runway"]');if(a&&reveal(a.getAttribute('href'),true)){e.preventDefault();history.replaceState(null,'',a.getAttribute('href'))}},true);
 addEventListener('hashchange',()=>reveal(location.hash,true));
 // The showroom stays hidden until the catalogue arrives, so retry a direct link then.
 const direct=q(location.hash==='#showroom'?'#showroom':location.hash==='#runway'?'#runway':null);
 if(direct&&!reveal(location.hash,true))new MutationObserver((_,o)=>{if(reveal(location.hash,true))o.disconnect()}).observe(direct,{attributes:true,attributeFilter:['hidden']});

 /* Moving text and film can be stopped. */
 function pauser(cls,label,onToggle){const b=button(cls,'Pause',()=>{const held=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(held));b.textContent=held?'Play':'Pause';onToggle(held)});b.setAttribute('aria-pressed','false');b.setAttribute('aria-label','Pause '+label);return b}
 const ticker=q('.ticker');
 if(ticker&&!reduced.matches)ticker.append(pauser('ff-pause','moving announcement',held=>ticker.classList.toggle('is-held',held)));
 const film=q('#campaignVideo');
 if(film){const b=pauser('ff-pause ff-film-pause','background film',held=>{if(held){film.dataset.held='1';film.pause()}else{delete film.dataset.held;film.play().catch(()=>{})}});b.hidden=true;home.append(b);film.addEventListener('playing',()=>b.hidden=false);film.addEventListener('emptied',()=>{b.hidden=true})}

 /* Collection cards show how much is really there. */
 function countCollections(products){
  for(const card of document.querySelectorAll('.category-card[data-category]')){
   const rows=sceneCatalogue(products).filter(p=>p.collection===card.dataset.category);
   let line=q('.ff-count',card);if(!line){line=node('div','ff-count');card.append(line)}
   line.hidden=!rows.length;if(!rows.length)continue;
   const thumbs=rows.slice(0,3).map(p=>{const b=button('',undefined,()=>open(p.id));b.setAttribute('aria-label','View '+p.name);const i=picture(p.image);i.loading='lazy';i.onerror=()=>b.remove();b.append(i);return b});
   line.replaceChildren(...thumbs,node('span','',rows.length+(rows.length===1?' piece':' pieces')));
  }
 }

 onScroll();
})();
