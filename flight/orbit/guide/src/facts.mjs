// facts.mjs: where the manual's numbers come from. Three places and no others: a run of the core made for the manual
// (flight.mjs), the core's own headers, and a sentence of the repository's README, INVARIANTS or handoff, quoted by the
// words that hold it. A number asked of a file that does not say it stops the build. MIT.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CORE, autoland, boom, climb, constant, deck, defined, display, fresh, header, inWorld, loop, mast, onFoot, orbit, ride, ringAir, spoiled, starts } from './flight.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const files = new Map();
const flat = (t) => t.replace(/[*`]/g, '').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').replace(/\u00a0/g, ' ');
const readFlat = (name) => { if (!files.has(name)) files.set(name, flat(readFileSync(join(orbit, name), 'utf8'))); return files.get(name); };

export const cited = [];
/** A fact by quotation: `said` as printed, found in `file` inside the words `within` (both as the file has them). */
export function cite(said, within = said, file = 'README.md') {
  const text = readFlat(file);
  if (!text.includes(flat(within))) throw new Error(`${file} does not say "${within}"`);
  if (!flat(within).includes(flat(said))) throw new Error(`"${said}" is not in the words quoted for it: "${within}"`);
  cited.push({ said, within, file });
  return said;
}

/** The numbers of the core's headers, by name. */
export function chosen() {
  const core = header('orbit_core.h'), deckH = header('orbit_deck.h'), dockH = header('orbit_dock.h'), ret = header('orbit_return.h'), walk = header('orbit_walk.h'), internal = header('internal.h');
  const d = (h, name) => defined(h, name), num = (name) => Number(constant(internal, name).replace(/\s.*$/, ''));
  const dry = num('M_DRY'), prop0 = num('M_PROP0'), G0 = num('G0');
  return {
    G0, dry, prop0, mass: dry + prop0, isp: num('ISP'), thrust: 1.2 * (dry + prop0) * G0, span: num('SPAN'), area: num('S_REF'), go: num('T_GO'), rcs: num('RCS_ACC'),
    spin: d(core, 'OC_RING_SPIN'), floor: d(core, 'OC_RING_FLOOR_M'), width: d(core, 'OC_RING_WIDTH_M'), standoff: d(core, 'OC_STANDOFF_M'), port: d(core, 'OC_HUB_PORT_M'),
    dock: Object.fromEntries(['PROBE_M', 'TOL_OFFSET_M', 'V_MIN', 'V_MAX', 'TOL_SLIDE', 'TOL_ANGLE_DEG', 'TOL_ROLL_DEG', 'TOL_ROLL_RATE_DPS', 'STROKE_M', 'DRAW_S', 'SEPARATION', 'ENGAGE_M', 'ENGAGE_SPEED'].map((k) => [k, d(dockH, `OC_DOCK_${k}`)])),
    deck: Object.fromEntries(['SWIVEL_DPS', 'GATE_M', 'HOVER_M', 'SIDE_M', 'TOL_SINK', 'TOL_DRIFT', 'TOL_OFF_M', 'TOL_TILT_DEG', 'CRASH_SINK', 'CRASH_DRIFT', 'CRASH_TILT_DEG', 'PROP_MIN', 'TAKEOFF_PROP_MIN'].map((k) => [k, d(deckH, `OC_DECK_${k}`)])),
    home: Object.fromEntries(['INTERFACE_M', 'HEAT_LIMIT', 'LOAD_LIMIT', 'QBAR_LIMIT', 'NEAR_RING_M', 'RUNWAY_M', 'RUNWAY_HALF_M', 'ZONE_M'].map((k) => [k, d(ret, `OC_RET_${k}`)])),
    walk: Object.fromEntries(['TALL_M', 'EYE_M', 'PACE', 'RUN', 'JUMP', 'LOBBY_M', 'LIFT_C_M', 'LIFT_PUSH'].map((k) => [k, d(walk, `OC_WALK_${k}`)])),
    // what this build of the core has beyond the first: each new page waits for its part
    has: {
      autoland: /OC_AUTO_AUTOLAND/.test(core) && existsSync(join(orbit, 'core', 'orbit_autoland.h')) && !/OC_AL_NO_BUILT/.test(readFileSync(join(orbit, 'core', 'autoland.cpp'), 'utf8')),
      vectoring: existsSync(join(orbit, 'core', 'tv.cpp')) && !/OC_TV_NO_BUILT/.test(readFileSync(join(orbit, 'core', 'tv.cpp'), 'utf8')),
      openRing: existsSync(join(orbit, 'core', 'orbit_ring_air.h')),
    },
  };
}

/** Everything: the flights, flown or remembered (out/flights.json, kept while the core, flight.mjs and this file stand).
    world: the Ring they are flown at, 'roofed' or 'open'. */
export async function facts({ out = join(here, '..', 'out'), world = 'roofed', log = console.log } = {}) {
  const mark = createHash('sha256').update(readFileSync(CORE)).update(readFileSync(join(here, 'flight.mjs'))).update(readFileSync(fileURLToPath(import.meta.url))).update(world).digest('hex').slice(0, 16);
  const kept = join(out, 'flights.json');
  let F = existsSync(kept) ? JSON.parse(readFileSync(kept, 'utf8')) : null;
  if (!F || F.mark !== mark) {
    const t = Date.now();
    inWorld(world);
    F = { mark, world, ringAir: await ringAir(), climb: await climb(), loop: await loop(), deck: await deck(), ride: await ride(), foot: await onFoot(), starts: await starts(), boom: await boom(), spoiled: await spoiled(), display: await display(), autoland: await autoland(), mast: await mast() };
    const core = await fresh(), p = core.m._malloc(32);   // the standard atmosphere, every half kilometre, from the core
    F.air = Array.from({ length: 181 }, (_, i) => { core.m._oc_atmosphere(i * 500, p, p + 8, p + 16, p + 24); return Array.from(core.m.HEAPF64.slice(p / 8, p / 8 + 4)); });
    mkdirSync(out, { recursive: true });
    writeFileSync(kept, JSON.stringify(F));
    log(`flew the manual's flights in ${((Date.now() - t) / 1000).toFixed(1)} s`);
  }
  const K = chosen(), at = (i, h) => { const x = Math.min(180, Math.max(0, h / 500)), a = Math.floor(x), b = Math.min(180, a + 1); return F.air[a][i] * (F.air[b][i] / F.air[a][i]) ** (x - a); };
  const air = { rho: (h) => at(0, h), p: (h) => at(1, h), temp: (h) => at(2, h), sound: (h) => at(3, h), overhead: (h) => at(1, h) / F.air[0][1] };
  // the moments the pages speak of
  const T = F.climb.track, first = (f) => T.find(f), max = (k, f = () => true) => T.filter(f).reduce((a, b) => (b[k] > a[k] ? b : a));
  const home = F.loop.home, phase = (k) => home.find((m) => Math.round(m.ret.phase) === k);
  const L = F.deck.landing, O = F.deck.takeoff, dp = (list, k) => list.find((m) => Math.round(m.deck.phase) === k);
  const E = {
    go: first((m) => m.phase >= 1), rotate: first((m) => m.phase >= 2), off: first((m) => m.t > 21 && m.onGround < 0.5), climb: first((m) => m.phase >= 3), up300: first((m) => m.t > 21 && m.alt > 303),
    mach1: first((m) => m.mach >= 1 && m.t > 21), maxq: max('qbar'), thin: first((m) => m.alt > 20000 && m.qbar < 1000), km100: first((m) => m.alt >= 100000), maxg: max('g', (m) => m.t > 21), orbit: first((m) => m.phase >= 6), end: T[T.length - 1],
    caught: F.loop.docking.find((m) => Math.round(m.dock.phase) === 4), docked: F.loop.docking[F.loop.docking.length - 1], letgo: home[0],
    burn: phase(3), coast: phase(4), interface: phase(5), terminal: phase(6), approach: phase(7), flare: phase(8), rollout: phase(9), stopped: home[home.length - 1],
    touch: home.find((m) => m.ret.touched > 0.5), hottest: home.reduce((a, b) => (b.ret.heat > a.ret.heat ? b : a)), heaviest: home.filter((m) => m.ret.phase >= 5 && m.ret.touched < 0.5).reduce((a, b) => (b.ret.load > a.ret.load ? b : a)),
    out: dp(L, 2), drift: dp(L, 3), final: dp(L, 4), gate: dp(L, 6), pad: L[L.length - 1], lift: dp(O, 8), away: dp(O, 9), in: dp(O, 10), arrive: dp(O, 11), held: O[O.length - 1],
  };
  if (F.autoland) { const A = F.autoland.landing, ap = (k) => A.find((m) => Math.round(m.al.phase) === k); Object.assign(E, { alOut: A[0], alFix: ap(4), alDecide: ap(5), alHover: ap(6), alDown: A[A.length - 1] }); }
  for (const [k, v] of Object.entries(E)) if (!v) throw new Error(`the flights never came to "${k}"`);
  return { F, K, E, air };
}
