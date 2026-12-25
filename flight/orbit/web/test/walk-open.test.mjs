// The walk out on the open Ring's deck, without a browser: what stops a walker there is drawn, and what is drawn stops
// them; the flight goes on as if nobody had stepped out; the land is walked as its plan has it, whichever way it was told;
// the Earth's path beside a thrown ball is the Earth's; and what the page says when it will not let somebody out. The
// module is the WebAssembly build's (flight/orbit/README.md); ORBIT_CORE names another. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Core, RING } from '../src/core.js';
import { DECK_OUT } from '../src/deck-hud.js';
import { airAt } from '../src/ring-air.js';
import { DECK } from '../src/ring-plan.js';
import { BALL, BOX, NO, PLACE, USE, WALK, WHERE, WalkCore } from '../src/walk-core.js';
import { LandTeller, TILE_C, TILE_S, deckSolids, solidsOf, tileOf, withDeck } from '../src/walk-land.js';
import { DECK_ANGLE, FENCE, PADS, SHEDS } from '../src/ring-deck-plan.js';
import { DECK_MID, G0, RF, S_RIM, W, airWords, earthPath, inHall, openPlace, overFloor, screenPose, surfaceOn, throwSpeed, walkLines, walkStatus, wayOut, wrapPi } from '../src/walk-math.js';
import { HALL, PAINT, STUFF, TUBE, lamps, liftTube, onTheFloor, yard } from '../src/walk-yard-parts.js';
import { LIFT_C, heightAt, placeAt } from '../src/ring-land.js';
import { OpenSolids } from '../src/ground-solid.js';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const skip = !existsSync(built) && `no module at ${built}: build it first`;
const OPEN = 1, ROOFED = 0, ON_A_PAD = 8;   // orbit_core.h's worlds, orbit_scene.h's OC_SCENE_DECK
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} against ${b}`);

// A flight standing on a pad, and its walk.
async function onPad(world = OPEN) {
  const c = new Core(await require(built)());
  c.reset();
  assert.equal(c.m._oc_world(world), world, 'the world');
  assert.equal(c.m._oc_scene(ON_A_PAD), 1, 'the craft was not put on a pad');
  c.read();
  c.addBlock('deck', '_oc_deck_out', '_oc_deck_out_len', DECK_OUT);
  return { c, w: new WalkCore(c.m) };
}
const still = { fwd: 0, right: 0, heading: 0, pitch: 0, run: false, jump: false, use: false };
// Walk until a place is within a pace, or for so long; the flight goes on under it
function walkTo(k, s, c, most = 60, run = false) {
  const { w } = k;
  for (let n = 0; n < most * 50; n += 5) {
    const ds = wrapPi((s - w.o.s) / RF) * RF, dc = c - w.o.c;
    if (Math.hypot(ds, dc) < 0.4) break;
    w.controls({ ...still, fwd: 1, run, heading: Math.atan2(dc, ds) });
    w.step(5);
    k.c.step(5);
  }
  w.controls(still);
  w.step(25);
  k.c.step(25);
  return Math.hypot(wrapPi((s - w.o.s) / RF) * RF, c - w.o.c);
}

// ---- what is drawn ------------------------------------------------------------------------------

// A part's triangles by their places on the floor: [[s, c, h] x 3]
function trianglesOf(p) {
  const at = [];
  for (let i = 0; i < p.n; i++) { const x = p.at[i * 3], y = RF - p.at[i * 3 + 1]; at.push([p.s + RF * Math.atan2(x, y), p.c + p.at[i * 3 + 2], RF - Math.hypot(x, y)]); }
  const out = [];
  for (let i = 0; i < p.index.length; i += 3) out.push([at[p.index[i]], at[p.index[i + 1]], at[p.index[i + 2]]]);
  return out;
}
function toTriangle(p, [a, b, c]) {   // m from a point to a triangle
  const sub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap);
  const far = (q) => Math.hypot(...sub(p, q)), on = (o, d, t) => o.map((v, i) => v + d[i] * t);
  if (d1 <= 0 && d2 <= 0) return far(a);
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return far(b);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return far(on(a, ab, d1 / (d1 - d3)));
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return far(c);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return far(on(a, ac, d2 / (d2 - d6)));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return far(on(b, sub(c, b), (d4 - d3) / (d4 - d3 + d5 - d6)));
  const k = 1 / (va + vb + vc);
  return far(a.map((v, i) => v + ab[i] * vb * k + ac[i] * vc * k));
}

test('what stops a walker on the deck is drawn where it stops them, and nothing else is in their way', { skip }, async () => {
  const { w } = await onPad();
  w.reset(PLACE.craft);
  const boxes = w.boxes(), own = boxes.filter((b) => b.kind >= BOX.hangar && b.kind !== BOX.roof), parts = yard(boxes), all = parts.flatMap(trianglesOf);
  assert.ok(own.length > 30, `${own.length} solid things of the deck's own`);
  // from the outside of each solid thing at a body's heights: something drawn there, as near as its kind is plain (under a
  // bench's top there is room, a rack and a rail are open, the mast is a lattice)
  const within = { [BOX.hangar]: 0.03, [BOX.bench]: 0.7, [BOX.shelf]: 0.45, [BOX.crate]: 0.05, [BOX.mast]: 1.0, [BOX.grate]: 0.15, [BOX.rail]: 0.35, [BOX.end]: 0.03 };
  const cells = new Map(), key = (s, c) => `${Math.floor(s / 4)},${Math.floor(c / 4)}`;
  for (const t of all) {
    const S = t.map((p) => p[0]), C = t.map((p) => p[1]);
    for (let i = Math.floor((Math.min(...S) - 1) / 4); i <= Math.floor((Math.max(...S) + 1) / 4); i++) for (let j = Math.floor((Math.min(...C) - 1) / 4); j <= Math.floor((Math.max(...C) + 1) / 4); j++) { const k = `${i},${j}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t); }
  }
  let asked = 0;
  for (const b of own) {
    const s0 = b.s - b.half, s1 = b.s + b.half, top = Math.min(b.h1, b.h0 + 2);
    for (const h of [b.h0 + 0.25 * (top - b.h0), b.h0 + 0.75 * (top - b.h0)]) {
      const long = s1 - s0, wide = b.c1 - b.c0, places = [];
      for (let k = 0.5; k < Math.max(1, long / 3); k++) { const s = s0 + (long * k) / Math.max(1, Math.ceil(long / 3)); if (s < s1) places.push([s, b.c0, h], [s, b.c1, h]); }
      for (let k = 0.5; k < Math.max(1, wide / 3); k++) { const c = b.c0 + (wide * k) / Math.max(1, Math.ceil(wide / 3)); if (c < b.c1) places.push([s0, c, h], [s1, c, h]); }
      for (const p of places) {
        // not where another of them stands against it
        if (own.some((q) => q !== b && p[0] > q.s - q.half - 0.02 && p[0] < q.s + q.half + 0.02 && p[1] > q.c0 - 0.02 && p[1] < q.c1 + 0.02 && p[2] > q.h0 - 0.02 && p[2] < q.h1 + 0.02)) continue;
        const d = Math.min(1e9, ...(cells.get(key(p[0], p[1])) || []).map((t) => toTriangle(p, t)));
        assert.ok(d <= within[b.kind], `nothing drawn within ${within[b.kind]} m of a solid of kind ${b.kind} at s ${p[0].toFixed(2)}, c ${p[1].toFixed(2)}, ${p[2].toFixed(2)} m up: ${d.toFixed(2)} m`);
        asked++;
      }
    }
  }
  assert.ok(asked > 900, `${asked} places asked`);
  // and of what is drawn between a step's height and a head's, nothing further from a solid thing than a body's half-width
  let inTheWay = 0;
  for (const t of all) {
    for (const p of [...t, t[0].map((v, i) => (v + t[1][i] + t[2][i]) / 3)]) {
      if (p[2] < WALK.step || p[2] > WALK.tall) continue;
      const out = Math.min(...own.map((b) => Math.hypot(Math.max(0, Math.abs(p[0] - b.s) - b.half), Math.max(0, b.c0 - p[1], p[1] - b.c1))));
      assert.ok(out <= WALK.radius, `drawn at s ${p[0].toFixed(2)}, c ${p[1].toFixed(2)}, ${p[2].toFixed(2)} m up, ${out.toFixed(2)} m from anything solid`);
      inTheWay++;
    }
  }
  assert.ok(inTheWay > 3000, `${inTheWay} places looked at`);
  assert.ok(all.length < 26000, `${all.length} triangles`);
});

test('the hangar\'s screen stands on its bench, in reach, and looks out at whoever stands before it', { skip }, async () => {
  const k = await onPad(), { w } = k;
  w.reset(PLACE.craft);
  const pose = screenPose(), bench = w.boxes().find((b) => b.kind === BOX.bench), th = Math.atan2(pose.at[0], pose.at[2]), s = th * RF, h = RF - Math.hypot(pose.at[0], pose.at[2]);
  assert.ok(s > bench.s - bench.half && s < bench.s + bench.half && pose.at[1] > bench.c0 && pose.at[1] < bench.c1 && h > bench.h1 + 0.15 && h < bench.h1 + 0.4, `at s ${s}, c ${pose.at[1]}, ${h} m up`);
  assert.ok(w.put(WALK.screenS + 1.1, WALK.screenC));
  w.controls({ ...still, heading: Math.PI });
  w.step(1);
  assert.equal(Math.round(w.o.use), USE.screen);
  assert.equal(walkStatus(w.o, 1, false, null).hint, 'E: look at the screen');
  // the reader's eye is on the walker's side of the glass and looks at its middle, near enough
  const to = pose.at.map((x, i) => x - pose.eye[i]), far = Math.hypot(...to);
  assert.ok(far > 0.4 && far < 0.8 && to.reduce((a, x, i) => a - x * pose.face[i], 0) / far > 0.99);
  assert.equal(inHall(WALK.screenS, WALK.screenC), 1);
  assert.equal(inHall(WALK.hangarS1 + 5, HALL.c), 0);
});

test('the deck\'s paint, laid flat a span at a time for the air, is laid on the plates\' curve for the feet', () => {
  // one piece 48 m each way, as a pad's is, touching at its middle a cylinder 0.35 m over the floor
  const H = 24, z = RF - 0.35, at = [H, H, z, -H, H, z, H, -H, z, -H, -H, z], uv = [0, 1, 1, 1, 0, 0, 1, 0], over = (x, zz) => RF - Math.hypot(x, zz);
  assert.ok(over(H, z) < 0.35 - 0.05, 'a flat piece dips toward the floor at its ends');
  const p = onTheFloor(at, uv, 6), corner = (i) => p.at.slice(i * 3, i * 3 + 3);
  for (let i = 0; i < p.at.length / 3; i++) near(over(corner(i)[0], corner(i)[2]), PAINT, 1e-9, 'over the floor');
  // between its corners still over the plates, which are drawn up to 0.010 m over the floor, and facing in
  for (let i = 0; i < p.index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => corner(p.index[i + k])), m = a.map((x, k) => (x + b[k] + c[k]) / 3), h = over(m[0], m[2]);
    assert.ok(h > 0.0175 && h < 0.0195, `${h} m`);
    const e = b.map((x, k) => x - a[k]), f = c.map((x, k) => x - a[k]);
    assert.ok(e[0] * f[1] - e[1] * f[0] < 0, 'facing the axis');
  }
  // its picture whole and the right way round
  const spot = (u, v) => p.uv.findIndex((x, i) => i % 2 === 0 && x === u && p.uv[i + 1] === v) / 2;
  assert.deepEqual(corner(spot(0, 1)).slice(0, 2).map(Math.sign), [1, 1]);
  assert.deepEqual(corner(spot(1, 0)).slice(0, 2).map(Math.sign), [-1, -1]);
  assert.equal(onTheFloor(new Array(30).fill(1), null, 24), null, 'a lamp is not paint');
});

test('the gates open on the land\'s own footpaths, and each lift onto level ground with nothing in its door', { skip }, async () => {
  const s0 = DECK_MID - DECK.arc / 2, s1 = DECK_MID + DECK.arc / 2, plan = new OpenSolids();
  for (const [s, out, gates] of [[s0, -1, [WALK.gateA0, WALK.gateA1]], [s1, 1, [WALK.gateB0, WALK.gateB1]]]) {
    for (const c of gates) {
      const way = [2, 5, 8].map((d) => [-3, 0, 3].map((x) => placeAt(s + out * d, c + x).path)).flat();
      assert.ok(way.some((p) => p === 'walk'), `the gate at s ${s.toFixed(0)}, c ${c} opens on ${way}`);
    }
    for (const c of [gates[0], 0, gates[1]]) for (let d = 1; d < 6; d++) near(heightAt(s + out * d, c), 0, 0.05, `the ground ${d} m out of the gate at c ${c}`);
  }
  assert.equal(LIFT_C, WALK.liftC);
  for (let k = 0; k < RING.spokes; k++) {
    const s = (k * S_RIM) / RING.spokes, step = Math.max(...[...Array(13).keys()].map((i) => Math.max(...[...Array(9).keys()].map((j) => Math.abs(heightAt(s - 12 + i * 2, LIFT_C - 4 + j * 2))))));
    assert.ok(step < 0.05, `lift ${k + 1} comes down onto ground ${step.toFixed(2)} m off the level`);
    const door = { s, c: LIFT_C + TUBE.half + 1.2 }, inWay = plan.solids(s - 4, s + 4).filter((q) => q.kind !== 'bridge' && Math.abs(wrapPi((q.s - door.s) / RF) * RF) < 1 + (q.r || Math.max(q.l, q.w) / 2) && Math.abs(q.c - door.c) < 1.2 + (q.r || Math.max(q.l, q.w) / 2) && q.h1 > WALK.step);
    assert.deepEqual(inWay, [], `before lift ${k + 1}'s door`);
  }
  // and the tube its car runs in stands where the core has its walls, to under the hub, its door's way clear
  const p = liftTube(), H = TUBE.half, xs = [], ys = [], zs = [];
  for (let i = 0; i < p.n; i++) { xs.push(p.at[i * 3]); ys.push(p.at[i * 3 + 1]); zs.push(p.at[i * 3 + 2]); }
  near(H, WALK.car / 2 + WALK.shaftWall, 1e-12, 'half its width');
  assert.ok(Math.max(...xs) < H + 0.2 && Math.min(...xs) > -H - 0.2 && Math.max(...zs) < H + 0.2 && Math.min(...zs) > -H - 0.2 && Math.min(...ys) === 0 && Math.abs(Math.max(...ys) - (RF - RING.hub)) < 1e-9);
  for (let i = 0; i < p.n; i++) assert.ok(!(ys[i] > 0.1 && ys[i] < WALK.doorTall && zs[i] > H - 0.5 && Math.abs(xs[i]) < WALK.door / 2), 'something across the lift\'s door');
});

