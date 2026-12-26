// Skyrush's fairness rule, as a working miniature (free-to-play; no stakes, no balance, nothing to win).
// Exactly the scheme in Skyrush's fair.js:
//   commit  = SHA-256(server seed)            shown before the round
//   combined = SHA-512(server seed + client seed 1 + 2 + 3)
//   h = first 13 hex chars of combined (52 bits); crash = max(1.00, floor(97 · 2^52 / (2^52 − h)) / 100)
// so P(reaching x) = 0.97 / x. The flight follows its curve, multiplier(t) = e^(0.06 t), with the clock
// sped up so a long round still fits a reading pause (the speed is printed). After the crash the seed
// is revealed and both checks run in the browser; flipping one byte of the seed breaks both.
import { el, state, emit, vibrate } from '../core.js';

const K = 0.06, E52 = 2n ** 52n;
const enc = new TextEncoder();
const hex = buf => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
const sha = async (alg, s) => hex(await crypto.subtle.digest(alg, enc.encode(s)));
const randomHex = n => hex(crypto.getRandomValues(new Uint8Array(n)).buffer);
const randomSeed = (n = 20) => { const c = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; return Array.from(crypto.getRandomValues(new Uint8Array(n)), x => c[x % c.length]).join(''); };
function crashFromHash(h512) {
  const h = BigInt('0x' + h512.slice(0, 13));
  const m = Math.max(1, Number((97n * E52) / (E52 - h)) / 100);
  return { h: h512.slice(0, 13), dec: h.toString(), m };
}
const fmt = m => m.toFixed(2) + '×';
const short = s => s.length > 28 ? s.slice(0, 16) + '…' + s.slice(-8) : s;

