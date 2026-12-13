(() => {
  "use strict";

  let looks=[], catalogue=new Map(), signature=null, lastData=null, speed=0, shown=-1;
  const broken=new Set();
  const find = selector => document.querySelector(selector);
  const figures = find(".figures");
  const stage = find(".stage");
  const pins = find(".pins");
  const inventory = find(".inventory");
  const sheet = find("#products-dialog");
  const bundle = find("#bundle-dialog");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 720px)");
  const wrap = value => ((value % looks.length) + looks.length) % looks.length;
  const distance = (index,position) => wrap(index-position+looks.length/2)-looks.length/2;
  const two = value => String(value).padStart(2,"0");
  const selectedSizes = new Map();
  let active = 0, position = 0, target = 0, focusDepth = 0, focused = false;
  let frame = 0, previousTime = 0, gesture = null, draggedAt = -Infinity, wheelAt = -Infinity;
  let expanded=-1,stageWidth=1,stageHeight=1;
  function pieces(index){
    return looks[index].items.map(item=>{
      const product=catalogue.get(item.productId);
      return product ? {...item,...product,image:product.original_image||product.image||''} :
        {...item,name:'Unavailable piece',stock:{}};
    });
  }
  function inStock(piece){return Object.values(piece.stock).some(qty=>qty>0)}
  function sizesFor(product){return Object.entries(product.stock)}
  function button(label,className) {
    const el = document.createElement("button");
    el.type = "button"; el.className = className; el.textContent = label;
    return el;
  }

  let actors=[],stops=[],hotspots=[],cinema=null;
  function clearCinema(){if(cinema){cinema.ctrl.destroy();cinema=null;}}
  function syncCinema(){
    const actor=actors[active],image=actor?.querySelector('img');
    if(!focused||reduced.matches||!image?.naturalWidth||!window.FormFourCinema){clearCinema();return;}
    if(cinema?.actor===actor)return;
    clearCinema();
    const ctrl=window.FormFourCinema.attach(actor,image,null,{modelOnly:true,stage});
    if(ctrl)cinema={actor,ctrl};
  }
  function buildCast(){
    clearCinema();
    figures.replaceChildren();find('.stops').replaceChildren();
    actors=looks.map((look,i)=>{
      const actor=button('','figure');
      actor.setAttribute('aria-label','Inspect '+look.title);
      const img=new Image();
      img.src=look.image;img.draggable=false;img.alt=look.title;
      img.addEventListener('load',()=>{animate();syncCinema();});
      // A look without its approved photograph leaves the lineup.
      img.addEventListener('error',()=>{
        if(!actor.isConnected||broken.has(look.image))return;
        broken.add(look.image);
        window.FormFourFitting.update(lastData);
      },{once:true});
      // Wall shadow and floor reflection reuse the same approved photograph.
      const layers=['cast','reflection'].map(kind=>{
        const layer=document.createElement('span'),copy=new Image();
        layer.className=kind;layer.setAttribute('aria-hidden','true');
        copy.src=look.image;copy.alt='';copy.draggable=false;
        layer.append(copy);return layer;
      });
      actor.append(img,...layers);figures.append(actor);
      actor.addEventListener('click',event=>{
        if(event.detail&&performance.now()-draggedAt<300)return;
        if(i===active)setFocus(true);
        else selectLook(i);
      });
      return actor;
    });
    stops=looks.map((look,i)=>{
      const stop=button('','stop');
      stop.setAttribute('aria-label','Look '+(i+1)+', '+look.title);
      stop.addEventListener('click',()=>selectLook(i));
      find('.stops').append(stop);
      return stop;
    });
  }
  function buildPins(){
    pins.replaceChildren();
    hotspots=pieces(active).map((piece,part)=>{
      const pin=button('','pin');
      const number=document.createElement('b'),name=document.createElement('span');
      number.textContent=part+1;name.textContent=piece.name;
      pin.setAttribute('aria-label','Inspect '+piece.name);
      pin.append(number,name);pins.append(pin);
      pin.addEventListener('click',()=>{
        setFocus(false);
        if(narrow.matches)showSheet();
        expandProduct(part);
        find('#product-'+part).focus({preventScroll:true});
      });
      return pin;
    });
  }

  function stride() { return stageWidth*(narrow.matches ? .41 : .295); }
  function stageCenter() { return stageWidth*(narrow.matches ? .37+.13*focusDepth : .5); }
  function lateralOffset(d) {
    const far = Math.abs(d);
    const first = Math.min(far,1);
    const distant = Math.max(0,far-1)*(narrow.matches ? .77 : .61);
    return Math.sign(d)*(first+distant)*stride()*(1+.25*focusDepth);
  }

  // A shallow arc brings each look towards the viewer as it reaches the centre.
  function paint() {
    actors.forEach((actor,i) => {
      const d = distance(i,position), far = Math.abs(d);
      const depth = Math.min(far,2);
      const scale = (1-(narrow.matches ? .18 : .12)*depth)*(1+.21*focusDepth);
      const x = stageCenter()+lateralOffset(d);
      const y = -stageHeight*.03*depth + stageHeight*.052*focusDepth;
      // In close-up only the model nearest the centre shows, so changing looks cross-fades.
      const alpha = Math.max(0,1-Math.max(0,far-2.3)*1.5)*(1-focusDepth*Math.min(1,far));
      const turn = reduced.matches ? 0 : -Math.max(-1,Math.min(1,d))*17;
      actor.style.transform = "translateX(calc("+x.toFixed(2)+"px - 50%)) translateY("+y.toFixed(2)+"px) perspective(1400px) rotateY("+turn.toFixed(2)+"deg) scale("+scale.toFixed(4)+")";
      actor.style.zIndex = String(10-Math.round(depth*3));
      actor.style.opacity = alpha.toFixed(3);
      const back=Math.min(1,far);
      actor.style.filter = back<.005 ? "none" : "blur("+Math.max(0,depth-.3).toFixed(2)+"px) brightness("+(1-.13*back).toFixed(3)+") saturate("+(1-.35*back).toFixed(3)+")";
      actor.style.pointerEvents = alpha<.12 || focused ? "none" : "";
    });
    // Pin coordinates follow the active figure's enlarging silhouette.
    if (focused && actors[active]) {
      const center = stageCenter()+lateralOffset(distance(active,position));
      const baseline = stageHeight*(.87+.052*focusDepth);
      const height=stageHeight*.65*(1+.21*focusDepth);
      const image=actors[active].querySelector('img');
      const aspect=image.naturalWidth&&image.naturalHeight?image.naturalWidth/image.naturalHeight:.33;
      const maxWidth=stageWidth*(narrow.matches?.67:.43)*(1+.21*focusDepth);
      const width=Math.min(height*aspect,maxWidth);
      const displayedHeight=Math.min(height,width/aspect);
      hotspots.forEach((pin,part)=>{
        const {x,y}=looks[active].items[part];
        pin.style.left=(center+width*(x/100-.5))+'px';
        pin.style.top=(baseline-displayedHeight*(1-y/100))+'px';
      });
      const settled=Math.max(0,1-Math.abs(distance(active,position))*3);
      pins.style.opacity = String(Math.min(1,focusDepth*1.6)*settled);
    }
  }
  function advance(time) {
    frame = 0;
    const dt = Math.min(50,previousTime ? time-previousTime : 16.67);
    previousTime = time;
    const goal = Number(focused);
    if (reduced.matches) { position=target; speed=0; }
    else if (gesture?.moved && !focused) { position += (target-position)*(1-Math.exp(-dt/32)); speed=0; }
    else for (let rest=dt; rest>0; rest-=16) {
      const s=Math.min(16,rest)/1000;
      speed += (80*(target-position)-16.5*speed)*s;
      position += speed*s;
    }
    focusDepth += (goal-focusDepth)*(reduced.matches ? 1 : 1-Math.exp(-dt/115));
    if (Math.abs(target-position)<.0006 && Math.abs(speed)<.004) { position = target; speed=0; }
    if (Math.abs(goal-focusDepth)<.0006) focusDepth = goal;
    paint();
    if (position!==target || focusDepth!==goal) frame = requestAnimationFrame(advance);
    else previousTime = 0;
  }
  function animate() {
    if (!frame) frame = requestAnimationFrame(advance);
  }
  function measure() {
    stageWidth = stage.clientWidth; stageHeight = stage.clientHeight; paint();
  }
  new ResizeObserver(measure).observe(stage);
  reduced.addEventListener("change",()=>{animate();syncCinema();});

  function setFocus(value) {
    if(!looks.length)return;
    focused = value;
    stage.classList.toggle("focused",value);
    find(".headline").hidden = value;
    find(".focused-heading").hidden = !value;
    find(".return").hidden = !value;
    find(".look-navigation").hidden = value;
    find(".inspect").hidden = value;
    pins.hidden = !value;
    actors.forEach((actor,i) => { actor.tabIndex = !value && i===active ? 0 : -1; });
    if (value) {
      find(".return").focus({preventScroll:true});
    } else if (document.activeElement===find(".return") || pins.contains(document.activeElement)) {
      actors[active].focus({preventScroll:true});
    }
    syncCinema();
    animate();
  }
  function selectLook(index, nextTarget) {
    if(!looks.length)return;
    active = wrap(index); target = nextTarget ?? position+distance(active,position);
    expanded = -1;
    refresh();
    syncCinema();
    animate();
  }
  function step(delta) {
    const dest = Math.round(target)+delta; selectLook(wrap(dest),dest);
  }
  function refresh() {
    if(!looks.length)return;
    const look = looks[active];
    stops.forEach((stop,i) => stop.setAttribute("aria-current",String(active===i)));
    actors.forEach((actor,i) => { actor.tabIndex = active===i && !focused ? 0 : -1; });
    find("#inventory-title").textContent = look.title;
    find("#mobile-name").textContent = look.title;
    find("#focus-number").textContent = (look.demo?"GENERATED STUDY ":"LOOK ")+two(active+1);
    find("#focus-title").textContent = look.title;
    const count=look.items.length;
    find('#piece-count').textContent=(count===1?'1 piece':count+' pieces')+(look.demo?' · Study':'');
    find('#mobile-count').textContent=(count===1?'1 piece':count+' pieces')+' ↑';
    find('#stage-caption').textContent=look.demo?'Generated outfit studies · Shopping unavailable':'Explore each look, piece by piece.';
    present(look);
    const current=stops[active], track=current.parentElement;
    if(current.offsetLeft<track.scrollLeft||current.offsetLeft+current.offsetWidth>track.scrollLeft+track.clientWidth)
      track.scrollLeft=current.offsetLeft+current.offsetWidth/2-track.clientWidth/2;
    buildPins();
    renderProducts();
  }
  // Backdrop, typography and mobile summary follow the garment on stage.
  function present(look){
    const piece=pieces(active)[0];
    find('.set').style.setProperty('--tone',/^#[a-f0-9]{6}$/i.test(piece.color)?piece.color:'#a58f78');
    find('#backdrop-number').textContent=two(active+1);
    find('#look-name').textContent=look.title;
    const meta=find('#look-meta'),price=piece.id?money(piece.price):'';
    meta.replaceChildren();
    if(piece.colour_name)meta.append(el('span',piece.colour_name));
    const tag=el('span',price);if(piece.id)tag.dataset.priceOf=piece.id;meta.append(tag);
    const mobile=find('#mobile-price');mobile.textContent=price;
    if(piece.id)mobile.dataset.priceOf=piece.id;
    if(shown===look.image)return;
    shown=look.image;
    for(const node of [find('.look-card'),find('.focused-heading'),find('#backdrop-number'),find('.mobile-look')]){
      node.classList.remove('is-changing');void node.offsetWidth;node.classList.add('is-changing');
    }
  }
  function renderProducts(){
    if(!looks.length)return;
    const list=find('#products'),current=pieces(active),demo=false;
    list.replaceChildren();
    find('#shop-look').hidden=demo;
    find('#shop-look').textContent='Shop this piece ↗';
    find('#shop-look').disabled=!current.every(inStock);
    current.forEach((piece,part)=>{
      const article=el('article',undefined,'product');
      const summary=button('','product-summary');
      summary.id='product-'+part;
      summary.setAttribute('aria-expanded',String(expanded===part));
      summary.setAttribute('aria-controls','options-'+part);
      const thumb=el('span',undefined,'thumb');
      if(piece.image){const img=el('img');img.src=piece.image;img.alt='';img.onerror=()=>{img.hidden=true};thumb.append(img)}
      const info=el('span');
      const stockCopy=piece.demo?'Generated preview':!piece.id?'Unavailable':!inStock(piece)?'Sold out':
        [piece.colour_name,money(piece.price)].filter(Boolean).join(' · ');
      info.append(el('span',piece.name,'product-name'),el('span',stockCopy,'price'));
      const toggle=el('span',expanded===part?'−':'+','product-toggle');
      toggle.setAttribute('aria-hidden','true');summary.append(thumb,info,toggle);
      summary.addEventListener('click',()=>{
        expandProduct(expanded===part?-1:part);
        find('#product-'+part).focus({preventScroll:true});
      });
      const detail=el('div',undefined,'product-detail');
      detail.id='options-'+part;detail.hidden=expanded!==part;
      if(piece.demo)detail.append(el('p','This outfit demonstrates the fitting sequence.'));
      if(piece.id){
        const fieldset=el('fieldset',undefined,'sizes');
        fieldset.append(el('legend','Choose size'));
        const selected=selectedSizes.get(piece.id);
        const add=button('Add to bag','add');
        add.disabled=!piece.stock[selected];
        for(const [size,qty] of sizesFor(piece)){
          const choice=button(size,'size');
          choice.disabled=qty===0;choice.title=qty+' available';
          choice.setAttribute('aria-label',size+' · '+qty+' available');
          choice.setAttribute('aria-pressed',String(selected===size&&qty>0));
          choice.onclick=()=>{
            selectedSizes.set(piece.id,size);add.disabled=false;
            for(const sibling of fieldset.querySelectorAll('button'))sibling.setAttribute('aria-pressed',String(sibling===choice));
          };
          fieldset.append(choice);
        }
        add.onclick=async()=>{
          if(await window.FormFourStore.addItems([{id:piece.id,size:selectedSizes.get(piece.id),qty:1}],{trigger:add}))
            add.textContent='Added to bag ✓';
        };
        detail.append(fieldset,add,button('Product details & colours ↗','plain'));
        detail.lastElementChild.onclick=()=>window.FormFourStore.openProduct(piece.id);
      }
      article.append(summary,detail);list.append(article);
    });
  }
  function expandProduct(part) { expanded = part; renderProducts(); }
  function showSheet() {
    if(!looks.length)return;
    find("#sheet-content").append(inventory);
    if (!sheet.open) sheet.showModal();
  }
  sheet.addEventListener("close",() => find(".side").append(inventory));
  narrow.addEventListener("change",() => { if (!narrow.matches && sheet.open) sheet.close(); measure(); });
  find("#mobile-products").addEventListener("click",showSheet);

  let bundleItems=[];
  find('#shop-look').onclick=()=>{
    if(!looks.length)return;
    bundleItems=pieces(active);
    if(!bundleItems.every(inStock))return;
    const fields=find('#bundle-sizes');fields.replaceChildren();
    find('#bundle-name').textContent=looks[active].title;
    for(const piece of bundleItems){
      const row=el('label',piece.name,'bundle-row');
      const input=el('select');input.required=true;
      input.append(new Option('Size',''));
      for(const [size,qty] of sizesFor(piece))if(qty>0)input.append(new Option(size+' · '+qty+' available',size));
      input.value=selectedSizes.get(piece.id)||'';
      row.append(input);fields.append(row);
    }
    bundle.showModal();
  };
  find('#bundle-form').onsubmit=async event=>{
    event.preventDefault();
    const inputs=[...find('#bundle-sizes').querySelectorAll('select')];
    const items=bundleItems.map((piece,i)=>({id:piece.id,size:inputs[i].value,qty:1}));
    if(await window.FormFourStore.addItems(items,{trigger:find('#bundle-form button')})){
      items.forEach(({id,size})=>selectedSizes.set(id,size));
      renderProducts();bundle.close();
      if(sheet.open)sheet.close();
    }
  };
  document.querySelectorAll(".close-sheet").forEach(close=>close.addEventListener("click",()=>close.closest("dialog").close()));
  document.querySelectorAll(".sheet,.bundle").forEach(dialog => dialog.addEventListener("click",event=>{
    if (event.target!==dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX<bounds.left || event.clientX>bounds.right || event.clientY<bounds.top || event.clientY>bounds.bottom) dialog.close();
  }));
  find(".return").addEventListener("click",()=>setFocus(false));
  find(".inspect").addEventListener("click",()=>setFocus(true));
  find("#previous").addEventListener("click",()=>step(-1)); find("#next").addEventListener("click",()=>step(1));
  document.addEventListener("keydown",event => {
    if (!looks.length || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || document.querySelector("dialog[open]") || event.target.closest("select,input")) return;
    if (["ArrowLeft","ArrowRight"].includes(event.key)) {
      event.preventDefault(); step(event.key==="ArrowLeft" ? -1 : 1);
    } else if (event.key==="Escape" && focused) setFocus(false);
  });
  figures.addEventListener("pointerdown",event => {
    if (!looks.length || gesture || !event.isPrimary || event.button!==0) return;
    gesture = {id:event.pointerId,x:event.clientX,origin:position,lastX:event.clientX,lastT:event.timeStamp,v:0,moved:false};
  });
  figures.addEventListener("pointermove",event => {
    if (gesture?.id!==event.pointerId) return;
    const dx = event.clientX-gesture.x;
    if (!gesture.moved && Math.abs(dx)<6) return;
    gesture.moved = true; figures.setPointerCapture(event.pointerId); stage.classList.add("dragging");
    if (focused) { gesture.dx = dx; return; }
    gesture.v = (event.clientX-gesture.lastX)/Math.max(1,event.timeStamp-gesture.lastT);
    gesture.lastX = event.clientX; gesture.lastT = event.timeStamp;
    target = gesture.origin-dx/stride(); animate();
  });
  function release(event) {
    if (gesture?.id!==event.pointerId) return;
    const last = gesture; gesture = null; stage.classList.remove("dragging");
    if (!last.moved) return;
    if (figures.hasPointerCapture(event.pointerId)) figures.releasePointerCapture(event.pointerId);
    if (focused) { // Close-up swipes step one look without leaving the fitting.
      if (event.type==="pointerup" && Math.abs(last.dx||0)>45) step(last.dx<0 ? 1 : -1);
      return;
    }
    const drift = event.type==="pointercancel" || event.timeStamp-last.lastT>85 ? 0 : Math.max(-.85,Math.min(.85,last.v*100/stride()));
    const dest = Math.round(target-drift); selectLook(wrap(dest),dest); draggedAt = performance.now();
  }
  window.addEventListener("pointerup",release);
  window.addEventListener("pointercancel",release);
  stage.addEventListener("wheel",event => {
    if (!looks.length || event.ctrlKey || focused || Math.max(Math.abs(event.deltaX),Math.abs(event.deltaY))<3) return;
    const delta = Math.abs(event.deltaX)>Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    event.preventDefault();
    const now = performance.now();
    if (now-wheelAt>340) {step(Math.sign(delta)); wheelAt = now;}
  },{passive:false});
  // Phone gestures: pull the summary bar up for pieces, pull the sheet down to close.
  function swipeY(node,direction,done){
    let start=null;
    node.addEventListener('pointerdown',event=>{start={x:event.clientX,y:event.clientY};node.setPointerCapture(event.pointerId)});
    node.addEventListener('pointerup',event=>{
      if(!start)return;
      const dy=(event.clientY-start.y)*direction,dx=Math.abs(event.clientX-start.x);start=null;
      if(dy>40&&dy>dx)done();
    });
    node.addEventListener('pointercancel',()=>{start=null});
  }
  swipeY(find('#mobile-products'),-1,showSheet);
  swipeY(find('.sheet-handle'),1,()=>sheet.close());

  stage.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'||reduced.matches)return;
    const box=stage.getBoundingClientRect();
    stage.style.setProperty('--px',((event.clientX-box.left)/box.width-.5).toFixed(3));
  });

  window.FormFourFitting={update({products}){
    lastData={products};
    const real=sceneCatalogue(products);
    catalogue=new Map(real.map(p=>[p.id,p]));
    const next=real.filter(p=>p.worn&&!broken.has(p.worn)).map(p=>({title:p.name,image:p.worn,items:[{productId:p.id,x:50,y:p.kind==='trouser'?67:p.kind==='footwear'?92:p.kind==='dress'?48:32}]}));
    const key=JSON.stringify(next);
    if(key!==signature){
      const currentId=looks[active]?.items[0]?.productId;
      clearCinema();if(frame)cancelAnimationFrame(frame);frame=0;previousTime=0;
      if(sheet.open)sheet.close();if(bundle.open)bundle.close();
      gesture=null;stage.classList.remove('dragging','focused');focused=false;focusDepth=0;expanded=-1;
      const first=!looks.length;
      looks=next;signature=key;active=Math.max(0,looks.findIndex(look=>look.items[0].productId===currentId));position=target=active;speed=0;
      // Entrance: the lineup glides into place.
      if(first&&!reduced.matches){position=active-.7;animate();}
      buildCast();pins.replaceChildren();hotspots=[];
      find('.headline').hidden=false;find('.focused-heading').hidden=true;find('.return').hidden=true;pins.hidden=true;
    }
    const empty=!looks.length;
    find('.look-card').hidden=empty;find('.backdrop').hidden=empty;
    find('.stage').classList.toggle('has-looks',!empty);
    find('.look-navigation').hidden=empty||focused;
    find('.inspect').hidden=empty||focused;
    find('#mobile-products').hidden=empty;
    find('#shop-look').hidden=empty;
    if(empty){
      find('#stage-caption').textContent='Product fittings will appear here once their studio images are approved.';
      find('#inventory-title').textContent='No fittings available';
      find('#piece-count').textContent='';find('#products').replaceChildren();
      return;
    }
    refresh();measure();
  }};
})();
