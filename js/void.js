// The void: one WebGL context, two programs.
//  1. Sky: a fragment shader with three depths of stars, a faint nebula and Uranus rolling
//     on its side (98° axial tilt), its rings drawn in the equatorial plane.
//  2. The swarm: GPU particles that morph between shapes (an alien head sampled from
//     David's own avatar, words, a ring, dust). Each particle eases on its own delay
//     and arcs through space, so a morph reads as a flock, not a crossfade.
// Resolution, particle count and frame cap follow the tier (tier.js).
import { state, on, root, store, scrollState } from './core.js';
import { uranusNow } from './ephem.js';

const QUAD_V = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
// blit: the sky is shaded into a smaller texture and stretched (linear) under the full-res swarm
const BLIT_F = `precision mediump float;uniform sampler2D tex;uniform vec2 R;void main(){gl_FragColor=texture2D(tex,gl_FragCoord.xy/R);}`;
const SKY_F = `
precision mediump float;
uniform vec2 R; uniform float T; uniform vec2 M; uniform float S; uniform float Q; uniform float SEED; uniform float G; uniform float IN; uniform float V; uniform float W; uniform vec2 SUN;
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
  vec2 su=uv;
  if(W>.001){su=uv*(1.+W*.9*length(uv))+W*.05*vec2(sin(uv.y*23.+T*3.),cos(uv.x*19.-T*3.));}
  col+=vec3(.75,.85,1.)*stars(su+par*.5+vec2(0.,sv*.05),60.,.93);
  col+=vec3(1.)*stars(su*(1.+W*.25)+par+vec2(0.,sv*.12),28.,.95);
  col+=vec3(.8,1.,.95)*stars(su*(1.+W*.6)+par*2.+vec2(0.,sv*.25),12.,.975)*1.2;
  float asp=R.x/R.y;
  vec2 c=asp>1.1?vec2(asp*.5-.42,.16):vec2(.14,.24);
  c.y+=S*.42; c+=M*.012;
  float rad=(asp>1.1?.25:.21)*mix(3.2,1.,IN);
  c=mix(vec2(0.,-.1),c,IN);
  vec2 q=(uv-c)/rad;
  float rr=dot(q,q);
  vec3 ax=normalize(vec3(.96,.1+M.y*.05,.26+M.x*.05));
  // SUN = (sin, cos) of the real sub-solar latitude (ephem.js): the light keeps the studio's side,
  // but its angle to the pole is the one the Sun has today, so the lit pole is the real one
  vec3 L0=normalize(vec3(-.55,.45,.7)); vec3 Lp=normalize(L0-dot(L0,ax)*ax);
  vec3 L=normalize(-ax*SUN.x+Lp*SUN.y);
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
uniform float uMix,uTime,uChaos,uAlpha,uSize,uAspect,uSpread,uDpr,uSnow; uniform vec2 uMouse,uOff;
varying float vA; varying float vC;
void main(){
  float d=aR.x*.45;
  float t=clamp((uMix-d)/.55,0.,1.);
  t=t<.5?4.*t*t*t:1.-pow(-2.*t+2.,3.)/2.;
  vec2 p=mix(aA.xy,aB.xy,t);
  float arc=sin(t*3.14159);
  p+=vec2(cos(aR.y*6.2832),sin(aR.y*6.2832))*arc*(.15+aR.z*.4)*uSpread;
  p+=vec2(sin(uTime*(.3+aR.z)+aR.y*20.),cos(uTime*(.25+aR.w)+aR.y*13.))*(.003+uChaos*.1);
  // snow (wonder.js, Dec 24–26): the loose dust drifts down and wraps, each flake at its own pace
  if(uSnow>0.){vec2 sn=vec2(p.x+sin(uTime*.6+aR.y*30.)*.03,mod(p.y-uTime*(.05+aR.z*.09)+1.15,2.3)-1.15);p=mix(p,sn,uSnow);}
  vec2 dm=p-uMouse; float md=length(dm); p+=dm/(md+.0001)*smoothstep(.22,0.,md)*.07;
  p+=uOff;
  gl_Position=vec4(p.x/uAspect,p.y,0.,1.);
  float b=mix(aA.z,aB.z,t);
  gl_PointSize=uSize*(.8+aR.w*.3)*(.35+.85*b)*uDpr;
  vA=uAlpha*(.3+.9*b)*(.8+.2*sin(uTime*2.+aR.y*30.));
  vC=aR.z;
}`;
const P_F = `
precision mediump float; varying float vA; varying float vC;
void main(){vec2 c=gl_PointCoord-.5;float d=length(c);float a=smoothstep(.5,.24,d)*vA;
  vec3 col=mix(vec3(.66,.98,.92),vec3(.82,1.,.3),vC*vC*vC);gl_FragColor=vec4(col*a,a);}`;

