// The spaceplane: its size; its wheels where the core's contact points are; its hard points where the core's are; a skin
// with no hole in it; a gear that stows inside it, doors first; a drive that points where it says; its parts moving by
// the flight's clock. The core's numbers are read from its own source, so a change on either side fails here. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cross3, dot3, len3, moved, sub3, turned } from '../src/craft-mesh.js';
import { CRAFT_OUT, Motion, THROW, TIMES, pressed } from '../src/craft-motion.js';
import { DETAIL, ZONE, buildCraft } from '../src/craft-parts.js';
import {
  BELLY, BONE, BONES, DOORS, EYE, GEAR, GROUND, LENGTH, MOUTH, NOSE, PROBE, SPAN, gearTravel, lowY, mouth, navLights, pose, section, thrusters, topY,
} from '../src/craft-shape.js';

const core = (name) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'core', name), 'utf8');
const built = DETAIL.map((_, k) => buildCraft(k));
const posed = (shape, state) => { const m = pose(state); return Array.from({ length: shape.corners }, (_, i) => moved(m[shape.bone[i]], shape.at(i))); };
const drawing = ([x, y, z]) => [x, -z, y];   // the core's body axes (x forward, y right, z down) to the drawing's (forward, up, right)

test('34 m from the nose to the drive\'s mouths, 18 m across, whole at every tier', () => {
  assert.ok(Math.abs(LENGTH - 34) < 0.5, `${LENGTH} m`);
  built.forEach(({ craft, glass }, k) => {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const s of [craft, glass]) for (const list of [s.pos, s.nor, s.uv, s.tone, s.surf, s.mark]) assert.ok(list.every(Number.isFinite), `a number that is not one, at detail ${k}`);
    for (let i = 0; i < craft.corners; i++) craft.at(i).forEach((v, n) => { lo[n] = Math.min(lo[n], v); hi[n] = Math.max(hi[n], v); });
    assert.ok(Math.abs(lo[0] - MOUTH) < 0.02 && Math.abs(hi[0] - PROBE) < 0.02, `from ${lo[0]} to ${hi[0]} m, the probe out`);
    assert.ok(Math.abs(hi[2] - SPAN / 2) < 0.12 && Math.abs(hi[2] + lo[2]) < 1e-6, `${lo[2]} to ${hi[2]} m across, the tips' lamps with them`);
    assert.ok(craft.bone.every((b) => b < BONES.length));
    assert.ok(craft.triangles < [18000, 28000, 42000][k], `${craft.triangles} triangles at detail ${k}`);
  });
  assert.ok(built[0].craft.triangles < built[1].craft.triangles && built[1].craft.triangles < built[2].craft.triangles);
  const s = section(0);
  assert.ok(s.w > 1.5 && s.top > 1.5 && s.bottom > 0.9, 'and its section, for whoever shapes things round it');
});

test('the wheels touch where the core\'s contact points are, and nothing else reaches as low', () => {
  const legs = core('internal.h').match(/const V3 GEAR\[3\] = \{(.+)\};/)[1];
  const contact = [...legs.matchAll(/\{(-?[\d.]+), (-?[\d.]+), (-?[\d.]+)\}/g)].map((m) => m.slice(1).map(Number));
  assert.equal(contact.length, 3);
  contact.forEach((c, i) => assert.deepEqual([GEAR[i].x, GEAR[i].z, -GROUND], c, `leg ${i}`));
  const { craft } = built[1], at = posed(craft, { gear: 1, probe: 1 }), wheels = ['wheelN', 'wheelL', 'wheelR'].map((n) => BONE[n]);
  wheels.forEach((b, i) => {
    const low = at.filter((_, k) => craft.bone[k] === b).reduce((m, p) => (p[1] < m[1] ? p : m));
    assert.ok(Math.abs(low[1] - GROUND) < 0.02 && Math.abs(low[0] - GEAR[i].x) < 0.1, `wheel ${i} lowest at ${low}`);
  });
  const others = at.filter((_, k) => !wheels.includes(craft.bone[k]));
  assert.ok(Math.min(...others.map((p) => p[1])) > GROUND + 0.25, 'the legs and doors keep off the runway');
  const down = mouth(1, { swivel: Math.PI / 2 });
  assert.ok(down.p[1] > GROUND + 0.6, `the mouth, straight down, ${(down.p[1] - GROUND).toFixed(2)} m over it`);
});

