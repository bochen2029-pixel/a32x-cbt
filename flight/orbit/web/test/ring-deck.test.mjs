// The flight deck in plain numbers (ring-deck-plan.js, -light, -crew, -sun): what stands on it is clear of where craft fly, its light
// comes from its lamps, its people keep behind the fence while a drive is lit and walk through nothing, and the Sun reaches it just where a
// straight line to it is clear. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { AUTOLAND } from '../src/autoland-hud.js';
import { RING } from '../src/core.js';
import { CREW, FIRST, SIZE, TROT, WALK, crewClock, dayCrew, longest, padCrew } from '../src/ring-deck-crew.js';
import { approachEye } from '../src/autoland-math.js';
import { MOST, PAD_MAP, POOL, bakeDeck, bakeMast, dec, mastLight, mouthLight } from '../src/ring-deck-light.js';
import {
  CLUTTER, FENCE, FLUSH, HALF_C, HALF_S, MAST, MASTS, PADS, PAD_R, ROUND_PAD, SHEDS, WALK_HANGAR, WALK_MAST, WAY, flush, inRing, lamps, mayStand, onDeck, standing, standsAt,
} from '../src/ring-deck-plan.js';
import { deckOver } from '../src/ring-deck-sun.js';

const near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, `${what}: ${a}, ${b}`);

test('the deck is the core\'s: its size, its pads, and a place there and back', () => {
  assert.deepEqual([HALF_S * 2, HALF_C * 2, PAD_R, PADS.length], [RING.deck.arc, RING.width, RING.deck.padRadius, RING.deck.pads]);
  assert.deepEqual(PADS, [-400, 0, 400]);
  for (const p of [[0, 0, 0], [-730, 480, 12], [400, -3, 24], [749, -499, 0]]) onDeck(inRing(...p)).forEach((v, i) => near(v, p[i], 1e-6, 'a place'));
  near(Math.hypot(inRing(100, 5, 0)[0], inRing(100, 5, 0)[2]), RING.floor, 1e-9, 'on the core\'s floor');
});

test('nothing stands in the way in, on a pad, or higher than it may', () => {
  const all = standing();
  assert.ok(all.length > 400, `${all.length} things stand`);
  for (const b of all) {
    let least = Infinity;   // over every place of it, by half metres
    for (let s = b.s0; s <= b.s1 + 1e-9; s += Math.max(0.25, Math.min(0.5, b.s1 - b.s0 || 1))) for (let c = b.c0; c <= b.c1 + 1e-9; c += Math.max(0.25, Math.min(0.5, b.c1 - b.c0 || 1))) least = Math.min(least, mayStand(s, c));
    assert.ok(b.h1 <= least, `a ${b.what} ${b.h1.toFixed(1)} m high at s ${b.s0.toFixed(0)}, c ${b.c0.toFixed(0)}, where ${least} may stand`);
  }
  assert.deepEqual([mayStand(0, 0), mayStand(200, WAY - 1), mayStand(200, WAY + 5) < 4, mayStand(200, 60) < 25], [0, 0, true, true]);
  assert.equal(standsAt(MASTS[0].s, MASTS[0].c) > 11, true, 'and what stands is answered for');
});

test('a craft on its way down passes everything by 21 m and more, and 15 m to a side of its line by 10', () => {
  // the craft as its ends and its wingtips, m from its middle: ahead, across, up (docking's shape: 34 m by 18)
  const shape = [[16.7, 0, 0], [-17.6, 0, 0], [-9, 9, -0.6], [-9, -9, -0.6], [-15, 3.4, 4.5], [-15, -3.4, 4.5], [0, 0, -3]];
  const all = standing(), slope = Math.tan((AUTOLAND.glide * Math.PI) / 180);
  const least = (side) => {
    let best = Infinity, who = '';
    for (const pad of PADS) {
      const at = [];
      for (let out = 1100; out >= 0; out -= 10) at.push([pad + out, 20 + out * slope]);        // the glide path to the hover
      for (let h = 20; h >= 3; h -= 1) at.push([pad, h]);                                       // and down
      for (const [s, h] of at) for (const turn of [1, -1]) for (const [x, y, z] of shape) {
        const p = [s + turn * x, side + y, h + z];
        if (p[0] > HALF_S + 20) continue;
        for (const b of all) { const d = Math.hypot(Math.max(b.s0 - p[0], 0, p[0] - b.s1), Math.max(b.c0 - p[1], 0, p[1] - b.c1), Math.max(b.h0 - p[2], 0, p[2] - b.h1)); if (d < best) { best = d; who = `${b.what} at ${b.s0.toFixed(0)}, ${b.c0.toFixed(0)}`; } }
      }
    }
    return [best, who];
  };
  const [line, a] = least(0), [off, b] = least(15);
  assert.ok(line > 21, `on its line ${line.toFixed(1)} m from a ${a}`);
  assert.ok(off > 10, `15 m off it ${off.toFixed(1)} m from a ${b}`);
});

