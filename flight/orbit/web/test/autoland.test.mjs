// The autoland on the page, without a browser: AUTOLAND does what makes sense from where the craft is and says why when it
// does nothing; the gates stand on the glide path the header gives; the eye keeps the craft and the pad in the part of the
// screen that is free, all the way down, on a desktop and on a phone either way up, and never jumps; the instrument reads
// what the readouts say; and an approach is judged the same however fast the frames come. The flight is a made-up one
// (rehearsal.mjs); the core's own is held to the same path in autoland-core.test.mjs. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AL_NO, AL_PH, AL_WO, AUTOLAND, aboutTheDeck, DOT, STEPS, autolandCommand, autolandLines, autolandStatus, byHand, engagedText, onApproach, padText, phaseLabel, phaseOf, refusedText, wavedText } from '../src/autoland-hud.js';
import {
  DECIDE_OUT, EYE, FIX_OUT, GATE, ROUND, SLOPE, approachEye, behindYoke, cockpitLook, deckNoon, gateCorners, gateList, leftToGo, overPad, padAngle, pathHeight, standEye, waysAt, wheelView,
} from '../src/autoland-math.js';
import { EVERY_M, Flown, LENS, PARTS, goText, lensFor, offCentre, offText, placePanel, readings, through } from '../src/autoland-score.js';
import { AUTO, PH, RING, SAS } from '../src/core.js';
import { DECK, DECK_NO, DECK_OUT, DECK_V } from '../src/deck-hud.js';
import { between } from '../src/eye.js';
import { add, cross, dot, length, scale, sub, unit } from '../src/frames.js';
import { HELP } from '../src/input.js';
import { AIR_TOP_M, WORLD_CLEAR_M, worldText } from '../src/ring-air.js';
import { LAND, rehearse } from './rehearsal.mjs';

const R2D = 180 / Math.PI, near = (a, b, eps, what = '') => assert.ok(Math.abs(a - b) <= eps, `${what} ${a} is not ${b} within ${eps}`);

// Near the Ring, the crew flying, nothing touched: the readouts a test starts from.
const S = {
  t: 800, auto: AUTO.crew, phase: PH.orbit, sas: SAS.hold, crashed: 0, peri: 499700, ringRange: 24600, portRange: 24300, vrelE: 0.2, vrelN: 0.1, vrelU: 0, prop: 4388,
  throttle: 0, gear: 1, g: 0,
};
const A = { phase: 0, pad: 1, toGo: 0, time: 0, gs: 0, loc: 0, speed: 0, speedRef: 0, height: 500, sink: 0, pull: 0, propUsed: 0, propNeed: 0, refused: 0, waved: 0, fdValid: 0, fdAlong: 0, fdAcross: 0, fdVertical: 0 };
const D = Object.fromEntries(DECK_OUT.map((n) => [n, 0]));
const OPEN = { open: 1, sigma: 0, pressure: 0 }, ROOFED = { open: 0, sigma: 0, pressure: 0 };

// ---- the path -----------------------------------------------------------------------------------------------------------

test('the gates stand on the header\'s glide path: every 200 m of it, the fix\'s first, the decision point\'s in its place, each a dot wide and high', () => {
  const g = gateList();
  assert.equal(g[0].kind, 'fix');
  near(g[0].h, AUTOLAND.fix, 1e-9, 'the fix\'s height');
  const decide = g.find((q) => q.kind === 'decide');
  near(decide.h, AUTOLAND.decide, 1e-9, 'the decision point\'s');
  near((AUTOLAND.fix - DECK.hover) / FIX_OUT, Math.tan(AUTOLAND.glide / R2D), 1e-12, 'the slope');
  for (let i = 1; i < g.length; i++) assert.ok(g[i].s < g[i - 1].s, 'in the order they are flown');
  const plain = g.filter((q) => q.kind === 'gate');
  for (const q of plain) { const along = q.s / Math.cos(AUTOLAND.glide / R2D); near(along, Math.round(along / 200) * 200, 1e-6, 'a gate every 200 m along the path'); }
  assert.equal(GATE.every, 200);
  assert.ok(g.filter((q, i) => i && g[i - 1].s - q.s > 285).length === 0, 'and none left out but where the fix or the decision point has one');
  assert.ok(g.length >= 14 && g.at(-1).s > 100, `${g.length} gates, the last ${g.at(-1).s} m out`);
  for (const pad of [0, 1, 2]) for (const q of g) {
    const c = gateCorners(pad, q), mid = overPad(pad, q.s, q.h), v = waysAt(mid);
    near(RING.floor - Math.hypot(mid[0], mid[2]), pathHeight(q.s), 1e-9, 'its middle on the path');
    near(length(sub(c[1], c[0])), 2 * DOT.loc, 1e-6, 'two dots wide, one each side');
    near(length(sub(c[3], c[0])), 2 * DOT.gs, 1e-6, 'and high');
    const way = [v.spin[0] * -1 - v.up[0] * SLOPE, 0, v.spin[2] * -1 - v.up[2] * SLOPE];   // down the path, against the spin
    for (const [a, b] of [[c[0], c[1]], [c[0], c[3]]]) near(dot(unit(sub(b, a)), unit(way)), 0, 1e-9, 'square to the way the craft goes');
  }
});

