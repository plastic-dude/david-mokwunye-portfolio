// The void: one WebGL context, two programs.
//  1. Sky: a fragment shader with three depths of stars, a faint nebula and Uranus rolling
//     on its side (98° axial tilt), its rings drawn in the equatorial plane.
//  2. The swarm: GPU particles that morph between shapes (an alien head sampled from
//     David's own avatar, words, a ring, dust). Each particle eases on its own delay
//     and arcs through space, so a morph reads as a flock, not a crossfade.
// Resolution, particle count and frame cap follow the tier (tier.js).
import { state, on, root, store, scrollState } from './core.js';

const QUAD_V = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const SKY_F = `
precision mediump float;
uniform vec2 R; uniform float T; uniform vec2 M; uniform float S; uniform float Q; uniform float SEED; uniform float G; uniform float IN; uniform float V;
float h(vec2 p){p=fract(p*vec2(123.34,456.21)+SEED);p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float stars(vec2 uv,float sc,float th){vec2 g=uv*sc;vec2 id=floor(g);vec2 f=fract(g)-.5;float r=h(id);if(r<th)return 0.;
  vec2 o=vec2(h(id+1.7),h(id+3.1))-.5;vec2 dd=f-o*.7;dd.y/=1.+V*sc*.12;float d=length(dd);float tw=.6+.4*sin(T*(1.+r*3.)+r*40.);return smoothstep(.09,0.,d)*tw*(r-th)/(1.-th)*3.;}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;
  vec2 par=M*.02;
  vec3 col=vec3(.010,.013,.026);
  if(Q>.5){float nb=n(uv*1.6+vec2(T*.01,S*.2)+par)*.6+n(uv*3.5-vec2(0.,S*.35))*.4;
    col+=vec3(.04,.11,.13)*smoothstep(.45,1.,nb)+vec3(.07,.03,.09)*smoothstep(.55,1.,n(uv*2.2+9.))*.8;}
  float sv=S*.6;
  col+=vec3(.75,.85,1.)*stars(uv+par*.5+vec2(0.,sv*.05),60.,.93);
  col+=vec3(1.)*stars(uv+par+vec2(0.,sv*.12),28.,.95);
  col+=vec3(.8,1.,.95)*stars(uv+par*2.+vec2(0.,sv*.25),12.,.975)*1.2;
  float asp=R.x/R.y;
  vec2 c=asp>1.1?vec2(asp*.5-.42,.16):vec2(.14,.24);
  c.y+=S*.42; c+=M*.012;
  float rad=(asp>1.1?.25:.21)*mix(3.2,1.,IN);
  c=mix(vec2(0.,-.1),c,IN);
  vec2 q=(uv-c)/rad;
  float rr=dot(q,q);
  vec3 ax=normalize(vec3(.96,.1+M.y*.05,.26+M.x*.05));
  vec3 L=normalize(vec3(-.55,.45,.7));
  vec3 pc=vec3(0.); float pa=0.;
  if(rr<1.){
    vec3 nrm=vec3(q,sqrt(1.-rr));
    float lat=dot(nrm,ax);
    float band=.5+.5*sin(lat*9.+n(vec2(lat*6.,T*.05))*1.5);
    vec3 base=mix(vec3(.50,.84,.82),vec3(.68,.93,.90),band*.35);
    base=mix(base,vec3(.85,.98,.95),smoothstep(.75,1.,abs(lat))*.6);
    float dif=max(dot(nrm,L),0.);
    float rim=pow(1.-nrm.z,3.);
    pc=base*(.10+.95*dif)+vec3(.35,.7,.75)*rim*.6;
    pa=smoothstep(1.,.97,rr);
  }
  float rz=-(q.x*ax.x+q.y*ax.y)/ax.z;
  float rd=length(vec3(q,rz));
  float ring=smoothstep(.05,0.,abs(rd-1.62))*.45+smoothstep(.04,0.,abs(rd-1.72))*.3+smoothstep(.07,.0,abs(rd-1.95))*.6;
  float front=rr<1.?step(sqrt(max(1.-rr,0.)),rz):1.;
  col+=vec3(.25,.55,.6)*.25*exp(-max(sqrt(rr)-1.,0.)*6.)*(1.-pa);
  col=mix(col,pc,pa*IN);
  col+=vec3(.75,.95,.92)*ring*.55*mix(1.,front,step(rr,1.))*IN;
  if(G>0.){float gl=step(.5,h(vec2(floor(uv.y*40.),floor(T*20.))));col=mix(col,col.gbr*1.4,gl*G);}
  col*=1.-.35*dot(uv*.8,uv*.8);
  gl_FragColor=vec4(col,1.);
}`;

