// part-play.mjs: what she does for no reason but that she can. Thrust vectoring (orbit_tv.h) and the display that flies its figures
// (orbit_show.h): the cobra at true scale, and the rest as chronophotographs, every one of them the core's own flight. MIT.

import { art, key, words } from './book.mjs';
import { thin } from './chart.mjs';
import { cite } from './facts.mjs';
import { cross, dot as dot3 } from './geo.mjs';
import { C, dim, fill, line, stroke, text } from './pen.mjs';
import { remember } from './relief.mjs';
import { drawn } from './solid.mjs';

const D = Math.PI / 180, AMBER = C.ring, RED = C.alarm;
// a moment of the display (flight.mjs): [t, east, north, height, nose, top, airspeed, attack, throttle, load, figure, setting, turned]
const T = 0, NOSE = 4, TOP = 5, TAS = 6, ATT = 7, THR = 8, G = 9, FIG = 10, SET = 11;
const at9 = (m) => [m[1], m[2], m[3]], near = (M, t) => M.reduce((a, b) => (Math.abs(b[T] - t) < Math.abs(a[T] - t) ? b : a));
// from the west and `up` degrees above, looking east: south, the way most of it is flown, is to the right
const eye = (up) => ({ R: [0, -1, 0], U: [Math.sin(up * D), 0, Math.cos(up * D)], F: [-Math.cos(up * D), 0, Math.sin(up * D)] });
const seen = (m, cam) => { const r = cross(m[NOSE], m[TOP]), of = (v) => [dot3(v, m[NOSE]), dot3(v, m[TOP]), dot3(v, r)]; return { R: of(cam.R), U: of(cam.U), F: of(cam.F) }; };

/** The craft at some moments of a figure, each where it was, k points a metre, itself kc points a metre: its outline, its lines, its jet. */
function shots(name, model, M, times, { k, kc, cam, origin, tint = () => C.ink, res = 7 }) {
  const P = (m) => { const d = at9(m).map((v, i) => v - origin.from[i]); return [origin.at[0] + dot3(d, cam.R) * k, origin.at[1] - dot3(d, cam.U) * k]; };
  const one = remember(`shot-${name}`, [times, k, kc, cam, origin, M[0], M.length], () => {
    const pose = model.stand({ gear: 0, probe: 0 }); return times.map((t) => { const m = near(M, t), r = drawn(pose, seen(m, cam), { k: kc, at: P(m), res }), j = [model.S.mouth(1, {}).p, model.S.mouth(-1, {}).p].map((p) => r.P(p)), v = seen(m, cam), back = [-v.R[0], v.U[0]]; return { o: r.outline, e: r.edges, f: r.folds, j, back }; });
  });
  return one.map((q, i) => { const m = near(M, times[i]), c = tint(m), L = (kc > 1.35 ? 34 : 24) * kc * m[THR]; return q.j.map((p) => [[2.4, 1, 0.2], [1.5, 0.75, 0.42], [0.7, 0.5, 1]].map(([w, l, o]) => fill(line([[p[0] - q.back[1] * w * kc * 0.6, p[1] + q.back[0] * w * kc * 0.6], [p[0] + q.back[1] * w * kc * 0.6, p[1] - q.back[0] * w * kc * 0.6], [p[0] + q.back[0] * L * l, p[1] + q.back[1] * L * l]], true), { c: o === 1 ? '#fff' : '#8fc8ff', o })).join('')).join('') + fill(q.o, { c: '#0a121c', o: 0.9 }) + stroke(q.e, { w: 0.35, o: 0.8 }) + stroke(q.f, { w: 0.35, o: 0.8 }) + stroke(q.o, { w: kc > 1.35 ? 1.4 : 1.1, c }); });
}
const path9 = (M, cam, origin, k) => line(thin(M.map((m) => { const d = at9(m).map((v, i) => v - origin.from[i]); return [origin.at[0] + dot3(d, cam.R) * k, origin.at[1] - dot3(d, cam.U) * k]; }), 0.05));