test('the floor curves up under the path: at the fix the pad is above the craft\'s own horizon, and over the pad straight under it', () => {
  const up = (s, h) => { const p = overPad(1, s, h), v = waysAt(p), d = unit(sub(overPad(1, 0, 0), p)); return Math.asin(dot(d, v.up)) * R2D; };
  assert.ok(up(FIX_OUT, AUTOLAND.fix) > 10, `the pad ${up(FIX_OUT, AUTOLAND.fix).toFixed(1)} degrees up at the fix`);
  near(up(0, DECK.hover), -90, 1e-6, 'under the hover');
  // spinward of the pad, s grows the way the wheel turns
  near(padAngle(1), RING.deck.angle / R2D, 1e-12, 'the middle pad in the middle of the deck');
  assert.ok(Math.atan2(overPad(1, 100, 0)[0], overPad(1, 100, 0)[2]) > padAngle(1));
});

// ---- where the eye is ------------------------------------------------------------------------------------------------------

// Where a point is on a screen W by H, by the eye approachEye gives, its lens and the panel as placed: CSS pixels.
function screens() {
  const SIZES = [
    { name: 'a desktop', W: 1280, H: 720, at: { top: 66, left: 262 } }, { name: 'a large one', W: 1920, H: 1080, at: { top: 66, left: 262 } }, { name: 'a small window', W: 900, H: 600, at: { top: 66, left: 262 } },
    { name: 'a window whose buttons come down to the panel', W: 1000, H: 640, at: { top: 66, left: 262, right: 804 } }, { name: 'the tour\'s words over it', W: 1280, H: 720, at: { top: 66, told: 156, left: 262 } },
    { name: 'a phone', W: 390, H: 664, at: { top: 62, low: 490, touch: true } }, { name: 'a phone with the tour\'s words', W: 390, H: 664, at: { top: 8, told: 103, low: 490, touch: true } }, { name: 'a phone on its side', W: 750, H: 342, at: { top: 60, low: 200, under: 252, right: 690, touch: true } },
  ];
  return SIZES.map(({ name, W, H, at }) => { const panel = placePanel(W, H, at), lens = lensFor(H, panel.free); return { name, W, H, at, panel, lens, off: offCentre(W, H, panel.free, lens) }; });
}
function onScreen(e, p, { W, H, lens }) {
  const f = unit(sub(e.target, e.eye)), right = unit(cross(f, e.up)), up = cross(right, f), d = sub(p, e.eye), z = dot(d, f), k = H / 2 / Math.tan(lens / 2 / R2D);
  return z <= 0 ? null : [W / 2 + (dot(d, right) / z) * k, H / 2 - (dot(d, up) / z) * k];
}
const eyeAt = (r, s, look) => approachEye({ place: r.place, velocity: r.velocity, pad: 1, toGo: r.autoland.toGo, aspect: s.W / s.H, off: s.off, room: s.off.room }, look);

test('the eye keeps the craft, whole, and the pad in the part of the screen that is free, from the fix to the pad, on every screen', () => {
  for (const s of screens()) {
    const { x, y, w, h } = s.panel.free;
    for (let t = 0; t <= LAND.touchAt() + 1; t += 0.5) {
      const r = rehearse(t), e = eyeAt(r, s), c = onScreen(e, r.place, s), p = onScreen(e, overPad(1, 0, 0), s);
      assert.ok(c && c[0] > x && c[0] < x + w && c[1] > y && c[1] < y + h, `${s.name}, ${t} s: the craft at ${c && c.map(Math.round)}, free ${[x, y, w, h].map(Math.round)}`);
      const [over, under] = s.at.told && s.at.touch ? [s.at.top, y + h + 12] : [y, y + h];   // on a phone the tour's words leave too little for both: the craft is kept, the pad may go under them
      assert.ok(p && p[0] > x && p[0] < x + w && p[1] > over - 2 && p[1] < under, `${s.name}, ${t} s: the pad at ${p && p.map(Math.round)}`);
      // its nose, its wingtips and the tops of its fins clear of the panel
      for (const [a, b, u] of [[16, 0, 0], [-14, 9, 0], [-14, -9, 0], [-14.6, 3.9, 5.1]]) {
        const q = onScreen(e, [0, 1, 2].map((i) => r.place[i] + r.fwd[i] * a + r.right[i] * b - r.down[i] * u), s), pn = s.panel;
        assert.ok(q && !(q[0] > pn.x && q[0] < pn.x + pn.w && q[1] > pn.y && q[1] < pn.y + pn.h), `${s.name}, ${t} s: part of the craft under the panel, at ${q && q.map(Math.round)}`);
      }
    }
  }
});

test('as the craft slows to its hover the pad is seen past it, not behind it', () => {
  const s = screens()[0];
  for (let t = 0; t < LAND.hoverAt(); t += 0.5) {
    const r = rehearse(t), e = eyeAt(r, s), to = unit(sub(r.place, e.eye)), pad = unit(sub(overPad(1, 0, 0), e.eye));
    if (r.autoland.toGo < 60) break;   // over it, all but
    const apart = Math.acos(dot(to, pad)) * R2D;
    assert.ok(apart > 6, `${t} s, ${r.autoland.toGo.toFixed(0)} m out: ${apart.toFixed(1)} degrees between the craft and the pad`);
  }
});