test('the walk\'s hangar and mast are drawn where the walk\'s core has them, once it does', (t) => {
  const h = readFileSync(new URL('../../core/orbit_walk.h', import.meta.url), 'utf8'), of = (n) => { const m = h.match(new RegExp(`#define ${n}\\s+([-0-9.]+)`)); return m && Number(m[1]); };
  if (of('OC_WALK_HANGAR_S0_M') === null) { t.skip('the walk\'s deck is not in the core yet'); return; }
  const mid = (RING.deck.angle * Math.PI / 180) * RING.floor;
  near(WALK_HANGAR.s0 + mid, of('OC_WALK_HANGAR_S0_M'), 1e-6, 'its back wall'); near(WALK_HANGAR.s1 + mid, of('OC_WALK_HANGAR_S1_M'), 1e-6, 'its mouth');
  assert.deepEqual([WALK_HANGAR.c0, WALK_HANGAR.c1, WALK_HANGAR.tall], [of('OC_WALK_HANGAR_C0_M'), of('OC_WALK_HANGAR_C1_M'), of('OC_WALK_HANGAR_TALL_M')]);
  near(WALK_MAST.s + mid, of('OC_WALK_MAST_S_M'), 1e-6, 'the mast'); assert.deepEqual([WALK_MAST.c, WALK_MAST.tall], [of('OC_WALK_MAST_C_M'), of('OC_WALK_MAST_M')]);
});

test('every pool of light lies under its lamp and every thing in the way of one throws its shadow', () => {
  const w = 1024, h = 684, map = bakeDeck(w, h), at = (s, c) => { const i = Math.floor(((s + HALF_S) / (2 * HALF_S)) * w), j = Math.floor(((c + HALF_C) / (2 * HALF_C)) * h), k = (j * w + i) * 4; return [dec(map[k]), dec(map[k + 1]), dec(map[k + 2]), map[k + 3] / 255]; };
  assert.deepEqual(bakeDeck(256, 171), bakeDeck(256, 171), 'the same every time');
  // under a road's lamp far from any other light, what the lamp gives level plating: power over its height squared
  const all = lamps(), alone = all.filter((l) => l.post && l.h < 8 && Math.abs(l.s) < 700 && !SHEDS.some((q) => Math.abs(l.s - (q.s0 + q.s1) / 2) < 80) && Math.abs(l.s) > 60 && Math.abs(l.c) < 90);
  assert.ok(alone.length > 20);
  for (const l of alone) { const v = at(l.s, l.c)[0]; assert.ok(v > 0.75 * (l.power / l.h ** 2) * l.colour[0] && v < 1.6 * (l.power / l.h ** 2) * l.colour[0], `under a post at ${l.s}: ${v.toFixed(2)} of ${(l.power / l.h ** 2).toFixed(2)}`); }
  for (const l of alone.slice(0, 12)) assert.ok(at(l.s + 20, l.c)[0] < 0.45 * at(l.s, l.c)[0], 'dark between two of them');
  // the way in lies between the roads' lamps, dark but for the pads' own floods, which are not in this map
  for (let s = -700; s < 700; s += 37) assert.ok(at(s, 0)[0] < 0.03, `the way at ${s}: ${at(s, 0)[0]}`);
  // a shed's side wall keeps its lamps in: bright before its mouth, dark behind it
  for (const q of SHEDS) { const c = (q.c0 + q.c1) / 2; assert.ok(at(q.s1 + 6, c)[0] > 4 * at(q.s0 - 7, c)[0], `before a shed ${at(q.s1 + 6, c)[0].toFixed(2)}, behind it ${at(q.s0 - 7, c)[0].toFixed(3)}`); }
  // under the crates there is less sky
  for (const b of CLUTTER.filter((x) => x.h0 === 0 && x.l > 2).slice(0, 20)) assert.ok(at(b.s, b.c)[3] < 0.6, `under a crate the sky is ${at(b.s, b.c)[3]}`);
  // a lit wall as a source: half the sky close against it, a part of it by the solid angle further off
  near(mouthLight(0.4, 0, 1e5, 1e5), 0.5, 0.01, 'close against an endless lit wall');
  assert.ok(mouthLight(20, 0, 39, 31) > 2.5 * mouthLight(80, 0, 39, 31) && mouthLight(20, 0, 39, 31) < 0.5);
});