export default function skyrush(node) {
  const anim = state.tier > 0 && !state.reducedMotion, lean = state.tier <= 1;
  if (!window.crypto?.subtle) { node.append(el('p', { class: 'ch-status', text: 'This browser hides WebCrypto on insecure pages, so the round cannot be sealed here.' })); return; }
  const cv = el('canvas', { class: 'sk-cv', role: 'img', 'aria-label': 'The flight: the multiplier climbs until the plane flies away' });
  const big = el('b', { class: 'sk-mult', text: '1.00×' });
  const sub = el('span', { class: 'sk-sub', text: 'waiting for a round' });
  const stage = el('div', { class: 'sk-stage' }, cv, el('div', { class: 'sk-over', 'aria-hidden': 'true' }, sub, big));
  const newR = el('button', { class: 'tbtn hot', type: 'button', text: 'New round' });
  const fly = el('button', { class: 'tbtn', type: 'button', text: 'Take off', disabled: true });
  const verify = el('button', { class: 'tbtn', type: 'button', text: 'Verify', disabled: true });
  const tamper = el('button', { class: 'tbtn', type: 'button', text: 'Flip one byte of the seed', disabled: true });
  const mine = el('input', { type: 'text', class: 'sk-seed', maxlength: '64', spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Your client seed', value: randomSeed() });
  const dl = el('dl', { class: 'sk-ledger' });
  const row = k => { const dd = el('dd', { text: '—' }); dl.append(el('div', {}, el('dt', { text: k }), dd)); return dd; };
  const Rc = row('1 · Commit, shown before takeoff'), Rs = row('2 · Client seeds'), Rr = row('3 · Server seed, revealed after'),
    Rx = row('4 · SHA-512(seed + client seeds)'), Rh = row('5 · First 13 hex → h'), Rm = row('6 · Crash point'), Rv = row('Verdict');
  const status = el('p', { class: 'ch-status', role: 'status', 'aria-live': 'polite' });
  node.append(el('div', { class: 'bench-ui' }, newR, fly, verify, tamper), stage,
    el('label', { class: 'sk-mine' }, el('span', { text: 'Your client seed' }), mine), dl, status);

  let R = null, raf = 0, ctx, cw = 0, ch = 0, path = [];
  function size() {
    const r = stage.getBoundingClientRect(); if (!r.width) return;
    const dpr = Math.min(devicePixelRatio || 1, lean ? 1.25 : 2);
    cw = Math.round(r.width); ch = Math.round(r.height);
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  // world: seconds of real flight on x, multiplier on y, both rescaled as the round grows
  function draw(tReal, m, crashed) {
    if (!ctx) size(); if (!ctx) return;
    ctx.fillStyle = '#0e0e12'; ctx.fillRect(0, 0, cw, ch);
    const tMax = Math.max(3, tReal * 1.18), mMax = Math.max(1.6, m * 1.25); // the camera keeps the plane near the right
    const X = t => 18 + (cw - 36) * t / tMax, Y = v => ch - 18 - (ch - 36) * (v - 1) / (mMax - 1);
    ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) { const y = ch * i / 6; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(X(0), Y(1));
    const n = 48; for (let i = 1; i <= n; i++) { const t = tReal * i / n; ctx.lineTo(X(t), Y(Math.exp(K * t))); }
    const px = X(tReal), py = Y(m);
    ctx.lineTo(px, ch - 18); ctx.lineTo(X(0), ch - 18); ctx.closePath();
    ctx.fillStyle = crashed ? 'rgba(90,90,100,.35)' : 'rgba(160,4,32,.5)'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(X(0), Y(1)); for (let i = 1; i <= n; i++) { const t = tReal * i / n; ctx.lineTo(X(t), Y(Math.exp(K * t))); }
    ctx.strokeStyle = crashed ? '#7a7d86' : '#ff0a43'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
    if (!crashed) {
      // the plane: a small red silhouette riding the tip of the curve
      const t0 = Math.max(0, tReal - .5);
      ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(Y(Math.exp(K * tReal)) - Y(Math.exp(K * t0)), X(tReal) - X(t0)));
      ctx.fillStyle = '#e50539';
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-10, -4); ctx.lineTo(-14, -10); ctx.lineTo(-16, -3); ctx.lineTo(-16, 3); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(-6, 11); ctx.lineTo(-9, 11); ctx.lineTo(-5, 0); ctx.fill();
      ctx.restore();
    }
  }
  const setBig = (m, crashed) => { big.textContent = fmt(m); big.classList.toggle('crashed', !!crashed); };

  async function newRound() {
    cancelAnimationFrame(raf); raf = 0;
    const serverSeed = randomHex(32);
    R = { serverSeed, commit: await sha('SHA-256', serverSeed), others: [randomSeed(), randomSeed()], shown: serverSeed };
    Rc.textContent = R.commit; Rs.textContent = '—'; Rr.textContent = 'sealed until the crash'; Rx.textContent = Rh.textContent = Rm.textContent = Rv.textContent = '—';
    Rv.className = ''; fly.disabled = false; verify.disabled = tamper.disabled = true; mine.disabled = false;
    sub.textContent = 'commit published · waiting for takeoff'; setBig(1); draw(0, 1, false);
    status.textContent = 'The server seed is chosen and locked: its SHA-256 is above. Change your client seed if you like, then take off.';
  }
  async function takeOff() {
    if (!R) return;
    fly.disabled = true; mine.disabled = true; newR.disabled = true;
    R.client = [mine.value.trim() || randomSeed(), ...R.others];
    R.combined = await sha('SHA-512', R.serverSeed + R.client.join(''));
    Object.assign(R, crashFromHash(R.combined));
    Rs.textContent = R.client.map((s, i) => `${i + 1}. ${s}${i ? '' : ' (yours)'}`).join('\n');
    const tCrash = Math.log(R.m) / K; // real seconds Skyrush would fly
    const speed = Math.max(4, Math.ceil(tCrash / 7)); // a long round still lands within ~7 s here
    sub.textContent = `flying · clock ×${speed}`;
    emit('sfx', { k: 'takeoff' }); emit('act', { k: 'skyrush', m: R.m });
    if (!anim) { finish(tCrash); return; }
    const t0 = performance.now(); let last = 0;
    const tick = now => {
      raf = 0;
      if (lean && last && now - last < 33) { raf = requestAnimationFrame(tick); return; }
      last = now;
      const t = Math.min(tCrash, (now - t0) / 1000 * speed);
      const m = Math.floor(Math.exp(K * t) * 100) / 100;
      setBig(Math.min(m, R.m)); draw(t, Math.exp(K * t), false);
      if (t >= tCrash) { finish(tCrash); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  function finish(tCrash) {
    setBig(R.m, true); draw(tCrash, R.m, true); sub.textContent = 'FLEW AWAY';
    emit('sfx', { k: 'crash' }); vibrate(30);
    Rr.textContent = R.shown = R.serverSeed; Rx.textContent = short(R.combined);
    Rh.textContent = `${R.h} → ${R.dec}`; Rm.textContent = `floor(97 × 2^52 ÷ (2^52 − h)) ÷ 100 = ${fmt(R.m)}`;
    verify.disabled = tamper.disabled = false; newR.disabled = false;
    status.textContent = `Flew away at ${fmt(R.m)} after ${tCrash.toFixed(1)} s of Skyrush time. The seed is revealed: verify it.`;
  }
  async function check() {
    if (!R) return;
    const c1 = (await sha('SHA-256', R.shown)) === R.commit;
    const comb = await sha('SHA-512', R.shown + R.client.join(''));
    const m2 = crashFromHash(comb).m, c2 = m2 === R.m;
    const ok = c1 && c2;
    Rv.className = ok ? 'ok' : 'bad';
    Rv.innerHTML = ok ? `<b class="ok">VERIFIED</b> · the seed matches its commit, and recomputes to ${fmt(m2)}`
      : `<b class="bad">FAILED</b> · commit ${c1 ? 'matches' : 'does not match'} · recomputed crash ${fmt(m2)} ${c2 ? '=' : '≠'} ${fmt(R.m)}`;
    status.textContent = ok ? 'Both checks pass: the result was fixed before takeoff and nobody changed it.' : 'One byte changed, and the proof breaks: the seed no longer hashes to the commit shown before the round.';
    emit('sfx', { k: ok ? 'ok' : 'crack' });
    if (!ok) vibrate([20, 30, 40]);
  }
  verify.addEventListener('click', check);
  tamper.addEventListener('click', () => {
    if (!R) return;
    // flip the low bit of one byte (two hex digits) of the revealed seed
    const i = (crypto.getRandomValues(new Uint8Array(1))[0] % 32) * 2;
    const b = parseInt(R.serverSeed.slice(i, i + 2), 16) ^ 1;
    R.shown = R.serverSeed.slice(0, i) + b.toString(16).padStart(2, '0') + R.serverSeed.slice(i + 2);
    Rr.innerHTML = `${R.shown.slice(0, i)}<mark>${R.shown.slice(i, i + 2)}</mark>${R.shown.slice(i + 2)}`;
    check();
  });
  newR.addEventListener('click', newRound);
  fly.addEventListener('click', takeOff);
  let rt = 0; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { size(); if (!raf) draw(R?.m ? Math.log(R.m) / K : 0, R?.m || 1, !!R?.m); }, 120); }).observe(stage);
  size(); newRound();
}
