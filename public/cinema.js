'use strict';
// Shared cinematic garment renderer. One WebGL context, attached to a single
// active garment at a time. It re-renders the page's own <img> elements (so
// approved AI Studio assets flow through unchanged) with cloth movement,
// pointer-driven lighting and a folded-light garment-to-model reveal.
// Any failure leaves the original images visible.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 700px)');
  const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uTex;uniform vec2 uRes;uniform float uDpr,uT,uMix,uWind,uLayer,uIntro,uSway,uSingle,uModelOnly;
uniform vec4 uRect,uBox;uniform vec2 uLight;
float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
 vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr;
 vec2 uv=(px-uRect.xy)/uRect.zw;
 if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)discard;
 float h=uv.y,hang=1.-uLayer;
 float slope=0.,dx=0.;
 if(hang>.5){
  float amp=h*h*(1.2+uMix*0.);
  dx=amp*(sin(uT*1.05+h*3.1)*.010+uSway*.035+uWind*.07*sin(uT*2.3+h*6.))+sin(uv.y*15.-uT*1.3+uv.x*5.)*.0035*h;
  slope=cos(uv.y*15.-uT*1.3+uv.x*5.)*.0035*h*15.;
 }else{
  dx=sin(uT*.8+h*4.)*.0025*h+uWind*.01*h*h;
 }
 if(uModelOnly>.5){dx=0.;slope=0.;}
 vec4 c=texture2D(uTex,vec2(clamp(uv.x-dx,0.,1.),uv.y));
 vec2 q=(px-uBox.xy)/uBox.zw;
 float m=mix(uMix,uIntro,step(.5,uLayer)*0.);
 float front=1.15-m*1.45+(noise(vec2(q.x*7.,uT*.15))-.5)*.16+sin(q.x*9.+uT)*.012;
 float wipe=smoothstep(front-.07,front+.07,q.y);
 float a=mix(mix(1.-wipe,wipe,uLayer),1.,uSingle);
 float seam=(1.-uSingle)*exp(-pow((q.y-front)/.045,2.))*(.35+.65*noise(q*22.));
 float fold=sin(uv.x*22.+uv.y*9.-uT*.8)*.5+.5;
 vec3 col=c.rgb*(.94+fold*.06*hang+slope*.9);
 float d=length((px-uLight)/vec2(uBox.z,uBox.w*.9));
 col*=1.+pow(max(0.,1.-d*1.5),2.)*.2;
 float sheen=pow(max(0.,1.-abs(fract(uv.x*.55+uv.y*.35-uT*.04)-.5)*5.),3.)*.07*hang;
 col+=vec3(.95,.8,.6)*(sheen+seam*.55*c.a)*a;
 float al=c.a*a;
 gl_FragColor=vec4(col*al,al);
}`;

  const contain = (bw, bh, nat, yAlign) => {
    if (!nat) return {x: 0, y: 0, w: bw, h: bh};
    const s = Math.min(bw / nat, bh), w = s * nat, h = s;
    return {x: (bw - w) / 2, y: (bh - h) * yAlign, w, h};
  };
  const ease = t => t * t * (3 - 2 * t);

  function attach(host, a, b, opts = {}) {
    if (reduced.matches || !host || !a || !a.naturalWidth) return null;
    const rail = !!(b && b.naturalWidth);
    const modelOnly = !rail && !!opts.modelOnly;
    const canvas = document.createElement('canvas');
    let gl;
    try { gl = canvas.getContext('webgl', {alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power'}); } catch {}
    if (!gl) return null;
    let prog, textures = [];
    try {
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error('shader'); return o; };
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error('link');
      const tex = img => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
      textures = [tex(a)]; if (b && b.naturalWidth) textures.push(tex(b));
    } catch { gl.getExtension('WEBGL_lose_context')?.loseContext(); return null; }
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
    const ploc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(ploc); gl.vertexAttribPointer(ploc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(prog, n);
    const u = {res: U('uRes'), dpr: U('uDpr'), t: U('uT'), mix: U('uMix'), wind: U('uWind'), layer: U('uLayer'), intro: U('uIntro'), sway: U('uSway'), single: U('uSingle'), modelOnly: U('uModelOnly'), rect: U('uRect'), box: U('uBox'), light: U('uLight')};
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);

    canvas.setAttribute('aria-hidden', 'true');
    canvas.className = 'ff-cinema';
    host.append(canvas);

    let target = opts.start || 0, mix = rail ? target : 1, wind = 0, sway = 0, light = null, raf = 0, dead = false, visible = true, skip = 0;
    if (!rail) { mix = 0; target = 0; }
    const t0 = performance.now();
    let pad = {x: 0, t: 0, b: 0}, cw = 1, ch = 1, dpr = 1;

    function layout() {
      const W = host.offsetWidth, H = host.offsetHeight;
      pad = opts.pair ? {x: 0, t: 0, b: 0} : rail ? {x: W * .6, t: H * .3, b: H * .9} : {x: W * .08, t: H * .05, b: H * .05};
      cw = Math.max(1, W + pad.x * 2); ch = Math.max(1, H + pad.t + pad.b);
      dpr = Math.min(window.devicePixelRatio || 1, compact.matches ? 1.25 : 1.75);
      canvas.style.cssText = `position:absolute;left:${-pad.x}px;top:${-pad.t}px;width:${cw}px;height:${ch}px;pointer-events:none;z-index:2`;
      canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    function pairRect(img, px, py, pw, ph) {
      const W = host.offsetWidth, H = host.offsetHeight, c = contain(W * pw, H * ph, img.naturalWidth / img.naturalHeight, .5);
      return [W * px + c.x, H * py + c.y, c.w, c.h];
    }
    function clothRect(m) {
      if (opts.pair) return pairRect(a, .07, .07, .86, .86);
      const nat = a.naturalWidth / a.naturalHeight, bw = a.offsetWidth, bh = a.offsetHeight;
      const c = contain(bw, bh, nat, 0), s = 1 + (.5 - 1) * m, ty = .11 * bh * m;
      const ox = bw / 2;
      return [pad.x + a.offsetLeft + ox + (c.x - ox) * s, pad.t + a.offsetTop + ty + c.y * s, c.w * s, c.h * s];
    }
    function wornRect(m) {
      if (opts.pair) return pairRect(b, 0, .02, 1, .98);
      const H = host.offsetHeight, W = host.offsetWidth, nat = b.naturalWidth / b.naturalHeight;
      const bh = 1.25 * H, bw = Math.min(bh * nat, 1.1 * W), c = contain(bw, bh, nat, .5);
      const bx = W / 2 - bw / 2, by = -.01 * H, ox = bx + bw / 2, oy = by + .16 * bh;
      const end = opts.demo ? 0 : .05, s = 2.1 + (1 - 2.1) * m, ty = (-.09 + (end + .09) * m) * bh;
      return [pad.x + ox + (bx + c.x - ox) * s, pad.t + oy + (by + c.y - oy) * s + ty, c.w * s, c.h * s];
    }
    function singleRect() {
      const c = contain(a.offsetWidth, a.offsetHeight, a.naturalWidth / a.naturalHeight, opts.align ?? .5);
      return [pad.x + a.offsetLeft + c.x, pad.t + a.offsetTop + c.y, c.w, c.h];
    }
    function draw(now) {
      const time = ((now - t0) / 1000) % 300;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.res, canvas.width, canvas.height); gl.uniform1f(u.dpr, dpr);
      gl.uniform1f(u.t, time); gl.uniform1f(u.mix, mix); gl.uniform1f(u.wind, wind); gl.uniform1f(u.sway, sway); gl.uniform1f(u.intro, 0); gl.uniform1f(u.single, rail ? 0 : 1); gl.uniform1f(u.modelOnly, modelOnly ? 1 : 0);
      const box = opts.pair ? [0, 0, host.offsetWidth, host.offsetHeight] : rail ? [pad.x, pad.t, host.offsetWidth, host.offsetHeight] : singleRect();
      gl.uniform4f(u.box, box[0], box[1], box[2], box[3]);
      const L = light || [pad.x + host.offsetWidth * .35, pad.t + host.offsetHeight * .2];
      gl.uniform2f(u.light, L[0], L[1]);
      const layers = rail ? [[0, clothRect(mix)], [1, wornRect(mix)]] : [[modelOnly ? 1 : 0, singleRect()]];
      layers.forEach(([layer, r], i) => {
        if (!textures[i]) return;
        gl.bindTexture(gl.TEXTURE_2D, textures[i]);
        gl.uniform1f(u.layer, layer); gl.uniform4f(u.rect, r[0], r[1], r[2], r[3]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
    }
    const canDraw = () => visible && !document.hidden && !reduced.matches && host.isConnected;
    let prev = performance.now();
    function frame(now) {
      raf = 0; if (dead) return;
      if (!host.isConnected) { ctrl.destroy(); return; }
      if (!canDraw()) return;
      const dt = Math.min(.05, (now - prev) / 1000); prev = now;
      mix += (target - mix) * (1 - Math.exp(-dt * (rail ? 4.2 : 2.6)));
      if (Math.abs(target - mix) < .001) mix = target;
      wind *= Math.exp(-dt * 1.8); sway += ((opts.getSway ? opts.getSway() : 0) - sway) * (1 - Math.exp(-dt * 6));
      if (visible && !(compact.matches && (skip ^= 1))) { layout.dirty && (layout(), layout.dirty = false); draw(now); }
      raf = requestAnimationFrame(frame);
    }
    const start = () => { if (!raf && !dead && canDraw()) { prev = performance.now(); raf = requestAnimationFrame(frame); } };
    const suspend = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    const activity = () => {
      if (dead) return;
      if (canDraw()) { canvas.hidden = false; layout.dirty = true; layout(); draw(performance.now()); host.classList.add('ff-gl'); start(); }
      else { suspend(); canvas.hidden = true; host.classList.remove('ff-gl'); }
    };
    layout(); layout.dirty = false;
    const ro = new ResizeObserver(() => { layout.dirty = true; }); ro.observe(host); ro.observe(a);
    const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; activity(); }); io.observe(host);
    document.addEventListener('visibilitychange', activity);
    reduced.addEventListener('change', activity);
    const move = e => { if(e.movementX)ctrl.pulse(e.movementX*.004); const r = canvas.getBoundingClientRect(); light = [e.clientX - r.left, e.clientY - r.top]; };
    const stage = opts.stage || host;
    stage.addEventListener('pointermove', move, {passive: true});
    const onLost = e => { e.preventDefault(); ctrl.destroy(); };
    canvas.addEventListener('webglcontextlost', onLost);
    const ctrl = {
      setMode(onModel) { if (rail) target = onModel ? 1 : 0; start(); },
      pulse(v) { wind = Math.max(-1, Math.min(1, wind + v)); },
      destroy() {
        if (dead) return; dead = true; suspend(); ro.disconnect(); io.disconnect();
        document.removeEventListener('visibilitychange', activity); reduced.removeEventListener('change', activity);
        stage.removeEventListener('pointermove', move); canvas.removeEventListener('webglcontextlost', onLost);
        host.classList.remove('ff-gl'); canvas.remove();
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    };
    activity();
    return ctrl;
  }

  window.FormFourCinema = {attach, supported: () => !reduced.matches};
})();
