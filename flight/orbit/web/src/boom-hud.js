// boom-hud.js — the sound barrier on the page, without a browser: orbit_boom.h's readouts, held equal to it by a test.
// boom-view.js draws it. MIT.

export const BOOM_OUT = [
  'mach', 'sound', 'temp', 'cone', 'buffet', 'crossings', 'crossT', 'crossUp', 'crossAlt', 'crossTas', 'crossLat', 'crossLon', 'crossTemp', 'crossQbar', 'downs', 'tas', 'onset',
  'buffetG', 'ks', 'cutoff', 'effective', 'reaches', 'groundLat', 'groundLon', 'groundT', 'groundDp', 'groundDur', 'groundFocus', 'groundRange', 'carpetLeft', 'carpetRight',
];
// one ear's, OC_BOOM_EARS of them one after another
export const EAR_OUT = [
  'on', 'lat', 'lon', 'height', 'lit', 'soundAt', 'closing', 'spread', 'az', 'el', 'heard', 'lastT', 'lastDur', 'lastDp', 'lastKind', 'lastAz', 'lastEl', 'waiting', 'nextT', 'nextDur',
  'nextDp', 'nextKind', 'nextAz', 'nextEl', 'nextLeftT', 'nextFocus',
];
export const EARS = 3;
export const KIND = { none: 0, n: 1, u: 2 };

// The ears' block, read from the core's memory: one object an ear.
export function ears(core) {
  const m = core.m, at = m._oc_boom_ears_out() >> 3, out = [];
  for (let e = 0; e < EARS; e++) out.push(Object.fromEntries(EAR_OUT.map((k, i) => [k, m.HEAPF64[at + e * EAR_OUT.length + i]])));
  return out;
}
