// The sky: stars, a faint nebula and Uranus rolling on its side (98° axial tilt), in one small fragment shader.
// Rendered at a fraction of screen resolution and upscaled; paused when hidden; replaced by CSS when unsuitable.
import { state, on, root, store } from './core.js';

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FRAG = `
precision mediump float;
uniform vec2 R; uniform float T; uniform vec2 M; uniform float S; uniform float Q; uniform float SEED; uniform float G;
float h(vec2 p){p=fract(p*vec2(123.34,456.21)+SEED);p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float stars(vec2 uv,float sc,float th){vec2 g=uv*sc;vec2 id=floor(g);vec2 f=fract(g)-.5;float r=h(id);if(r<th)return 0.;
  vec2 o=vec2(h(id+1.7),h(id+3.1))-.5;float d=length(f-o*.7);float tw=.6+.4*sin(T*(1.+r*3.)+r*40.);return smoothstep(.09,0.,d)*tw*(r-th)/(1.-th)*3.;}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;
  vec2 par=M*.02;
  vec3 col=vec3(.012,.016,.03);
  // nebula
  if(Q>.5){float nb=n(uv*1.6+vec2(T*.01,S*.2)+par)*.6+n(uv*3.5-vec2(0.,S*.35))*.4;
    col+=vec3(.05,.12,.14)*smoothstep(.45,1.,nb)+vec3(.08,.03,.10)*smoothstep(.55,1.,n(uv*2.2+9.))*.8;}
  // stars, three depths
  col+=vec3(.75,.85,1.)*stars(uv+par*.5+vec2(0.,S*.05),60.,.93);
  col+=vec3(1.)*stars(uv+par+vec2(0.,S*.12),28.,.95);
  col+=vec3(.8,1.,.95)*stars(uv+par*2.+vec2(0.,S*.25),12.,.975)*1.2;
  // Uranus
  float asp=R.x/R.y;
  vec2 c=asp>1.1?vec2(asp*.5-.36,.12):vec2(.12,.30);
  c.y+=S*.35; c+=M*.01;
  float rad=asp>1.1?.24:.2;
  vec2 q=(uv-c)/rad;
  float rr=dot(q,q);
  vec3 ax=normalize(vec3(.96,.1+M.y*.05,.26+M.x*.05)); // axis lies almost in the screen plane: the planet rolls
  vec3 L=normalize(vec3(-.55,.45,.7));
  vec3 pc=vec3(0.); float pa=0.;
  if(rr<1.){
    vec3 nrm=vec3(q,sqrt(1.-rr));
    float lat=dot(nrm,ax);
    float band=.5+.5*sin(lat*9.+n(vec2(lat*6.,T*.05))*1.5);
    vec3 base=mix(vec3(.50,.84,.82),vec3(.68,.93,.90),band*.35);
    base=mix(base,vec3(.85,.98,.95),smoothstep(.75,1.,abs(lat))*.6); // bright polar haze
    float dif=max(dot(nrm,L),0.);
    float rim=pow(1.-nrm.z,3.);
    pc=base*(.12+.95*dif)+vec3(.35,.7,.75)*rim*.6;
    pa=smoothstep(1.,.98,rr);
  }
  // rings in the equatorial plane (perpendicular to the axis)
  float rz=-(q.x*ax.x+q.y*ax.y)/ax.z;
  float rd=length(vec3(q,rz));
  float ring=0.;
  ring+=smoothstep(.05,0.,abs(rd-1.62))*.45; ring+=smoothstep(.04,0.,abs(rd-1.72))*.3;
  ring+=smoothstep(.07,.0,abs(rd-1.95))*.6;
  float front=rr<1.?step(sqrt(max(1.-rr,0.)),rz):1.;
  vec3 rc=vec3(.75,.95,.92)*ring*.55;
  col=mix(col,col*.25,smoothstep(1.4,1.,sqrt(rr))*.0);
  col+=vec3(.25,.55,.6)*.25*exp(-max(sqrt(rr)-1.,0.)*6.)*(1.-pa); // atmosphere glow
  col=mix(col,pc,pa);
  col+=rc*mix(1.,front,step(rr,1.));
  // glitch (rm -rf)
  if(G>0.){float gl=step(.5,h(vec2(floor(uv.y*40.),floor(T*20.))));col=mix(col,col.gbr*1.4,gl*G);}
  // vignette
  col*=1.-.35*dot(uv*.8,uv*.8);
  gl_FragColor=vec4(col,1.);
}`;