test('a pad\'s four floods cross on it, alike from every side, and the fences stand in their light', () => {
  const n = 256, m = bakeMast(n), all = bakeMast(n, true), v = (x, y) => dec(m[Math.floor(((y + PAD_MAP) / (2 * PAD_MAP)) * n) * n + Math.floor(((x + PAD_MAP) / (2 * PAD_MAP)) * n)]);
  const sum = (x, y) => mastLight(x, y) + mastLight(-x, y) + mastLight(x, -y) + mastLight(-x, -y);
  for (let a = 0; a < 6.28; a += 0.3) for (const r of [0, 12, 24]) assert.ok(sum(r * Math.cos(a), r * Math.sin(a)) > 0.75 * sum(0, 0), 'even over the pad');
  assert.ok(sum(0, 0) > 4 * POOL.on * 0.9 && sum(0, 0) < MOST && sum(100, 0) < 0.06 * sum(0, 0), `${sum(0, 0).toFixed(2)} at its middle, ${sum(100, 0).toFixed(3)} 100 m off`);
  // behind a fence, seen from the mast across the pad, it is darker than by the gap in it
  const behind = (a) => v((FENCE.r + 2.6) * Math.sin(a), -(FENCE.r + 2.6) * Math.cos(a));
  assert.ok(behind(-0.35) < 0.6 * mastLight((FENCE.r + 2.6) * Math.sin(-0.35), -(FENCE.r + 2.6) * Math.cos(-0.35)), 'a fence\'s shadow');
  const mid = (n / 2) * n + n / 2;
  near(dec(all[mid]), sum(PAD_MAP / n, PAD_MAP / n), 0.05, 'the low tier\'s map is the four together');
  assert.equal(MASTS.length, 12);
  for (const q of MASTS) assert.ok(Math.hypot(q.head[0] - PADS[q.pad], q.head[1]) < Math.hypot(q.s - PADS[q.pad], q.c) && q.head[2] < MAST.tall, 'each leans in over its pad');
});

test('the flush lamps: a ring to a pad, a thread up the middle clear of them, and none where another lies', () => {
  const all = flush(), of = (k) => all.filter((l) => l.kind === k);
  assert.deepEqual([of(FLUSH.rim).length, of(FLUSH.ring).length], [48 * 3, 12 * 3]);
  for (const l of of(FLUSH.thread)) assert.ok(l.c === 0 && PADS.every((p) => Math.abs(l.s - p) > 33));
  for (const l of of(FLUSH.edge)) assert.equal(Math.abs(l.c), WAY);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) assert.ok(Math.hypot(all[i].s - all[j].s, all[i].c - all[j].c) > 0.4, `two lamps in one place: ${JSON.stringify([all[i], all[j]])}`);
});

test('the pad\'s crew wait behind the fence while a drive is lit, then each comes to a place of their own and walks through nothing', () => {
  for (let pad = 0; pad < PADS.length; pad++) for (const heading of [0, Math.PI, 0.03]) {
    const craft = { s: PADS[pad] + 0.9, c: -0.7, heading };
    for (const q of [...padCrew(pad, 0, craft).people, ...padCrew(pad, FIRST, craft).people, ...padCrew(pad, FIRST, craft).trucks]) assert.ok(Math.hypot(q.s - PADS[pad], q.c) > FENCE.r + 1.3, `${q.what || q.type} waits ${Math.hypot(q.s - PADS[pad], q.c).toFixed(1)} m off`);
    for (let g = 0; g < longest() + 5; g += 0.4) for (const q of [...padCrew(pad, g, craft).people, ...padCrew(pad, g, craft).trucks]) assert.equal(standsAt(q.s, q.c, 3.4), 0, `${q.what || q.type} at ${g.toFixed(1)} s walks through what stands at ${q.s.toFixed(1)}, ${q.c.toFixed(1)}`);
    const there = padCrew(pad, longest(), craft);
    assert.ok(there.people.every((q) => q.there), 'all at their places in the end');
    for (let i = 0; i < there.people.length; i++) for (let j = i + 1; j < there.people.length; j++) assert.ok(Math.hypot(there.people[i].s - there.people[j].s, there.people[i].c - there.people[j].c) > 0.6, 'and no two in one');
    for (const q of there.trucks) { const ch = Math.cos(heading), sh = Math.sin(heading), x = (q.s - craft.s) * ch + (q.c - craft.c) * sh, y = -(q.s - craft.s) * sh + (q.c - craft.c) * ch; assert.ok(Math.abs(y) > 9 + 1.4 || Math.abs(x) > 18, `the ${q.type} stands clear of the wing: ${x.toFixed(1)}, ${y.toFixed(1)}`); }
    // a truck goes round its corners: it never turns by more than its wheels could have it, nor jumps
    let last = padCrew(pad, 0, craft).trucks;
    for (let g = 0.1; g < longest() + 5; g += 0.1) { const now = padCrew(pad, g, craft).trucks; now.forEach((q, i) => { const by = Math.abs(Math.atan2(Math.sin(q.turn - last[i].turn), Math.cos(q.turn - last[i].turn))); assert.ok(by < 0.16 && Math.hypot(q.s - last[i].s, q.c - last[i].c) < 0.6, `the ${q.type} at ${g.toFixed(1)} s turns ${(by * 57.3).toFixed(0)} degrees in a tenth of a second`); }); last = now; }
  }
  // the clock of it: on while the drive is out, back when it is lit, and never before the start
  let g = 0;
  for (let i = 0; i < 100; i++) g = crewClock(g, 0.5, { down: true, lit: false });
  near(g, 50, 1e-9, 'fifty seconds in');
  for (let i = 0; i < 100; i++) g = crewClock(g, 0.5, { down: true, lit: true });
  assert.equal(g, 0, 'all out again');
  assert.ok(longest() < 65 && longest() / (TROT / WALK) < 35, `at work within ${longest().toFixed(0)} s, clear within ${(longest() / (TROT / WALK)).toFixed(0)}`);
  assert.equal(CREW.length, 9);
});