test('the eye never jumps: from out by the hub to the pad it moves with the craft and turns no faster than a watcher can follow', () => {
  const s = screens()[0], dt = 0.05;
  let was = null, worst = { turn: 0, slip: 0 };
  for (let t = -100; t <= LAND.touchAt() + 2; t += dt) {
    const r = rehearse(t), e = eyeAt(r, s), way = unit(sub(e.target, e.eye)), from = sub(e.eye, r.place), v = waysAt(r.place);
    const seen = { way: [dot(way, v.spin), dot(way, v.axis), dot(way, v.up)], from: [dot(from, v.spin), dot(from, v.axis), dot(from, v.up)] };   // against the floor under the craft
    if (was) {
      worst.turn = Math.max(worst.turn, (Math.acos(Math.min(1, dot(seen.way, was.way))) * R2D) / dt);
      worst.slip = Math.max(worst.slip, length(sub(seen.from, was.from)) / dt);
    }
    was = seen;
    const floor = RING.floor - Math.hypot(e.eye[0], e.eye[2]);
    assert.ok(floor > 1.5, `${t.toFixed(2)} s: the eye ${floor} m over the floor`);
    if (t > 0) assert.ok(Math.abs(e.eye[1]) < RING.width / 2, 'inside the walls');
  }
  assert.ok(worst.turn < 12, `it turns at ${worst.turn.toFixed(1)} degrees a second`);
  assert.ok(worst.slip < 14, `and moves against the craft at ${worst.slip.toFixed(1)} m/s`);
  // nor as the craft drifts over the pad's middle, or a person flies on past it: a hair past is not a whole turn of the wheel to go
  const step = 0.05;   // m
  let last = null, most = 0;
  for (let toGo = 30; toGo > -900; toGo -= step) {
    const place = overPad(1, toGo, 20), v = waysAt(place), e = approachEye({ place, velocity: [0, 0, 0], pad: 1, toGo, aspect: s.W / s.H, off: s.off, room: s.off.room }), way = unit(sub(e.target, e.eye));
    const seen = [dot(way, v.spin), dot(way, v.axis), dot(way, v.up)];
    if (last) most = Math.max(most, (Math.acos(Math.min(1, dot(seen, last))) * R2D) / step);
    last = seen;
  }
  assert.ok(most < 1, `over the pad and on, it turns ${most.toFixed(2)} degrees a metre`);
});

test('the eye goes over from the page\'s own view to the approach\'s without a jump, a somersault or a tilt, even where the one\'s up is the other\'s down', () => {
  const page = { eye: [0, 0, 0], target: [0, 50, -5], up: [0, 0, 1] }, square = ([f, u]) => near(dot(f, u), 0, 1e-9, 'its up is square to its way');
  const ways = (p) => [unit(sub(p.target, p.eye)), unit(p.up)];
  assert.equal(between(page, page, 0), page);
  // over the deck, the wheel's up at every angle to the Earth's
  for (let deg = 0; deg <= 180; deg += 15) {
    const a = deg / R2D, deck = { eye: [40, 10, 30], target: [40 - 100 * Math.cos(a), 10, 30 + 100 * Math.sin(a)], up: [Math.sin(a), 0, Math.cos(a)] };
    const from = ways(page), to = ways(between(page, deck, 1));
    near(length(sub(to[0], ways(deck)[0])), 0, 1e-12, 'there at the end');
    // one turn, evenly: each hundredth of the way turns the view as far as any other, and all of them as far as the one from end to end
    let was = null, most = 0, least = 9;
    for (let i = 1; i <= 100; i++) {
      const p = between(page, deck, i / 100), now = ways(p);
      square(now);
      near(length(sub(p.eye, scale(deck.eye, i / 100))), 0, 1e-9, 'the eye on the line');
      if (was) { const turn = Math.acos(Math.min(1, (dot(now[0], was[0]) + dot(now[1], was[1]) + dot(cross(...now), cross(...was)) - 1) / 2)) * R2D; most = Math.max(most, turn); least = Math.min(least, turn); }
      was = now;
    }
    const whole = Math.acos((dot(from[0], to[0]) + dot(unit(sub(from[1], scale(from[0], dot(from[0], from[1])))), to[1]) + dot(unit(cross(...from)), cross(...to)) - 1) / 2) * R2D;
    near(most, whole / 100, 0.01, `${deg} degrees: an even turn`);
    near(least, whole / 100, 0.01, `${deg} degrees: an even turn`);
  }
  // and half a turn to the hair, about any of the axes: to a side, not through the floor or on its back at once
  for (const up of [[0, 0, 1], [1, 0, 0], [0.6, 0, 0.8]]) {
    const a = { eye: [0, 0, 0], target: [0, 1, 0], up }, mid = ways(between(a, { eye: [0, 0, 0], target: [0, -1, 0], up }, 0.5));
    near(dot(mid[0], up), 0, 1e-9, 'level');
    near(dot(mid[0], [0, 1, 0]), 0, 1e-9, 'half way round');
    near(dot(mid[1], up), 1, 1e-9, 'the right way up');
  }
});

test('the drag and the wheel turn the eye round the craft and bring it nearer', () => {
  const s = screens()[0], r = rehearse(10), home = eyeAt(r, s), look = { az: 0, el: 0.2, dist: 70 };
  assert.deepEqual(eyeAt(r, s, look).eye, home.eye, 'undragged, its own place');
  const round = eyeAt(r, s, { ...look, az: Math.PI }), v = waysAt(r.place);
  assert.ok(dot(sub(home.eye, r.place), v.spin) > 60 && dot(sub(round.eye, r.place), v.spin) < -60, 'behind it, and before it');
  near(length(sub(eyeAt(r, s, { ...look, dist: 140 }).eye, r.place)) / length(sub(home.eye, r.place)), 2, 1e-6, 'twice as far');
});

