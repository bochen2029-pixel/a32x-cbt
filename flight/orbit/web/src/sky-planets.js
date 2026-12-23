// The five planets an eye can see, where they are on the flight's date: their orbits as slowly changing ellipses, by
// JPL's elements for approximate positions (E. M. Standish, "Keplerian elements for approximate positions of the major
// planets", 1800 to 2050), seen from the Earth's own, their light a little late. Good to a few minutes of arc, which is
// a tenth of the Moon's width. How bright each is goes by its distances and phase (J. Meeus, Astronomical Algorithms,
// ch. 41, after G. Mueller). No three.js here: the tests hold it to JPL's Horizons. MIT.

const D = Math.PI / 180, J2000 = 2451545, LIGHT_DAY = 0.0057755183;   // days light takes an astronomical unit

// a (au), e, inclination, mean longitude, longitude of perihelion, longitude of the node (deg), each with its rate a century
const ORBITS = {
  mercury: [[0.38709927, 0.00000037], [0.20563593, 0.00001906], [7.00497902, -0.00594749], [252.2503235, 149472.67411175], [77.45779628, 0.16047689], [48.33076593, -0.12534081]],
  venus: [[0.72333566, 0.0000039], [0.00677672, -0.00004107], [3.39467605, -0.0007889], [181.9790995, 58517.81538729], [131.60246718, 0.00268329], [76.67984255, -0.27769418]],
  earth: [[1.00000261, 0.00000562], [0.01671123, -0.00004392], [-0.00001531, -0.01294668], [100.46457166, 35999.37244981], [102.93768193, 0.32327364], [0, 0]],
  mars: [[1.52371034, 0.00001847], [0.0933941, 0.00007882], [1.84969142, -0.00813131], [-4.55343205, 19140.30268499], [-23.94362959, 0.44441088], [49.55953891, -0.29257343]],
  jupiter: [[5.202887, -0.00011607], [0.04838624, -0.00013253], [1.30439695, -0.00183714], [34.39644051, 3034.74612775], [14.72847983, 0.21252668], [100.47390909, 0.20469106]],
  saturn: [[9.53667594, -0.0012506], [0.05386179, -0.00050991], [2.48599187, 0.00193609], [49.95424423, 1222.49362201], [92.59887831, -0.41897216], [113.66242448, -0.28867794]],
};
export const PLANETS = ['mercury', 'venus', 'mars', 'jupiter', 'saturn'];
export const TINTS = { mercury: [1, 0.93, 0.85], venus: [1, 0.98, 0.93], mars: [1, 0.62, 0.38], jupiter: [1, 0.94, 0.84], saturn: [1, 0.9, 0.7] };

/** A planet's place from the Sun, au, on the ecliptic of J2000.0. */
export function heliocentric(name, jd) {
  const T = (jd - J2000) / 36525, [a, e, i, L, w, O] = ORBITS[name].map(([v, r]) => v + r * T);
  const M = ((((L - w) % 360) + 540) % 360) - 180, m = M * D;
  let E = m + e * Math.sin(m);
  for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));   // Kepler's equation, by Newton
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), arg = (w - O) * D, node = O * D, inc = i * D;
  const ca = Math.cos(arg), sa = Math.sin(arg), cn = Math.cos(node), sn = Math.sin(node), ci = Math.cos(inc), si = Math.sin(inc);
  return [(ca * cn - sa * sn * ci) * x + (-sa * cn - ca * sn * ci) * y, (ca * sn + sa * cn * ci) * x + (-sa * sn + ca * cn * ci) * y, sa * si * x + ca * si * y];
}

/** Where a planet is seen from the Earth: { ra, dec (rad, J2000.0), v (magnitude), r, delta (au), phase (deg) }. */
export function planetSeen(name, jd) {
  const earth = heliocentric('earth', jd);
  let p = heliocentric(name, jd), g = p.map((c, i) => c - earth[i]), delta = Math.hypot(...g);
  p = heliocentric(name, jd - delta * LIGHT_DAY);
  g = p.map((c, i) => c - earth[i]);
  delta = Math.hypot(...g);
  const eps = 23.43928 * D, y = g[1] * Math.cos(eps) - g[2] * Math.sin(eps), z = g[1] * Math.sin(eps) + g[2] * Math.cos(eps);
  const r = Math.hypot(...p), R = Math.hypot(...earth), a = Math.acos(Math.min(1, Math.max(-1, (r * r + delta * delta - R * R) / (2 * r * delta)))) / D;
  const by = 5 * Math.log10(r * delta);
  const v = by + { mercury: -0.42 + 0.038 * a - 0.000273 * a * a + 0.000002 * a ** 3, venus: -4.4 + 0.0009 * a + 0.000239 * a * a - 0.00000065 * a ** 3, mars: -1.52 + 0.016 * a, jupiter: -9.4 + 0.005 * a, saturn: -8.88 + 0.044 * a - 0.35 }[name];   // Saturn's rings, at their middling
  return { ra: Math.atan2(y, g[0]), dec: Math.asin(z / delta), v, r, delta, phase: a };
}
