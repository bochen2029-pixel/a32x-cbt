// The moments the sound's laboratory plays (sound-lab-page.mjs): where the flight is to be brought to, unheard, and what
// then happens while it is heard. Most are the core's own flight, flown by its crews. The ones whose part of the core
// is still being built are played over made-up readouts, which say so. Each: { seconds, start(L), before(L, t) each frame
// ahead of the core's steps, each(L, t) after them }. MIT.

const D2R = Math.PI / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// The quaternion [w, x, y, z] of a frame whose axes are the columns x, y, z.
function quaternion(x, y, z) {
  const tr = x[0] + y[1] + z[2];
  let q;
  if (tr > 0) { const s = 2 * Math.sqrt(tr + 1); q = [0.25 * s, (y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s]; }
  else if (x[0] > y[1] && x[0] > z[2]) { const s = 2 * Math.sqrt(1 + x[0] - y[1] - z[2]); q = [(y[2] - z[1]) / s, 0.25 * s, (y[0] + x[1]) / s, (z[0] + x[2]) / s]; }
  else if (y[1] > z[2]) { const s = 2 * Math.sqrt(1 + y[1] - x[0] - z[2]); q = [(z[0] - x[2]) / s, (y[0] + x[1]) / s, 0.25 * s, (z[1] + y[2]) / s]; }
  else { const s = 2 * Math.sqrt(1 + z[2] - x[0] - y[1]); q = [(x[1] - y[0]) / s, (z[0] + x[2]) / s, (z[1] + y[2]) / s, 0.25 * s]; }
  return q;
}

// ---- made up: down the autoland's path into the open Ring ---------------------------------------
// The spec's flight as a point mass on its path (orbit_autoland.h's numbers: 3 degrees, 80 m/s at the fix, the thrust
// leaning back at a constant 13): speed and height against time, then the hover, the descent, the touch and the drive
// cut. The air is the core's own (oc_ring_air), by the heights of the craft and of its nozzle.
function approachTable({ omega, R, lean = 13 * D2R, glide = 3 * D2R, hover = 20, fast = 80 }) {
  const rows = [], du = 0.05, pull = (u) => R * (omega - u / R) ** 2;
  let s = 0, t = 0;
  for (let u = 0.05; u <= fast; u += du) {
    const a = Math.tan(lean) * pull(u);
    s += (u * du) / a;
    t += du / a;
    rows.push({ u, s, before: t, h: hover + s * Math.tan(glide) });
  }
  return { rows, pull, lean, at(before) {   // how things stand so many seconds before the hover point
    if (before <= rows[0].before) return { u: 0, s: 0, h: hover };
    let lo = 0, hi = rows.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (rows[m].before < before) lo = m; else hi = m; }
    const p = rows[lo], q = rows[hi], f = clamp((before - p.before) / (q.before - p.before), 0, 1);
    return { u: p.u + (q.u - p.u) * f, s: p.s + (q.s - p.s) * f, h: p.h + (q.h - p.h) * f };
  } };
}

