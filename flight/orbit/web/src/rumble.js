// rumble.js — what a game pad's two motors are told, without a browser: a knock for what happens once (the wheels on the
// runway or the deck, the probe on the port, the sound barrier), as hard as it was, and a hum for what goes on (the roll, the
// air breaking up over the wing, the drive against the brakes). From the core's readouts alone. How strong each is was chosen,
// not measured, and no pad was at hand to feel them. pads.js sends it to those that have motors. MIT.

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const HUM_S = 0.1;   // a hum is asked for again this often, a little longer each time than the wait for the next

export class Rumble {
  constructor() { this.was = null; this.wait = 0; }

  // Once a frame: { strong, weak, s }, the low motor's and the high one's share and for how long, to start now; or null. dt:
  // s since the last frame.
  feel({ s, deck, dock, ret }, dt) {
    const now = { t: s.t, runway: ret ? ret.tdT : 0, deck: deck ? deck.tdT : 0, port: dock ? dock.cT : 0, crashed: s.crashed > 0, mach: s.mach }, was = this.was;
    this.was = now;
    this.wait -= dt;
    if (!was || now.t < was.t || now.t - was.t > 5) return null;   // another flight, or the clock run on: nothing was felt
    if (now.t === was.t) return null;                               // the flight waits
    const knock = (k) => { this.wait = 0.15 + 0.3 * clamp(k); return { strong: 0.25 + 0.75 * clamp(k), weak: 0.35 + 0.65 * clamp(k), s: this.wait }; };
    if (now.crashed && !was.crashed) return knock(1.5);
    if (now.runway !== was.runway && ret.touched > 0.5) return knock(ret.tdSink / 3);
    if (now.deck !== was.deck && deck.tdT > 0) return knock(deck.tdSink / 3);
    if (now.port !== was.port && dock.cT > 0) return knock(dock.cSpeed / 0.6);
    if ((now.mach >= 1) !== (was.mach >= 1) && s.qbar > 2000) return knock(0.8);
    if (this.wait > 0) return null;
    const down = s.onGround > 0.5 || (deck && deck.onDeck > 0.5), q = clamp(s.qbar / 8000);
    const roll = s.onGround > 0.5 && s.tas > 4 ? 0.06 + 0.2 * clamp(s.tas / 100) : 0;
    const buffet = down ? 0 : 0.75 * clamp((Math.abs(s.alpha) - 16) / 20) * q;
    const drive = down ? 0.16 * clamp(s.throttle) : 0, glow = ret ? 0.2 * clamp(ret.glow) : 0;
    const strong = clamp(drive + 0.5 * buffet), weak = clamp(roll + buffet + glow);
    if (strong + weak < 0.05) return null;
    this.wait = HUM_S;
    return { strong, weak, s: HUM_S + 0.05 };
  }
}