test('the pads\' lamps are let into the plates where the flight sees them, no higher than a hand', () => {
  const at = [], n = 16, th = DECK_MID / RF;
  for (let k = 0; k < n; k++) { const a = (k / n) * 2 * Math.PI, p = overFloor(th, 24 * Math.cos(a), 24 * Math.sin(a), 0.2); at.push({ x: p[0], y: p[1], z: p[2], tint: [0, 1, 0] }); }
  const p = lamps(at), places = trianglesOf(p).flat();
  assert.ok(Math.max(...places.map((q) => q[2])) < 0.15 && Math.min(...places.map((q) => q[2])) > -0.002);
  for (const q of places) assert.ok(Math.abs(Math.hypot(q[0] - DECK_MID, q[1]) - 24) < 0.18, 'round the pad');
  assert.ok(p.look.some((v, i) => i % 4 === 0 && v === STUFF.lamp), 'with a glass in each');
});

// ---- out and back -------------------------------------------------------------------------------

test('out, a walk round the craft, and back aboard: the flight is the one nobody stepped out of', { skip }, async () => {
  const a = await onPad(), b = await onPad();
  assert.equal(a.w.refusal(PLACE.craft), NO.none);
  a.w.reset(PLACE.craft);
  const { craftS: s, craftC: c, craftTurn: t } = a.w.o, foot = [a.w.o.s, a.w.o.c];
  const round = [[20, -5], [20, 9], [-22, 12], [-22, -12], [12, -7]].map(([x, y]) => [s + x * Math.cos(t) - y * Math.sin(t), c + x * Math.sin(t) + y * Math.cos(t)]);
  for (const [i, p] of round.entries()) assert.ok(walkTo(a, ...p) < 0.6, `corner ${i} of the way round the craft`);
  assert.ok(walkTo(a, ...foot) < 0.6, 'back to the ladder\'s foot');
  assert.ok(a.w.o.walked > 90, `${a.w.o.walked} m walked`);
  assert.equal(Math.round(a.w.o.use), USE.board);
  a.w.controls({ ...still, use: true });
  a.w.step(1);
  a.c.step(1);
  assert.equal(a.w.o.aboard, 1);
  b.c.step(a.c.m._oc_out ? Math.round((a.c.s.t - b.c.s.t) / 0.02) : 0);
  assert.equal(a.c.s.t, b.c.s.t);
  assert.equal(a.c.m._oc_flight_hash() >>> 0, b.c.m._oc_flight_hash() >>> 0, 'the flight, to its last bit');
  assert.equal(a.c.deck.onDeck, 1);
  // and it can be flown: the drive opened, it leaves the pad
  a.c.controls({ throttle: 1, stickX: 0, stickY: 0, pedals: 0, gear: true, brake: 0, flaps: 0, trim: 0 });
  assert.equal(a.w.refusal(PLACE.craft), a.c.s.throttle > 0 ? NO.drive : NO.none);
});

