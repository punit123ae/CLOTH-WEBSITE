(() => {
  'use strict';

  const room = document.querySelector('#rail.hanging-room');
  if (!room) return;
  const $ = id => room.querySelector('#hr-' + id);
  const stage = $('stage');
  const modal = document.getElementById('modal');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 700px)');
  const wrap = (n, length) => ((n % length) + length) % length;
  const hex = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
  const sceneImage = path => typeof path === 'string' && /^\/scene-media\/[0-9a-f]{48}$/.test(path);
  const synthetic = [["Signature Oversized Tee","Black","#393837"],["Essential Cotton Tee","Ivory","#e5e0d4"],["Urban Hoodie","Charcoal","#55534f"],["Studio Overshirt","Olive","#6d7157"],["Classic Polo","Burgundy","#754350"],["Studio Overshirt — Layered","Olive","#6d7157"]].map(([name, colour, ground], i) => ({
    id:'study-' + i, name, colour, ground, sample:true,
    shirt:'/scene-test/shirt-' + (i + 1) + '.webp',
    model:'/scene-test/model-' + (i + 1) + '.webp'
  }));
  let goods = [], nodes = [], signature = '', currency = 'INR', sceneData;
  const failedMedia = new Set();
  let width = 1, height = 1, itemWidth = 1, stride = 1;
  let position = 1.12, drift = 0, destination = null, active = null;
  let speed = Number($('speed').value), paused = false, hovered = null, zoomed = false, onModel = false;
  let raf = 0, last = 0, settling = false, pointer = null, dragged = false, visible = false;
  let inFlight = false;

  function inkFor(background) {
    const channels = background.slice(1).match(/../g).map(x => parseInt(x, 16) / 255);
    const linear = channels.map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
    return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2] < .18 ? '#fff4e8' : '#211912';
  }
  function current() {
    return active === null ? null : goods[active % goods.length];
  }
  function blocked() {
    return !visible || document.hidden || modal?.open;
  }
  function makeImage(className, src, failure) {
    const image = document.createElement('img');
    image.className = className;
    image.alt = '';
    image.draggable = false;
    image.loading = 'lazy';
    image.decoding = 'async';
    if (failure) image.addEventListener('error', failure);
    if (src) image.src = src;
    return image;
  }
  function piece(g, i) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hr-item';
    button.dataset.product = g.id;
    button.setAttribute('aria-label', 'Inspect ' + g.name);
    button.innerHTML = '<span class="hr-armature"><span class="hr-hanger"><span class="hr-wood"></span></span></span><span class="hr-tag"></span>';
    const armature = button.firstElementChild;
    button.lastElementChild.textContent = g.name;
    const unavailable = image => {
      if (!button.isConnected || !g.product || failedMedia.has(image)) return;
      failedMedia.add(image);
      update(sceneData);
    };
    const node = {button, armature, angle:0, x:null, scale:1, alpha:1, shown:null, artHeight:1};
    const cloth = makeImage('hr-cloth', g.shirt, () => unavailable(g.shirt));
    cloth.addEventListener('load', () => {
      if (!button.isConnected) return;
      node.artHeight = armature.offsetHeight || itemWidth;
      start();
    });
    const worn = makeImage('hr-worn', g.model, () => unavailable(g.model));
    worn.addEventListener('load', () => { if (button.isConnected && active === i) updateView(); });
    armature.append(cloth, worn);
    button.addEventListener('click', () => {
      if (dragged) return;
      if (active === i) { zoomed = !zoomed; updateView(); }
      else inspect(i);
    });
    button.addEventListener('focus', () => {
      if (active === null && button.matches(':focus-visible')) alignTo(i);
    });
    button.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hovered = i; start(); } });
    button.addEventListener('pointerleave', () => { hovered = null; start(); });
    return node;
  }
  function measure() {
    if (!nodes.length) return;
    width = Math.max(1, room.clientWidth);
    height = Math.max(1, room.clientHeight);
    itemWidth = nodes[0].button.offsetWidth || 1;
    stride = Math.max(itemWidth * 1.22, width / 4.55);
    for (const node of nodes) {
      node.artHeight = node.armature.offsetHeight || itemWidth;
    }
    draw(0, true);
    start();
  }
  function overviewX(i) {
    const relative = wrap(i - position + nodes.length / 2, nodes.length) - nodes.length / 2;
    return width / 2 + relative * stride;
  }
  function draw(dt, snap = false) {
    const selected = active !== null;
    const mobile = compact.matches;
    const demo = goods === synthetic;
    const focusX = width * (mobile ? .5 : .38);
    const follow = reduced.matches || snap ? 1 : 1 - Math.exp(-dt * 10);
    const centered = nodes.length ? wrap(Math.round(destination ?? position), nodes.length) : 0;
    settling = false;
    for (const [i, node] of nodes.entries()) {
      const focused = active === i;
      const rel = selected ? wrap(i - active + nodes.length / 2, nodes.length) - nodes.length / 2 : 0;
      const x = selected ? focusX + rel * width * (mobile ? .92 : .51) : overviewX(i);
      let scale = 1;
      if (focused) {
        const mobilePortion = demo ? (onModel ? .30 : .35) : (onModel ? .26 : .34);
        const available = height * (mobile ? mobilePortion : (onModel ? .49 : .57));
        scale = Math.min(available / node.artHeight, (mobile ? .69 : .36) * width / itemWidth);
        if (zoomed) scale *= mobile ? 1.11 : 1.19;
      }
      const alpha = selected && !focused ? (!mobile && rel === -1 && goods.length > 1 ? .12 : 0) : 1;
      if (node.x === null || (!selected && Math.abs(node.x - x) > stride * Math.max(2, nodes.length / 2 - .3))) node.x = x;
      node.x += (x - node.x) * follow;
      node.scale += (scale - node.scale) * follow;
      node.alpha += (alpha - node.alpha) * follow;
      const yaw = reduced.matches ? 0 : hovered === i && !selected && !pointer ? -78 : 0;
      node.angle += (yaw - node.angle) * follow;
      const sway = demo ? 0 : Math.sin(position * .9 + i * .8) * 1.25;
      const swing = reduced.matches || selected ? 0 : Math.max(-6, Math.min(6, drift * 1.3)) + sway;
      const shown = focused || (node.alpha > .01 && node.x > -itemWidth && node.x < width + itemWidth);
      if (shown !== node.shown) {
        node.button.style.visibility = shown ? 'visible' : 'hidden';
        node.shown = shown;
      }
      const tabStop = focused || (!selected && (i === centered || document.activeElement === node.button));
      const tabIndex = tabStop ? 0 : -1;
      const inert = selected ? !focused : !shown && !tabStop;
      if (node.button.tabIndex !== tabIndex) node.button.tabIndex = tabIndex;
      if (node.button.inert !== inert) node.button.inert = inert;
      if (shown) {
        node.button.style.transform = 'translate3d(' + (node.x - itemWidth / 2).toFixed(2) + 'px,0,0) scale(' + node.scale.toFixed(4) + ')';
        node.armature.style.transform = 'rotateZ(' + swing.toFixed(2) + 'deg) rotateY(' + node.angle.toFixed(2) + 'deg)';
        node.button.style.opacity = node.alpha.toFixed(3);
      }
      if (Math.abs(node.x - x) > .15 || Math.abs(node.scale - scale) > .001 || Math.abs(node.alpha - alpha) > .003 || Math.abs(node.angle - yaw) > .1) settling = true;
    }
  }
  function autoplay() {
    return active === null && !paused && !reduced.matches && hovered === null && !pointer && !room.contains(document.activeElement);
  }
  function frame(now) {
    raf = 0;
    if (blocked()) { last = 0; return; }
    const dt = Math.min(.045, (now - (last || now - 16)) / 1000);
    last = now;
    if (active === null && !pointer) {
      if (destination !== null) {
        position += (destination - position) * (reduced.matches ? 1 : 1 - Math.exp(-dt * 10));
        if (Math.abs(destination - position) < .002) { position = wrap(destination,nodes.length); destination = null; }
      } else if (Math.abs(drift) > .012) {
        position = wrap(position + drift * dt, nodes.length);
        drift *= Math.exp(-dt * 5.3);
      } else if (autoplay()) position = wrap(position + dt * (goods === synthetic ? .21 : speed / stride),nodes.length);
    }
    draw(dt);
    if (settling || destination !== null || (active === null && Math.abs(drift) > .012) || autoplay()) start();
    else last = 0;
  }
  function start() {
    if (!raf && nodes.length && !blocked()) raf = requestAnimationFrame(frame);
  }
  function alignTo(i) {
    const delta = wrap(i - position + nodes.length / 2, nodes.length) - nodes.length / 2;
    drift = 0; destination = position + delta; start();
  }
  function step(dir) {
    drift = 0;
    destination = Math.round(destination ?? position) + dir;
    start();
  }
  function nodeFor(productIndex) {
    const length = goods.length;
    const origin = active ?? position;
    return wrap(Math.round((origin - productIndex) / length) * length + productIndex, nodes.length);
  }
  function updateView() {
    if (active === null) return;
    const node = nodes[active].button;
    const worn = node.querySelector('.hr-worn');
    const showWorn = worn?.naturalWidth > 0;
    $('view').hidden = !showWorn;
    node.classList.toggle('hr-show-model', showWorn && onModel);
    node.classList.toggle('hr-zoomed', zoomed);
    node.setAttribute('aria-label',(zoomed ? 'Zoom out of ' : 'Zoom in on ') + current().name);
    cinema(node, showWorn && onModel);
    $('view').textContent = onModel ? 'On hanger' : 'On model';
    $('view').setAttribute('aria-pressed', String(onModel));
    start();
  }
  let film = null;
  function cinema(node, model) {
    const host = node.querySelector('.hr-armature'), cloth = host?.querySelector('.hr-cloth'), worn = host?.querySelector('.hr-worn');
    const modelReady = Boolean(worn?.naturalWidth);
    if (film && (film.host !== host || film.modelReady !== modelReady)) { film.ctrl.destroy(); film = null; }
    if (!film && host && window.FormFourCinema && cloth?.naturalWidth) {
      const ctrl = FormFourCinema.attach(host, cloth, worn?.naturalWidth ? worn : null, {demo: room.classList.contains('hr-demo'), stage, start: model ? 1 : 0, getSway: () => (nodes[active]?.angle || 0) / 12});
      if (ctrl) film = {host, ctrl, modelReady};
    }
    film?.ctrl.setMode(model);
  }
  function sizeInput(size, quantity) {
    const label = document.createElement('label');
    label.className = 'hr-size';
    const input = document.createElement('input');
    input.type = 'radio'; input.name = 'hr-size'; input.value = size; input.disabled = !quantity;
    input.setAttribute('aria-label', size + (quantity ? ' · ' + quantity + ' available' : ' · sold out'));
    const caption = document.createElement('span');
    caption.textContent = size;
    label.append(input, caption);
    return label;
  }
  function inspect(index, moveFocus = true, keepSize = '') {
    active = wrap(index, nodes.length); hovered = null; onModel = false; zoomed = false;
    drift = 0; destination = null;
    const g = current();
    const p = g.product;
    room.classList.add('hr-inspecting');
    room.style.setProperty('--ground', g.ground);
    room.style.setProperty('--tone', inkFor(g.ground));
    room.querySelector('.hr-back-type').textContent = g.colour;
    $('rail-nav').hidden = true; $('detail').hidden = false; $('back').hidden = false;
    $('product-name').textContent = g.name;
    $('price').textContent = p ? money(p.price,currency) : '';
    $('count').textContent = String(active % goods.length + 1).padStart(2,'0') + ' / ' + String(goods.length).padStart(2,'0');
    $('description').textContent = p?.description || 'Demonstration only · not for sale.';
    $('feedback').textContent = '';
    const variants = p?.group_id ? goods.filter(x => x.product?.group_id === p.group_id && x.sample === g.sample) : [g];
    $('variant-field').hidden = variants.length < 2;
    $('variant').replaceChildren(...variants.map(x => new Option(x.colour || x.name, x.id, false, x === g)));
    $('colour').hidden = !p || variants.length > 1;
    $('colour').textContent = g.colour;
    const sizes = Object.entries(p?.stock || {});
    const available = sizes.some(([,quantity]) => quantity > 0);
    $('sizes').replaceChildren(...sizes.map(([size,quantity]) => sizeInput(size,quantity)));
    const previousSize = [...$('sizes').querySelectorAll('input')].find(input=>input.value === keepSize && !input.disabled);
    if (previousSize) previousSize.checked = true;
    $('size-field').hidden = g.sample || !sizes.length;
    $('add').hidden = g.sample;
    $('add').textContent = available ? 'Add to bag' : 'Sold out';
    $('add').disabled = !available || inFlight;
    $('full').hidden = !p;
    $('prev').disabled = goods.length < 2; $('next').disabled = goods.length < 2;
    nodes.forEach(({button}, i) => {
      button.classList.remove('hr-show-model', 'hr-zoomed');
      button.setAttribute('aria-pressed', String(active === i));
      button.inert = i !== active;
      button.style.zIndex = active === i ? '2' : '0';
    });
    updateView();
    const panel = $('detail').firstElementChild;
    panel.getAnimations().forEach(animation => animation.cancel());
    if (!reduced.matches && !keepSize) panel.animate([
      {opacity:0, transform:'translateY(12px)'}, {opacity:1, transform:'translateY(0)'}
    ], {duration:360, easing:'cubic-bezier(.2,.65,.25,1)'});
    if (moveFocus) {
      $('detail').scrollTop = 0;
      $('product-name').focus({preventScroll:true});
    }
    start();
  }
  function leave(restoreFocus = true) {
    const previous = active;
    if (previous === null) return;
    film?.ctrl.destroy(); film = null;
    active = null; position = previous; destination = null;
    room.classList.remove('hr-inspecting');
    room.style.removeProperty('--ground'); room.style.removeProperty('--tone');
    $('detail').hidden = true; $('back').hidden = true; $('rail-nav').hidden = false;
    nodes.forEach(({button}, i) => {
      button.classList.remove('hr-show-model','hr-zoomed'); button.removeAttribute('aria-pressed');
      button.setAttribute('aria-label','Inspect ' + goods[i % goods.length].name);
      button.style.zIndex = '0';
    });
    draw(0,true);
    if (restoreFocus) nodes[previous].button.focus({preventScroll:true});
    start();
  }
  function cycle(dir) {
    if (goods.length > 1) inspect(active + dir, false);
  }
  function update(data) {
    sceneData = data;
    const {products, scenes, settings} = data;
    const catalogue = new Map(products.filter(p => p.active !== false && p.active !== 0 && !p.id.startsWith('demo-')).map(p => [p.id,p]));
    const ready = [];
    // The hanger and worn views are a matched pair. Ordinary product photos belong in the shop.
    for (const {productId, cutout, model, background} of scenes?.garments || []) {
      const p = catalogue.get(productId);
 if (!p || !sceneImage(cutout) || failedMedia.has(cutout)) continue;
 const approved=p.studio_image;
 const image=typeof approved==='string'&&/^\/studio-image\/[a-f0-9]{48}$/.test(approved)&&!failedMedia.has(approved)?approved:model;
 if ((image===model&&!sceneImage(model))||failedMedia.has(image)) continue;
 ready.push({id:p.id, name:p.name, product:p, colour:p.colour_name || '', ground:hex(background,hex(p.color,'#d7c5ae')), shirt:cutout, model:image});
    }
    const next = ready.length ? ready : synthetic;
    const key = JSON.stringify([settings?.currency,next]);
    if (signature === key) return;
    signature = key;
    currency = settings?.currency || 'INR';
    const focusBefore = room.contains(document.activeElement);
    const old = current()?.id;
    const centerId = goods.length ? goods[wrap(Math.round(position),goods.length)].id : null;
    const selectedSize = $('sizes').querySelector('input:checked')?.value;
    leave(false);
    goods = next;
    hovered = null; pointer = null; drift = 0; destination = null;
    const demo = goods === synthetic;
    room.classList.toggle('hr-demo', demo);
    $('demo-notice').hidden = !demo;
    $('demo-shop').hidden = !demo;
    $('demo-detail-shop').hidden = !demo;
    const count = demo ? goods.length : Math.ceil(7 / goods.length) * goods.length;
    nodes = Array.from({length:count}, (_,i) => piece(goods[i % goods.length],i));
    $('pieces').replaceChildren(...nodes.map(node=>node.button));
    const center = goods.findIndex(g=>g.id === centerId);
    position = center < 0 ? (goods.length > 1 ? 1.12 : 0) : center;
    measure();
    const prior = goods.findIndex(g=>g.id === old);
    if (prior >= 0) inspect(prior, focusBefore && !room.contains(document.activeElement), selectedSize);
    else if (focusBefore && !room.contains(document.activeElement)) $('rail-prev').focus({preventScroll:true});
  }

  $('back').onclick = () => leave();
  $('prev').onclick = () => cycle(-1);
  $('next').onclick = () => cycle(1);
  $('view').onclick = () => { onModel = !onModel; zoomed = false; updateView(); };
  $('rail-prev').onclick = () => step(-1); $('rail-next').onclick = () => step(1);
  $('speed').oninput = () => { speed = Number($('speed').value); start(); };
  $('variant').onchange = () => {
    const id = $('variant').value;
    inspect(nodeFor(goods.findIndex(g=>g.id === id)), false);
  };
  $('full').onclick = () => window.FormFourStore?.openProduct(current()?.id);
  $('sizes').onchange = event => {
    const size = event.target.value;
    const count = current()?.product?.stock[size];
    if (count) $('feedback').textContent = size + ' · ' + count + ' available';
  };
  $('add').onclick = async () => {
    const g = current();
    const options = $('sizes');
    const choice = options.querySelector('input:checked');
    if (!g || g.sample || inFlight) return;
    if (!choice) {
      $('feedback').textContent = 'Select a size first.';
      options.querySelector('input:not(:disabled)')?.focus();
      return;
    }
    inFlight = true; $('add').disabled = true;
    $('feedback').textContent = '';
    try {
      const added = await window.FormFourStore?.addItems?.([{id:g.id,size:choice.value,qty:1}], {trigger:$('add')});
      if (added && current()?.id === g.id) $('feedback').textContent = g.name + ' · ' + choice.value + ' added.';
    } catch (error) {
      if (current()?.id === g.id) $('feedback').textContent = error.message || 'Could not update your bag.';
    } finally {
      inFlight = false;
      if (current()?.product) $('add').disabled = !Object.values(current().product.stock).some(n=>n > 0);
    }
  };
  function reflectPause() {
    $('pause').textContent = paused ? 'Resume rail' : 'Pause rail';
    $('pause').setAttribute('aria-pressed', String(paused));
    $('pause').hidden = reduced.matches; $('speed-control').hidden = reduced.matches;
    start();
  }
  $('pause').onclick = () => {
    paused = !paused;
    if (paused) { drift = 0; destination = null; draw(0,true); }
    reflectPause();
  };
  stage.addEventListener('wheel', e => {
    if (active !== null || e.ctrlKey || (!e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY))) return;
    e.preventDefault();
    const value = e.deltaX || e.deltaY;
    const px = value * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? width : 1);
    destination = (destination ?? position) + px / stride; drift = 0; start();
  }, {passive:false});
  stage.addEventListener('pointerdown', e => {
    if (active !== null || !e.isPrimary || e.button !== 0) return;
    pointer = {id:e.pointerId, x:e.clientX, origin:e.clientX, y:e.clientY, time:e.timeStamp};
    dragged = false; drift = 0; destination = null;
  });
  stage.addEventListener('pointermove', e => {
    if (pointer?.id !== e.pointerId) return;
    const dx = Math.abs(e.clientX - pointer.origin);
    if (!dragged && (dx < 5 || dx < Math.abs(e.clientY - pointer.y))) return;
    if (!dragged) { dragged = true; stage.setPointerCapture(e.pointerId); }
    const distance = (pointer.x - e.clientX) / stride;
    position = wrap(position + distance,nodes.length);
    drift = reduced.matches ? 0 : Math.max(-7,Math.min(7,distance / Math.max(.014,(e.timeStamp - pointer.time) / 1000)));
    pointer.x = e.clientX; pointer.time = e.timeStamp; start();
  });
  function finishPointer(e) {
    if (pointer?.id !== e.pointerId) return;
    if (e.timeStamp - pointer.time > 90 || e.type === 'pointercancel') drift = 0;
    pointer = null;
    if (stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
    if (dragged) setTimeout(() => { dragged = false; },0);
    start();
  }
  window.addEventListener('pointerup',finishPointer); window.addEventListener('pointercancel',finishPointer);
  room.addEventListener('keydown', e => {
    if (modal?.open || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input, select')) return;
    if (e.key === 'Escape' && active !== null) { e.preventDefault(); leave(); }
    const direction = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!direction) return;
    e.preventDefault();
    if (active !== null) cycle(direction);
    else {
      const currentIndex = nodes.findIndex(n => n.button === document.activeElement);
      if (currentIndex < 0) { step(direction); return; }
      const target = wrap(currentIndex + direction,nodes.length);
      alignTo(target);
      const next = nodes[target].button;
      if (nodes[target].shown) { next.inert = false; next.focus({preventScroll:true}); }
      else {
        position = target; destination = null; draw(0,true);
        next.inert = false; next.focus({preventScroll:true});
      }
    }
  });
  room.addEventListener('focusout',start);
  modal?.addEventListener('close',start);
  new ResizeObserver(measure).observe(room);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; start(); }).observe(room);
  reduced.addEventListener('change', () => { drift = 0; reflectPause(); draw(0,true); });
  document.addEventListener('visibilitychange',start);
  stage.addEventListener('load', event => {
    if (!event.target.classList.contains('hr-cloth')) return;
    const node = nodes.find(item=>item.armature === event.target.parentElement);
    if (node) node.artHeight = node.armature.offsetHeight || itemWidth;
    start();
  },true);
  reflectPause();
  window.FormFourHangingRoom = {update};
  update({products:[]});
})();