const P_V = `
attribute vec3 aA; attribute vec3 aB; attribute vec4 aR;
uniform float uMix,uTime,uChaos,uAlpha,uSize,uAspect,uSpread,uDpr; uniform vec2 uMouse,uOff;
varying float vA; varying float vC;
void main(){
  float d=aR.x*.45;
  float t=clamp((uMix-d)/.55,0.,1.);
  t=t<.5?4.*t*t*t:1.-pow(-2.*t+2.,3.)/2.;
  vec2 p=mix(aA.xy,aB.xy,t);
  float arc=sin(t*3.14159);
  p+=vec2(cos(aR.y*6.2832),sin(aR.y*6.2832))*arc*(.15+aR.z*.4)*uSpread;
  p+=vec2(sin(uTime*(.3+aR.z)+aR.y*20.),cos(uTime*(.25+aR.w)+aR.y*13.))*(.003+uChaos*.1);
  vec2 dm=p-uMouse; float md=length(dm); p+=dm/(md+.0001)*smoothstep(.22,0.,md)*.07;
  p+=uOff;
  gl_Position=vec4(p.x/uAspect,p.y,0.,1.);
  float b=mix(aA.z,aB.z,t);
  gl_PointSize=uSize*(.55+aR.w*.9)*uDpr;
  vA=uAlpha*b*(.6+.4*sin(uTime*2.+aR.y*30.));
  vC=aR.z;
}`;
const P_F = `
precision mediump float; varying float vA; varying float vC;
void main(){vec2 c=gl_PointCoord-.5;float d=length(c);float a=smoothstep(.5,.05,d)*vA;
  vec3 col=mix(vec3(.62,.92,.88),vec3(.80,1.,.26),vC*vC*vC);gl_FragColor=vec4(col*a,a);}`;

// lean: sky only. No swarm at all (n: 0), the sky at ~0.4 resolution, 30 fps.
const PER_TIER = { 1: { n: 0, scale: .38, size: 2.2, cap: 33, rest: 84 }, 2: { n: 4200, scale: .62, size: 1.9, cap: 0 }, 3: { n: 9000, scale: .85, size: 1.7, cap: 0 } };