test('the page says why it will not let somebody out, and where it will', { skip }, async () => {
  const roofed = await onPad(ROOFED), open = await onPad(), words = (k, more = {}) => wayOut({ refusal: k.w.refusal(PLACE.craft), docked: false, ...more });
  assert.deepEqual(words(open), { place: PLACE.craft });
  assert.match(words(roofed).say, /vacuum/);
  assert.match(words(roofed).say, /\?world=open/);
  assert.match(words(open, { settling: true }).say, /crew/);
  const c = new Core(await require(built)());
  c.reset();
  assert.match(wayOut({ refusal: new WalkCore(c.m).refusal(PLACE.craft), docked: false }).say, /dock there first.*on a pad of the open Ring/);
  assert.match(wayOut({ refusal: NO.drive, docked: false }).say, /drive is lit.*\(X\)/);
  assert.match(wayOut({ refusal: NO.drive, docked: false, touch: true }).say, /THR/);
  assert.deepEqual(wayOut({ refusal: NO.craft, docked: true }), { place: PLACE.hatch }, 'docked, the hub\'s own way in');
});

// ---- the land -----------------------------------------------------------------------------------

// A made-up land: a round hill, a pond, a house turned a little, a tree, and past them a thicket nobody could plant.
const HILL = { s: 1700, c: 0, r: 60, h: 4 }, POND = { s: 1600, c: 80, r: 30 }, HOUSE = { s: 1780, c: 6, turn: 0.4, l: 12, w: 8, h0: 0, h1: 7 }, TREE = { s: 1815, c: -4, r: 0.35, h0: 0, h1: 9 };
const dist = (p, s, c) => Math.hypot(wrapPi((s - p.s) / RF) * RF, c - p.c);
const plan = {
  groundAt: (s, c) => {   // the pond's banks go down to its water
    const d = dist(HILL, s, c), bank = dist(POND, s, c) - POND.r;
    return d < HILL.r ? HILL.h * Math.cos((d / HILL.r) * (Math.PI / 2)) ** 2 : bank < 8 ? WALK.water * (1 - Math.max(0, bank) / 8) : 0;
  },
  wetAt: (s, c) => POND.r - dist(POND, s, c),
  solids: () => [HOUSE, TREE],
};