test('once the crew are at work no truck stands between the autoland\'s eye and the craft', () => {
  for (let pad = 0; pad < PADS.length; pad++) for (const [heading, off] of [[Math.PI, 0], [Math.PI, 1.5], [0, 0]]) {
    const craft = { s: PADS[pad] + off, c: off, heading }, place = inRing(craft.s, craft.c, 2.2), e = onDeck(approachEye({ place, velocity: [0, 0, 0], pad, toGo: 0 }).eye);
    assert.ok(e[0] > craft.s + 25 && e[1] > 15 && e[2] < 9, `the eye stands spinward of the craft and to its plus-c side, low: ${e.map((v) => v.toFixed(0))}`);
    // seen from there, each by the angles it fills: one that shares any with the craft stands beyond it
    const D = 180 / Math.PI, way = (s, c) => Math.atan2(c - e[1], s - e[0]), span = (pts) => { const at = way(craft.s, craft.c), a = pts.map(([s, c]) => Math.atan2(Math.sin(way(s, c) - at), Math.cos(way(s, c) - at)) * D); return [Math.min(...a), Math.max(...a)]; };
    const ch = Math.cos(heading), own = span([[17, 0], [-17.6, 0], [-9, 9], [-9, -9]].map(([x, y]) => [craft.s + x * ch, craft.c + y]));
    for (const q of padCrew(pad, longest(), craft).trucks) {
      const [mid, l, w] = SIZE[q.type], sn = Math.sin(q.turn), cs = Math.cos(q.turn), corners = [[mid - l / 2, -w], [mid + l / 2, -w], [mid - l / 2, w], [mid + l / 2, w]].map(([x, y]) => [q.s + x * cs - y * sn, q.c + x * sn + y * cs]), its = span(corners);
      const shared = Math.min(own[1], its[1]) - Math.max(own[0], its[0]), nearer = Math.min(...corners.map(([s, c]) => Math.hypot(s - e[0], c - e[1]))) < Math.hypot(craft.s - e[0], craft.c - e[1]);
      assert.ok(!(shared > 0.5 && nearer), `the ${q.type}, ${its.map((v) => v.toFixed(0))} degrees, before the craft, ${own.map((v) => v.toFixed(0))}`);
    }
  }
});

test('the rest of the deck\'s day keeps off the pads and the way, and out of a landing\'s', () => {
  assert.deepEqual(dayCrew(812.4, 1), dayCrew(812.4, 1), 'the same people at the same moment');
  for (let t = 0; t < 900; t += 13) for (const held of [-1, 0, 1, 2]) {
    const d = dayCrew(t, held);
    for (const q of [...d.people, ...d.trucks]) {
      assert.ok(Math.abs(q.c) > WAY + 6 && Math.abs(q.s) < HALF_S && Math.abs(q.c) < HALF_C && PADS.every((p) => Math.hypot(q.s - p, q.c) > ROUND_PAD), `someone at ${q.s.toFixed(0)}, ${q.c.toFixed(0)}`);
    }
    for (const q of d.trucks) assert.equal(standsAt(q.s, q.c, 3.4), 0, `a ${q.type} drives through what stands at ${q.s.toFixed(0)}, ${q.c.toFixed(0)}`);
    if (held >= 0) for (const q of d.trucks) assert.ok(Math.abs(q.s - PADS[held]) > 40 || Math.abs(q.c) > 100, 'no truck before the pad of a landing');
  }
});