// The distance from a point to a triangle.
function toTriangle(p, a, b, c) {
  const ab = sub3(b, a), ac = sub3(c, a), ap = sub3(p, a), d1 = dot3(ab, ap), d2 = dot3(ac, ap);
  const near = (q) => len3(sub3(p, q)), on = (o, d, t) => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
  if (d1 <= 0 && d2 <= 0) return near(a);
  const bp = sub3(p, b), d3 = dot3(ab, bp), d4 = dot3(ac, bp), cp = sub3(p, c), d5 = dot3(ab, cp), d6 = dot3(ac, cp);
  if (d3 >= 0 && d4 <= d3) return near(b);
  if (d6 >= 0 && d5 <= d6) return near(c);
  const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return near(on(a, ab, d1 / (d1 - d3)));
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return near(on(a, ac, d2 / (d2 - d6)));
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return near(on(b, sub3(c, b), (d4 - d3) / (d4 - d3 + d5 - d6)));
  const n = cross3(ab, ac);
  return Math.abs(dot3(ap, n)) / len3(n);
}

test('the core\'s hard points are on the drawing: a wingtip that strikes the deck is a wingtip that is seen to', () => {
  const list = core('deck.cpp').match(/const Point HARD\[\] = \{([\s\S]+?)\n\};/)[1];
  const hard = [...list.matchAll(/\{\{(\w+|-?[\d.]+), (-?[\d.]+), (-?[\d.]+)\}, OC_DOCK_PART_(\w+)\}/g)].map((m) => ({ at: drawing([m[1] === 'OC_DOCK_PROBE_M' ? PROBE : Number(m[1]), Number(m[2]), Number(m[3])]), part: m[4] }));
  assert.ok(hard.length >= 15, `${hard.length} hard points read`);
  assert.equal(PROBE, Number(core('orbit_dock.h').match(/#define OC_DOCK_PROBE_M ([\d.]+)/)[1]));
  const { craft } = built[1], at = posed(craft, { gear: 0, probe: 1 }), t = craft.idx;   // the doors shut: a hard point on the belly is the belly's
  const shell = new Set([ZONE.skin, ZONE.tiles, ZONE.carbon, ZONE.fin, ZONE.nozzle]);   // the skin and the ducts: not an aerial that happens to stand there
  for (const h of hard) {
    let d = 1e9;
    for (let i = 0; i < t.length; i += 3) if (h.part === 'PROBE' || shell.has(craft.tone[4 * t[i] + 3])) d = Math.min(d, toTriangle(h.at, at[t[i]], at[t[i + 1]], at[t[i + 2]]));
    assert.ok(d < 0.28, `${h.part} at ${h.at}: ${d.toFixed(2)} m from the skin`);
  }
});

test('from outside, nothing of the skin is seen from behind: it has no hole', () => {
  const { craft, glass } = built[1], T = [];
  for (const [s, at] of [[craft, posed(craft, { gear: 0, probe: 0 })], [glass, posed(glass, {})]]) {
    for (let i = 0; i < s.idx.length; i += 3) { const [a, b, c] = [at[s.idx[i]], at[s.idx[i + 1]], at[s.idx[i + 2]]]; T.push([a, sub3(b, a), sub3(c, a)]); }
  }
  let hits = 0, behind = 0;
  const seen = [];
  for (let k = 0; k < 900; k++) {   // rays from all round, each at a point of the body or the wing
    const y = 1 - (2 * (k + 0.5)) / 900, r = Math.sqrt(1 - y * y), a = k * 2.399963, from = [80 * r * Math.cos(a), 80 * y, 80 * r * Math.sin(a)];
    const x = 14 - 28 * ((k * 0.618034) % 1), to = [x, (lowY(x, 0) + topY(x, 0)) / 2, ((k % 7) - 3) * 0.2], d = sub3(to, from);
    let best = 1e9, face = 0;
    for (const [o, e1, e2] of T) {
      const h = cross3(d, e2), det = dot3(e1, h);
      if (Math.abs(det) < 1e-9) continue;
      const s = sub3(from, o), u = dot3(s, h) / det;
      if (u < 0 || u > 1) continue;
      const q = cross3(s, e1), v = dot3(d, q) / det;
      if (v < 0 || u + v > 1) continue;
      const t = dot3(e2, q) / det;
      if (t > 0 && t < best) { best = t; face = det; }
    }
    if (best > 2) continue;   // met on the way in, or, if there were a hole there, on the far side from within
    hits++;
    if (face < 0) { behind++; seen.push(to.map((v) => v.toFixed(1)).join(' ')); }
  }
  assert.ok(hits > 895, `${hits} rays met it`);
  assert.equal(behind, 0, `${behind} of ${hits} rays met the back of something, at ${seen.slice(0, 4)}`);
});

test('the skin\'s normals are its own: each within a right angle of the faces it belongs to, and the fins\' edges face ahead', () => {
  const { craft } = built[1], shell = new Set([ZONE.skin, ZONE.tiles, ZONE.fin]);
  let worst = 1, where = null, edges = 0;
  for (let i = 0; i < craft.idx.length; i += 3) {
    const k = craft.idx.slice(i, i + 3), [a, b, c] = k.map((j) => craft.at(j)), n = cross3(sub3(b, a), sub3(c, a)), area = len3(n);
    const long = Math.max(len3(sub3(b, a)), len3(sub3(c, a)), len3(sub3(c, b)));
    if (!shell.has(craft.tone[4 * k[0] + 3]) || area < 0.02 * long || area < 0.02 * long * long) continue;   // a sliver has no way of its own to face
    for (const j of k) { const d = dot3(craft.normal(j), n) / area; if (d < worst) { worst = d; where = craft.at(j); } }
  }
  assert.ok(worst > 0.2, `a normal ${worst.toFixed(2)} off its face at ${where}`);
  for (let i = 0; i < craft.corners; i++) {
    const p = craft.at(i);
    if (craft.tone[4 * i + 3] !== ZONE.fin || p[1] < 2 || p[1] > 5) continue;
    if (Math.abs(craft.mark[2 * i] - 0.15) < 1e-9) { edges++; assert.ok(craft.normal(i)[0] > 0.4, `the fin's edge at ${p} faces ${craft.normal(i)}`); }
  }
  assert.ok(edges > 8, `${edges} corners on the fins' edges`);
});

test('from the pilot\'s seat the outside is seen by the windows and no other way', () => {
  const { craft, glass } = built[1], m = pose({ gear: 0, probe: 0, aboard: 1 }), T = [], cabin = new Set([ZONE.cabin, ZONE.screen]);
  for (const s of [craft, glass]) {
    const at = Array.from({ length: s.corners }, (_, i) => moved(m[s.bone[i]], s.at(i)));
    for (let i = 0; i < s.idx.length; i += 3) { const k = s.idx[i], [a, b, c] = [at[k], at[s.idx[i + 1]], at[s.idx[i + 2]]]; if (len3(sub3(a, EYE)) < 7) T.push([a, sub3(b, a), sub3(c, a), s === glass ? 'pane' : cabin.has(s.tone[4 * k + 3]) ? 'cabin' : 'else']); }
  }
  let out = 0, panes = 0;
  const seen = [], n = 2500;
  for (let k = 0; k < n; k++) {
    const y = 1 - (2 * (k + 0.5)) / n, r = Math.sqrt(1 - y * y), a = k * 2.399963, d = [r * Math.cos(a), y, r * Math.sin(a)];
    let best = 1e9, what = 'nothing', pane = false;
    for (const [o, e1, e2, kind] of T) {
      const h = cross3(d, e2), det = dot3(e1, h);
      if (Math.abs(det) < 1e-12) continue;
      const s = sub3(EYE, o), u = dot3(s, h) / det;
      if (u < 0 || u > 1) continue;
      const q = cross3(s, e1), v = dot3(d, q) / det, t = dot3(e2, q) / det;
      if (v < 0 || u + v > 1 || t <= 0) continue;
      if (kind === 'pane') pane = true;
      else if (det > 0 && t < best) { best = t; what = kind; }   // a face seen from behind is not drawn
    }
    if (what === 'cabin' && best < 3) continue;
    if (pane) panes++; else { out++; seen.push(d.map((v) => v.toFixed(2)).join(' ')); }
  }
  assert.ok(panes > 0.1 * n, `only ${panes} of ${n} ways are out of a window`);
  assert.equal(out, 0, `${out} of ${n} ways lead out by no window, toward ${seen.slice(0, 4).join(' | ')}`);
});

test('the gear stows inside the skin, its doors open before a leg moves, and the big ones shut again behind it', () => {
  const { craft } = built[1], at = posed(craft, { gear: 0 }), stowed = new Set(['legN', 'pistonN', 'wheelN', 'legL', 'pistonL', 'wheelL', 'legR', 'pistonR', 'wheelR'].map((n) => BONE[n]));
  let out = 0;
  at.forEach((p, k) => { if (stowed.has(craft.bone[k]) && (p[1] < lowY(p[0], p[2]) - 0.02 || p[1] > topY(p[0], p[2]) + 0.02)) out = Math.max(out, lowY(p[0], p[2]) - p[1], p[1] - topY(p[0], p[2])); });
  assert.ok(out === 0, `something of the gear stands ${out.toFixed(2)} m out of the skin`);
  at.forEach((p, k) => {   // and each wheel in its bay, clear of the walls the doors shut in
    const n = BONES[craft.bone[k]], z = Math.abs(p[2]);
    if (/N$/.test(n) && /^(leg|piston|wheel)/.test(n)) assert.ok(p[1] < 0.1, `${n} through the bay's roof at ${p}: into the cockpit`);
    if (n === 'wheelN') assert.ok(p[0] > DOORS.nose.x[0] && p[0] < DOORS.nose.x[1] && z < DOORS.nose.z, `the nose wheel at ${p}`);
    if (n === 'wheelL' || n === 'wheelR') assert.ok(p[0] > DOORS.inner.x[0] && p[0] < DOORS.inner.x[1] && z > DOORS.inner.z[0] && z < DOORS.inner.z[1], `${n} at ${p}`);
  });
  assert.deepEqual([gearTravel(0).leg, gearTravel(0).small, gearTravel(0).big], [0, 0, 0]);
  assert.deepEqual([gearTravel(1).leg, gearTravel(1).small, gearTravel(1).big], [1, 1, 0]);
  for (let e = 0; e <= 1; e += 0.01) {
    const g = gearTravel(e);
    if (g.leg > 0.02) assert.ok(g.small > 0.85, `at ${e.toFixed(2)} the leg has moved and its door is ${g.small.toFixed(2)} open`);
    if (g.leg > 0.1 && g.leg < 0.9) assert.ok(g.big > 0.95, 'the big doors are out of the wheels\' way');
  }
  assert.ok(DOORS.inner.z[0] < DOORS.leg.z[0]);
});

test('the drive points where the swivel and the gimbal say', () => {
  const close = (a, b, what) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${what}: ${a}`));
  for (const side of [-1, 1]) {
    close(mouth(side).d, [-1, 0, 0], 'aft');
    close(mouth(side, { swivel: Math.PI / 2 }).d, [0, -1, 0], 'down');
    close(mouth(side, { swivel: 0.7 }).d, [-Math.cos(0.7), -Math.sin(0.7), 0], 'between');
    assert.ok(mouth(side, { gimbalPitch: 0.1 }).d[1] > 0.09, 'the gimbal that turns the nose up sends the exhaust up');
    assert.ok(mouth(side, { gimbalYaw: 0.1 }).d[2] > 0.09, 'and the one that turns it right sends it right');
  }
  // the bells set apart: the left one's push up and the right one's down, which is a roll to the right
  assert.ok(mouth(-1, { gimbalRoll: 0.1 }).d[1] < -0.09 && mouth(1, { gimbalRoll: 0.1 }).d[1] > 0.09, 'set apart, they roll it right');
  // the thrust turns the craft that way about its centre of mass: the push is against the exhaust, at the mouth
  const { p, d } = mouth(1, { gimbalPitch: 0.1 });
  assert.ok(p[0] * -d[1] - p[1] * -d[0] > 0, 'nose up is a turn from forward to up');
});

test('red to the left, green to the right, and a white light aft; the ports are alike on both sides', () => {
  const [left, right, ...rest] = navLights();
  assert.ok(left.p[2] < -SPAN / 2 + 1 && left.c[0] > 5 * left.c[1], 'red on the left wingtip');
  assert.ok(right.p[2] > SPAN / 2 - 1 && right.c[1] > 5 * right.c[0], 'green on the right');
  assert.ok(rest.some((l) => !l.blink && l.p[0] < -15 && l.c[0] === l.c[2]), 'white aft');
  const ports = thrusters(), n = ports.length / 2;
  for (let i = 0; i < n; i++) {
    const a = ports[i], b = ports[i + n];
    assert.deepEqual([a.p[0], a.p[1], -a.p[2]], b.p);
    assert.ok(Math.abs(a.d[2] + b.d[2]) < 1e-12 && Math.abs(len3(a.d) - 1) < 1e-12);
  }
  assert.ok(built[1].craft.tone.some((_, i) => i % 4 === 3 && built[1].craft.tone[i] === ZONE.tiles), 'and it has tiles');
  assert.ok(BELLY < 0 && NOSE > 0);
});

test('the shares the parts move by are orbit_craft.h\'s', () => {
  const h = core('orbit_craft.h').replace(/\/\*[\s\S]*?\*\//g, ''), body = h.slice(h.indexOf('OC_CRAFT_TURN_X = 0'), h.indexOf('OC_CRAFT_COUNT'));
  const names = [...body.matchAll(/\bOC_CRAFT_([A-Z_]+)\b/g)].map((m) => m[1].replace(/_DEG$/, '').toLowerCase().replace(/_([a-z])/g, (_, c) => c.toUpperCase()));
  assert.deepEqual(CRAFT_OUT, names);
});

const still = { t: 0, gear: 1, alpha: 0, qbar: 0, onFloor: false, height: null, up: [0, 1, 0], speed: 0, throttle: 0, swivel: 0, turnX: 0, turnY: 0, turnZ: 0, gimbalPitch: null, gimbalYaw: null, brake: 0, steer: 0, probe: 0 };
const fly = (m, from, to, dt, over = {}) => { let s; for (let t = from; t <= to + 1e-9; t += dt) s = m.step({ ...still, ...over, t }); return s; };

test('parts move by the flight\'s clock: the same at any frame rate, still when it stands, at once when it jumps', () => {
  for (const dt of [0.02, 0.05, 0.25]) {
    const m = new Motion();
    fly(m, 0, 0, 1);
    const half = fly(m, dt, TIMES.gear / 2, dt, { gear: 0 }).gear;
    assert.ok(Math.abs(half - 0.5) < 0.1 + dt / TIMES.gear, `half way at half time in steps of ${dt}: ${half}`);
    assert.equal(fly(m, TIMES.gear / 2 + dt, TIMES.gear + 1, dt, { gear: 0 }).gear, 0);
  }
  const m = new Motion();
  fly(m, 0, 1, 0.1);
  const mid = fly(m, 1.1, 2, 0.1, { gear: 0 }).gear;
  assert.ok(mid > 0 && mid < 1);
  assert.equal(m.step({ ...still, t: 2, gear: 0 }).gear, mid, 'the flight stands: so does the leg');
  assert.equal(m.step({ ...still, t: 900, gear: 0 }).gear, 0, 'the flight has jumped: the gear is up');
  assert.equal(m.step({ ...still, t: 1, gear: 1 }).gear, 1, 'and started again: it is down');
});

test('the surfaces turn the craft the way the core asks', () => {
  const air = { qbar: 8000, gear: 0 }, up = new Motion(), right = new Motion(), yaw = new Motion(), thin = new Motion();
  const e = fly(up, 0, 1, 0.02, { ...air, turnY: 1 }).elevon;
  assert.ok(e.every((d) => d < -0.9 * THROW.elevon), 'nose up: every trailing edge up');
  const r = fly(right, 0, 1, 0.02, { ...air, turnX: 1 }).elevon;
  assert.ok(r[0] > 0 && r[1] > 0 && r[2] < 0 && r[3] < 0, 'right wing down: the right ones up, the left ones down');
  assert.ok(fly(yaw, 0, 1, 0.02, { ...air, turnZ: 1 }).rudder.every((d) => d > 0.9 * THROW.rudder), 'nose right: the rudders to the right');
  assert.ok(fly(thin, 0, 1, 0.02, { gear: 0, qbar: 1, turnY: 1 }).elevon.every((d) => Math.abs(d) < 1e-9), 'no air to push on: they lie faired');
  // a trailing edge up is a corner of the elevon higher than it was
  const { craft } = built[0], at = posed(craft, { elevon: e }), k = craft.bone.findIndex((b, i) => b === BONE.elevonOutR && craft.at(i)[0] < -14.8);
  assert.ok(at[k][1] > craft.at(k)[1] + 0.3);
  assert.ok(turned(pose({ rudder: [0.2, 0.2] })[BONE.rudderR], [-1, 0, 0])[2] > 0.15, 'a rudder\'s trailing edge to the right');
});

test('a wheel on the runway takes up what the leg gives, turns as fast as it rolls, and a hard stop heats its brakes', () => {
  // the craft sunk by 0.11 m on its springs, level
  for (const g of GEAR) assert.ok(Math.abs(pressed(g, 2.89, [0, 1, 0]) - 0.11) < 1e-9);
  assert.equal(pressed(GEAR[0], 3.2, [0, 1, 0]), 0, 'off the ground, nothing');
  const high = [0.17, Math.sqrt(1 - 0.17 ** 2), 0];   // the floor's up, ten degrees toward the nose
  assert.ok(pressed(GEAR[1], 3.0, high) > 0 && pressed(GEAR[0], 3.0, high) === 0, 'nose high the main wheels are down and the nose wheel is not');
  const m = new Motion(), roll = { height: 2.89, onFloor: true, speed: 60 };
  fly(m, 0, 1, 0.02, roll);
  assert.ok(Math.abs(m.rate[1] * GEAR[1].wheel - 60) < 1e-9);
  assert.equal(m.heat[0], 0, 'rolling free they stay cold');
  let v = 80;
  for (let t = 1.02; v > 0; t += 0.02) { m.step({ ...still, ...roll, t, speed: v, brake: 1 }); v -= 5 * 0.02; }
  assert.ok(m.heat[0] > 0.6 && m.heat[0] <= 1, `after a stop from 80 m/s, ${m.heat[0].toFixed(2)}`);
});