// res = canvas pixels per CSS pixel, capped by the screen's own devicePixelRatio, so the void is
// drawn at (or near) the phone's real pixel density instead of being stretched up from a thumbnail.
// lean: sky only (no swarm), .75 canvas pixels per CSS pixel (the stars are soft points, so this
// reads sharp while costing ~half the fragments of 1:1), 30 fps.
// sky = resolution of the sky shader alone (CSS px), when lower than res: the nebula and stars are
// soft, so they are shaded small and stretched, while the particles are drawn at full density.
// tier 3 carries 12,000 particles since v4: enough for the swarm to print the hero's own type at arrival (js/arrival.js)
const PER_TIER = { 1: { n: 0, res: .75, size: 2.2, cap: 33, rest: 84 }, 2: { n: 5200, res: 2, sky: 1, size: 2.1, cap: 0 }, 3: { n: 12000, res: 2, sky: 1.5, size: 2, cap: 0 } };
const pxRes = r => Math.max(.5, Math.min(window.devicePixelRatio || 1, r));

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
  let blit = null;
  try { sky = prog(QUAD_V, SKY_F); if (swarmOn) swarm = prog(P_V, P_F); if (cfg.sky) blit = prog(QUAD_V, BLIT_F); } catch (e) { console.warn('void: shader failed', e); return noop; }
  // offscreen sky target (only when the sky is shaded below canvas resolution)
  let fbo = null, ftex = null, fw = 0, fh = 0;
  const blu = blit ? { R: gl.getUniformLocation(blit, 'R'), tex: gl.getUniformLocation(blit, 'tex'), p: gl.getAttribLocation(blit, 'p') } : null;
  function skyTarget(cw, chh) {
    const ss = cfg.sky ? Math.min(scale, Math.max(.5, Math.min(window.devicePixelRatio || 1, cfg.sky))) : scale;
    if (!blit || ss >= scale) { if (fbo) { gl.deleteFramebuffer(fbo); gl.deleteTexture(ftex); fbo = ftex = null; } return; }
    const nw = Math.max(1, Math.round(cw * ss)), nh = Math.max(1, Math.round(chh * ss));
    if (fbo && nw === fw && nh === fh) return;
    fw = nw; fh = nh;
    if (!ftex) ftex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, ftex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, fw, fh, 0, gl.RGB, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (!fbo) fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ftex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.deleteFramebuffer(fbo); gl.deleteTexture(ftex); fbo = ftex = null; blit = null; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // sky geometry
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const SU = n => gl.getUniformLocation(sky, n);
  const sk = { R: SU('R'), T: SU('T'), M: SU('M'), S: SU('S'), Q: SU('Q'), SEED: SU('SEED'), G: SU('G'), IN: SU('IN'), V: SU('V'), W: SU('W'), SUN: SU('SUN'), p: gl.getAttribLocation(sky, 'p') };
  gl.useProgram(sky); gl.uniform1f(sk.SEED, (store.get('specimen', 1) % 997) / 997);
  // the season on Uranus for today's date: changes over years, so it is set once
  const ur = uranusNow(), sb = ur.subSolar * Math.PI / 180;
  gl.uniform2f(sk.SUN, Math.sin(sb), Math.cos(sb));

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
  const pu = { snow: PU('uSnow'), mix: PU('uMix'), time: PU('uTime'), chaos: PU('uChaos'), alpha: PU('uAlpha'), size: PU('uSize'), aspect: PU('uAspect'), spread: PU('uSpread'), dpr: PU('uDpr'), mouse: PU('uMouse'), off: PU('uOff'),
    aA: AL('aA'), aB: AL('aB'), aR: AL('aR') };

  // live parameters (GSAP tweens these objects directly)
  const P = { mix: 1, chaos: 0, alpha: 0, spread: 1, offX: 0, offY: 0, size: cfg.size, snow: 0 };
  const S = { intro: 1, glitch: 0, vel: 0, scroll: 0, warp: 0 };
  // tether: a shape can ride the page (a chapter word sits in the gap above its chapter and scrolls with it).
  // The offset at morph time is baked into the target; P.offY then carries only the change since then.
  let tether = null, tetherBase = 0;
  let scale = pxRes(cfg.res), w = 1, h = 1, aspect = 1, mx = 0, my = 0, tmx = 0, tmy = 0, raf = 0, last = 0, running = true;
  const t0 = performance.now();

  let cssH = innerHeight;
  const resize = (force) => {
    // size from the canvas's own CSS box (100% x 100lvh), so a mobile toolbar sliding in or out
    // neither stretches the picture nor re-allocates the canvas
    const r = canvas.getBoundingClientRect(); const cw = r.width || innerWidth; cssH = r.height || innerHeight;
    const nw = Math.max(1, Math.round(cw * scale)), nh = Math.max(1, Math.round(cssH * scale));
    if (force !== true && nw === canvas.width && nh === canvas.height) return;
    w = nw; h = nh;
    canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); aspect = w / h;
    skyTarget(cw, cssH);
    for (const k in cache) delete cache[k]; // shapes are in aspect space; rebuild lazily
    if (curName) { const s = shape(curName); if (s) { B.set(s); A.set(s); P.mix = 1; P.offX = P.offY = 0; tetherBase = tether ? tether() : 0; if (tetherBase) for (let i = 0; i < N; i++) { A[i * 3 + 1] += tetherBase; B[i * 3 + 1] += tetherBase; } upload(); } }
  };
  let vh = innerHeight; // scroll is read once per drawn frame (no scroll listener of our own)
  addEventListener('resize', () => { vh = innerHeight; }, { passive: true });
  // the swarm parts around a mouse, or a finger while it is down; nothing pushes it otherwise
  // (a resting pointer at the centre would bite a hole out of every word)
  let push = false;
  addEventListener('pointermove', e => { tmx = (e.clientX / innerWidth - .5) * 2; tmy = -(e.clientY / innerHeight - .5) * 2; push = e.pointerType === 'mouse' || e.buttons > 0; }, { passive: true });
  addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') push = false; }, { passive: true });
  addEventListener('pointercancel', () => { push = false; }, { passive: true });
  document.addEventListener('pointerleave', () => { push = false; }, { passive: true });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 200); }, { passive: true });

  // ---------- shapes ----------
  const cache = {}; let curName = null; const images = {};
  const off = document.createElement('canvas'); const octx = off.getContext('2d', { willReadFrequently: true });
  // Halftone sampling: the source is read on a hexagonal grid whose pitch is set in CSS pixels on
  // screen (never closer than MIN_SP), so every particle lands on its own clean spot and the image
  // reads like a printed halftone instead of a random cloud. Particles the shape does not need
  // drift as faint dust.
  const MIN_SP = 2.7;
  const CROPS = { alien: [.24, 0, .76, .94] };
  function sampleCanvas(cw, ch, widthWorld, cx, cy, brightFn) {
    const img = octx.getImageData(0, 0, cw, ch).data;
    const sc = widthWorld / cw;                      // world units per source pixel
    const pxPerWorld = cssH / 2;              // CSS pixels per world unit (x and y alike)
    const at = (x, y) => { const i = ((y | 0) * cw + (x | 0)) * 4; return brightFn(img[i], img[i + 1], img[i + 2], img[i + 3], x | 0, y | 0); };
    // lit area, from a coarse pass
    let lit = 0, tot = 0; const probe = Math.max(1, Math.floor(Math.min(cw, ch) / 90));
    for (let y = 0; y < ch; y += probe) for (let x = 0; x < cw; x += probe) { tot++; if (at(x, y) > 0) lit++; }
    if (!lit) return null;
    const litPx = (lit / tot) * cw * ch * (sc * pxPerWorld) ** 2;
    let sp = Math.max(MIN_SP, Math.sqrt(litPx / (N * .866)));  // screen pitch in CSS px
    let pts;
    for (let pass = 0; pass < 4; pass++) {
      pts = [];
      const st = sp / (sc * pxPerWorld), rowH = st * .866;  // source-pixel step, hex rows
      for (let r = 0, y = rowH / 2; y < ch; r++, y += rowH) for (let x = (r & 1 ? st : st / 2); x < cw; x += st) {
        const b = at(x, y); if (b > 0) pts.push(x, y, b);
      }
      if (pts.length / 3 <= N) break;
      sp *= Math.sqrt(pts.length / 3 / N) * 1.01;
    }
    const k = pts.length / 3; if (!k) return null;
    const out = new Float32Array(N * 3); out.pitch = sp;
    // spread the shape over particle indices at random, so a morph flies as a flock
    const order = new Uint32Array(N); for (let i = 0; i < N; i++) order[i] = i;
    for (let i = N - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; const t = order[i]; order[i] = order[j]; order[j] = t; }
    for (let n = 0; n < N; n++) {
      const i = order[n];
      if (n < k) {
        out[i * 3] = cx + (pts[n * 3] - cw / 2) * sc;
        out[i * 3 + 1] = cy - (pts[n * 3 + 1] - ch / 2) * sc;
        out[i * 3 + 2] = pts[n * 3 + 2];
      } else {
        out[i * 3] = (Math.random() * 2 - 1) * aspect * 1.05; out[i * 3 + 1] = Math.random() * 2.2 - 1.1; out[i * 3 + 2] = .05 + Math.random() * .1;
      }
    }
    return out;
  }
  // opts.h: glyph height in world units; opts.maxW: max width in world units. Centred on (0,0) unless x/y given.
  function textShape(txt, opts = {}) {
    const narrow = aspect < 1;
    const fs = 220; octx.font = `800 ${fs}px Unbounded, system-ui, sans-serif`;
    const tw = Math.ceil(octx.measureText(txt).width) + 24;
    off.width = tw; off.height = Math.round(fs * 1.2);
    octx.clearRect(0, 0, off.width, off.height);
    octx.font = `800 ${fs}px Unbounded, system-ui, sans-serif`; octx.textBaseline = 'middle'; octx.textAlign = 'center';
    octx.fillStyle = '#fff'; octx.fillText(txt, tw / 2, off.height / 2);
    const maxW = opts.maxW || (narrow ? .86 : .62) * 2 * aspect;
    const hW = opts.h ? opts.h * tw / off.height : (opts.maxH || .5) * 2 * tw / off.height;
    // soft edge pixels give the glyph a crisp, slightly brighter rim
    return sampleCanvas(off.width, off.height, Math.min(maxW, hW), opts.x || 0, opts.y ?? (opts.h ? 0 : narrow ? .06 : 0), (r, g, b, a) => a > 110 ? .62 + (a < 250 ? .38 : Math.random() * .25) : 0);
  }
  function imageShape(name, opts = {}) {
    const im = images[name]; if (!im || !im.complete || !im.naturalWidth) return null;
    // crop (fractions of the source) frames the head: the avatar's head sits right of centre
    const cr = CROPS[name] || [0, 0, 1, 1];
    const sx = cr[0] * im.naturalWidth, sy = cr[1] * im.naturalHeight, sw = cr[2] * im.naturalWidth, sh = cr[3] * im.naturalHeight;
    const cw = Math.round(Math.min(320, sw * 1.25)), ch = Math.round(cw * sh / sw);
    off.width = cw; off.height = ch; octx.clearRect(0, 0, cw, ch); octx.drawImage(im, sx, sy, sw, sh, 0, 0, cw, ch);
    const narrow = aspect < 1;
    let hWorld = opts.h || (narrow ? .95 : 1.25);
    hWorld = Math.min(hWorld, (opts.maxW || 1.8 * aspect) * ch / cw);
    // the face as a halftone: skin by its light, the sticker rim and eye glints bright, the huge
    // black eyes and the dark shirt left empty so the silhouette reads at a glance
    return sampleCanvas(cw, ch, hWorld * cw / ch, opts.x || 0, opts.y ?? (opts.h ? 0 : narrow ? .12 : .02), (r, g, b, a) => {
      if (a < 140) return 0; const l = (r + g + b) / 765;
      if (l < .14) return 0;
      if (l > .8) return 1;                           // white rim and glints
      const k = Math.min(1, Math.max(0, (l - .14) / .45)); // skin: dot size follows the light
      return g > r ? .2 + .8 * k * k * (3 - 2 * k) : .14 + .5 * k;
    });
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
    else {
      const [body, size] = name.split('@'); const o = {};
      if (size) { const [h, mw] = size.split(',').map(Number); o.h = h; o.maxW = mw; }
      if (body.startsWith('img:')) s = imageShape(body.slice(4), o);
      else if (body.startsWith('txt:')) s = textShape(body.slice(4), o);
    }
    if (s) cache[name] = s;
    return s;
  }
  // v4: any drawing in screen space (CSS px, the viewport's own coordinates) becomes a shape, sampled at
  // k canvas pixels per CSS pixel. arrival.js draws the hero's real type here, at the real positions.
  function paint(name, draw, k = 1) {
    const r = canvas.getBoundingClientRect(), cw = r.width || innerWidth, ch = r.height || innerHeight;
    off.width = Math.max(1, Math.round(cw * k)); off.height = Math.max(1, Math.round(ch * k));
    octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, off.width, off.height);
    octx.save(); octx.scale(k, k); draw(octx, cw, ch); octx.restore();
    const s = sampleCanvas(off.width, off.height, 2 * aspect, 0, 0, (rr, g, b, a) => a > 80 ? .5 + .5 * a / 255 : 0);
    if (s) cache[name] = s;
    return !!s;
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
      A[i * 3] += P.offX; A[i * 3 + 1] += P.offY;
    }
    P.offX = 0; P.offY = 0;
  }
  let mixTween = null;
  // halftone shapes size their dots to their own grid pitch (CSS px), so a face or word reads as
  // solid print; loose shapes (dust, ring) keep the tier's default size
  const sizeFor = s => s.pitch ? Math.max(1.8, Math.min(7, s.pitch * 1.15)) : cfg.size;
  function morph(name, o = {}) {
    if (!swarmOn) return true; // lean: the sky performs alone
    const t0 = performance.now();
    const s = shape(name); if (!s) return false;
    if (name === curName && !o.force) { if (o.tether) { tether = o.tether; } return true; }
    freeze(); B.set(s); curName = name;
    tether = o.tether || null; tetherBase = tether ? tether() : 0;
    if (tetherBase) for (let i = 0; i < N; i++) B[i * 3 + 1] += tetherBase;
    upload();
    P.mix = 0; mixTween?.kill?.();
    const g = window.gsap;
    const dur = state.tier <= 1 ? (o.dur || 1.6) * .8 : (o.dur || 1.6);
    const size = sizeFor(s);
    if (g) {
      mixTween = g.to(P, { mix: 1, duration: dur, ease: 'none', overwrite: true });
      g.to(P, { size, duration: dur * .7, ease: 'power2.inOut', overwrite: 'auto' });
      if (o.spread != null) g.to(P, { spread: o.spread, duration: dur * .5, yoyo: false });
      if (o.alpha != null) g.to(P, { alpha: o.alpha, duration: dur * .6, ease: 'power2.out' });
      if (o.chaos != null) g.to(P, { chaos: o.chaos, duration: dur, ease: 'power2.out' });
    } else { P.mix = 1; P.size = size; if (o.alpha != null) P.alpha = o.alpha; }
    kick();
    performance.measure?.('morph:' + name, { start: t0, end: performance.now() });
    return true;
  }

  // ---------- loop ----------
  const frame = now => {
    raf = 0;
    if (!running || document.hidden) return;
    // lean: 30 fps while the page moves (scroll, intro, glitch); a slow ~12 fps twinkle at rest
    const moving = !cfg.rest || now - scrollState.at < 400 || S.intro < 1 || S.glitch > .01 || S.warp > .01 || Math.abs(tmx - mx) + Math.abs(tmy - my) > .02;
    const cap = moving ? cfg.cap : cfg.rest;
    if (cap && now - last < cap) { raf = requestAnimationFrame(frame); return; }
    last = now;
    const t = (now - t0) / 1000;
    mx += (tmx - mx) * .05; my += (tmy - my) * .05;
    S.glitch *= .93; S.warp = S.warp > .002 ? S.warp * .94 : 0;
    // sky
    gl.disable(gl.BLEND);
    gl.useProgram(sky);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(sk.p); gl.vertexAttribPointer(sk.p, 2, gl.FLOAT, false, 0, 0);
    if (fbo) { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, fw, fh); }
    gl.uniform2f(sk.R, fbo ? fw : w, fbo ? fh : h); gl.uniform1f(sk.T, t); gl.uniform2f(sk.M, mx, my); S.scroll = Math.min(2, window.scrollY / vh); gl.uniform1f(sk.S, S.scroll);
    gl.uniform1f(sk.Q, state.tier >= 2 ? 1 : 0); gl.uniform1f(sk.G, S.glitch > .01 ? S.glitch : 0); gl.uniform1f(sk.IN, S.intro); gl.uniform1f(sk.W, S.warp); S.vel *= .92; gl.uniform1f(sk.V, state.tier >= 2 ? Math.min(S.vel, .8) : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(sk.p);
    if (fbo) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
      gl.useProgram(blit); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ftex); gl.uniform1i(blu.tex, 0); gl.uniform2f(blu.R, w, h);
      gl.enableVertexAttribArray(blu.p); gl.vertexAttribPointer(blu.p, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disableVertexAttribArray(blu.p);
    }
    // swarm
    if (tether) P.offY = tether() - tetherBase;
    if (swarmOn && P.alpha > .003) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(swarm);
      gl.bindBuffer(gl.ARRAY_BUFFER, bA); gl.enableVertexAttribArray(pu.aA); gl.vertexAttribPointer(pu.aA, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bB); gl.enableVertexAttribArray(pu.aB); gl.vertexAttribPointer(pu.aB, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bR); gl.enableVertexAttribArray(pu.aR); gl.vertexAttribPointer(pu.aR, 4, gl.FLOAT, false, 0, 0);
      gl.uniform1f(pu.snow, P.snow); gl.uniform1f(pu.mix, P.mix); gl.uniform1f(pu.time, t); gl.uniform1f(pu.chaos, P.chaos); gl.uniform1f(pu.alpha, P.alpha);
      gl.uniform1f(pu.size, P.size); gl.uniform1f(pu.aspect, aspect); gl.uniform1f(pu.spread, P.spread); gl.uniform1f(pu.dpr, scale);
      gl.uniform2f(pu.mouse, push ? mx * aspect : 99, push ? my : 99); gl.uniform2f(pu.off, P.offX, P.offY);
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
    const ns = Math.min(scale, pxRes(nc.res)); const changed = ns !== scale; scale = ns; drawN = Math.min(drawN, nc.n); if (changed) resize(true);
  });
  function gsapKill() { window.gsap?.killTweensOf(P); P.alpha = 0; }
  on('soften', () => { const ns = Math.min(scale, pxRes(1.25)); if (ns !== scale) { scale = ns; resize(true); } });
  // already lean and still slow: shed frame rate, not resolution (re-allocating the canvas is a long task)
  on('starve', () => { if (swarmOn) drawN = Math.max(600, drawN * .7 | 0); cfg.cap = 50; cfg.rest = 125; });

  resize(true);
  root.classList.add('void-on');
  kick();

  return {
    ok: true, P, S, morph, shape, loadImage, kick, paint, get swarm() { return swarmOn; },
    // CSS px -> world units (y up, centre 0); the canvas is fixed at the top of the viewport
    worldY(vy) { return 1 - 2 * vy / cssH; }, worldLen(px) { return 2 * px / cssH; }, get aspect() { return aspect; },
    glitch(v = 1) { S.glitch = v; },
    // a phone tilt aims the sky the way a mouse does, with more reach; a shake scatters the stars
    aim(x, y) { tmx = Math.max(-2.5, Math.min(2.5, x)); tmy = Math.max(-2.5, Math.min(2.5, y)); kick(); },
    scatter(v = 1) { S.warp = Math.min(1.2, S.warp + v); S.glitch = Math.max(S.glitch, v * .25); kick(); },
    get current() { return curName; },
    place(name, o = {}) { if (!swarmOn) return; const s = shape(name); if (s) { A.set(s); B.set(s); curName = name; P.mix = 1; P.size = sizeFor(s); P.offX = P.offY = 0; tether = o.tether || null; tetherBase = tether ? tether() : 0; if (tetherBase) for (let i = 0; i < N; i++) { A[i * 3 + 1] += tetherBase; B[i * 3 + 1] += tetherBase; } upload(); } },
  };
}
