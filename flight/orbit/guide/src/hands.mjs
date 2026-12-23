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

// ---- a game pad: two sticks, a cross, four buttons, two small ones between, four at the back: what a browser calls the standard one ----
function body(M, s) {
  const end = 0.079, knee = 0.054, close = (z) => { const a = Math.abs(z); return a <= knee ? 1 : Math.sqrt(Math.max(0, 1 - ((a - knee) / (end - knee)) ** 2.3)); }, soft = (z) => M.smooth(0.012, 0.052, Math.abs(z));
  const mid = (z) => M.lerp(0.002, -0.013, soft(z)), deep = (z) => M.lerp(0.0365, 0.051, soft(z)) * close(z), thick = (z) => M.lerp(0.0125, 0.0175, soft(z)) * (0.25 + 0.75 * close(z)) * (close(z) > 0 ? 1 : 0);
  const power = (t, e) => Math.sign(t) * Math.abs(t) ** e, at = (z, a) => [mid(z) + deep(z) * power(Math.cos(a), 0.82), thick(z) * power(Math.sin(a), 0.72), z];
  const zs = []; for (let i = 0; i <= 72; i++) { const t = i / 36 - 1; zs.push(end * Math.sign(t) * (1 - (1 - Math.abs(t)) ** 1.7) * 0.9999); }
  M.draw(s, M.grid(zs, Array.from({ length: 57 }, (_, i) => (i / 56) * 2 * Math.PI)), M.skin(at, (p) => [p[0] - mid(p[2]), p[1] * 2.5, p[2] * 0.4], undefined, 0.0007), plain);
  return (x, z) => { const u = Math.min(0.9999, Math.abs((x - mid(z)) / deep(z))) ** (1 / 0.82), a = Math.acos(u); return thick(z) * Math.sin(a) ** 0.72; };   // the top of it over a place
}
const PLACE = { stick: [-0.0235, 0.0245], four: [0.0075, 0.0485], apart: 0.0125, small: [0.0165, 0.0125], bumper: [0.0395, 0.0445], trigger: [0.0475, 0.0445] };
function gamepad(M) {
  const s = new M.Shape(), top = body(M, s), up = [0, 1, 0], put = (x, z, r, h, crown = 0.0008) => { const y = top(x, z) - 0.0012; M.lathe(s, [x, y, z], up, [[0, r + 0.0011], [0.0012, r + 0.0011], [0.0012, r], [h, r], [h + crown, r * 0.72], [h + crown * 1.3, 0]], plain, { n: 40 }); return [x, y + h, z]; }, P = {};
  for (const [k, side] of [['left', -1], ['right', 1]]) {
    const [x, z] = PLACE.stick, y = top(x, z * side) - 0.001; M.lathe(s, [x, y, z * side], up, [[0, 0.0148], [0.0018, 0.0148], [0.0022, 0.0136], [0.0006, 0.0122], [0.0006, 0.0052], [0.0085, 0.0046], [0.0095, 0.0092], [0.0118, 0.0098], [0.0126, 0.0088], [0.0118, 0.0066], [0.0114, 0]], plain, { n: 48 }); P[k] = [x, y + 0.012, z * side];
    const [bx, bz] = PLACE.bumper; M.rod(s, [bx, 0.0045, side * (bz - 0.017)], [bx - 0.004, 0.0045, side * (bz + 0.0175)], 0.0052, plain, { n: 24 }); P[`${k}Bumper`] = [bx + 0.001, 0.0095, side * bz];
    const [tx, tz] = PLACE.trigger; M.rod(s, [tx, -0.0045, side * (tz - 0.0145)], [tx - 0.003, -0.0045, side * (tz + 0.0155)], 0.0068, plain, { n: 24 }); P[`${k}Trigger`] = [tx + 0.004, 0.0005, side * tz];
  }
  const [fx, fz] = PLACE.four, d = PLACE.apart;
  [[3, d, 0], [1, 0, d], [0, -d, 0], [2, 0, -d]].forEach(([i, dx, dz]) => { P[i] = put(fx + dx, fz + dz, 0.0052, 0.0038); });
  const y9 = top(fx, -fz) + 0.0004; M.box(s, [fx, y9, -fz], [0.0162, 0.0026, 0.0052], plain); M.box(s, [fx, y9 + 0.00005, -fz], [0.0052, 0.0026, 0.0162], plain); P.cross = [fx, y9 + 0.0026, -fz];
  for (const [i, side] of [[8, -1], [9, 1]]) P[i] = put(PLACE.small[0], side * PLACE.small[1], 0.0031, 0.0026, 0.0004);
  // its skin's contours, as on the craft: cuts across it, six millimetres apart
  const lines9 = []; for (let z = -0.075; z <= 0.0751; z += 0.005) { const q = []; for (let x = -0.066; x <= 0.056; x += 0.0015) { const y = top(x, z); if (y > 0.0012) q.push([x, y + 0.0002, z]); } if (q.length > 3) lines9.push(q); }
  return { shape: s, P, curves: lines9 };
}
/** The pad on the page, and what each thing on it does. */
export function pad(M) {
  const out = [], k = 2920, view = from(174, 52), at = [436, 332], { shape, P, curves } = gamepad(M), r = drawn(stand(shape), view, { k, at, res: 5, crease: 34, bias: 0.0006, curves }), Q = (p) => r.P(p);
  out.push(fill(r.outline, { c: '#08101c', o: 0.9 }), stroke(r.curves, { w: 0.35, c: '#b9d8f2', o: 0.34 }), glow(r.outline, { w: 1, c: '#bcdcff', reach: 6, light: 0.5, core: null }));
  // what stands on it hides the skin behind it, and its rims are whole circles from here
  const rim = (p, rr, dy = 0) => { const q = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * 2 * Math.PI; q.push(Q([p[0] + Math.cos(a) * rr, p[1] + dy, p[2] + Math.sin(a) * rr])); } return curve(q, true); }, turned = (p, rTop, rLow, deep, o = {}) => out.push(fill(rim(p, rLow, -deep), { c: '#08101c' }), stroke(rim(p, rLow, -deep), { w: 0.6 }), fill(rim(p, rTop), { c: o.c ?? '#0d1826' }), stroke(rim(p, rTop), { w: 1, c: o.line ?? C.ink }), o.dish ? stroke(rim(p, o.dish, -0.0006), { w: 0.5, o: 0.8 }) : '');
  out.push(stroke(r.edges, { w: 0.6, o: 0.95 }), stroke(r.outline, { w: 1.3 }));
  for (const s of [P.left, P.right]) turned(s, 0.0098, 0.0148, 0.0112, { dish: 0.0066 });
  for (const i of [3, 2, 1, 0]) turned(P[i], 0.0052, 0.0063, 0.0032, i === 0 ? { c: '#3a1a33', line: C.guide } : {});
  for (const i of [8, 9]) turned(P[i], 0.0031, 0.0042, 0.0022);
  const L = (p, to, label, sub, anchor, c = C.soft) => out.push(leader([Q(p), ...to], label, { size: 11.4, sub, subc: C.soft, r: 1.9, anchor, gap: 6, c }));
  // each stick's ways, as rings about it
  const ways = (p, both) => { const c = Q(p), ring = (a0, a1, col) => { const q = []; for (let i = 0; i <= 30; i++) { const a = a0 + ((a1 - a0) * i) / 30; q.push(Q([p[0] + Math.cos(a) * 0.0215, p[1] - 0.004, p[2] + Math.sin(a) * 0.0215])); } out.push(glow(curve(q), { w: 1.3, c: col, reach: 5, light: 0.8 })); }; if (both) ring(0, 2 * Math.PI, C.path); else { ring(0.9, 2.24, C.path); ring(-2.24, -0.9, C.path); } return c; };
  ways(P.left, true); ways(P.right, false);
  const seat = (i, c) => { const q = []; for (let j = 0; j <= 30; j++) { const a = (j / 30) * 2 * Math.PI; q.push(Q([P[i][0] + Math.cos(a) * 0.0068, P[i][1] - 0.001, P[i][2] + Math.sin(a) * 0.0068])); } out.push(glow(curve(q), { w: 1.4, c, reach: 6 })); }; seat(0, C.guide);
  L(P.leftTrigger, [[222, 146], [204, 146]], 'throttle down', 'left trigger', 'end'); L(P.rightTrigger, [[642, 146], [660, 146]], 'throttle up', 'right trigger');
  L(P.leftBumper, [[206, 190], [188, 190]], 'time slower', 'left bumper', 'end'); L(P.rightBumper, [[660, 190], [678, 190]], 'time faster', 'right bumper');
  L([P.cross[0] + 0.012, P.cross[1], P.cross[2]], [[190, 262], [172, 262]], 'the small thrusters', 'fore, aft, left, right', 'end');
  L([P.left[0] - 0.006, P.left[1], P.left[2] - 0.006], [[196, 446], [178, 446]], 'pitch and bank', 'left stick', 'end'); L([P.right[0] - 0.006, P.right[1], P.right[2] + 0.006], [[668, 446], [686, 446]], 'yaw', 'right stick, sideways');
  L(P[3], [[664, 236], [682, 236]], 'gear', 'the far one'); L(P[1], [[676, 282], [694, 282]], 'view', 'the right one'); L(P[0], [[676, 330], [694, 330]], 'the crew has it,', 'or you have. The near one', 'start', C.guide);
  L(P[2], [[Q(P[2])[0] - 16, 122], [Q(P[2])[0] - 24, 122]], 'hold', 'attitude, prograde, the Ring ...', 'end'); L(P[8], [[Q(P[8])[0] - 4, 186], [Q(P[8])[0] - 11, 186]], 'brakes', undefined, 'end'); L(P[9], [[Q(P[9])[0] + 4, 186], [Q(P[9])[0] + 11, 186]], 'skip to orbit');
  return out;
}
