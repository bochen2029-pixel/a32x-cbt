// The moments the sound's laboratory plays (sound-lab-page.mjs): where the flight is to be brought to, unheard, and what
// then happens while it is heard. All of it is the core's own flight, flown by its crews or by a script of the hands. Each:
// { seconds, start(L), before(L, t) each frame ahead of the core's steps, each(L, t) after them }. MIT.

import { SCENE } from '../src/scenes-cards.js';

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

// The autoland, taken at its fix and brought to its final: the start point the page has for it (orbit_scene.h).
function approach(L) {
  L.core.m._oc_world(L.WORLD.open);
  if (L.core.m._oc_scene(SCENE.approach) !== 1) L.log('frame: no start point at the autoland\'s fix');
  L.core.auto(L.AUTO.autoland);
  if (Math.round(L.core.s.auto) !== L.AUTO.autoland) L.log(`frame: the autoland is refused, ${L.core.autoland.refused}`);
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
  // the autoland into the open Ring: from a little over its air (args.from, m up) to well after the touch
  openRing: { seconds: 75, start: (L) => { approach(L); L.until(() => L.core.deck.height < (L.args.from || 62), 5); } },
  // and the last twenty metres of it alone
  openHover: { seconds: 12, start: (L) => { approach(L); L.until(() => L.core.autoland.phase >= L.AL_PH.hover, 5); } },
  // thrust vectoring by a script of the stick: over the top and round, a snap to the side, a second pull; the speed bled away and won back
  vectoring: { seconds: 30, start: (L) => {
    L.until((s) => s.t >= 62, 10);
    L.core.auto(L.AUTO.off);
    Object.assign(L.ctx.input.hands, { throttle: 0.25, gear: false, brake: 0 });
    L.core.controls(L.ctx.input.hands);
    L.until((s) => s.tas < 190, 10, 6000);
    L.core.m._oc_tv(1);
    L.core.read();
  }, before: (L, t) => {
    const h = L.ctx.input.hands, on = (a, b) => t >= a && t < b;
    h.throttle = t < 1 ? 0.6 : 0.95;
    h.pitch = on(2, 5.5) ? 1 : on(5.5, 6.2) ? -0.5 : on(12, 13.5) ? -1 : on(18, 20) ? 0.8 : 0;
    h.roll = on(8, 9.5) ? 1 : on(15, 16) ? -1 : 0;
    h.yaw = on(10, 11.5) ? 1 : 0;
  } },
  // the pilot's alerts, one after another, over a quiet cabin
  alerts: { seconds: 12, start: (L) => L.until((s) => s.t >= 5, 10), each: (L, t) => { const all = ['gear', 'attack', 'path low', 'path high', 'prop', 'prop last'], k = Math.floor(t / 2); if (k !== L.said && all[k]) { L.said = k; L.ctx.sound.cue('speak', { what: all[k], delay: 0.3 }); } } },
  // the walk, on its own core
  band: walking(20, { s: 1500, c: 120, heading: 0 }, (t) => ({ fwd: t > 2 && t < 12 ? 1 : 0 })),
  canal: walking(12, { s: 1500, c: 34, heading: 0 }, () => ({})),
  lobby: walking(14, { place: 'hatch' }, (t) => ({ fwd: t > 2 && t < 9 ? 1 : 0 })),
  lift: walking(40, { place: 'lift' }, (t) => ({ use: t > 1 && t < 1.2 })),
  // the land and who lives on it, a turn of the wheel at each: in a wood, on a pasture, at a wall's foot by the trams
  wood: walking(142, { s: 5258, c: 250, heading: 0 }, () => ({}), true),
  pasture: walking(142, { s: 10626, c: 164, heading: 0 }, () => ({}), true),
  tramway: walking(142, { s: 9000, c: 409, heading: 0 }, () => ({}), true),
  // up the mast by the flight deck, out of the air, until the breath is gone and the hands bring the climber down (orbit_walk.h)
  mast: { ...walking(48, { s: 2024, c: 174.4, heading: 0 }, () => ({ fwd: 1 }), true), start(L) {
    MOMENTS.openBand.start(L);
    const w = L.walk, still = { fwd: 0, right: 0, heading: 0, pitch: 0, run: false, jump: false, use: false };
    w.put(2024, 174.4); w.controls(still); w.step(1); w.controls({ ...still, use: true }); w.step(1); w.controls(still); w.step(1);
    for (let n = 0; w.o.h < 28 && n < 5000; n++) { w.controls({ ...still, fwd: 1 }); w.step(1); }
    if (!(w.o.climbing > 0.5)) L.log('frame: not on the mast');
  } },
  openBand: walking(20, { s: 1500, c: 120, heading: 0 }, (t) => ({ fwd: t > 2 && t < 12 ? 1 : 0 }), true),
};