export default function play(book, { F, model }) {
  if (!F.display || !model) return;
  book.part('For the fun of it');
  const M = F.display.moments, fig = (n, before = 0, after = 0) => { const q = M.filter((m) => m[FIG] === n && !m[SET]), a = q[0][T] - before, b = q[q.length - 1][T] + after; return M.filter((m) => m[T] >= a && m[T] <= b); };
  book.page({ id: 'play', title: 'For the fun of it', plate: 'stunt', at: 'left:452pt;top:34pt;font-size:46pt', where: { h: 900 }, alt: 'The craft over Dallas with its nose past the vertical',
    body: words(596, 94, 226, `<p>She was built to carry three people to a wheel and back. With one key she will also do this. ${key('\\')} and ${key('2')} put you over Dallas with air under you, half a tank, and nobody watching.</p>`) });

  // ---- the cobra, at the size it is
  const c = fig(4, 0.6, 1.4), cam = eye(0), k = 1.42, from = at9(c[0]), origin = { from, at: [54, 356] }, times = []; for (let t = c[0][T]; t <= c[c.length - 1][T] + 0.01; t += 0.6) times.push(Math.round(t * 10) / 10);
  const wing = (m) => (m[ATT] < 34 ? C.go : m[ATT] < 51 ? AMBER : RED), most = c.reduce((a, b) => (b[ATT] > a[ATT] ? b : a)), slow = c.reduce((a, b) => (b[TAS] < a[TAS] ? b : a)), A = [];
  cite('34°', 'crosses the trailing edge at 34° of attack and is at the apex by 51°');
  A.push(stroke(path9(c, cam, origin, k), { w: 1, c: C.path, o: 0.8 }), ...shots('cobra', model, c, times, { k, kc: k, cam, origin, tint: wing, res: 6 }));
  const P = (m) => [origin.at[0] + dot3(at9(m).map((v, i) => v - from[i]), cam.R) * k, origin.at[1] - dot3(at9(m).map((v, i) => v - from[i]), cam.U) * k];
  times.forEach((t, i) => { if (i % 2 || P(near(c, t))[0] > 800) return; const m = near(c, t), [x] = P(m); A.push(text(Math.max(62, x), 482, `${Math.abs(m[ATT]).toFixed(0)}°`, { size: 13, face: 'mono', c: wing(m), anchor: 'middle' }), text(Math.max(62, x), 497, `${m[TAS].toFixed(0)} m/s`, { size: 9.8, face: 'mono', anchor: 'middle' })); });
  A.push(dim([54, 452], [54 + 100 * k, 452], '100 m', { size: 9.6 }), text(820, 456, 'how far the nose is from the way she is going, and how fast that is', { size: 10.6, anchor: 'end' }));
  book.page({ id: 'tv', title: 'Past the stall', where: { h: 0, dark: true }, light: 0.1, strip: 'level', draw: art(A, 'The craft at true scale every six tenths of a second through a cobra: its nose goes past the vertical while it flies on'), body: [
    words(44, 92, 236, `<p>${key('`')} lets go of the nose. The stick turns the craft itself, on its thrust, and nothing holds it back from the stall. ${key('`')} again, whatever you are doing, and she brings herself back to level flight.</p>`),
    words(314, 92, 236, `<p><b>Pull.</b> Hold ${key('S')} at a hundred metres a second. The nose goes past the vertical and she slides on, belly to the wind. ${key('W')} puts it back. Hold ${key('S')} right through and it is a somersault.</p>`),
    words(584, 92, 236, `<p><b>The colours</b> are the wing’s. Green, it flies. Amber, the whirls of air that carry it are bursting. Red, it is a door held flat to the wind, and the drive does everything.</p>`),
  ] });
  if (most[ATT] < 95 || slow[TAS] > 70) throw new Error('the cobra is not what the words say');

  // ---- the rest of the display, one scale for all
  const kf = 0.4, kc = 1.32, place = (name, n, box, { up = 0, every = 1, before = 0.4, after = 0.6 } = {}) => {
    const q = fig(n, before, after), camera = eye(up), pts = q.map((m) => [dot3(at9(m), camera.R) * kf, -dot3(at9(m), camera.U) * kf]), x0 = Math.min(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1])), at = [box[0] + 24, box[1] + 24], o = { from: [0, 0, 0], at: [at[0] - x0, at[1] - y0] }, ts = []; for (let t = q[0][T]; t <= q[q.length - 1][T] + 0.01; t += every) ts.push(Math.round(t * 10) / 10);
    return { q, art: stroke(path9(q, camera, o, kf), { w: 1, c: C.path, o: 0.7 }) + shots(name, model, q, ts, { k: kf, kc, cam: camera, origin: o, tint: wing }).join(''), size: [Math.max(...pts.map((p) => p[0])) - x0 + 48, Math.max(...pts.map((p) => p[1])) - y0 + 48] };
  };
  const head = (x, y, no, name, rows) => [text(x, y, String(no), { size: 12, face: 'mono', c: C.guide }), text(x + 18, y, name, { size: 15, face: 'text', c: '#fff', weight: 600 }), ...rows.map((t, i) => text(x + 18, y + 16 + i * 13.6, t, { size: 10.8, c: C.ink }))];
  const most9 = (q, i) => Math.max(...q.map((m) => m[i]));
  const f = { up: place('up', 2, [36, 110], { every: 1.2 }), stand: place('stand', 3, [330, 120], { up: 18, every: 3.4 }), somersault: place('somersault', 5, [470, 330], { every: 0.7, before: 0.2 }), over: place('over', 6, [560, 120], { every: 1 }), round: place('round', 7, [36, 96], { up: 34, every: 1 }), rolls: place('rolls', 8, [430, 110], { up: 12, every: 0.6 }), slide: place('slide', 9, [36, 300], { every: 1.9 }), spin: place('spin', 10, [400, 260], { up: 26, every: 1.8 }) };
  book.page({ id: 'figures', title: 'The display', where: { h: 0, dark: true }, light: 0.1, strip: 'level', draw: art([f.up.art, f.stand.art, f.somersault.art, f.over.art,
    head(150, 420, 1, 'Straight up', [`Off the runway and to the vertical,`, `${most9(f.up.q, G).toFixed(1)} g on the wing.`]), head(330, 270, 2, 'The stand', ['Stopped, on the drive alone, and', 'once round on the spot.']), head(500, 470, 4, 'The somersault', ['Right over her own tail, and on', 'the way she was going.']), head(640, 262, 5, 'Over the top', ['The nose to the other horizon,', 'rolled upright, and back.'])].flat(9), 'Four figures of the display, the craft at even moments along each'), body: [
    words(330, 40, 490, `<p>${key('F4')} and a crew flies nine figures over the field, one after another, and lands. It flies them on the stick you have, by what it sees, so whatever it does you can. Put a hand on the stick in the middle of one and she is yours.</p>`),
  ] });
  book.page({ id: 'figures2', title: 'And out of it', quietly: true, where: { h: 0, dark: true }, light: 0.1, strip: 'level', draw: art([f.round.art, f.rolls.art, f.slide.art, f.spin.art,
    head(44, 262, 6, 'Right round', ['The nose once round the horizon,', 'the wings level. Hold E or Q.']), head(560, 214, 7, 'Two rolls', ['About her own nose, at', 'half a turn a second.']), head(44, 470, 8, 'The tail slide', [`Straight up, the throttle shut, and`, `back down at ${Math.abs(most9(f.slide.q, ATT)).toFixed(0)}° to the wind.`]), head(640, 470, 9, 'The flat spin', ['Flat, falling and turning. Let go', 'and open the throttle, and it ends.'])].flat(9), 'The other four figures of the display'), body: [
    words(330, 40, 490, `<p>The craft is drawn three times her size and the way she flew is to scale. A figure ends when you say so: let go of the stick and she stays where you left her, and ${key('`')} brings her home from anything, ${cite('834', 'With the drive lit it cost 834 m of height at most')} metres lower at the worst.</p>`),
  ] });
}