test('from the deck the lens holds the craft at one size while it is far, and as it comes near has the pad in the picture too', () => {
  let last = null, both = 0;
  for (let t = 0; t < LAND.touchAt(); t += 1) {
    const r = rehearse(t), e = standEye({ place: r.place, pad: 1 }), away = length(sub(r.place, e.eye)), wide = 9 / away / Math.tan(e.fov / 2 / R2D), view = { W: 1280, H: 720, lens: e.fov };
    assert.ok(e.fov >= 5 - 1e-9 && e.fov <= 58 + 1e-9, `${e.fov} degrees`);
    if (e.fov > 5.01 && away > 730) near(wide, 1 / 5.5, 0.004, `${t} s: the craft's span over the picture's height`);
    if (last) assert.ok(e.fov >= last - 1e-9, `${t} s: it only widens as the craft comes`);
    last = e.fov;
    const at = onScreen(e, r.place, view), pad = onScreen(e, overPad(1, 0, 0), view), inside = (p) => p && p[0] > 60 && p[0] < 1220 && p[1] > 20 && p[1] < 700;
    assert.ok(inside(at), `${t} s: the craft at ${at && at.map(Math.round)}`);
    if (away < 330) { both++; assert.ok(inside(pad), `${t} s, ${away.toFixed(0)} m off: the pad's middle at ${pad && pad.map(Math.round)}`); assert.ok(wide > 0.05, `${t} s: and the craft no speck, ${wide.toFixed(3)} of the picture's height`); }
  }
  assert.ok(both > 20 && last > 30, `${both} looks with both, the lens ${last} degrees at the touch`);
  // whatever the lens, a craft far off is where it is asked to be: a tenth of the picture's height right of its middle and a fifth up
  for (const t of [0, 20]) {
    const r = rehearse(t), e = standEye({ place: r.place, pad: 1, off: { right: 0.2, up: 0.4 } }), p = onScreen(e, add(r.place, waysAt(r.place).up), { W: 1000, H: 1000, lens: e.fov });
    near(p[0], 600, 6, `${t} s: across`);
    near(p[1], 300, 6, `${t} s: up`);
  }
  near(RING.floor - Math.hypot(...[0, 2].map((i) => standEye({ place: rehearse(0).place, pad: 1 }).eye[i])), 2.4, 1e-6, 'a person\'s height up');
});

test('the pad\'s name fades while one of the Ring\'s bridges stands before it', () => {
  // the spokes stand every 60 degrees and the pads by the one at 30, half way between two: the bridge in the way is spinward, 2.6 km out
  const at = (deg, h) => { const a = deg / R2D, r = RING.floor - h; return [Math.sin(a) * r, 0, Math.cos(a) * r]; };
  assert.equal(behindYoke(at(57, 330), at(63, 330)), true, 'straight through one');
  assert.equal(behindYoke(at(57, 200), at(63, 200)), false, 'under it: the glide path goes there');
  assert.equal(behindYoke(at(57, 420), at(63, 420)), false, 'over it');
  assert.equal(behindYoke(at(10, 100), at(50, 100)), false, 'between two');
  // on the way down, from the approach's eye: hidden behind the bridge ahead at first, and from there on seen
  const s = screens()[0], hidden = (t) => { const r = rehearse(t); return behindYoke(eyeAt(r, s).eye, overPad(1, 0, 0)); };
  let last = -1;
  for (let t = 0; t < LAND.hoverAt(); t += 0.5) if (hidden(t)) last = t;
  assert.ok(last > 1 && last < 25, `hidden until ${last} s`);
});

test('the cockpit\'s eye follows the pad down under the nose, and no further than a neck bends', () => {
  const fwd = [1, 0, 0], up = [0, 0, 1], under = (deg) => [Math.cos(deg / R2D), 0, -Math.sin(deg / R2D)], angle = (w) => Math.atan2(-w[2], w[0]) * R2D;
  near(angle(cockpitLook(fwd, up, under(-2), 3000)), Math.atan(0.12) * R2D, 1e-6, 'far out, main.js\'s own look');
  const last = angle(cockpitLook(fwd, up, under(70), 20));
  near(last, 24, 1e-6, 'at the end');
  assert.ok(angle(cockpitLook(fwd, up, under(20), 300)) > 7 && angle(cockpitLook(fwd, up, under(20), 300)) < 14.01);
});

// ---- where the panel stands ---------------------------------------------------------------------------------------------------

test('the panel stands clear of the page\'s other parts and leaves the view more than half the screen\'s height', () => {
  for (const s of screens()) {
    const p = s.panel;
    assert.ok(p.x >= 8 && p.x + p.w <= s.W - 8 && p.y + p.h <= s.H - 8, `${s.name}: on the screen, ${JSON.stringify(p)}`);
    if (s.at.left) assert.ok(p.x >= s.at.left + 8, `${s.name}: clear of the readouts`);
    if (s.at.right && p.kind !== 'side') assert.ok(p.x + p.w <= s.at.right - 8, `${s.name}: clear of the buttons, ${p.x + p.w}`);
    if (s.at.told) assert.ok(p.free.y >= s.at.told, `${s.name}: the view under the words`);
    if (s.at.low) assert.ok(p.y + p.h <= s.at.low + 6, `${s.name}: over the stick, ${p.y + p.h}`);
    assert.ok(p.y >= s.at.top, `${s.name}: under the status line`);
    assert.ok(p.kind === 'side' ? p.free.w > s.W * 0.42 && p.free.h > s.H * 0.5 : p.free.h > s.H * (s.at.told ? 0.24 : 0.33), `${s.name}: ${Math.round(p.free.h)} px left for the view`);
    assert.ok(s.lens >= LENS.own && s.lens <= LENS.most);
    // the middle of what is free is where the eye is aimed: off the screen's middle by just that much
    const k = s.H / 2 / Math.tan(s.lens / 2 / R2D);
    near(s.W / 2 + Math.tan(s.off.right) * k, p.free.x + p.free.w / 2, 0.01, 'across');
    near(s.H / 2 - Math.tan(s.off.up) * k, p.free.y + p.free.h / 2, 0.01, 'down');
  }
  assert.equal(screens()[0].lens, 60, 'a desktop keeps the page\'s own lens');
});

