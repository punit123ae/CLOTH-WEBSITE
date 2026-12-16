'use strict';
// Wardrobe rail motion. One continuous position drives every hanger, so arrows,
// drag, swipe and keyboard share the same spring, depth and pendulum swing.
// Desktop keeps the full rail; phones get a depth carousel of the same hangers.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 680px)');
  const HANGER = '<svg aria-hidden="true" viewBox="0 0 100 42" preserveAspectRatio="none"><path d="M45 6 C45 -3 56 -3 55 5 C55 9 50 10 50 15" fill="none" stroke="#545957" stroke-width="2.3" vector-effect="non-scaling-stroke"/><path d="M48 14 Q50 12 52 14 L94 33 Q97 36 94 38 L56 26 Q50 21 44 26 L6 38 Q3 36 6 33Z" fill="#825b3d" stroke="#533b2a" stroke-width=".9"/></svg>';
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  function create({rack, track, pieces, onSelect, onOpen, onEmpty, signal}) {
    let items = [], active = -1, pos = 0, speed = 0, target = 0, raf = 0, last = 0;
    let width = 0, film = null, filmTimer = 0, onScreen = true;
    let press = null, suppressClick = false, selectedAtPress = -1, hoverAt = 0;

    function clearFilm() {
      clearTimeout(filmTimer);
      film?.destroy();
      film = null;
    }
    // Cloth movement runs on the selected garment only, once it has settled.
    function queueFilm() {
      clearFilm();
      if (reduced.matches || !onScreen) return;
      filmTimer = setTimeout(() => {
        const item = items[active];
        if (!item || signal.aborted || !window.FormFourCinema) return;
        const image = item.image;
        if (!image.complete || !image.naturalWidth) return;
        film = FormFourCinema.attach(item.cloth, image, null, {stage: rack, align: 0, getSway: () => item.angle / 7});
      }, 620);
    }

    function select(index, {jump = false} = {}) {
      if (!items.length) return;
      const next = ((index % items.length) + items.length) % items.length;
      target = next;
      mark(next);
      if (jump || reduced.matches) { pos = next; speed = 0; }
      run();
    }
    function mark(next) {
      if (next === active) return;
      active = next;
      items.forEach((item, i) => {
        item.button.setAttribute('aria-pressed', String(i === next));
        item.button.tabIndex = i === next ? 0 : -1;
      });
      onSelect(items[next].piece, next);
      queueFilm();
    }

    function layout(dt) {
      let moving = false;
      const mobile = phone.matches;
      const near = items.map((_, i) => Math.max(0, 1 - Math.abs(i - pos)));
      const total = 1.35 * items.length + 1.25 * near.reduce((sum, n) => sum + n, 0);
      let edge = 0;
      items.forEach((item, i) => {
        const d = i - pos, far = Math.abs(d), side = clamp(d, -1, 1), close = near[i];
        let w, centre, turn, scale, depth, light, opacity = 1;
        if (mobile) {
          w = width * (.13 + .41 * close);
          centre = width / 2 + Math.sign(d) * width * (Math.min(far, 1) * .39 + Math.max(0, far - 1) * .12);
          turn = -side * 38;
          scale = 1 - .24 * Math.min(far, 1) - .03 * Math.max(0, far - 1);
          depth = -90 * Math.min(far, 3);
          light = 1 - .2 * Math.min(far, 1);
          opacity = clamp(2.6 - far, 0, 1);
        } else {
          w = (1.35 + 1.25 * close) / total * width;
          centre = edge + w / 2;
          edge += w;
          turn = -side * 32;
          scale = .9 + .12 * close;
          depth = 46 * close - 12 * Math.min(far, 4);
          light = 1 - .17 * Math.min(far, 1) - .025 * Math.min(far, 4);
        }
        // Pendulum: the hem trails the hook, then settles.
        if (dt && item.centre !== null) {
          const pull = clamp((centre - item.centre) / dt * .011, -10, 10);
          item.spin += (62 * (pull - item.angle) - 5.2 * item.spin) * dt;
          item.angle += item.spin * dt;
          if (Math.abs(item.angle) > .03 || Math.abs(item.spin) > .15) moving = true;
          else item.angle = item.spin = 0;
        }
        if (reduced.matches) item.angle = item.spin = 0;
        item.centre = centre;
        const style = item.button.style;
        style.width = w + 'px';
        style.transform = `translate3d(${centre - w / 2}px,0,0)`;
        style.zIndex = String(100 - Math.round(far * 10));
        style.opacity = String(opacity);
        style.pointerEvents = opacity < .15 ? 'none' : '';
        style.setProperty('--near', close.toFixed(3));
        style.setProperty('--light', light.toFixed(3));
        item.cloth.style.transform = `rotateZ(${clamp(item.angle * -.38 + item.spin * .05, -6, 6).toFixed(2)}deg) skewX(${clamp(item.spin * .035, -5, 5).toFixed(2)}deg) scaleY(${(1 + Math.min(.025, Math.abs(item.spin) * .0012)).toFixed(4)})`;
        item.cloth.style.setProperty('--sheen', (50 - turn * 1.1 + item.angle * 3).toFixed(1) + '%');
        item.plane.style.transform = `translateX(-50%) perspective(1350px) translateZ(${depth}px) rotateZ(${item.angle.toFixed(2)}deg) rotateY(${turn.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      });
      return moving;
    }
    function frame(now) {
      raf = 0;
      if (signal.aborted) return;
      const dt = Math.min(.032, Math.max(.008, (now - last) / 1000));
      last = now;
      if (!press?.dragging && !reduced.matches) {
        speed += (115 * (target - pos) - 19 * speed) * dt;
        pos += speed * dt;
      }
      const settled = Math.abs(target - pos) < .001 && Math.abs(speed) < .01;
      if (settled) { pos = target; speed = 0; }
      const swinging = layout(reduced.matches ? 0 : dt);
      if (!settled || swinging || press?.dragging) raf = requestAnimationFrame(frame);
    }
    function run() {
      if (raf || signal.aborted) return;
      last = performance.now() - 16;
      raf = requestAnimationFrame(frame);
    }
    function measure() {
      width = track.clientWidth;
      items.forEach(item => { item.centre = null; });
      layout(0);
      run();
    }
    function drop(id) {
      const current = items[active];
      items = items.filter(item => {
        if (item.piece.id !== id) return true;
        item.button.remove();
        return false;
      });
      clearFilm();
      active = -1;
      if (!items.length) { onEmpty(); return; }
      const keep = items.indexOf(current);
      select(keep < 0 ? items.length - 1 : keep, {jump: true});
      measure();
    }

    items = pieces.map((piece, slot) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'wardrobe-hanger';
      button.setAttribute('aria-label', 'Hanger ' + (slot + 1) + ', ' + piece.name);
      const plane = document.createElement('span');
      plane.className = 'garment-plane';
      plane.innerHTML = HANGER;
      const cast = Object.assign(document.createElement('img'), {src: piece.image, alt: '', draggable: false, className: 'garment-cast'});
      const cloth = document.createElement('span');
      cloth.className = 'garment-cloth';
      const image = Object.assign(document.createElement('img'), {src: piece.image, alt: '', draggable: false});
      cloth.style.setProperty('--garment', 'url("' + String(piece.image).replace(/["\\]/g, '') + '")');
      cloth.append(image);
      plane.prepend(cast);
      plane.append(cloth);
      button.append(plane);
      track.append(button);
      const item = {piece, button, plane, cloth, image, angle: 0, spin: 0, centre: null};
      image.addEventListener('error', () => { if (!signal.aborted) drop(piece.id); }, {signal});
      image.addEventListener('load', () => { if (items[active] === item) queueFilm(); }, {signal, once: true});
      const index = () => items.indexOf(item);
      button.addEventListener('pointermove', event => {
        // Real movement only: hangers sliding under a still cursor must not chain-select.
        if (event.pointerType !== 'mouse' || press || index() === active || event.timeStamp - hoverAt < 460) return;
        hoverAt = event.timeStamp;
        select(index());
      }, {signal});
      button.addEventListener('focus', () => { if (button.matches(':focus-visible')) select(index()); }, {signal});
      button.addEventListener('click', event => {
        if (suppressClick) return;
        if (event.detail === 0 || selectedAtPress === index()) onOpen(piece);
        else select(index());
      }, {signal});
      button.addEventListener('keydown', event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        select(active + (event.key === 'ArrowRight' ? 1 : -1));
        items[active].button.focus({preventScroll: true});
      }, {signal});
      return item;
    });

    // Drag the rail on desktop (selection follows the pointer); swipe the
    // carousel on phones (garments follow the finger).
    rack.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      selectedAtPress = active;
      suppressClick = false;
      press = {x: event.clientX, y: event.clientY, pos, dragging: false, at: event.timeStamp, last: event.clientX, velocity: 0};
    }, {signal});
    rack.addEventListener('pointermove', event => {
      if (!press) return;
      const dx = event.clientX - press.x, dy = event.clientY - press.y;
      if (!press.dragging && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        press.dragging = true;
        rack.setPointerCapture(event.pointerId);
        rack.classList.add('is-dragging');
        clearFilm();
      }
      if (!press.dragging) return;
      const step = phone.matches ? -width * .42 : Math.max(34, width / (items.length * 1.35));
      const next = clamp(press.pos + dx / step, -.3, items.length - .7);
      const elapsed = Math.max(8, event.timeStamp - press.at);
      press.velocity = (event.clientX - press.last) / step / elapsed * 1000;
      press.last = event.clientX;
      press.at = event.timeStamp;
      pos = next;
      target = clamp(Math.round(next), 0, items.length - 1);
      mark(target);
      run();
    }, {signal});
    function release(event) {
      if (!press) return;
      const {dragging, velocity, at} = press;
      press = null;
      rack.classList.remove('is-dragging');
      suppressClick = dragging;
      if (!dragging) return;
      const flick = event.timeStamp - at < 80 ? clamp(velocity, -9, 9) : 0;
      speed = flick;
      select(clamp(Math.round(pos + flick * .16), 0, items.length - 1));
      queueFilm();
    }
    addEventListener('pointerup', release, {signal});
    addEventListener('pointercancel', release, {signal});

    const visibility = new IntersectionObserver(entries => {
      const visible = entries[0].isIntersecting;
      if (visible === onScreen) return;
      onScreen = visible;
      if (visible) queueFilm(); else clearFilm();
    });
    visibility.observe(rack);
    const resize = new ResizeObserver(() => { if (track.clientWidth !== width) measure(); });
    resize.observe(track);
    phone.addEventListener('change', measure, {signal});
    reduced.addEventListener('change', () => { clearFilm(); pos = target; speed = 0; measure(); queueFilm(); }, {signal});
    signal.addEventListener('abort', () => {
      cancelAnimationFrame(raf);
      clearFilm();
      visibility.disconnect();
      resize.disconnect();
      rack.classList.remove('is-dragging');
    });

    width = track.clientWidth;
    if (items.length) {
      // Phones open mid-rail so garments are visible on both sides.
      select(phone.matches ? Math.floor(items.length / 2) : items.length - 1, {jump: true});
      // Entrance: the rail arrives from one side and the garments swing to rest.
      if (!reduced.matches) items.forEach((item, i) => { item.spin = 26 + (i % 3) * 7; });
      layout(0);
      run();
    }

    return {
      step: direction => select(active + direction),
      current: () => items[active]?.piece
    };
  }

  window.FormFourRail = {create};
})();