test('the land told from a plan is the land walked: feet on its hill, stopped at its walls, wading at its shore', { skip }, async () => {
  const k = await onPad(), { w } = k, land = new LandTeller(w, plan);
  w.reset(PLACE.craft);
  const go = (s0, c0, s1, c1, most, each) => {
    land.round(s0, c0, Infinity);
    assert.ok(w.put(s0, c0), `stand at ${s0}, ${c0}`);
    for (let n = 0; n < most * 50; n += 5) {
      const ds = wrapPi((s1 - w.o.s) / RF) * RF, dc = c1 - w.o.c;
      if (Math.hypot(ds, dc) < 0.5) return;
      land.round(w.o.s, w.o.c);
      w.controls({ ...still, fwd: 1, run: true, heading: Math.atan2(dc, ds) });
      w.step(5);
      each(w.o);
    }
  };
  let highest = 0, worst = 0;
  go(1640, 3, 1770, 3, 60, (o) => { if (o.ground > 0.5) { highest = Math.max(highest, o.h); worst = Math.max(worst, Math.abs(o.h - plan.groundAt(o.s, o.c))); } });
  assert.ok(highest > 3.9 && worst < 0.06, `over the hill: ${highest.toFixed(2)} m up it, the feet within ${(100 * worst).toFixed(1)} cm of it`);
  // straight at the house's wall, and at the tree: never nearer than a body's half-width
  let house = Infinity, tree = Infinity;
  const toHouse = (o) => { const ds = wrapPi((o.s - HOUSE.s) / RF) * RF, dc = o.c - HOUSE.c, x = ds * Math.cos(HOUSE.turn) + dc * Math.sin(HOUSE.turn), y = dc * Math.cos(HOUSE.turn) - ds * Math.sin(HOUSE.turn); return Math.hypot(Math.max(0, Math.abs(x) - HOUSE.l / 2), Math.max(0, Math.abs(y) - HOUSE.w / 2)); };
  go(1768, -6, 1782, 10, 6, (o) => { house = Math.min(house, toHouse(o)); });
  assert.ok(house > WALK.radius - 0.02 && house < WALK.radius + 0.1, `${house} m from the house`);
  go(1808, -4, 1830, -4, 5, (o) => { tree = Math.min(tree, dist(TREE, o.s, o.c)); });
  near(tree, WALK.radius + TREE.r, 0.03, 'from the tree\'s middle');
  let deep = 0;
  go(1600, 40, 1600, 80, 30, (o) => { deep = Math.max(deep, o.wading); });
  near(deep, WALK.wade, 0.02, 'as deep as one wades');
  assert.equal(land.left, 0);
});

