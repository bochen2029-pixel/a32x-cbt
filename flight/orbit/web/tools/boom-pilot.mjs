// boom-pilot.mjs: a hand on the stick, for the tests and the pictures: off the runway at full throttle, level at a height on a
// heading, and on through Mach 1, by the pilot's own controls and nothing else. The function is sent into the page as text, so it
// uses nothing from outside itself. MIT.
export function lowPass(core, hands, { alt = 300, hdg = 150 } = {}) {
  core.auto(0);
  core.sas(0);
  const wrap = (a) => ((a + 540) % 360) - 180, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  return (n) => {   // n core steps, in fives
    for (let i = 0; i < n; i += 5) {
      const s = core.s;
      Object.assign(hands, { brake: 0, throttle: 1, gear: s.alt < 40 && s.vs < 15, yaw: 0, tx: 0, ty: 0, tz: 0 });
      let pitch = s.tas > 95 ? 10 : 0;
      if (s.onGround < 0.5) {   // the climb asked for by how far there is to go, and the nose where that and the wing's angle put it
        const vs = clamp((alt - s.alt) * 0.10 - s.vs * 0.25, -12, 18);
        pitch = s.alpha + (Math.asin(clamp(vs / Math.max(80, s.tas), -0.4, 0.4)) * 180) / Math.PI;
        if (s.alt < 60) pitch = Math.max(pitch, 9);
      }
      const bank = s.alt > 60 ? clamp(wrap(hdg - s.hdg) * 1.6, -45, 45) : 0;
      hands.pitch = clamp((pitch - s.pitch) * 0.05, -1, 1);
      hands.roll = clamp((bank - s.roll) * 0.05, -1, 1);
      core.controls(hands);
      core.step(Math.min(5, n - i));
    }
  };
}