export function initVoid() {
  const canvas = document.getElementById('void');
  const noop = { ok: false, morph() {}, glitch() {}, set() {}, intro() {}, shape: () => null };
  if (!canvas || state.tier === 0 || state.lowPower) return noop;
  let gl;
  try { gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power', premultipliedAlpha: true }); } catch { gl = null; }
  if (!gl) return noop;

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link'); return p; };
  let sky, swarm;
  let cfg = PER_TIER[Math.max(1, Math.min(3, state.tier))];
  let swarmOn = cfg.n > 0;
  try { sky = prog(QUAD_V, SKY_F); if (swarmOn) swarm = prog(P_V, P_F); } catch (e) { console.warn('void: shader failed', e); return noop; }

  // sky geometry
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const SU = n => gl.getUniformLocation(sky, n);
  const sk = { R: SU('R'), T: SU('T'), M: SU('M'), S: SU('S'), Q: SU('Q'), SEED: SU('SEED'), G: SU('G'), IN: SU('IN'), V: SU('V'), p: gl.getAttribLocation(sky, 'p') };
  gl.useProgram(sky); gl.uniform1f(sk.SEED, (store.get('specimen', 1) % 997) / 997);

  // swarm buffers (a 1-particle stub on lean so every code path stays valid)
  const N = Math.max(1, cfg.n); let drawN = N;
  const A = new Float32Array(N * 3), B = new Float32Array(N * 3), Rn = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { Rn[i * 4] = Math.random(); Rn[i * 4 + 1] = Math.random(); Rn[i * 4 + 2] = Math.random(); Rn[i * 4 + 3] = Math.random(); }
  const bA = gl.createBuffer(), bB = gl.createBuffer(), bR = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bR); gl.bufferData(gl.ARRAY_BUFFER, Rn, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, bA); gl.bufferData(gl.ARRAY_BUFFER, A, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, bB); gl.bufferData(gl.ARRAY_BUFFER, B, gl.DYNAMIC_DRAW);
  const PU = n => swarm ? gl.getUniformLocation(swarm, n) : null;
  const AL = n => swarm ? gl.getAttribLocation(swarm, n) : -1;
  const pu = { mix: PU('uMix'), time: PU('uTime'), chaos: PU('uChaos'), alpha: PU('uAlpha'), size: PU('uSize'), aspect: PU('uAspect'), spread: PU('uSpread'), dpr: PU('uDpr'), mouse: PU('uMouse'), off: PU('uOff'),
    aA: AL('aA'), aB: AL('aB'), aR: AL('aR') };

  // live parameters (GSAP tweens these objects directly)
  const P = { mix: 1, chaos: 0, alpha: 0, spread: 1, offX: 0, offY: 0, size: cfg.size };
  const S = { intro: 1, glitch: 0, vel: 0, scroll: 0 };
  let scale = cfg.scale, w = 1, h = 1, aspect = 1, mx = 0, my = 0, tmx = 0, tmy = 0, raf = 0, last = 0, running = true;
  const t0 = performance.now();

  const resize = () => {
    w = Math.max(1, Math.round(innerWidth * scale)); h = Math.max(1, Math.round(innerHeight * scale));
    canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); aspect = w / h;
    for (const k in cache) delete cache[k]; // shapes are in aspect space; rebuild lazily
    if (curName) { const s = shape(curName); if (s) { B.set(s); A.set(s); upload(); } }
  };
  let vh = innerHeight; // scroll is read once per drawn frame (no scroll listener of our own)
  addEventListener('resize', () => { vh = innerHeight; }, { passive: true });
  addEventListener('pointermove', e => { tmx = (e.clientX / innerWidth - .5) * 2; tmy = -(e.clientY / innerHeight - .5) * 2; }, { passive: true });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 200); }, { passive: true });

  // ---------- shapes ----------
  const cache = {}; let curName = null; const images = {};
  const off = document.createElement('canvas'); const octx = off.getContext('2d', { willReadFrequently: true });
  function sampleCanvas(cw, ch, widthWorld, cx, cy, brightFn) {
    const img = octx.getImageData(0, 0, cw, ch).data; const pts = [];
    const step = Math.max(1, Math.floor(Math.sqrt((cw * ch) / (N * 3))));
    for (let y = 0; y < ch; y += step) for (let x = 0; x < cw; x += step) {
      const i = (y * cw + x) * 4; const b = brightFn(img[i], img[i + 1], img[i + 2], img[i + 3]);
      if (b > 0) pts.push(x, y, b);
    }
    const out = new Float32Array(N * 3); const k = pts.length / 3; if (!k) return null;
    const sc = widthWorld / cw;
    for (let i = 0; i < N; i++) {
      const j = (Math.random() * k | 0) * 3, jit = sc * step * .6;
      out[i * 3] = cx + (pts[j] - cw / 2) * sc + (Math.random() - .5) * jit;
      out[i * 3 + 1] = cy - (pts[j + 1] - ch / 2) * sc + (Math.random() - .5) * jit;
      out[i * 3 + 2] = pts[j + 2];
    }
    return out;
  }
  function textShape(txt, opts = {}) {
    const narrow = aspect < 1;
    const widthWorld = (opts.w || (narrow ? .9 : .62)) * 2 * aspect;
    const fs = 200; octx.font = `800 ${fs}px Unbounded, system-ui, sans-serif`;
    const tw = Math.ceil(octx.measureText(txt).width) + 20;
    off.width = tw; off.height = Math.round(fs * 1.25);
    octx.font = `800 ${fs}px Unbounded, system-ui, sans-serif`; octx.textBaseline = 'middle'; octx.textAlign = 'center';
    octx.fillStyle = '#fff'; octx.fillText(txt, tw / 2, off.height / 2);
    return sampleCanvas(off.width, off.height, Math.min(widthWorld, (opts.maxH || .5) * 2 * tw / off.height), opts.x || 0, opts.y ?? (narrow ? .06 : 0), (r, g, b, a) => a > 128 ? .55 + Math.random() * .45 : 0);
  }
  function imageShape(name) {
    const im = images[name]; if (!im || !im.complete || !im.naturalWidth) return null;
    const cw = 220, ch = Math.round(cw * im.naturalHeight / im.naturalWidth);
    off.width = cw; off.height = ch; octx.clearRect(0, 0, cw, ch); octx.drawImage(im, 0, 0, cw, ch);
    const narrow = aspect < 1; const hWorld = narrow ? .95 : 1.25;
    // skin and shirt glow, the huge black eyes stay empty
    return sampleCanvas(cw, ch, hWorld * cw / ch, narrow ? 0 : 0, narrow ? .12 : .02, (r, g, b, a) => { if (a < 140) return 0; const l = (r + g + b) / 765; return l < .2 ? 0 : (g > r ? .5 + l * .8 : .25 + l * .5); });
  }
  function dust() {
    const out = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { out[i * 3] = (Math.random() * 2 - 1) * aspect * 1.08; out[i * 3 + 1] = Math.random() * 2.2 - 1.1; out[i * 3 + 2] = .12 + Math.random() * .3; }
    return out;
  }
  function ring() {
    // a halo of debris around Uranus' position in the hero
    const narrow = aspect < 1.1; const cx = narrow ? .28 : aspect - .84, cy = narrow ? .48 : .32, R = narrow ? .42 : .5;
    const out = new Float32Array(N * 3), tilt = 1.48;
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, r = R * (1.55 + Math.random() * .55 + (Math.random() < .2 ? Math.random() * .8 : 0));
      const x = Math.cos(a) * r, y = Math.sin(a) * r * .2;
      out[i * 3] = cx + x * Math.cos(tilt) - y * Math.sin(tilt);
      out[i * 3 + 1] = cy + x * Math.sin(tilt) + y * Math.cos(tilt);
      out[i * 3 + 2] = .25 + Math.random() * .5;
    }
    return out;
  }
  function burst() {
    const out = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, r = .6 + Math.pow(Math.random(), .5) * 2.4; out[i * 3] = Math.cos(a) * r * aspect; out[i * 3 + 1] = Math.sin(a) * r; out[i * 3 + 2] = .2 + Math.random() * .5; }
    return out;
  }
  function shape(name) {
    if (cache[name]) return cache[name];
    let s = null;
    if (name === 'dust') s = dust(); else if (name === 'ring') s = ring(); else if (name === 'burst') s = burst();
    else if (name.startsWith('img:')) s = imageShape(name.slice(4));
    else if (name.startsWith('txt:')) s = textShape(name.slice(4));
    if (s) cache[name] = s;
    return s;
  }
  function loadImage(name, src) { return new Promise(res => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; images[name] = im; }); }

  function upload() {
    gl.bindBuffer(gl.ARRAY_BUFFER, bA); gl.bufferSubData(gl.ARRAY_BUFFER, 0, A);
    gl.bindBuffer(gl.ARRAY_BUFFER, bB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, B);
  }
  // current interpolated positions on the CPU (same easing as the shader), so a morph can start mid-morph
  function freeze() {
    const m = P.mix;
    for (let i = 0; i < N; i++) {
      let t = Math.min(1, Math.max(0, (m - Rn[i * 4] * .45) / .55));
      t = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      for (let k = 0; k < 3; k++) A[i * 3 + k] = A[i * 3 + k] + (B[i * 3 + k] - A[i * 3 + k]) * t;
    }
  }
  let mixTween = null;
  function morph(name, o = {}) {
    if (!swarmOn) return true; // lean: the sky performs alone
    const t0 = performance.now();
    const s = shape(name); if (!s) return false;
    if (name === curName && !o.force) return true;
    freeze(); B.set(s); curName = name; upload();
    P.mix = 0; mixTween?.kill?.();
    const g = window.gsap;
    const dur = state.tier <= 1 ? (o.dur || 1.6) * .8 : (o.dur || 1.6);
    if (g) {
      mixTween = g.to(P, { mix: 1, duration: dur, ease: 'none', overwrite: true });
      if (o.spread != null) g.to(P, { spread: o.spread, duration: dur * .5, yoyo: false });
      if (o.alpha != null) g.to(P, { alpha: o.alpha, duration: dur * .6, ease: 'power2.out' });
      if (o.chaos != null) g.to(P, { chaos: o.chaos, duration: dur, ease: 'power2.out' });
    } else { P.mix = 1; if (o.alpha != null) P.alpha = o.alpha; }
    kick();
    performance.measure?.('morph:' + name, { start: t0, end: performance.now() });
    return true;
  }

  // ---------- loop ----------
  const frame = now => {
    raf = 0;
    if (!running || document.hidden) return;
    // lean: 30 fps while the page moves (scroll, intro, glitch); a slow ~12 fps twinkle at rest
    const moving = !cfg.rest || now - scrollState.at < 400 || S.intro < 1 || S.glitch > .01;
    const cap = moving ? cfg.cap : cfg.rest;
    if (cap && now - last < cap) { raf = requestAnimationFrame(frame); return; }
    last = now;
    const t = (now - t0) / 1000;
    mx += (tmx - mx) * .05; my += (tmy - my) * .05;
    S.glitch *= .93;
    // sky
    gl.disable(gl.BLEND);
    gl.useProgram(sky);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(sk.p); gl.vertexAttribPointer(sk.p, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(sk.R, w, h); gl.uniform1f(sk.T, t); gl.uniform2f(sk.M, mx, my); S.scroll = Math.min(2, window.scrollY / vh); gl.uniform1f(sk.S, S.scroll);
    gl.uniform1f(sk.Q, state.tier >= 2 ? 1 : 0); gl.uniform1f(sk.G, S.glitch > .01 ? S.glitch : 0); gl.uniform1f(sk.IN, S.intro); S.vel *= .92; gl.uniform1f(sk.V, state.tier >= 2 ? Math.min(S.vel, .8) : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(sk.p);
    // swarm
    if (swarmOn && P.alpha > .003) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(swarm);
      gl.bindBuffer(gl.ARRAY_BUFFER, bA); gl.enableVertexAttribArray(pu.aA); gl.vertexAttribPointer(pu.aA, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bB); gl.enableVertexAttribArray(pu.aB); gl.vertexAttribPointer(pu.aB, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bR); gl.enableVertexAttribArray(pu.aR); gl.vertexAttribPointer(pu.aR, 4, gl.FLOAT, false, 0, 0);
      gl.uniform1f(pu.mix, P.mix); gl.uniform1f(pu.time, t); gl.uniform1f(pu.chaos, P.chaos); gl.uniform1f(pu.alpha, P.alpha);
      gl.uniform1f(pu.size, P.size); gl.uniform1f(pu.aspect, aspect); gl.uniform1f(pu.spread, P.spread); gl.uniform1f(pu.dpr, Math.max(1, scale * (devicePixelRatio || 1)));
      gl.uniform2f(pu.mouse, mx * aspect, my); gl.uniform2f(pu.off, P.offX, P.offY);
      gl.drawArrays(gl.POINTS, 0, drawN);
      gl.disableVertexAttribArray(pu.aA); gl.disableVertexAttribArray(pu.aB); gl.disableVertexAttribArray(pu.aR);
    }
    raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf && running) raf = requestAnimationFrame(frame); };
  const stop = () => { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; root.classList.remove('void-on'); };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  on('power', ({ on: lp }) => { if (lp) stop(); else { running = true; root.classList.add('void-on'); kick(); } });
  on('tier', t => {
    if (t === 0) { stop(); return; }
    const nc = PER_TIER[Math.max(1, Math.min(3, t))]; cfg = { ...cfg, cap: nc.cap, rest: nc.rest };
    if (t <= 1 && swarmOn) { swarmOn = false; gsapKill(); }
    scale = Math.min(scale, nc.scale); drawN = Math.min(drawN, nc.n); resize();
  });
  function gsapKill() { window.gsap?.killTweensOf(P); P.alpha = 0; }
  // already lean and still slow: shed frame rate, not resolution (re-allocating the canvas is a long task)
  on('starve', () => { if (swarmOn) drawN = Math.max(600, drawN * .7 | 0); cfg.cap = 50; cfg.rest = 125; });

  resize();
  root.classList.add('void-on');
  kick();

  return {
    ok: true, P, S, morph, shape, loadImage, kick,
    glitch(v = 1) { S.glitch = v; },
    get current() { return curName; },
    place(name) { if (!swarmOn) return; const s = shape(name); if (s) { A.set(s); B.set(s); curName = name; P.mix = 1; upload(); } },
  };
}