test('the same walk is the same walk whichever way the land was told', { skip }, async () => {
  const run = async (teller) => {
    const k = await onPad(), { w } = k;
    w.reset(PLACE.craft);
    const land = teller(w);
    assert.ok(w.put(1660, 5));
    for (let n = 0; n < 1500; n += 5) { land(w.o); w.controls({ ...still, fwd: 1, run: n % 400 < 200, heading: 0.12 * Math.sin(n / 90), jump: n % 350 === 0 }); w.step(5); }
    return { hash: w.m._oc_walk_hash() >>> 0, s: w.o.s };
  };
  const straight = await run((w) => { const l = new LandTeller(w, plan); l.round(1660, 5, Infinity); return (o) => l.round(o.s, o.c, Infinity); });
  const trickled = await run((w) => { const l = new LandTeller(w, plan); l.round(1660, 5, Infinity); return (o) => l.round(o.s, o.c, 1); });
  const roundabout = await run((w) => { const l = new LandTeller(w, plan); for (const s of [9000, 1200, 30000, 1500, 1900]) l.round(s, -200, Infinity); l.round(1660, 5, Infinity); return (o) => l.round(o.s, o.c, 3); });
  assert.ok(straight.s > 1700, `it went ${straight.s - 1660} m`);
  assert.deepEqual(trickled, straight, 'a tile at a time');
  assert.deepEqual(roundabout, straight, 'after a look elsewhere');
});

