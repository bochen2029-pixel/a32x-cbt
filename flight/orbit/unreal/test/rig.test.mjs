// The craft's moving parts in the game are the page's: the bridge's actuators and bones (Bridge/Rig.h) against the page's
// own Motion, pose and mouth, given the same readouts step by step, over flights that use every one (test/rig_dump.cpp). MIT.
//
//     RTR_RIG_DUMP=<the built rtr_rig_dump> node --test flight/orbit/unreal/test/rig.test.mjs

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { before, test } from 'node:test';
import { AUTO, OUT } from '../../web/src/core.js';
import { CRAFT_OUT, Motion } from '../../web/src/craft-motion.js';
import { moved } from '../../web/src/craft-mesh.js';
import { BONES, mouth, pose } from '../../web/src/craft-shape.js';
import { DECK_OUT } from '../../web/src/deck-hud.js';
import { bodyAxes } from '../../web/src/frames.js';
import { alongCraft, floorUnder } from '../../web/src/fx-now.js';
import { RING_AIR_OUT } from '../../web/src/ring-air.js';
import { TV_OUT } from '../../web/src/tv-hud.js';

const dump = process.env.RTR_RIG_DUMP, skip = dump ? false : 'RTR_RIG_DUMP is not set', D2R = Math.PI / 180, RE = 6371000;
let names, moments;
before(() => {
  if (skip) return;
  const lines = execFileSync(dump, { encoding: 'utf8', maxBuffer: 1 << 30 }).trim().split('\n').map((l) => JSON.parse(l));
  names = lines[0].names;
  moments = lines.slice(1);
});
const named = (n, list) => { assert.equal(n.length, list.length, 'the page knows another number of readouts'); return Object.fromEntries(n.map((k, i) => [k, list[i]])); };

// what the page feeds its Motion from the readouts (web/src/fx.js, update)
function asked(m) {
  const s = named(OUT, m.out), deck = named(DECK_OUT, m.deck), ringAir = named(RING_AIR_OUT, m.ringAir), tv = named(TV_OUT, m.tv), craft = named(CRAFT_OUT, m.craft);
  const P = [s.siteE, s.siteN, s.siteU], d = [P[0], P[1], P[2] + RE], l = Math.hypot(...d), up = d.map((v) => v / l), axes = bodyAxes([s.qw, s.qx, s.qy, s.qz]);
  const floor = floorUnder({ s, P, up, deck, ringAir }), onDeck = floor?.kind === 'deck', inRing = onDeck && ringAir.open > 0.5, gimballed = tv.flying > 0.5;
  return { floor, i: {
    t: s.t, gear: s.gear > 0.5 ? 1 : 0, alpha: s.alpha, qbar: s.qbar, onFloor: s.onGround > 0.5 || (onDeck && deck.onDeck > 0.5), height: floor && floor.height < 12 ? floor.height : null, up: floor ? alongCraft(axes, floor.up) : [0, 1, 0],
    speed: floor ? floor.speed : 0, throttle: s.throttle, swivel: deck.nozzle * D2R, turnX: craft.turnX, turnY: craft.turnY, turnZ: craft.turnZ, gimbalPitch: gimballed ? tv.gimbalPitch * D2R : null, gimbalYaw: gimballed ? tv.gimbalYaw * D2R : null, gimbalRoll: gimballed ? tv.gimbalRoll * D2R : null,
    brake: craft.brake, steer: craft.steer * D2R, probe: s.qbar < 5 && s.alt > 9e4 && !(onDeck && deck.onDeck > 0.5 && inRing) ? 1 : 0,
  } };
}

test('the bones are the page\'s, by name and in order', { skip }, () => assert.deepEqual(names, BONES));

