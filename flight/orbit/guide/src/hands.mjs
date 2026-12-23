// hands.mjs: a stick, a throttle and a pair of pedals, as solids, drawn with the pen the craft is drawn with. They are
// nobody's: the plainest thing each can be and still be known for what it is. Metres; x away from the pilot, y up, z to
// the right. The kit is the craft's own (web/src/craft-mesh.js). MIT.

import { C, arc, curve, fill, glow, leader, line, n, stroke, text } from './pen.mjs';
import { drawn, from, stand } from './solid.mjs';

const plain = { c: [0, 0, 0], zone: 0, rough: 0, metal: 0, glow: 0, mark: [-9, -9] };

/** A turned shape about a leaning line: the grip. */
function stick(M) {
  const s = new M.Shape(), lean = M.unit3([0.13, 1, 0]), at = (h, x = 0, z = 0) => M.add3([0.0, 0.118, 0], M.add3(M.mul3(lean, h), [x, 0, z]));
  M.box(s, [0, 0.021, 0], [0.088, 0.021, 0.088], plain); M.box(s, [0, 0.0455, 0], [0.07, 0.0035, 0.07], plain);
  M.lathe(s, [0, 0.049, 0], [0, 1, 0], [[0, 0.054], [0.008, 0.05], [0.024, 0.031], [0.046, 0.019], [0.052, 0.014]], plain, { n: 36 });
  M.rod(s, [0, 0.095, 0], at(0.004), 0.0125, plain, { n: 20 });
  M.lathe(s, at(0), lean, [[0, 0.0], [0, 0.031], [0.006, 0.034], [0.014, 0.0245], [0.04, 0.0215], [0.066, 0.0235], [0.1, 0.0205], [0.124, 0.024], [0.146, 0.0275], [0.158, 0.0235], [0.163, 0.013], [0.164, 0]], plain, { n: 40 });
  M.box(s, at(0.112, 0.0255), [0.006, 0.0165, 0.0065], plain, { axes: [[1, 0, 0], lean, [0, 0, 1]] });                        // the trigger, ahead, under the first finger
  M.rod(s, at(0.137, -0.018), at(0.143, -0.036), 0.0068, plain, { n: 20 }); M.rod(s, at(0.143, -0.034), at(0.1455, -0.041), 0.0095, plain, { n: 20 });   // the hat, under the thumb
  M.rod(s, at(0.112, -0.016, 0.004), at(0.115, -0.0265, 0.004), 0.006, plain, { n: 18 });                                   // and a button by it
  return s;
}
function lever(M) {
  const s = new M.Shape(), a = 0.32, up = [Math.sin(a), Math.cos(a), 0], fore = [Math.cos(a), -Math.sin(a), 0], at = (h, f = 0, z = 0) => [up[0] * h + fore[0] * f, 0.035 + up[1] * h + fore[1] * f, z];
  M.box(s, [0, 0.0225, 0], [0.115, 0.0225, 0.07], plain); M.box(s, [0, 0.0465, 0], [0.1, 0.0015, 0.0085], plain);
  M.box(s, at(0.06), [0.009, 0.06, 0.006], plain, { axes: [fore, up, [0, 0, 1]] });
  M.lathe(s, at(0.128, 0, -0.056), [0, 0, 1], [[0, 0], [0, 0.0155], [0.005, 0.0205], [0.04, 0.0225], [0.072, 0.0225], [0.107, 0.0205], [0.112, 0.0155], [0.112, 0]], plain, { n: 40 });
  M.rod(s, at(0.137, 0.014, 0.03), at(0.143, 0.026, 0.03), 0.0062, plain, { n: 18 }); M.rod(s, at(0.137, 0.014, 0.008), at(0.143, 0.026, 0.008), 0.0062, plain, { n: 18 });
  for (const x of [-0.07, -0.035, 0, 0.035, 0.07]) M.box(s, [x, 0.0457, 0.045], [0.0012, 0.0009, x ? 0.006 : 0.011], plain);
  return s;
}
function pedals(M) {
  const s = new M.Shape();
  M.box(s, [0.0, 0.011, 0], [0.105, 0.011, 0.034], plain); M.box(s, [0, 0.011, 0], [0.03, 0.011, 0.135], plain);
  for (const [z, x] of [[-0.09, -0.03], [0.09, 0.03]]) {
    const a = 1.02, up = [Math.cos(a) * 1, Math.sin(a), 0], out = [-Math.sin(a), Math.cos(a), 0], at = [x, 0.045, z];
    M.box(s, [x, 0.026, z], [0.034, 0.005, 0.03], plain);
    M.box(s, M.add3(at, M.mul3(up, 0.042)), [0.054, 0.0045, 0.036], plain, { axes: [up, out, [0, 0, 1]] });
    for (const r of [0.012, 0.034, 0.056, 0.078]) M.box(s, M.add3(at, M.add3(M.mul3(up, r), M.mul3(out, 0.0062))), [0.0022, 0.0018, 0.029], plain, { axes: [up, out, [0, 0, 1]] });
  }
  return s;
}

