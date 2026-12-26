// Real Uranus, for the date you are reading on. Heliocentric positions of Uranus and the Earth from
// the J2000 mean orbital elements and their rates per century (JPL, Standish's table for 1800–2050,
// good to a fraction of a degree here), a Kepler solve, then the planet's pole (IAU: RA 257.311°,
// Dec −15.175°, an obliquity of 97.77° to its orbit) turned into the ecliptic frame. Out of that:
// the sub-solar latitude (how far toward a pole the Sun stands overhead), the sub-Earth latitude,
// the Earth–Uranus distance and the light-time a message takes to cross it. Pure maths, no network.
const D = Math.PI / 180, AU_S = 499.004784; // light-seconds per astronomical unit
// [a (AU), e, I (°), L (°), ϖ long. of perihelion (°), Ω long. of ascending node (°)] and rates per Julian century
const EL = {
  uranus: [[19.18916464, .04725744, .77263783, 313.23810451, 170.95427630, 74.01692503], [-.00196176, -.00004397, -.00242939, 428.48202785, .40805281, .04240589]],
  earth: [[1.00000261, .01671123, -.00001531, 100.46457166, 102.93768193, 0], [.00000562, -.00004392, -.01294668, 35999.37244981, .32327364, 0]],
};
const EPS = 23.43928 * D; // obliquity of the ecliptic, J2000

export const jd = (date = new Date()) => date.getTime() / 86400000 + 2440587.5;

/** Heliocentric ecliptic J2000 position (AU) of a body at a Julian date. */
export function helio(body, J) {
  const T = (J - 2451545) / 36525, [e0, r] = EL[body];
  const [a, e, I, L, w, N] = e0.map((v, i) => v + r[i] * T);
  const om = (w - N) * D, M = (((L - w) % 360) + 540) % 360 - 180;
  let E = M * D + e * Math.sin(M * D);
  for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M * D) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const co = Math.cos(om), so = Math.sin(om), cN = Math.cos(N * D), sN = Math.sin(N * D), cI = Math.cos(I * D), sI = Math.sin(I * D);
  return [
    (co * cN - so * sN * cI) * x + (-so * cN - co * sN * cI) * y,
    (co * sN + so * cN * cI) * x + (-so * sN + co * cN * cI) * y,
    (so * sI) * x + (co * sI) * y,
  ];
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.sqrt(dot(a, a));
const unit = a => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l]; };

// Uranus's north pole (IAU) as an ecliptic unit vector
const POLE = (() => {
  const ra = 257.311 * D, de = -15.175 * D;
  const q = [Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)];
  return unit([q[0], q[1] * Math.cos(EPS) + q[2] * Math.sin(EPS), -q[1] * Math.sin(EPS) + q[2] * Math.cos(EPS)]);
})();

/**
 * Everything the page needs about Uranus now.
 * subSolar / subEarth in degrees (IAU north positive); dist in AU; light in seconds; phase in degrees.
 */
export function uranusNow(date = new Date()) {
  const J = jd(date), U = helio('uranus', J), E = helio('earth', J);
  const toSun = unit([-U[0], -U[1], -U[2]]), d = [E[0] - U[0], E[1] - U[1], E[2] - U[2]];
  const dist = len(d), toEarth = unit(d);
  const subSolar = Math.asin(dot(POLE, toSun)) / D, subEarth = Math.asin(dot(POLE, toEarth)) / D;
  const phase = Math.acos(Math.max(-1, Math.min(1, dot(toSun, toEarth)))) / D;
  const lon = ((Math.atan2(U[1], U[0]) / D) + 360) % 360;
  return { subSolar, subEarth, phase, dist, r: len(U), light: dist * AU_S, lon, season: subSolar > 0 ? 'north' : 'south' };
}

/** "2 h 38 min" for a number of seconds. */
export function fmtLight(s) {
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}