test('a tile has room for its solids, and says so when it has not', { skip }, async () => {
  const { w } = await onPad(), said = [], warn = console.warn;
  w.reset(PLACE.craft);
  const [i, j] = tileOf(1500, 20), mid = [(i + 0.5) * TILE_S, -RING.width / 2 + (j + 0.5) * TILE_C];
  const many = Array.from({ length: WALK.tileSolids + 24 }, (_, k) => ({ s: mid[0] - 12 + (k % 12) * 2, c: mid[1] - 11 + Math.floor(k / 12) * 2, r: k === 3 ? 0.9 : 0.1, h0: 0, h1: 3 }));
  const { n, left, data } = solidsOf(many, i, j);
  assert.deepEqual([n, left, data[4]], [WALK.tileSolids, 24, 0.9], 'the largest are kept');
  console.warn = (m) => said.push(m);
  try { const l = new LandTeller(w, { ...plan, solids: () => many }); l.round(mid[0], mid[1], 0); assert.ok(l.left >= 24); } finally { console.warn = warn; }
  assert.match(said[0], /120 solid things and holds 96/);
});

// ---- the ball, and the Earth's ------------------------------------------------------------------

test('the Earth\'s path beside a throw is the Earth\'s: a parabola without air, and with it a fine integration\'s', { skip }, async () => {
  const g = W * W * RF, bare = earthPath({ h: 1.5, vs: 9, vc: -4, vh: 7, air: () => 0 });
  near(g, G0, 0.03, 'the floor\'s weight');
  const t = (7 + Math.sqrt(49 + 2 * g * (1.5 - WALK.ball))) / g, end = bare[bare.length - 1];
  near(end[0], 9 * t, 1e-3, 'along'); near(end[1], -4 * t, 1e-3, 'across'); near(end[2], WALK.ball, 1e-12, 'down');
  const { w } = await onPad(), air = (h) => airAt(w, h).rho, wind = [1.4, -0.6], q = { h: 1.5, vs: 14, vc: 5, vh: 11 };
  const page = earthPath({ ...q, air, wind }), last = page[page.length - 1];
  // small steps of the plainest kind, both ways an error in the other would show
  const k = (0.5 * WALK.ballCd * Math.PI * WALK.ball ** 2) / WALK.ballKg, dt = 2e-4;
  let p = [0, 0, q.h], v = [q.vs, q.vc, q.vh];
  while (p[2] > WALK.ball) {
    const a = v[0] - wind[0], b = v[1] - wind[1], f = -k * air(p[2]) * Math.hypot(a, b, v[2]), m = [v[0] + 0.5 * dt * f * a, v[1] + 0.5 * dt * f * b, v[2] + 0.5 * dt * (f * v[2] - g)];
    const a2 = m[0] - wind[0], b2 = m[1] - wind[1], f2 = -k * air(p[2]) * Math.hypot(a2, b2, m[2]);
    p = p.map((x, i) => x + dt * m[i]);
    v = [v[0] + dt * f2 * a2, v[1] + dt * f2 * b2, v[2] + dt * (f2 * m[2] - g)];
  }
  near(last[0], p[0], 0.004, 'along, in the air'); near(last[1], p[1], 0.004, 'across, in the air');
  assert.ok(last[0] < q.vs * 2 * 1.25 * 0.95, 'the air has slowed it');
});