// Put the craft over the pad in the Ring's turning frame: s along the floor from the pad (+ spinward), h over the floor,
// y across; the nose antispinward, pitched up by pitch. Writes the readouts the sound reads.
function place(L, st) {
  const { core, RING } = L, s = core.s, axis = [s.ringAxE, s.ringAxN, s.ringAxU], ref = [s.ringRefE, s.ringRefN, s.ringRefU];
  const third = cross(ref, axis), a = RING.deck.angle * D2R + st.s / RING.floor;
  const outward = add(scale(ref, Math.sin(a)), scale(third, Math.cos(a))), spinward = cross(axis, outward), centre = [s.ringE, s.ringN, s.ringU];
  const P = add(centre, add(scale(outward, RING.floor - st.h), scale(axis, st.y || 0)));
  const p = st.pitch || 0, back = scale(spinward, -1), fwd = add(scale(back, Math.cos(p)), scale(outward, -Math.sin(p)));
  const down = add(scale(outward, Math.cos(p)), scale(back, Math.sin(p))), right = cross(down, fwd);
  [s.qw, s.qx, s.qy, s.qz] = quaternion(fwd, right, down);
  [s.siteE, s.siteN, s.siteU] = P;
  L.pad = { outward, spinward, axis, centre };
  // its velocity relative to the Ring, in a frame that does not spin with it: through the turning air, and the turning
  const d = add(P, scale(centre, -1)), v = add(add(scale(spinward, -st.u), scale(outward, -(st.v || 0))), scale(cross(axis, d), RING.spin));
  [s.vrelE, s.vrelN, s.vrelU] = v;
  s.ringRange = Math.hypot(...d);
  const w = RING.floor * (RING.spin - st.u / RING.floor) ** 2;
  Object.assign(s, { t: st.t, throttle: st.thr, gear: 1, onGround: 0, crashed: 0, auto: L.AUTO.autoland, g: st.on ? w / 9.80665 : st.g ?? w / 9.80665, prop: 3000, qbar: 1e-6, mach: 27, tas: 7600, alt: 500000, throttleCmd: st.thr });
  // the nozzle: aft with the swivel aft, in the belly with it down (ring_air.cpp's nozzleAt, near enough for the ear)
  const n = st.nozzle * D2R, hn = st.h - 1.0 * Math.sin(n) + 17.8 * Math.cos(n) * Math.sin(p), at = L.airAt(st.h, st.y || 0), jet = L.airAt(hn, st.y || 0);
  Object.assign(core.ringAir, { open: 1, height: st.h, inside: st.h < 50 ? 1 : 0, sigma: at.sigma, pressure: at.pressure, nozzleSigma: jet.sigma, nozzlePressure: jet.pressure, nozzleHeight: hn, airspeed: Math.hypot(st.u, st.v || 0), qbar: 0.5 * at.rho * st.u * st.u, suck: 0 });
  Object.assign(core.deck, { phase: st.phase ?? L.DECK_PH.none, pad: 1, onDeck: st.on ? 1 : 0, height: st.h, along: -st.u, across: 0, vertical: st.v || 0, apparentG: w / 9.80665, nozzle: st.nozzle, tdT: st.tdT || 0, tdSink: st.tdSink || 0, tdVerdict: st.tdT ? 1 : 0, s: st.s, c: 0 });
  Object.assign(core.autoland, { phase: st.al, pad: 1, toGo: st.s, height: st.h, speed: st.u, sink: -(st.v || 0), pull: w / 9.80665, gs: 0, loc: 0 });
}

function openRing(seconds, { from = 30, hold = 4, after = 28, cut = 1.2, eye = '' } = {}) {
  return {
    seconds: seconds || from + hold + 13 + after,
    start(L) {
      L.toOrbit();
      L.core.m._oc_world(L.WORLD.open);
      L.core.read();
      L.hold = true;   // the readouts are this moment's from here on
      L.path = approachTable({ omega: L.RING.spin, R: L.RING.floor });
      L.t0 = L.core.s.t;
      L.air = {};
      if ((L.args.eye || eye) === 'deck') {   // someone standing on the deck, 80 m to the side of the pad and 30 m on
        L.ctx.state.view = 0;
        L.eye = (s, axes, P) => {
          const k = L.pad, e = add(k.centre, add(scale(k.outward, L.RING.floor - 1.7), add(scale(k.axis, 80), scale(k.spinward, -30))));
          return { eye: e, target: P, up: scale(k.outward, -1) };
        };
      }
    },
    each(L, t) {
      const M = 34000, T = 706078.8, from_ = L.args.from ?? from, hold_ = L.args.hold ?? hold;
      const st = { t: L.t0 + t, y: 0 };
      const thrOf = (w, lean = 0) => (M * w) / Math.cos(lean) / T;
      if (t < from_) {   // down the path to the hover point
        const p = L.path.at(from_ - t);
        const w = L.path.pull(p.u);
        Object.assign(st, { ...p, v: -p.u * Math.tan(3 * D2R), thr: thrOf(w, L.path.lean), nozzle: 90 - 8 * smooth(20, 60, p.u), pitch: 13 * D2R * smooth(0, 6, p.u), al: p.h > 60 ? L.AL_PH.final : L.AL_PH.convert });
      } else {
        const at = t - from_ - hold_;
        if (at < 0) Object.assign(st, { u: 0, s: 0, h: 20, v: 0, thr: thrOf(9.81), nozzle: 90, pitch: 0, al: L.AL_PH.hover, phase: L.DECK_PH.hover });
        else {   // 2 m/s down, easing at 0.45 m/s2 to 0.3 at the touch, 3 m up on the legs
          if (L.h === undefined) { L.h = 20; L.v = 0; }
          if (!L.td) {
            const want = Math.min(2, Math.sqrt(0.09 + 2 * 0.45 * Math.max(0, L.h - 3)));
            L.v += clamp(want - L.v, -1.2 / 60, 1.2 / 60);
            L.h -= L.v / 60;
            if (L.h <= 3) { L.h = 3; L.td = L.t0 + t; L.sink = L.v; L.v = 0; }
          }
          const down = L.td ? st.t - L.td : -1, thr = down < 0 ? thrOf(9.81) : down < cut ? thrOf(9.81) * (0.35 + 0.65 * Math.exp(-down / 0.4)) : 0;
          L.thr = L.thr === undefined ? thr : L.thr + (thr - L.thr) * (1 / 60 / 0.4);
          Object.assign(st, { u: 0, s: 0, h: L.h, v: -L.v, thr: L.thr < 1e-3 ? 0 : L.thr, nozzle: L.td && down > cut + 2 ? Math.max(0, 90 - 15 * (down - cut - 2)) : 90, pitch: 0, on: Boolean(L.td), tdT: L.td || 0, tdSink: L.sink || 0,
            al: L.td ? L.AL_PH.landed : L.AL_PH.descend, phase: L.td ? L.DECK_PH.landed : L.DECK_PH.descend, g: 1 });
        }
      }
      place(L, st);
      if (L.args.trace && Math.round(t * 60) % 60 === 0) L.log(`t ${t.toFixed(1)} h ${st.h.toFixed(1)} u ${st.u.toFixed(1)} thr ${st.thr.toFixed(3)} sigma ${L.core.ringAir.sigma.toFixed(3)} nozzle ${L.core.ringAir.nozzleSigma.toFixed(3)}`);
    },
  };
}