// ---- the wheel's picture ---------------------------------------------------------------------------------------------------------

test('the wheel\'s picture is to scale and holds the craft and the pad all the way in, from the hub to the touch', () => {
  const W = 290, H = 86;
  let kWas = 0;
  for (let t = -110; t <= LAND.touchAt() + 1; t += 0.25) {
    const r = rehearse(t), left = t < 0 ? leftToGo(r.autoland.toGo) : Math.max(0, r.autoland.toGo), v = wheelView(left, r.autoland.height, W, H);
    for (const [what, p] of [['the craft', v.at(left, r.autoland.height)], ['the pad', v.at(0, 0)]]) assert.ok(p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H, `${t} s: ${what} at ${p.map(Math.round)}`);
    // one scale both ways: 40 m up and 40 m along the floor by the pad are as long
    const o = v.at(0, 0), up = v.at(0, 40), along = v.at(40, 0);
    near(Math.hypot(up[0] - o[0], up[1] - o[1]), Math.hypot(along[0] - o[0], along[1] - o[1]), 40 * v.k * 1e-3 + 1e-9, 'one scale');
    if (t > 0) assert.ok(v.k >= kWas - 1e-9, `${t} s: it only draws in`);
    kWas = v.k;
  }
  assert.ok(wheelView(1e9, 4900, W, H).whole, 'by the hub, the whole wheel');
  for (const h of [60, 300, 1500]) { const p = wheelView(0, h, W, H).at(0, h); assert.ok(p[1] >= 0 && p[1] < H, `${h} m straight over the pad: at ${p.map(Math.round)}`); }
  near(leftToGo(-8273), ROUND - 8273, 1e-6, 'past the pad on the way in, the wheel brings it round');
});

// ---- the instrument's readings -----------------------------------------------------------------------------------------------------

test('down the path by hand is an approach; about the deck is a hover, its words and its eye the hover\'s', () => {
  const pilot = { ...S, auto: AUTO.off, sas: SAS.deck }, at = (toGo, speed, height = 20) => ({ ...A, fdValid: 1, toGo, speed, height });
  // the core's own schedule down the path (AUTOLAND 220 s): 80 m/s at the fix, 43 at 600 m, 22 at 134 m, 13.0 at 45 m
  for (const [toGo, speed, h] of [[3400, 80, 191], [600, 43.2, 50], [134, 22.2, 27], [70, 15, 20]]) assert.ok(!aboutTheDeck(pilot, at(toGo, speed, h)), `${toGo} m out at ${speed} m/s is on the way in`);
  // a play-test's: over the pad, away from it with W held, back toward it at a walk, across the deck
  for (const [toGo, speed] of [[0, 0], [10, -7.8], [34, 0], [200, 8], [400, -40]]) assert.ok(aboutTheDeck(pilot, at(toGo, speed)), `${toGo} m off at ${speed} m/s is flying about`);
  assert.equal(autolandStatus(pilot, at(10, -7.8), { along: 7.8 }), null, 'the deck hold\'s line stands');
  assert.match(autolandStatus(pilot, at(600, 43.2, 50), { along: -43 }).line, /^HAND · ON THE APPROACH · pad 2 600 m$/);
  assert.ok(aboutTheDeck(pilot, at(-80, 4, 95)), 'and so is a climb straight up over the pad, out of its air');
  assert.equal(phaseOf(pilot, at(34, 0)), AL_PH.hover);
  assert.ok(!aboutTheDeck({ ...pilot, auto: AUTO.autoland }, at(0, 0)), 'the autoland\'s own hover is the autoland\'s');
});

test('a hover begun over the deck, not flown to, weighs what is felt; the way in from the hub weighs nothing though it is pushed', () => {
  const weight = (phase, pull, g) => readings({ ...S, g }, { ...A, phase, pull }, null).pull.value;
  assert.equal(weight(AL_PH.hover, 0, 0.996), 0.996, 'WEIGHT 0.00 g stood by a craft standing on its drive at one g');
  assert.equal(weight(AL_PH.hover, 0.99, 0.7), 0.99, 'the core\'s own, where it reckons it');
  assert.equal(weight(AL_PH.capture, 0, 0.6), 0);
});

