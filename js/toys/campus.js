// Campus Market + Ocha, miniature. Stall layout and items are sample data for the toy.
import { el, rng, lagosNow, store, state } from '../core.js';

const ROWS = [['Gate Row', 8], ['Hostel Row', 8], ['Library Row', 6]];
const TRADES = { food: ['Jollof plate', 1500, 'Fried rice', 1500, 'Small chops', 800], thrift: ['Shirt', 2500, 'Jeans', 4000, 'Sneakers', 9000], printing: ['Printing / page', 50, 'Binding', 500, 'Passport photos', 1000], hair: ['Barbing', 1500, 'Braids', 6000, 'Wash & set', 3000], gadgets: ['Phone charger', 3500, 'Earphones', 2500, 'Power bank', 12000] };
const WEARS = ['👕 shirt', '👖 trousers', '👗 gown', '🩳 shorts', '🧥 jacket', '🧣 towel', '🧦 socks pair', '👚 blouse'];

export default function campus(node) {
  node.append(el('p', { class: 'toy-title', text: 'Campus Market · Ocha' }));
  const tabs = el('div', { class: 'toy-ui', role: 'tablist', style: 'margin-top:28px;border-top:0' });
  const tA = el('button', { class: 'tbtn', role: 'tab', type: 'button', 'aria-selected': 'true', 'aria-pressed': 'true', text: 'Campus Market' });
  const tB = el('button', { class: 'tbtn', role: 'tab', type: 'button', 'aria-selected': 'false', 'aria-pressed': 'false', text: 'Ocha laundry' });
  tabs.append(tA, tB);
  const paneA = el('div', { role: 'tabpanel', style: 'padding:10px 12px' }), paneB = el('div', { role: 'tabpanel', hidden: true, style: 'padding:10px 12px' });
  node.append(tabs, paneA, paneB);
  const sw = on => { paneA.hidden = !on; paneB.hidden = on; tA.setAttribute('aria-pressed', String(on)); tB.setAttribute('aria-pressed', String(!on)); tA.setAttribute('aria-selected', String(on)); tB.setAttribute('aria-selected', String(!on)); };
  tA.onclick = () => sw(true); tB.onclick = () => sw(false);

  // ---- market street
  const R = rng(4), L = lagosNow(), dayOpen = L.h >= 7 && L.h < 21;
  const trades = Object.keys(TRADES);
  const street = el('div', { style: 'display:grid;gap:10px' });
  const slipBox = el('div', { 'aria-live': 'polite', style: 'margin-top:10px' });
  let slipNo = store.get('slipNo', 41);
  ROWS.forEach(([row, n]) => {
    const plots = el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' });
    for (let i = 1; i <= n; i++) {
      const r = R(), st = r < .14 ? 'vacant' : r < .22 ? 'reserved' : (dayOpen ? r < .78 : r < .32) ? 'open' : 'shut';
      const trade = trades[Math.floor(R() * trades.length)];
      const b = el('button', { type: 'button', 'aria-label': `Stall ${i}, ${row}: ${st}${st === 'open' || st === 'shut' ? ', ' + trade : ''}`,
        style: `width:58px;min-height:58px;border-radius:8px 8px 4px 4px;border:1px solid ${st === 'open' ? '#c6ff3d' : 'rgba(159,227,220,.25)'};cursor:pointer;font:10px ui-monospace,monospace;color:${st === 'open' ? '#05060a' : '#9aa8b3'};background:${st === 'open' ? 'linear-gradient(#e5aa42 0 22%,#c6ff3d 22%)' : st === 'shut' ? 'repeating-linear-gradient(#2a303b 0 4px,#1b2029 4px 7px)' : st === 'reserved' ? 'rgba(229,170,66,.12)' : 'transparent'}` },
        el('div', { style: 'font-weight:700;font-size:13px', text: String(i) }), el('div', { text: st === 'vacant' ? 'to let' : st === 'reserved' ? 'held' : trade }));
      b.onclick = () => stall(row, i, st, trade);
      plots.append(b);
    }
    street.append(el('div', {}, el('div', { style: 'font:11px ui-monospace,monospace;letter-spacing:.14em;color:#6b7884;margin-bottom:4px', text: row.toUpperCase() }), plots));
  });
  paneA.append(el('p', { style: 'font:12px ui-monospace,monospace;color:#9aa8b3;margin:0 0 8px', text: `Shutters up = open (for 12 hours after the seller opens). It is ${L.text} in Uturu; ${dayOpen ? 'most shutters are up' : 'most of the street is asleep'}. Sample stalls.` }), street, slipBox);

  function stall(row, i, st, trade) {
    slipBox.innerHTML = '';
    if (st !== 'open') { slipBox.append(el('p', { style: 'font:12.5px ui-monospace,monospace;color:#9aa8b3', text: st === 'vacant' ? `Stall ${i}, ${row} is to let. A seller would apply here, or join the row's waitlist.` : st === 'reserved' ? 'Reserved for a seller who has not moved in yet.' : `Stall ${i}, ${row}: shutters are down. Come back when the seller opens.` })); return; }
    const items = TRADES[trade]; const picks = new Set();
    const list = el('div', { style: 'display:grid;gap:4px;margin:8px 0' });
    for (let k = 0; k < items.length; k += 2) {
      const id = `cm-${row}-${i}-${k}`.replace(/\s/g, '');
      const cb = el('input', { type: 'checkbox', id, onchange: e => { e.target.checked ? picks.add(k) : picks.delete(k); } });
      list.append(el('label', { for: id, style: 'display:flex;gap:8px;align-items:center;font:12.5px ui-monospace,monospace;min-height:36px' }, cb, `${items[k]} · ₦${items[k + 1].toLocaleString('en-NG')}`));
    }
    const stamp = el('button', { class: 'tbtn hot', type: 'button', text: 'Stamp order slip', onclick: () => {
      if (!picks.size) return;
      slipNo++; store.set('slipNo', slipNo);
      const total = [...picks].reduce((s, k) => s + items[k + 1], 0);
      const slip = el('div', { style: 'margin-top:8px;background:#f4ecd8;color:#2b2116;border-radius:6px;padding:12px;font:12.5px ui-monospace,monospace;transform:rotate(-1deg);box-shadow:0 6px 20px rgba(0,0,0,.4);max-width:320px' },
        el('div', { style: 'font-weight:700', text: `CM-${String(slipNo).padStart(4, '0')} · Stall ${i}, ${row}` }),
        ...[...picks].map(k => el('div', { text: `▢ ${items[k]} … ₦${items[k + 1].toLocaleString('en-NG')}` })),
        el('div', { style: 'border-top:1px dashed #8a7a5a;margin-top:6px;padding-top:6px', text: `Total ₦${total.toLocaleString('en-NG')} · confirm first, inspect, pay after` }),
        el('div', { style: 'color:#8a3b1d;margin-top:4px', text: 'In the real app this slip opens WhatsApp to the seller.' }));
      stamp.after(slip); stamp.disabled = true;
    } });
    slipBox.append(el('div', { style: 'font:12.5px ui-monospace,monospace;color:#e9f1ef', text: `Stall ${i}, ${row} · ${trade} · tick what you want` }), list, stamp);
  }

  // ---- Ocha bag + drum
  const bag = [];
  const meter = el('div', { style: 'height:10px;border-radius:99px;background:#1b2029;overflow:hidden' }, el('div', { style: 'height:100%;width:0;background:#9fe3dc;transition:width .2s' }));
  const bagView = el('div', { style: 'min-height:34px;font-size:20px;letter-spacing:2px', 'aria-live': 'polite' });
  const wears = el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin:8px 0' });
  WEARS.forEach(w => wears.append(el('button', { class: 'tbtn', type: 'button', text: w, onclick: () => { if (bag.length >= 12) { info.textContent = 'Bag full: 12 wears. Extra pieces cost extra.'; return; } bag.push(w); upd(); } })));
  const drum = el('div', { 'aria-hidden': 'true', style: 'width:150px;height:150px;border-radius:50%;margin:10px auto;border:10px solid #2a303b;background:radial-gradient(circle,#0e2a3a 0 55%,#9fe3dc 56% 58%,#0b1d29 59%);position:relative;overflow:hidden;box-shadow:inset 0 0 0 4px #9aa8b3' });
  const inner = el('div', { style: 'position:absolute;inset:18px;border-radius:50%;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;font-size:16px;transition:transform 2.4s cubic-bezier(.3,0,.2,1)' });
  drum.append(inner);
  const line = el('div', { style: 'position:relative;height:70px;border-top:2px solid #9aa8b3;margin:16px 4px 0;display:flex;gap:6px;padding-top:4px;flex-wrap:wrap;font-size:20px', 'aria-live': 'polite' });
  const info = el('p', { style: 'font:12px ui-monospace,monospace;color:#9aa8b3;margin:6px 0' });
  const spin = el('button', { class: 'tbtn hot', type: 'button', text: 'Spin', onclick: () => {
    if (!bag.length) { info.textContent = 'Pack at least one wear.'; return; }
    inner.textContent = bag.map(w => w.split(' ')[0]).join('');
    let turns = (+inner.dataset.t || 0) + 1080; inner.dataset.t = turns; inner.style.transform = `rotate(${turns}deg)`;
    const done = () => { line.textContent = ''; bag.forEach(w => line.append(el('span', { style: 'transform-origin:top;display:inline-block', title: w, text: w.split(' ')[0] }))); const tag = store.get('ochaTag', 0) || 1 + Math.floor(Math.random() * 999); store.set('ochaTag', tag); info.textContent = `Fresh. Hung on the line. Your bag tag: OCHA-${String(tag).padStart(4, '0')} (toy, not a real signup).`; bag.length = 0; upd(); };
    setTimeout(done, state.reducedMotion ? 0 : 2500);
  } });
  function upd() { meter.firstChild.style.width = (bag.length / 12 * 100) + '%'; bagView.textContent = bag.map(w => w.split(' ')[0]).join(' ') || '(empty bag)'; info.textContent = `${bag.length}/12 wears`; }
  paneB.append(el('p', { style: 'font:12px ui-monospace,monospace;color:#9aa8b3;margin:0 0 6px', text: 'The Ocha Line, as a toy: pack a bag of up to 12 wears, spin it, hang it.' }), wears, meter, bagView, spin, drum, line, info);
  upd();
}