// ---- made up: thrust vectoring over Dallas -------------------------------------------------------
// A hard pull past the stall and back, at 1,500 m: the nose goes up to 70 degrees of attack on the gimbal, the vortices
// burst, the speed bleeds from 170 m/s to 55, the nose comes down and the speed comes back.
const thrustVectoring = {
  seconds: 24,
  start(L) { L.until((s) => s.t >= 60); L.hold = true; L.t0 = L.core.s.t; Object.assign(L.core.s, { auto: L.AUTO.off }); },
  each(L, t) {
    const s = L.core.s, up = smooth(3, 5.5, t) * (1 - smooth(13, 15.5, t));
    const alpha = 6 + 64 * up, gimbal = 24 * (smooth(3, 3.4, t) - 1.6 * smooth(5, 5.5, t) + 0.6 * smooth(6.5, 7.5, t)) - 18 * (smooth(13, 13.4, t) - smooth(15.2, 15.8, t)) + 5 * up * Math.sin(5.1 * t);
    const V = t < 3 ? 170 : t < 13 ? 55 + 115 * Math.exp(-(t - 3) / 2.6) : 55 + 105 * (1 - Math.exp(-(t - 13) / 5));
    const sound = 334, rho = 1.058, roll = 60 * smooth(8, 9, t) * (1 - smooth(11, 12, t));
    const q = 0.5 * rho * V * V, g = clamp((q * 150 * (2.4 * Math.sin(alpha * D2R) * Math.cos(alpha * D2R) ** 2 + 1.4 * Math.sin(alpha * D2R) ** 2)) / (52000 * 9.8), 0, 7) * (1 - 0.35 * up) + 0.6;
    Object.assign(s, { t: L.t0 + t, throttle: 0.8, tas: V, mach: V / sound, qbar: q, alpha, beta: 0, g, onGround: 0, gear: 0, crashed: 0, alt: 1500, vs: 0, prop: 25000, auto: L.AUTO.off });
    const p = L.last || gimbal;
    L.last = gimbal;
    Object.assign(L.core.tv, { on: 1, flying: 1, why: 0, gimbalPitch: gimbal, gimbalYaw: 3 * up * Math.sin(3.3 * t), attack: alpha, burst: smooth(25, 45, alpha), grip: clamp(q / 15000, 0, 1), rollRate: roll, pitchRate: (gimbal - p) * 6, yawRate: 0 });
  },
};

// ---- the walk ------------------------------------------------------------------------------------