test('every actuator is where the page has it', { skip }, (t) => {
  let worst = 0;
  const reach = {}, motion = new Motion();   // one for all the flights, as the page has: it sees another begin by the jump in the time
  for (const m of moments) {
    const { floor, i } = asked(m), s = motion.step(i);
    if (floor) assert.ok(m.floor[0] === 1 && m.floor[1] === (floor.kind === 'deck' ? 1 : 0) && Math.abs(m.floor[5] - floor.height) < 1e-9 * Math.max(1, Math.abs(floor.height)) + 1e-6 && Math.abs(m.floor[6] - floor.speed) < 1e-9, `the floor at T ${m.out[0]}`);
    else assert.equal(m.floor[0], 0, `a floor at T ${m.out[0]} where the page has none`);
    const theirs = { gear: [s.gear], compress: s.compress, spin: s.spin, steer: [s.steer], elevon: s.elevon, rudder: s.rudder, swivel: [s.swivel], gimbal: [s.gimbalPitch, s.gimbalYaw], jet: [s.jet], probe: [s.probe], heat: motion.heat, gimbalRoll: [s.gimbalRoll], stick: [i.turnY, i.turnX], lever: [i.throttle] };
    let k = 0;
    for (const [name, list] of Object.entries(theirs)) for (const v of list) {
      const ours = m.state[k++], off = name === 'spin' ? Math.abs(Math.sin((ours - v) / 2)) : Math.abs(ours - v);
      worst = Math.max(worst, off);
      assert.ok(off < 1e-6, `${m.flight}, T ${m.out[0].toFixed(1)}: ${name} is ${ours}, on the page ${v}`);
      reach[name] = Math.max(reach[name] || 0, Math.abs(v));
    }
  }
  t.diagnostic(`${moments.length} moments; at worst ${worst.toExponential(1)} apart; the most each went: ${Object.entries(reach).map(([n, v]) => `${n} ${v.toPrecision(2)}`).join(', ')}`);
  for (const [n, v] of Object.entries(reach)) assert.ok(v > 0.001, `nothing here moves the ${n}`);
});

test('every bone, and the ducts\' mouths, stand where the page has them', { skip }, () => {
  for (const m of moments) {
    const [gear, c0, c1, c2, s0, s1, s2, steer, e0, e1, e2, e3, r0, r1, swivel, gimbalPitch, gimbalYaw, jet, probe, , , gimbalRoll, back, over, lever] = m.state;
    const state = { gear, compress: [c0, c1, c2], spin: [s0, s1, s2], steer, elevon: [e0, e1, e2, e3], rudder: [r0, r1], swivel, gimbalPitch, gimbalYaw, gimbalRoll, jet, probe, stick: [back, over], lever, aboard: 0 }, all = pose(state);
    all.forEach((bone, k) => {
      const [x, y, z, w, i, j, l] = m.bones.slice(7 * k, 7 * k + 7);
      for (const p of [[0, 0, 0], [12, -2, 3], [-9, 4, -8]]) {
        // the same corner through both: the page's axes are x, y up, z right in metres; the actor's x, y right, z up in centimetres
        const q = [100 * p[0], 100 * p[2], 100 * p[1]], t = [2 * (j * q[2] - l * q[1]), 2 * (l * q[0] - i * q[2]), 2 * (i * q[1] - j * q[0])];
        const o = [q[0] + w * t[0] + j * t[2] - l * t[1] + x, q[1] + w * t[1] + l * t[0] - i * t[2] + y, q[2] + w * t[2] + i * t[1] - j * t[0] + z], e = moved(bone, p);
        assert.ok(Math.hypot(o[0] - 100 * e[0], o[1] - 100 * e[2], o[2] - 100 * e[1]) < 1e-6, `${m.flight}, T ${m.out[0].toFixed(1)}: ${BONES[k]} is elsewhere`);
      }
    });
    [-1, 1].forEach((side, k) => {
      const e = mouth(side, state), o = m.mouths.slice(7 * k, 7 * k + 6);
      assert.ok(Math.hypot(o[0] - 100 * e.p[0], o[1] - 100 * e.p[2], o[2] - 100 * e.p[1]) < 1e-6 && Math.hypot(o[3] - e.d[0], o[4] - e.d[2], o[5] - e.d[1]) < 1e-9, `${m.flight}, T ${m.out[0].toFixed(1)}: a duct's mouth`);
    });
  }
  assert.ok(AUTO.deck === 5);
});
