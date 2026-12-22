// AutoWood Studio, miniature: edit a Fountain script, watch it compile to a shot list, roll the pipeline.
import { el, state } from '../core.js';

const SAMPLE = `Title: First Contact (sample)

EXT. URANUS - NIGHT
[[SHOT: EWS, 14mm, slow push]]
A pale planet rolls on its side.

NARRATOR
Up here, nobody knows what humans look like.

[[SHOT: MCU, 50mm, bean at a laptop]]
NARRATOR
So I build them things, and I watch what they do with them.

INT. HOSTEL ROOM, UTURU - DAY
[[SHOT: CU, 85mm, rack focus to a phone]]
NARRATOR
A grading table. A laundry line. A fighter made of water.

[[SHOT: LS, 24mm, whip pan]]
NARRATOR
Every one of them is a question.`;

const STAGES = ['treatment', 'script.fountain', 'shotlist.json', 'voice (Kokoro)', 'word timings', 'previz animatic', 'approval gate', 'Blender stills', 'Remotion camera', 'sound −14 LUFS', 'edit.otio', 'finish', 'QA', 'critic pass'];
const WPS = 2.5; // estimate only: words per second for a calm narrator

export function parseFountain(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  const shots = []; let scene = '', cur = null, speaker = '', title = '';
  const push = () => { if (cur) shots.push(cur); };
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i], t = raw.trim();
    if (!t) { speaker = ''; continue; }
    const tm = t.match(/^title:\s*(.+)$/i); if (tm) { title = tm[1]; continue; }
    if (/^(INT|EXT|INT\.\/EXT|I\/E)[.\s]/i.test(t)) { scene = t; continue; }
    const sm = t.match(/^\[\[\s*SHOT:\s*(.+?)\s*\]\]$/i);
    if (sm) { push(); const parts = sm[1].split(',').map(s => s.trim()); cur = { id: `S${String(shots.length + 1).padStart(2, '0')}`, scene, size: parts[0] || '', lens: parts.find(p => /mm$/i.test(p)) || '', note: parts.filter((p, j) => j > 0 && !/mm$/i.test(p)).join(', '), action: [], vo: [] }; continue; }
    if (/^[A-Z][A-Z0-9 .'()-]+$/.test(t) && lines[i + 1]?.trim()) { speaker = t; continue; }
    if (!cur) { cur = { id: 'S01', scene, size: '?', lens: '', note: 'no [[SHOT]] note yet', action: [], vo: [] }; }
    if (speaker) cur.vo.push({ who: speaker, text: t }); else cur.action.push(t);
  }
  push();
  for (const s of shots) { s.words = s.vo.reduce((n, l) => n + l.text.split(/\s+/).filter(Boolean).length, 0); s.est = +(s.words / WPS).toFixed(1); }
  return { title, shots };
}

function check(sl) {
  const w = []; const words = sl.shots.reduce((n, s) => n + s.words, 0);
  if (!sl.shots.length) w.push('no shots: add a [[SHOT: ...]] note');
  sl.shots.forEach(s => { if (!s.vo.length) w.push(`${s.id}: no narration, the picture must carry it`); if (!s.lens) w.push(`${s.id}: no lens chosen`); if (!s.scene) w.push(`${s.id}: no scene heading`); });
  if (words < 150) w.push(`${words} words: a full AutoWood short is 150 to 170 words, this is a sketch`);
  if (words > 170) w.push(`${words} words: over the 150 to 170 word budget`);
  return { words, w };
}

export default function autowood(node) {
  node.append(el('p', { class: 'toy-title', text: 'AutoWood · script → shot list' }));
  const ta = el('textarea', { 'aria-label': 'Fountain script, editable', spellcheck: 'false', style: 'width:100%;height:230px;margin-top:30px;background:#05070c;color:#e9f1ef;border:0;border-top:1px solid rgba(159,227,220,.16);padding:12px;font:12.5px/1.5 ui-monospace,monospace;resize:vertical' });
  ta.value = SAMPLE;
  const outEl = el('pre', { style: 'margin:0;padding:12px;max-height:240px;overflow:auto;font:11.5px/1.45 ui-monospace,monospace;color:#cfe9e4;background:#070a10;border-top:1px solid rgba(159,227,220,.16)', 'aria-live': 'polite' });
  const belt = el('ol', { style: 'list-style:none;margin:0;padding:10px;display:flex;flex-wrap:wrap;gap:4px;border-top:1px solid rgba(159,227,220,.16)' });
  STAGES.forEach(s => belt.append(el('li', { style: 'font:11px ui-monospace,monospace;padding:4px 8px;border:1px solid rgba(159,227,220,.3);border-radius:999px;color:#6b7884;transition:all .2s', text: s })));
  const cores = navigator.hardwareConcurrency || 2;
  const ro = el('div', { class: 'readout', 'aria-live': 'polite' });
  const ui = el('div', { class: 'toy-ui' },
    el('button', { class: 'tbtn hot', type: 'button', text: 'Roll the pipeline', onclick: roll }),
    el('button', { class: 'tbtn', type: 'button', text: 'Reset script', onclick: () => { ta.value = SAMPLE; compile(); } }),
    el('span', { text: 'Edit the script. Add [[SHOT: CU, 85mm, note]] lines.' }));
  node.append(ta, ui, outEl, belt, ro);

  function compile() {
    const sl = parseFountain(ta.value), c = check(sl);
    const json = { episode: (sl.title || 'untitled').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), shots: sl.shots.map(s => ({ id: s.id, scene: s.scene, size: s.size, lens: s.lens, note: s.note, vo: s.vo.map(v => v.text).join(' '), words: s.words, est_seconds: s.est })) };
    outEl.textContent = '// shotlist.json (compiled live)\n' + JSON.stringify(json, null, 2) + '\n\n// shotlist_check\n' + (c.w.length ? c.w.map(x => '⚠ ' + x).join('\n') : '✓ all checks pass');
    const stillSec = sl.shots.length * 11 * (2 / cores);
    ro.innerHTML = `${sl.shots.length} shots · ${c.words} words · ~${(c.words / WPS).toFixed(0)} s of narration (estimate). His README: Cycles takes ~11 s per 720p frame on 2 ARM cores, so the house style renders one still per shot. On your ${cores} cores that is roughly <b>${stillSec.toFixed(0)} s</b> of stills (linear guess).`;
    return sl;
  }
  let rolling = false;
  function roll() {
    if (rolling) return; rolling = true; compile();
    const items = Array.from(belt.children), dly = state.reducedMotion ? 0 : 260;
    items.forEach(li => { li.style.color = '#6b7884'; li.style.background = 'transparent'; });
    items.forEach((li, i) => setTimeout(() => {
      li.style.color = '#05060a'; li.style.background = i === items.length - 1 ? '#e5aa42' : '#c6ff3d';
      if (i === items.length - 1) { rolling = false; ro.innerHTML += '<br><b>Critic pass:</b> “you did not make this.” Fixing the three worst moments, re-rendering only those frames.'; }
    }, i * dly));
  }
  let t; ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(compile, 200); });
  compile();
}