test('thrown along the ring both ways and across it, the ball comes down where Coriolis puts it beside the Earth\'s', { skip }, async () => {
  const { w } = await onPad(), air = (h) => airAt(w, h).rho, off = {};
  w.reset(PLACE.craft);
  for (const [name, heading] of [['spinward', 0], ['antispinward', Math.PI], ['across', Math.PI / 2]]) {
    assert.ok(w.put(2300, -100));
    w.controls({ ...still, heading, pitch: 0.7 });
    w.step(1);
    w.ball(1.5, 18);
    const o = w.o, p0 = [o.ballX, o.ballY, o.ballZ], th0 = Math.atan2(p0[0], p0[2]), wind = [o.windS, o.windC], dt = 0.02;
    w.step(1);
    const p1 = [w.o.ballX, w.o.ballY, w.o.ballZ], h0 = RF - Math.hypot(p0[0], p0[2]);
    const way = earthPath({ h: h0, vs: ((Math.atan2(p1[0], p1[2]) - th0) * RF) / dt, vc: (p1[1] - p0[1]) / dt, vh: (RF - Math.hypot(p1[0], p1[2]) - h0) / dt + 0.5 * 9.81 * dt, air, wind });
    const falls = w.o.ballFalls;
    for (let n = 0; n < 400 && w.o.ballFalls === falls; n++) w.step(1);
    assert.equal(Math.round(w.o.ball) !== BALL.none, true);
    off[name] = [w.o.ballDs - way[way.length - 1][0], w.o.ballDc - way[way.length - 1][1]];
  }
  // spinward it goes round faster than the floor and is heavier: short; antispinward, lighter: long, which is antispinward
  // again; across, it keeps the floor's speed on a smaller circle while it is up, and comes down spinward
  assert.ok(off.spinward[0] < -0.8, `spinward: ${off.spinward}`);
  assert.ok(off.antispinward[0] < -0.8, `antispinward: ${off.antispinward}`);
  assert.ok(off.across[0] > 0.3 && off.across[0] < 1.2 && Math.abs(off.across[1]) < 0.35, `across: ${off.across}`);
  assert.equal(throwSpeed(0.1), 9);
  assert.ok(throwSpeed(0.7) > throwSpeed(0.3) && throwSpeed(9) === 24);
});

// ---- words --------------------------------------------------------------------------------------

