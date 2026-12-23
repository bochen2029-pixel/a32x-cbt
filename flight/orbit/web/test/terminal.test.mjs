// The hangar's screen: the gas on it keeps its particles, moves as its rules say, and runs backwards exactly: a million
// steps out and a million back are the same bits, and the letters it began as. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { E, Gas, LETTERS, N, S, TUNNEL, W, begin, planform } from '../src/terminal-gas.js';
import { dots, glyph, handwriting } from '../src/terminal-type.js';
import { rng } from '../src/paint.js';
import { NOSE, TAIL, halfSpan } from '../src/craft-shape.js';

const e = 1 << E, n = 1 << N, w = 1 << W, s = 1 << S;
const tunnel = () => begin(new Gas(TUNNEL.w, TUNNEL.h, planform(halfSpan, { nose: NOSE, tail: TAIL })), glyph);

// The same rules, a cell at a time, written straight from the sentence that states them.
function plainStep(g) {
  const next = new Gas(g.w, g.h, (x, y) => g.solid(x, y)), out = new Uint8Array(g.w * g.h);
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      let c = g.get(x, y);
      if (g.solid(x, y)) c = ((c & e) ? w : 0) | ((c & w) ? e : 0) | ((c & n) ? s : 0) | ((c & s) ? n : 0);
      else if (c === (e | w)) c = n | s;
      else if (c === (n | s)) c = e | w;
      if (c & e) out[y * g.w + ((x + 1) % g.w)] |= e;
      if (c & w) out[y * g.w + ((x - 1 + g.w) % g.w)] |= w;
      if (c & n) out[((y - 1 + g.h) % g.h) * g.w + x] |= n;
      if (c & s) out[((y + 1) % g.h) * g.w + x] |= s;
    }
  }
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) next.set(x, y, out[y * g.w + x]);
  return next;
}

test('one particle goes straight, and comes round the edges', () => {
  for (const [bit, dx, dy] of [[e, 1, 0], [n, 0, -1], [w, -1, 0], [s, 0, 1]]) {
    const g = new Gas(64, 20);
    g.set(30, 9, bit);
    g.run(70);
    assert.equal(g.get(((30 + 70 * dx) % 64 + 64) % 64, ((9 + 70 * dy) % 20 + 20) % 20), bit);
    assert.equal(g.count(), 1);
    g.run(-70);
    assert.equal(g.get(30, 9), bit);
  }
});

test('two met head on turn a right angle; three, or two across, go through; off the body they come straight back', () => {
  const g = new Gas(32, 12, (x) => x === 20);
  g.set(9, 5, e);
  g.set(11, 5, w);
  g.forward();
  assert.equal(g.get(10, 5), e | w, 'met');
  g.forward();
  assert.deepEqual([g.get(10, 4), g.get(10, 6), g.count()], [n, s, 2], 'turned north and south');
  for (const p of g.planes) p.fill(0);
  g.set(9, 5, e); g.set(11, 5, w); g.set(10, 6, n);
  g.run(2);
  assert.deepEqual([g.get(11, 5), g.get(9, 5), g.get(10, 4)], [e, w, n], 'three go through');
  for (const p of g.planes) p.fill(0);
  g.set(18, 3, e);
  g.run(4);   // into the body's cell at the second step, turned there, and back out
  assert.equal(g.get(18, 3), w, 'straight back off the body');
});

test('the words of bits do what the rules say of each cell', () => {
  const r = rng(5);
  let g = new Gas(64, 24, (x, y) => (x - 40) ** 2 + (y - 12) ** 2 < 30);
  for (let y = 0; y < 24; y++) for (let x = 0; x < 64; x++) if (!g.solid(x, y)) g.set(x, y, Math.floor(r() * 16));
  let plain = g;
  for (let k = 0; k < 60; k++) {
    plain = plainStep(plain);
    g.forward();
    assert.ok(g.same(plain.planes), `step ${k + 1}`);
  }
});

test('particles are kept, and momentum where there is no body to push on', () => {
  const r = rng(6), g = new Gas(64, 40);
  for (let y = 0; y < 40; y++) for (let x = 0; x < 64; x++) g.set(x, y, Math.floor(r() * 16));
  const count = g.count(), m = g.momentum();
  for (let k = 0; k < 500; k++) {
    g.forward();
    assert.equal(g.count(), count);
    assert.deepEqual(g.momentum(), m);
  }
  const t = tunnel(), many = t.count();
  t.run(3000);
  assert.equal(t.count(), many, 'round the body too');
});