export function initSky() {
  const canvas = document.getElementById('sky');
  const seed = (store.get('specimen', 1) % 997) / 997;
  let gl = null;
  const allowed = () => !state.reducedMotion && !state.lowPower && !state.saveData;
  if (!canvas || !allowed()) { root.classList.remove('sky-on'); setupLater(); return api(); }
  try { gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false }); } catch { gl = null; }
  if (!gl) return api();

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
  } catch (e) { console.warn('sky: shader failed, using CSS sky', e); return api(); }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(prog, n);
  const uR = U('R'), uT = U('T'), uM = U('M'), uS = U('S'), uQ = U('Q'), uSeed = U('SEED'), uG = U('G');
  gl.uniform1f(uSeed, seed);

  let scale = state.lowEnd ? 0.42 : 0.66, w = 0, h = 0, mx = 0, my = 0, tmx = 0, tmy = 0, glitch = 0, raf = 0, last = 0, t0 = performance.now(), slowFrames = 0;
  const resize = () => {
    w = Math.max(1, Math.round(innerWidth * scale)); h = Math.max(1, Math.round(innerHeight * scale));
    canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h);
  };
  resize();
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 150); }, { passive: true });
  addEventListener('pointermove', e => { tmx = (e.clientX / innerWidth - .5) * 2; tmy = -(e.clientY / innerHeight - .5) * 2; }, { passive: true });
  addEventListener('deviceorientation', e => { if (e.gamma == null) return; tmx = Math.max(-1, Math.min(1, e.gamma / 30)); tmy = Math.max(-1, Math.min(1, (e.beta - 45) / 30)); }, { passive: true });

  const frame = (now) => {
    raf = 0;
    if (document.hidden || !running) return;
    const cap = (state.lowEnd) ? 33 : 15;
    if (now - last < cap) { raf = requestAnimationFrame(frame); return; }
    // adaptive quality: if frames are slow, drop resolution once
    if (last && now - last > 70) { if (++slowFrames > 20 && scale > 0.34) { scale = 0.34; resize(); slowFrames = 0; } } else slowFrames = Math.max(0, slowFrames - 1);
    last = now;
    mx += (tmx - mx) * .05; my += (tmy - my) * .05; glitch *= .94;
    const sc = Math.min(1.5, scrollY / Math.max(1, innerHeight));
    gl.uniform2f(uR, w, h); gl.uniform1f(uT, (now - t0) / 1000); gl.uniform2f(uM, mx, my); gl.uniform1f(uS, sc);
    gl.uniform1f(uQ, state.lowEnd ? 0 : 1); gl.uniform1f(uG, glitch > .01 ? glitch : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    raf = requestAnimationFrame(frame);
  };
  let running = true;
  const start = () => { if (!raf && running && allowed()) { raf = requestAnimationFrame(frame); } };
  const stop = () => { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; root.classList.remove('sky-on'); };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  on('power', ({ on: lp }) => { if (lp) stop(); else { running = true; root.classList.add('sky-on'); start(); } });
  on('motion', () => { if (state.reducedMotion) stop(); });
  root.classList.add('sky-on');
  start();
  return api({ glitch(v = 1) { glitch = v; }, get scale() { return scale; } });

  function setupLater() {
    // If the sky was skipped because of low power, re-try when low power turns off.
    on('power', ({ on: lp }) => { if (!lp && !state.reducedMotion && !state.saveData && !window.__skyRetried) { window.__skyRetried = true; initSky(); } });
  }
  function api(extra = {}) { return Object.assign({ glitch() {}, scale: 0 }, extra); }
}
