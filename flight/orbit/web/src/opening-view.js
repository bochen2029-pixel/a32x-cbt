// opening-view.js — the camera while nobody has touched it. The first shot (opening.js): the eye's place while the craft
// waits on 17C behind the title, and its way round behind the craft when that goes; and from there, for as long as a crew
// flies, the shots of crew-shots.js. Chase view only: whoever takes the craft, drags the view or asks for another has their
// own, the page's plain one behind the craft. For a browser that asks for less motion the eye keeps still, and then is
// behind the craft at a cut. MIT.

import { AUTO } from './core.js';
import { crewLook, lookBetween } from './crew-shots.js';
import { between } from './eye.js';
import { front } from './front-view.js';
import { OPENING, REST, eased, lensBetween, openingPose, openingShare } from './opening.js';

const LENS = 60;   // degrees: the page's own (main.js)
const COMES = 4;   // s for the crew's shots to come on where they were not (a crew called in the air)

export const opening = {
  name: 'opening',
  share: 0,
  crew: 0,         // how much of the picture is the crew's
  start: null,     // where the craft stood as the shot began
  last: -1,        // the flight's time a frame ago
  rest: { ...REST },   // the look round the craft that nobody has touched: the page's, or the start point's own (scenes.js)

  init(ctx) {
    ctx.opening = this;
    this.calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  },

  command(c) { if (c === 'reset') this.rest = { ...REST }; return false; },

  // Whether a hand has turned the view since the flight began.
  turned(look) { const r = this.rest; return Math.abs(look.az - r.az) > 1e-3 || Math.abs(look.el - r.el) > 1e-3 || Math.abs(look.dist - r.dist) > 0.05; },

  pose(ctx, base, { axes, P, up }) {
    const s = ctx.s, look = ctx.input.look, chase = ctx.VIEWS[ctx.state.view] === 'chase';
    const still = s.onGround > 0.5 && s.tas < 0.5, begins = still && s.t < 1 && (s.t < this.last || this.last < 0);
    const turned = this.turned(look), leapt = Math.abs(look.az - this.rest.az) > 0.15 && !look.dragging;   // set, not dragged: another part's or a tool's, and a cut
    const gone = Math.max(0, ctx.dt), jumped = Math.abs(s.t - this.last) > 30 || this.last < 0;
    this.last = s.t;

    // the crew's shots, under whatever else there is
    const shot = chase && !turned && !this.calm && s.crashed === 0 ? crewLook(s) : null;
    this.crew = !chase || leapt ? 0 : shot ? (jumped ? 1 : Math.min(1, this.crew + gone / COMES)) : Math.max(0, this.crew - gone / OPENING.taken);
    if (shot) this.kept = shot;
    let own = base;
    if (this.crew > 0 && this.kept && ctx.chase) own = { ...base, ...ctx.chase(s, axes, P, up, lookBetween(look, this.kept, eased(this.crew))) };

    if (begins && chase) { this.start = [...P]; this.share = 1; this.crew = 1; }
    if (!(this.share > 0)) return own === base ? null : own;
    const crew = Math.round(s.auto) === AUTO.crew, titled = Boolean(front.first);
    if (!chase || leapt || s.crashed > 0 || ctx.state.skipping || s.t > 60) { this.share = 0; return own === base ? null : own; }
    this.share = openingShare(this.share, gone * Math.max(1, ctx.state.running || 1), { held: titled || (crew && s.t < OPENING.stays), taken: turned || !crew });
    if (this.calm && this.share < 1) this.share = 0;
    if (!(this.share > 0)) return own === base ? null : own;
    const first = openingPose(this.calm ? 0 : s.t, P, ctx.camera.aspect, this.start), k = eased(this.share);
    if (k >= 1) return first;
    return { ...between(own, first, k), fov: lensBetween(own.fov || LENS, first.fov, k) };
  },
};