function walking(seconds, put, controls, open = false) {
  return {
    seconds,
    start(L) {
      L.toOrbit();
      if (open) { L.core.m._oc_world(L.WORLD.open); L.core.read(); }
      const wc = new L.WalkCore(L.core.m), o = wc.reset(put.place === undefined ? L.PLACE.floor : L.PLACE[put.place]);
      if (put.s !== undefined) wc.put(put.s, put.c);
      L.walk = wc;
      L.look = { heading: put.heading ?? o.heading, pitch: 0 };
      L.ctx.walk = { v: { on: true, core: wc, look: L.look, warp: 1 } };
      L.debt = 0;
    },
    before(L, t) {
      L.debt += L.ctx.dt;
      const n = Math.floor(L.debt * 50 + 1e-9);
      L.debt -= n / 50;
      L.walk.controls({ fwd: 0, right: 0, heading: L.look.heading, pitch: 0, run: false, jump: false, use: false, ...controls(t, L) });
      if (n > 0) L.walk.step(n);
    },
  };
}

export const MOMENTS = {
  // the core's own flight, flown by the crew
  takeoff: { seconds: 46, start: (L) => L.until((s) => s.t >= 17, 10) },
  climb: { seconds: 60, start: (L) => L.until((s) => s.t >= 60, 10) },
  thinning: { seconds: 130, start: (L) => L.until((s) => s.t >= 100, 10) },
  vacuum: { seconds: 15, start: (L) => L.until((s) => s.t >= 400) },
  cutoff: { seconds: 24, start: (L) => { L.until((s) => s.t >= 600); L.until((s) => s.throttle < 0.5, 10); L.until((s) => s.throttle < 0.2, 5); } },
  docking: { seconds: 26, start: (L) => { L.toOrbit(); L.core.auto(L.AUTO.dock); L.until(() => L.core.dock.phase === 3 && L.core.dock.gap < 1.2 && L.core.dock.gap > -1, 25); } },
  deck: { seconds: 55, start: (L) => { L.toOrbit(); L.core.auto(L.AUTO.deck); L.until(() => L.core.deck.phase === L.DECK_PH.glide, 25); L.until(() => L.core.deck.phase > L.DECK_PH.glide || (L.core.deck.planTime > 0 && L.core.deck.planTime < 14), 5); } },
  hover: { seconds: 6, start: (L) => { L.toOrbit(); L.core.auto(L.AUTO.deck); L.until(() => L.core.deck.phase >= L.DECK_PH.hover, 5); } },
  entry: { seconds: 30, start: (L) => { L.toOrbit(); L.core.auto(L.AUTO.return); L.until((s) => s.alt < 300000 && s.vs < 0); L.until((s) => s.alt < (L.args.alt || 68000), 25); } },
  terminal: { seconds: 40, start: (L) => { L.toOrbit(); L.core.auto(L.AUTO.return); L.until((s) => s.alt < 300000 && s.vs < 0); L.until((s) => s.mach < 1.25, 25); } },
  landing: { seconds: 58, start: (L) => { L.toOrbit(); L.core.auto(L.AUTO.return); L.until((s) => s.alt < 300000 && s.vs < 0); L.until((s) => s.alt < 180, 10); } },
  parked: { seconds: 8, start: (L) => L.until((s) => s.t >= 5, 10) },
  // the ear moved about while little sounds: from the cockpit to the chase view and back, muted and not; parked, and coasting in orbit
  about: { seconds: 9, start: (L) => { if (L.args.orbit) { L.toOrbit(); L.until((s) => s.t >= L.core.s.t + 20); } else L.until((s) => s.t >= 5, 10); },
    before: (L, t) => { const v = t < 1.5 || (t > 3 && t < 4.5) || t > 6 ? 1 : 0; L.ctx.state.view = v; if (t > 7 && !L.off) { L.off = true; L.ctx.sound.mute(true); } if (t > 7.6 && !L.back) { L.back = true; L.ctx.sound.mute(false); } } },
  // the throttle stepped from nothing to full and back, on the hold's brakes
  steps: { seconds: 10, start: (L) => { L.until((s) => s.t >= 5, 10); L.core.auto(L.AUTO.off); }, before: (L, t) => { L.ctx.input.hands.throttle = (t > 1 && t < 3) || (t > 5 && t < 5.4) ? 1 : 0; } },
  // the autoland into the open Ring, by the core's own crew where it has one: from over the air to a while after the touch
  autoland: { seconds: 70, start: (L) => {
    L.toOrbit();
    L.core.m._oc_world(L.WORLD.open);
    L.core.auto(L.AUTO.autoland);
    const al = L.core.autoland, d = L.core.deck;
    if (Math.round(L.core.s.auto) !== L.AUTO.autoland) L.log(`refused: ${al.refused}`);
    L.until(() => al.phase >= L.AL_PH.final, 50, 2e5);
    L.until(() => d.height < (L.args.from || 62) && al.phase >= L.AL_PH.final, 5, 2e4);
    L.log(`from ${d.height.toFixed(1)} m, phase ${al.phase}, ${al.speed.toFixed(1)} m/s`);
  }, each: (L, t) => { if (L.args.trace && Math.round(t * 60) % 120 === 0) { const c = L.core, a = c.ringAir, d = c.deck; L.log(`t ${t.toFixed(0)} phase ${c.autoland.phase}/${d.phase} h ${d.height.toFixed(1)} v ${d.vertical.toFixed(2)} along ${d.along.toFixed(1)} thr ${c.s.throttle.toFixed(2)} nozzle ${d.nozzle.toFixed(0)} sigma ${a.sigma.toFixed(2)}/${a.nozzleSigma.toFixed(2)} alt ${c.s.tas.toFixed(1)} auto ${c.s.auto}`); } } },
  // thrust vectoring flown by a script of the stick, where the core has its law
  tumble: { seconds: 30, start: (L) => {
    L.until((s) => s.t >= 62, 10);
    L.core.auto(L.AUTO.off);
    Object.assign(L.ctx.input.hands, { throttle: 0.25, gear: false, brake: 0 });
    L.core.controls(L.ctx.input.hands);
    L.until((s) => s.tas < 190, 10, 6000);
    if (L.core.m._oc_tv) L.core.m._oc_tv(1);
    L.core.read();
  }, before: (L, t) => {
    const h = L.ctx.input.hands, on = (a, b) => t >= a && t < b;
    h.throttle = t < 1 ? 0.6 : 0.95;
    h.pitch = on(2, 5.5) ? 1 : on(5.5, 6.2) ? -0.5 : on(12, 13.5) ? -1 : on(18, 20) ? 0.8 : 0;
    h.roll = on(8, 9.5) ? 1 : on(15, 16) ? -1 : 0;
    h.yaw = on(10, 11.5) ? 1 : 0;
  }, each: (L, t) => { if (L.args.trace && Math.round(t * 60) % 60 === 0) { const s = L.core.s, v = L.core.tv; L.log(`t ${t.toFixed(0)} on ${v.on} fly ${v.flying} why ${v.why} tas ${s.tas.toFixed(0)} q ${s.qbar.toFixed(0)} att ${v.attack.toFixed(0)} burst ${v.burst.toFixed(2)} gim ${v.gimbalPitch.toFixed(1)}/${v.gimbalYaw.toFixed(1)} g ${s.g.toFixed(1)} alt ${s.alt.toFixed(0)}`); } } },
  // the pilot's alerts, one after another, over a quiet cabin
  alerts: { seconds: 12, start: (L) => L.until((s) => s.t >= 5, 10), each: (L, t) => { const all = ['gear', 'attack', 'path low', 'path high', 'prop', 'prop last'], k = Math.floor(t / 2); if (k !== L.said && all[k]) { L.said = k; L.ctx.sound.cue('speak', { what: all[k], delay: 0.3 }); } } },
  // made up
  openRing: openRing(),
  openHover: { ...openRing(12), start(L) { L.args = { from: 0, hold: 100, ...L.args }; openRing(12).start(L); } },
  vectoring: thrustVectoring,
  // the walk, on its own core
  band: walking(20, { s: 1500, c: 120, heading: 0 }, (t) => ({ fwd: t > 2 && t < 12 ? 1 : 0 })),
  canal: walking(12, { s: 1500, c: 34, heading: 0 }, () => ({})),
  lobby: walking(14, { place: 'hatch' }, (t) => ({ fwd: t > 2 && t < 9 ? 1 : 0 })),
  lift: walking(40, { place: 'lift' }, (t) => ({ use: t > 1 && t < 1.2 })),
  openBand: walking(20, { s: 1500, c: 120, heading: 0 }, (t) => ({ fwd: t > 2 && t < 12 ? 1 : 0 }), true),
};