test('the instrument reads what the readouts say: the pull grows to one g, the air is nothing until 50 m and then counts up', () => {
  let pull = 0;
  const sigmaAt = (h) => Math.max(0, 1 - h / 50);   // any air that thins to nothing at its top: the core's is held in contracts.test.mjs
  for (let t = 0; t < LAND.touchAt(); t += 1) {
    const r = rehearse(t, { sigmaAt }), x = readings({ ...S, ...r.flight }, r.autoland, r.ringAir);
    assert.ok(x.pull.value >= pull - 1e-3, 'it only grows');
    pull = x.pull.value;
    if (r.autoland.height >= AIR_TOP_M) { assert.equal(x.air.sigma, 0); assert.equal(x.air.text, '0'); assert.match(x.air.under, /^(begins \d+ m below|at the wheels)$/); }
    else { assert.ok(x.air.sigma > 0); assert.match(x.air.under, /kPa$/); }
    assert.ok(x.gate.ok && x.speed.ok, 'on the path');
    const f = through(r.autoland.phase, r.autoland);
    assert.ok(f >= 0 && f <= 1);
  }
  near(pull, 1, 0.01, 'at the touch');
  const x = readings({ ...S, prop: 3000 }, { ...A, phase: AL_PH.final, gs: 7.2, loc: -12, speed: 61, speedRef: 55, propNeed: 1200, propUsed: 800 }, OPEN);
  assert.equal(x.off, '7.2 m high  12 m right');       // toward -axis: the right wing's side, the nose against the spin
  assert.equal(offText({ gs: -0.4, loc: 0.3 }), 'on the path');
  assert.equal(offText({ gs: -3, loc: 0.3 }), '3.0 m low', 'what is on it is left out');
  assert.equal(goText({ gs: 7.2, loc: -12 }), '↓ 7.2 m   ← 12 m', 'a person flying is told which way to go: down, and left');
  assert.equal(goText({ gs: -3, loc: 2 }), '↑ 3.0 m   → 2.0 m');
  assert.ok(x.gate.x < 0 && x.gate.y < 0 && !x.gate.ok, 'so the gate is to the left of the craft and under it');
  assert.equal(x.speed.ok, false);
  assert.equal(x.prop.left, 3000 - 1200, 'what is in the tank once it is down');
  assert.equal(x.prop.ok, 1800 > AUTOLAND.reserve);
  assert.equal(readings({ ...S, prop: 2600 }, { ...A, phase: AL_PH.final, propNeed: 1200 }, OPEN).prop.ok, false, 'and whether that is enough to leave on');
  assert.equal(readings(S, { ...A, phase: AL_PH.landed, speed: -0.01 }, OPEN).speed.text, '0.0', 'never minus nought');
});

test('the deck\'s noon is when its up is nearest the Sun, and it comes round with the wheel', () => {
  const turned = (t) => { const a = RING.spin * t; return { ringE: 0, ringN: 0, ringU: 0, ringAxE: 0, ringAxN: 0, ringAxU: 1, ringRefE: Math.cos(a), ringRefN: Math.sin(a), ringRefU: 0, sunE: 0.6, sunN: 0.7, sunU: -0.39 }; };
  const sun = (s) => { const a = padAngle(1), z = cross([s.ringRefE, s.ringRefN, 0], [0, 0, 1]), up = [0, 1, 2].map((i) => -([s.ringRefE, s.ringRefN, 0][i] * Math.sin(a) + z[i] * Math.cos(a))); return dot(up, [s.sunE, s.sunN, s.sunU]); };
  for (const t of [0, 31, 77, 140]) {
    const wait = deckNoon(turned(t));
    assert.ok(wait >= 0 && wait < 142);
    for (const off of [-20, -3, 3, 20, 70]) assert.ok(sun(turned(t + wait)) > sun(turned(t + wait + off)), `noon at ${wait.toFixed(1)} s from ${t}`);
  }
});

test('to the craft\'s right is the side the instrument says: the made-up craft\'s right wing is toward -axis', () => {
  const r = rehearse(20);
  assert.ok(r.right[1] < -0.99);
  near(dot(r.fwd, cross(r.right, r.down)), 1, 1e-9, 'its axes right-handed');
});

// ---- how it was flown ----------------------------------------------------------------------------------------------------------------

function fly(fps, off, opts = {}) {
  const f = new Flown();
  let gates = 0;
  for (let t = -3; t < LAND.hoverAt(); t += 1 / fps) { const r = rehearse(t, { off, ...opts }); gates += f.see(r.autoland, !!opts.hand && t > (opts.from ?? 0)).length; }
  return { f, gates };
}
const TOUCH = { ...D, tdVerdict: DECK_V.landed, tdSink: 0.29, tdDrift: 0.02, tdOff: 0.3, tdTilt: 0.05 };

test('an approach flown on the path scores all but full marks, through every gate', () => {
  const { f, gates } = fly(50), r = f.result(TOUCH);
  assert.equal(gates, gateList().length);
  assert.equal(r.gates.clean, gateList().length);
  assert.ok(r.score >= 96, `${r.score}`);
  near(r.at.length, Math.floor(FIX_OUT / EVERY_M) - 3, 2, 'judged every ten metres');
  assert.equal(r.say, 'On the path all the way, and down softly');
  assert.equal(fly(30, (t) => ({ gs: t > 30 && t < 40 ? 3.4 : 0, loc: 0, fast: 0 })).f.result(TOUCH).say, 'Never more than 4 m from the path, and down softly');
  assert.equal(Object.values(PARTS).reduce((a, b) => a + b, 0), 100);
});