test('the words for a place in the open: the deck\'s own, the land\'s from its plan, and what the air is like', { skip }, async () => {
  const k = await onPad(), { w } = k;
  w.reset(PLACE.craft);
  assert.equal(openPlace(w.o).short, 'THE DECK');
  assert.match(openPlace(w.o).long, /by the craft/);
  w.put(HALL.s, HALL.c);
  assert.equal(openPlace(w.o).short, 'THE HANGAR');
  assert.equal(surfaceOn(w.o), 'deck');
  w.put(DECK_MID + DECK.padSpacing, 3);
  assert.equal(openPlace(w.o).long, `on pad ${DECK.pads}`);
  const land = { ...w.o, s: 9000, c: 40 };
  assert.equal(openPlace(land, { kind: 'wood', name: 'the Long Wood' }).long, 'the Long Wood, in a wood');
  assert.equal(openPlace(land, { kind: 'town', name: 'Kerr', path: 'street' }).long, 'Kerr, on a street');
  assert.equal(openPlace({ ...land, wading: 0.4 }, { kind: 'park', name: 'the Mere' }).long, 'the Mere, in the water');
  assert.equal(surfaceOn(land, { kind: 'wood' }), 'grass');
  assert.equal(surfaceOn(land, { kind: 'town', path: 'trail' }), 'gravel');
  assert.equal(airWords(w.o), '');
  assert.match(airWords({ breath: 0.9, pressure: 60000 }), /Thin air/);
  assert.match(airWords({ breath: 0.3, pressure: 60000 }), /hands will not take you higher/);
  assert.match(airWords({ breath: 0, pressure: 9000 }), /bringing you down/);
  const lines = walkLines(w.o, 1, null, null);
  assert.ok(lines.some((l) => /^AIR .*kPa/.test(l)) && lines.some((l) => /^CRAFT /.test(l)), lines.join('\n'));
  assert.equal(Math.round(w.o.where), WHERE.floor);
  assert.ok(S_RIM > 31000);
});

test('the flight deck\'s fences, crates and sheds stop a walker, and the gaps between them let one through', { skip }, async () => {
  const flat = { groundAt: () => 0, wetAt: () => -60, solids: () => [] }, mid = DECK_ANGLE * RF, pad = mid + PADS[1];   // the scene stands the craft on pad 2
  // straight across from the pad's middle there is a gap; at 0.35 rad to a side of it, the fence (a play-test ran through both alike)
  const goes = async (plan, a) => {
    const k = await onPad(), land = new LandTeller(k.w, plan), at = (r) => [pad + r * Math.sin(a), -r * Math.cos(a)];
    k.w.reset(PLACE.craft);
    land.round(k.w.o.s, k.w.o.c, Infinity);
    k.w.step(0);
    walkTo(k, ...at(25), 40, true);
    for (let n = 0; n < 14; n++) { land.round(k.w.o.s, k.w.o.c, Infinity); walkTo(k, ...at(48), 1, true); }
    return Math.hypot(wrapPi((k.w.o.s - pad) / RF) * RF, k.w.o.c);
  };
  assert.ok(await goes(withDeck(flat), 0) > 46, 'through the gap');
  const out = await goes(withDeck(flat), 0.35);
  assert.ok(out > FENCE.r - 2 && out < FENCE.r + 1, `stopped at the fence, ${out.toFixed(1)} m from the pad's middle`);
  assert.ok(await goes(flat, 0.35) > 46, 'and without the deck\'s list walked through, as it was');
  // the list: nothing over a head, the walk's own hangar left to the core, and room in every tile for all of it
  const all = deckSolids(mid - 800, mid + 800), { data } = solidsOf(all, ...tileOf(pad, -FENCE.r));
  assert.ok(all.length > 200 && all.every((q) => q.h0 < 2.2 && q.l > 0 && q.w > 0), `${all.length}`);
  assert.ok(!all.some((q) => q.kind === 'shed' && Math.abs(q.s - mid - (SHEDS[0].s0 + SHEDS[0].s1) / 2) < 31 && q.c > SHEDS[0].c0 - 1 && q.c < SHEDS[0].c1 + 1), 'the walk\'s hangar twice');
  assert.ok(data.length > 0);
  for (let s = mid - 750; s < mid + 750; s += TILE_S) for (let c = -490; c < 500; c += TILE_C) assert.equal(solidsOf(all, ...tileOf(s, c)).left, 0, `no room at ${(s - mid).toFixed(0)}, ${c}`);
});