test('the Sun reaches the deck just where a straight line to it is clear, in either world', () => {
  // the line walked in 2 m steps through the solid shapes: the side walls, the bulkheads or the yokes
  const D = Math.PI / 180, A = RING.deck.angle * D, B = HALF_S / RING.floor, T = RING.deck.bulkhead / RING.floor;
  const clear = (p, d, open) => {
    for (let t = 1; t < 11000; t += 2) {                                    // to the wheel's far side, where its floor may be in the way
      const q = [p[0] + t * d[0], p[1] + t * d[1], p[2] + t * d[2]], r = Math.hypot(q[0], q[2]), y = Math.abs(q[1]);
      if (y >= HALF_C) return r < RING.rim;                                 // at the band's face: over the wall's top, or into it
      if (r < RING.rim) continue;
      if (r > RING.floor + 1) return false;
      const a = Math.atan2(q[0], q[2]) - A, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      if (!open && off > B && off < B + T && r > RING.roof) return false;
      if (open && r > RING.yoke.r0 && r < RING.yoke.r1) { const k = Math.round((a + A) / (Math.PI / 3)) * Math.PI / 3; if (Math.abs(r * Math.sin(a + A - k)) < RING.yoke.half) return false; }
    }
    return true;
  };
  for (const open of [true, false]) {
    let lit = 0, dark = 0;
    for (let i = 0; i < 1500; i++) {
      const s = ((i * 0.6180339887) % 1 - 0.5) * 1480, c = ((i * 0.7548776662) % 1 - 0.5) * 980, el = (((i * 0.5698402909) % 1) * 2 - 1) * 40 * D, az = A + s / RING.floor + Math.PI + (((i * 0.3819660112) % 1) * 2 - 1) * 1.5;
      const p = inRing(s, c, 1), d = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)], v = deckOver(p, d, open), w = clear(p, d, open);
      if (v > 0.05 && v < 0.95) continue;                                    // at a shadow's soft edge
      if (open && w && v < 0.7) continue;                                    // a spoke's lattice, which the walked line has not
      assert.equal(v > 0.5, w, `${open ? 'open' : 'roofed'}: at s ${s.toFixed(0)}, c ${c.toFixed(0)} the numbers say ${v.toFixed(2)}, the line ${w ? 'is clear' : 'is cut'}`);
      if (w) lit++; else dark++;
    }
    assert.ok(lit > 300 && dark > 300, `${lit} lit, ${dark} dark`);
  }
});

test('no shader of the deck\'s leans on what GLSL leaves undefined or loose', () => {
  const dir = new URL('../src/', import.meta.url), found = [];
  const check = (name, source) => {
    for (const m of source.matchAll(/\/\/[^\n`]*\$\{[^\n]*/g)) found.push(`${name}: a value in a comment, which the build leaves behind when it takes the comment out: ${m[0].slice(0, 60)}`);
    const text = source.replace(/\/\/.*$/gm, '');
    for (const m of text.matchAll(/smoothstep\(\s*(-?[0-9.]+)\s*,\s*(-?[0-9.]+)\s*,/g)) if (Number(m[1]) >= Number(m[2])) found.push(`${name}: ${m[0]}`);
    for (const m of text.matchAll(/(?<!Math\.)\bpow\(/g)) { const rest = text.slice(m.index + 4); if (!/^(max\(|abs\(|clamp\(|face,|[0-9.]+ \/ d,)/.test(rest)) found.push(`${name}: pow(${rest.slice(0, 40)}`); }
    // a card owes sine and cosine to 1 part in 2,048 only: never of a place at the floor's radius
    for (const m of text.matchAll(/\b(r|rr|RF) \* (sin|cos)\(/g)) if (!/Math\./.test(text.slice(m.index, m.index + 20))) found.push(`${name}: ${m[0]}`);
  };
  for (const f of readdirSync(dir).filter((x) => /^ring-deck/.test(x))) check(f, readFileSync(new URL(f, dir), 'utf8'));
  assert.deepEqual(found, []);
  check('made up', 'smoothstep(1.0, 0.5, x) + pow(1.0 - c, 5.0) + r * sin(a)\n// every ${n} s');
  assert.equal(found.length, 4, 'the check finds one of each');
});