test('the score is the approach\'s and not the frame rate\'s: at 8, 30 and 144 frames a second it is the same', () => {
  const off = (t) => ({ gs: 6 * Math.sin(t / 9), loc: 11 * Math.sin(t / 13), fast: 3 * Math.sin(t / 7) }), all = [8, 30, 144].map((fps) => fly(fps, off).f.result(TOUCH));
  for (const r of all) {
    near(r.got.path, all[2].got.path, 0.25, 'the path\'s part');
    assert.deepEqual(r.gates.each, all[2].gates.each, 'the same gates');
    assert.equal(r.score, all[2].score);
  }
  assert.ok(all[0].score > 55 && all[0].score < 92, `${all[0].score}`);
  assert.ok(all[0].gates.clean < all[0].gates.flown, 'some of them missed');
});

test('what cost the most is said, and what to do about it', () => {
  const say = (off, touch = TOUCH) => fly(30, off).f.result(touch).say;
  assert.match(say((t) => ({ gs: t > 20 && t < 45 ? 9 : 0, loc: 0, fast: 0 })), /^9 m high at .*: a little more sink, sooner$/);
  assert.match(say(() => ({ gs: -8, loc: 0, fast: 0 })), /^8 m low at .*: a little less sink, sooner$/);
  assert.match(say(() => ({ gs: 0, loc: -18, fast: 0 })), /^18 m to the right at /);
  assert.match(say(() => ({ gs: 0, loc: 0, fast: 9 })), /^9 m\/s fast at .*: let it slow sooner$/);
  assert.match(say(null, { ...TOUCH, tdSink: 1.7, tdVerdict: DECK_V.firm }), /^Down at 1\.7 m\/s where 0\.5 is soft/);
  assert.match(say(null, { ...TOUCH, tdOff: 14, tdVerdict: DECK_V.offPad }), /^14 m from the pad's centre/);
  assert.equal(fly(30).f.result({ ...TOUCH, tdVerdict: DECK_V.crashed }).score, 0);
});

test('taken over part of the way down, only what the person flew is judged; going round again starts afresh', () => {
  const off = (t) => (t < 30 ? { gs: 14, loc: 0, fast: 0 } : { gs: 0, loc: 0, fast: 0 }), { f } = fly(30, off, { hand: true, from: 30.5 }), r = f.result(TOUCH);
  assert.equal(r.own, true);
  assert.ok(r.from < 1600 && r.score > 95, `from ${r.from} m, ${r.score}`);
  assert.equal(new Flown().result(TOUCH), null, 'nothing flown, nothing said');
  f.see({ ...A, toGo: 3000, gs: 0, loc: 0, speed: 70, speedRef: 70 });
  assert.equal(f.at.length, 0);
  f.see({ ...A, toGo: 2000, gs: 1, loc: 0, speed: 65, speedRef: 65 });
  assert.equal(f.at.length, 101, 'and the new one is judged from there');
});

// ---- the commands and the words -----------------------------------------------------------------------------------------------------------

test('AUTOLAND engages in the open Ring, opens a roofed one first from far enough, and otherwise says why not', () => {
  assert.equal(autolandCommand(S, A, OPEN, null, D).action, 'engage');
  assert.equal(autolandCommand(S, A, ROOFED, null, D).action, 'open');
  const no = (s, ra, words, dock = null, d = D, al = A) => { const c = autolandCommand(s, al, ra, dock, d); assert.equal(c.action, 'none'); assert.match(c.say, words); };
  no({ ...S, ringRange: 640 }, ROOFED, /needs the open Ring.*8 km from its centre or more: it is 640 m from it now/);
  no({ ...S, ringRange: WORLD_CLEAR_M - 1 }, ROOFED, /needs the open Ring/);
  assert.equal(autolandCommand({ ...S, ringRange: WORLD_CLEAR_M }, A, ROOFED, null, D).action, 'open', 'at just the core\'s own distance');
  no(S, OPEN, /let go of the port first \(P\)/, { docked: 1 });
  no({ ...S, peri: -6e6, phase: PH.hold, ringRange: 7e6 }, OPEN, /starts in orbit/);
  no({ ...S, ringRange: 80000 }, OPEN, /80\.0 km away: the autoland starts from within 50 km/);
  no({ ...S, vrelE: 60, vrelN: 30 }, OPEN, /Passing the Ring at 67 m\/s/);
  no({ ...S, crashed: 1 }, OPEN, /crashed/);
  no(S, OPEN, /On the deck already/, null, { ...D, onDeck: 1 });
  no({ ...S, auto: AUTO.autoland }, OPEN, /^The autoland has it: descending$/, null, D, { ...A, phase: AL_PH.descend });
  // asked again while it flies: another pad on the way in, the wave-off on the approach
  const again = (phase) => autolandCommand({ ...S, auto: AUTO.autoland }, { ...A, phase }, OPEN, null, D).action;
  assert.deepEqual([AL_PH.transfer, AL_PH.depart, AL_PH.capture, AL_PH.final, AL_PH.convert, AL_PH.waveoff].map(again), ['pad', 'pad', 'pad', 'waveoff', 'waveoff', 'none']);
  assert.equal(padText(2, 2), 'Autoland to pad 3');
  assert.match(padText(2, 1), /^It stays with pad 2: the push onto the path is too near/);
  // a refusal for another reason comes before the Ring is opened for it
  no({ ...S, ringRange: 80000 }, ROOFED, /80\.0 km away/);
  assert.equal(autolandCommand({ ...S, peri: -300000, ringRange: 4990, vrelE: 221 }, A, OPEN, null, D).action, 'engage', 'riding with the Ring its own orbit is not asked about');
  assert.ok(HELP.some(([key, words]) => key === 'Shift-C' && /autoland/.test(words)), 'the help names the key');
});

test('every refusal says why in words of its own, a phone\'s with its buttons\' names', () => {
  const all = [...Object.values(DECK_NO).filter(Boolean), AL_NO.roofed, AL_NO.reserve, AL_NO.built].map((no) => refusedText(no));
  assert.equal(new Set(all).size, all.length, 'each its own');
  for (const t of all) assert.ok(t.length > 25 && !/undefined|NaN/.test(t), t);
  assert.match(refusedText(DECK_NO.docked, { touch: true }), /\(DOCK\)/);
  assert.match(refusedText(AL_NO.reserve, { s: { prop: 2100 }, al: { propNeed: 1430 } }), /under 1,500 kg.*It has 2,100 kg and would use 1,430 kg/);
  assert.equal(new Set(Object.values(AL_WO).map(wavedText)).size, Object.keys(AL_WO).length);
  // refused by the core after all: engagedText says so; taken: what it does first
  assert.equal(engagedText(S, { ...A, refused: AL_NO.reserve }), refusedText(AL_NO.reserve, { s: S, al: A }));
  assert.equal(engagedText({ ...S, auto: AUTO.autoland }, { ...A, phase: AL_PH.transfer }, { opened: true }), 'The Ring is open. Autoland to pad 2: first to the hold point, 24.3 km away');
});

test('the Ring says which it is, or why it will not change', () => {
  assert.match(worldText(true, true, S), /^The open Ring: no roof/);
  assert.match(worldText(true, false, { ...S, ringRange: 3100 }), /opens only while the craft is clear of it, 8 km from its centre or more: it is 3\.10 km/);
  assert.match(worldText(false, false, S, { docked: 1 }), /closes only while nothing is docked/);
  assert.match(worldText(false, false, S, { docked: 0 }, { onDeck: 1 }), /nothing is on its deck/);
});

test('the status line and the HUD follow the phases, and a person flying the path is told how', () => {
  const crew = { ...S, auto: AUTO.autoland };
  assert.equal(autolandStatus(S, A, D), null);
  assert.equal(autolandStatus(crew, { ...A, phase: AL_PH.transfer }, D).line, 'AUTOLAND · 24.3 km to the hold point');
  assert.equal(autolandStatus(crew, { ...A, phase: AL_PH.capture }, { ...D, along: -154.2 }).line, 'AUTOLAND · CAPTURE · pad 2 · the floor passing at 154 m/s');
  assert.equal(autolandStatus(crew, { ...A, phase: AL_PH.final, toGo: 1312, time: 74.4 }, D).line, 'AUTOLAND · FINAL · pad 2 1.31 km · 1:14');
  assert.equal(autolandStatus(crew, { ...A, phase: AL_PH.descend, height: 7.5, sink: 0.92 }, D).line, 'AUTOLAND · DOWN · pad 2 · 4.5 m · 0.9 m/s');
  assert.match(autolandStatus(crew, { ...A, phase: AL_PH.waveoff, waved: AL_WO.speed }, D).line, /WAVE-OFF · too fast/);
  assert.match(autolandStatus(crew, { ...A, phase: AL_PH.waveoff, waved: AL_WO.pad }, D).line, /WAVE-OFF · called off$/);
  const hand = { ...S, auto: AUTO.off, sas: SAS.deck }, flying = { ...A, phase: AL_PH.none, toGo: 1312, speed: 57, height: 80, fdValid: 1 };
  assert.ok(byHand(hand, flying) && onApproach(hand, flying) && !onApproach(hand, { ...flying, fdValid: 0 }));
  assert.equal(autolandStatus(hand, flying, D).line, 'HAND · ON THE APPROACH · pad 2 1.31 km');
  assert.match(autolandStatus(hand, flying, D).hint, /Space: the autoland/);
  assert.match(autolandStatus(crew, { ...A, phase: AL_PH.final, toGo: 1312 }, D).hint, /Shift-C: wave off/);
  assert.match(autolandStatus(crew, { ...A, phase: AL_PH.capture }, D, true).hint, /AUTOLAND: another pad/);
  // a person has no phase from the core: the instrument's is where they are
  assert.deepEqual([[3000, 180, 75], [500, 46, 38], [4, 20, 0.5], [1, 9, 1.5]].map(([toGo, height, speed]) => phaseOf(hand, { ...flying, toGo, height, speed })), [AL_PH.final, AL_PH.convert, AL_PH.hover, AL_PH.descend]);
  assert.equal(phaseOf(crew, { ...A, phase: AL_PH.capture }), AL_PH.capture);
  assert.ok(!onApproach(crew, { ...A, phase: AL_PH.transfer }) && onApproach(crew, { ...A, phase: AL_PH.depart }));
  assert.deepEqual(autolandLines(S, A), []);
  assert.match(autolandLines(crew, { ...A, phase: AL_PH.final, toGo: 900, propUsed: 512 })[0], /^ALND FINAL {5}pad 2 {2}900 m to go {3}propellant used 512 kg$/);
  assert.ok(autolandLines(crew, { ...A, phase: AL_PH.final, toGo: 900 }, true)[0].length <= 40, 'a phone\'s is short');
  for (const p of STEPS) assert.ok(phaseLabel(p).length > 2);
});

test('the numbers the eye uses are what the comments say', () => {
  assert.ok(DECIDE_OUT < FIX_OUT && EYE.share < 0.5 && EYE.low > 3);
});
