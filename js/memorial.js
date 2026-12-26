// In memory · 999. The dedication under the Soundtrack credit, in one place: the terminal's `999`
// (or `juice`) and david.txt (js/txt.js) read it from here; index.html and lite.html carry the same words.
export const MEMORIAL = {
  k: 'IN MEMORY · 999',
  name: 'Jarad Anthony Higgins · Juice WRLD',
  dates: 'December 2, 1998 — December 8, 2019',
  text: "He turned pain into melody and made a whole generation feel less alone. His songs kept me company through every late night building this place. Everything here is made the 999 way: take what's negative and turn it into something positive.",
  sign: 'Forever, Jarad. Long live Juice 🧃🌎',
};

/** The paragraph broken on spaces only, for fixed-width text. */
export function wrap(s, w = 72) {
  const out = []; let cur = '';
  for (const word of s.split(' ')) {
    if (cur && (cur + ' ' + word).length > w) { out.push(cur); cur = word; } else cur = cur ? cur + ' ' + word : word;
  }
  if (cur) out.push(cur);
  return out;
}