test('it begins as the letters, and the body in the tunnel is the craft\'s plan', () => {
  const g = tunnel();
  assert.equal(LETTERS, 'SP1');
  let inside = 0, wide = 0;
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (g.solid(x, y)) { inside++; if (g.get(x, y)) assert.fail('a particle inside the body'); }
  for (let y = 0; y < g.h; y++) if (g.solid(118 + 130, y)) wide++;
  const m = (NOSE - TAIL) / 150;
  assert.ok(Math.abs(wide * m - 2 * halfSpan(NOSE - 130.5 * m)) < 2 * m, `${(wide * m).toFixed(1)} m across near the tail`);
  assert.ok(inside > 3000, `${inside} cells of it`);
  // the ink of the letters is thick with particles and the gas between them thin
  const mean = (test) => { let k = 0, c = 0; for (let y = 64; y < 113; y++) for (let x = 4; x < 4 + 17 * 7; x++) if (test(x, y)) { k++; let b = g.get(x, y); while (b) { c += b & 1; b >>= 1; } } return c / k; };
  const ink = (x, y) => { const u = Math.floor((x - 4) / 7), v = Math.floor((y - 63) / 7); return u % 6 < 5 && v >= 0 && v < 7 && ((glyph(LETTERS[Math.floor(u / 6)])[v] >> (4 - (u % 6))) & 1) === 1; };
  assert.ok(mean(ink) > 2.3 && mean((x, y) => !ink(x, y)) < 0.45, `${mean(ink).toFixed(2)} particles a cell in the ink, ${mean((x, y) => !ink(x, y)).toFixed(2)} out of it`);
});

test('run on it is noise, and run back it is the letters again, to the last bit; one particle out of place, and it is not', () => {
  const g = tunnel(), was = g.copy();
  g.run(4000);
  let moved = 0;
  const now = tunnel();
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (g.get(x, y) !== now.get(x, y)) moved++;
  assert.ok(moved > 0.3 * g.w * g.h, `${moved} cells changed`);
  g.run(-4000);
  assert.ok(g.same(was) && g.steps === 0, 'the letters');
  // the same with one particle moved at the far end: the letters do not come back
  g.run(4000);
  let x = 0;
  while (g.get(x, 3) === 0 || g.get(x, 4) !== 0) x++;
  g.set(x, 4, g.get(x, 3));
  g.set(x, 3, 0);
  g.run(-4000);
  assert.ok(!g.same(was), 'told apart');
});

test('a million steps on and a million back give the same bits', () => {
  // the tunnel's rules and its body on a lattice a sixth its size, so that two million steps take seconds
  const g = begin(new Gas(96, 88, planform(halfSpan, { nose: NOSE, tail: TAIL }, { x: 40, y: 44, long: 48 })), glyph), was = g.copy(), count = g.count();
  g.run(1_000_000);
  assert.equal(g.steps, 1_000_000);
  assert.equal(g.count(), count, 'every particle still there');
  assert.ok(!g.same(was));
  g.run(-1_000_000);
  assert.equal(g.steps, 0);
  assert.ok(g.same(was), 'home, to the last bit');
});

test('the type: every sign the screen shows has its dots, and the hand writes what the tape says', () => {
  for (const ch of 'STEP 0123456789 PARTICLES FORWARD BACK HOME READY SPACE: RUN R: REVERSE E: LEAVE -+/.,') assert.ok(ch === ' ' || glyph(ch).some((v) => v), ch);
  let lit = 0;
  dots('SP1', 0, 0, () => lit++);
  assert.equal(lit, [...'SP1'].reduce((k, ch) => k + glyph(ch).reduce((q, v) => q + v.toString(2).replace(/0/g, '').length, 0), 0));
  const hand = handwriting('Let it run a while. Then try R.', rng(3));
  assert.ok(hand.strokes.length > 30 && hand.wide > 10 && hand.strokes.every((l) => l.length >= 2 && l.flat().every(Number.isFinite)));
  assert.deepEqual(handwriting('try R.', rng(3)), handwriting('try R.', rng(3)), 'the same hand each time');
});
