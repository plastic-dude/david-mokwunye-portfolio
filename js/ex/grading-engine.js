// EMLUX additive grading, as documented in the Emlux README:
//   finishedAt(target) = finishedAt(base) + (body(target) − body(base)) × factor
// factor 0.5 for a flat panel width, 1.0 for a full circumference or a length.
// Body table: Craft Yarn Council women's bust ranges (inches), midpoint, converted to cm.
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];
const BUST_IN = [29, 33, 37, 41, 45, 49, 53, 57, 61];
export const CYC_BUST_CM = Object.fromEntries(SIZES.map((s, i) => [s, +(BUST_IN[i] * 2.54).toFixed(1)]));

export function roundToRepeat(n, repeat, extra = 0) {
  const r = Math.max(1, repeat | 0);
  return Math.max(r, Math.round((n - extra) / r) * r + extra);
}

export function grade({ gauge, base = 'M', baseFinished, factor = 0.5, repeat = 1, extra = 0 }) {
  const b = CYC_BUST_CM[base];
  return SIZES.map(size => {
    const finished = baseFinished + (CYC_BUST_CM[size] - b) * factor;
    const raw = finished * gauge / 10;
    const sts = roundToRepeat(raw, repeat, extra);
    return { size, body: CYC_BUST_CM[size], finished, raw, sts, actual: sts * 10 / gauge };
  });
}