/** The three of them on the page. guess: the page's own (web/src/pads.js): what it takes each axis and button for. */
export function desk(M, { guess, AXES, PRESSES }) {
  const out = [], k = 800, view = from(148, 27);
  const word = (does) => (AXES[does] ?? { label: PRESSES[does] }).label.toLowerCase();
  const S = guess({ id: 'stick', axes: [0, 0, 0, 0], buttons: [] }), T = guess({ id: 'throttle', axes: [0], buttons: [] }), P = guess({ id: 'pedals', axes: [0, 0, 0], buttons: [] }), of = (g, i) => word(g.axes[i].does), press = (g, i) => word(g.buttons[i]);
  const put = (shape, at) => { const r = drawn(stand(shape), view, { k, at, res: 5, crease: 30, bias: 0.0016 }); out.push(fill(r.outline, { c: '#08101c', o: 0.86 }), stroke(r.edges, { w: 0.5, o: 0.9 }), stroke(r.folds, { w: 0.5, o: 0.9 }), stroke(r.outline, { w: 1.1 })); return (p) => r.P(p); };
  const head = (a, b, c) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return fill(line([b, [b[0] - u[0] * 8 - u[1] * 3.4, b[1] - u[1] * 8 + u[0] * 3.4], [b[0] - u[0] * 8 + u[1] * 3.4, b[1] - u[1] * 8 - u[0] * 3.4]], true), { c }); };
  const sweep = (Q, f, a, b, c = C.path) => { const p = Array.from({ length: 41 }, (_, i) => Q(f(a + ((b - a) * i) / 40))); out.push(glow(curve(p), { w: 1.4, c, reach: 5, light: 0.8 }), head(p[37], p[40], c), head(p[3], p[0], c)); return p; };
  const name = (x, y, label, sub, anchor = 'middle') => out.push(text(x, y, label, { size: 11, c: C.ink, anchor }), sub ? text(x, y + 13, sub, { size: 9.2, anchor }) : '');
  const L = (p, to, label, sub, anchor) => out.push(leader([p, ...to], label, { size: 10, sub, subc: C.soft, r: 1.6, anchor, gap: 5 }));

  const t = put(lever(M), [148, 408]), arcT = sweep(t, (a) => [Math.sin(a) * 0.196, 0.035 + Math.cos(a) * 0.196, 0], -0.5, 0.66);
  name(150, arcT[24][1] - 27, of(T, 0), 'where you leave it, it stays');
  L(t([0.07, 0.163, 0.03]), [[248, 330], [256, 330]], press(T, 0), 'the first button', 'start');
  const s = put(stick(M), [428, 418]);
  const bank = sweep(s, (a) => [0.02, 0.05 + Math.cos(a) * 0.262, Math.sin(a) * 0.262], -0.42, 0.42), pitch = sweep(s, (a) => [Math.sin(a) * 0.235, 0.05 + Math.cos(a) * 0.235, 0.12], -0.3, 0.72);
  name(bank[0][0] - 9, bank[0][1] + 4, of(S, 0), undefined, 'end'); name(pitch[40][0] + 8, pitch[40][1] + 4, of(S, 1), undefined, 'start');
  const twist = sweep(s, (a) => [Math.sin(a) * 0.066 + 0.008, 0.172, Math.cos(a) * 0.066], -2.2, 0.62); name(twist[0][0] - 8, twist[0][1] + 8, `${of(S, 2)}, if it twists`, undefined, 'end');
  L(s([-0.022, 0.263, 0]), [[356, 222], [346, 222]], 'look about', 'the hat', 'end'); L(s([-0.006, 0.232, 0.004]), [[356, 256], [346, 256]], press(S, 1), 'the button by your thumb', 'end');
  L(s([0.047, 0.23, 0]), [[520, 322], [528, 322]], press(S, 0), 'the trigger', 'start');
  const p = put(pedals(M), [686, 408]);
  const foot = (z, a, b) => sweep(p, (u) => [u, 0.0, z], a, b); foot(-0.168, -0.06, 0.06); foot(0.152, -0.06, 0.06);
  name(696, 470, of(P, 2), 'both feet, one each way');
  L(p([0.0, 0.1, 0.098]), [[p([0, 0.1, 0.098])[0], 246], [p([0, 0.1, 0.098])[0], 240]], '', undefined); name(p([0, 0.1, 0.098])[0], 222, of(P, 0), 'press the toes');
  return out;
}
