// The Range on the page (core/orbit_range.h, handoff/MOUNTAINS.md): made when one comes within sight of it, drawn from the core's own ground, and
// the eye kept out of that ground. ?scene=range starts in the mouth of its valley. MIT.

import { RANGE, RangeLand, mapFrom } from './range-land.js';
import { RangeView, SPLIT } from './range-view.js';
import { sky } from './sky.js';

const SIGHT = 420000;            // m from its middle: nearer than this it is drawn
const READY = 900000;            // and nearer than this it is made, out of the way of what is being looked at
const OFF_GROUND = 3.5;          // m: the eye is kept so far over it
const START_AT = 11;             // orbit_scene.h, OC_SCENE_RANGE

let ctx = null, map = null, land = null, view = null, failed = '', lifted = 0;

function make() {
  if (land || failed) return;
  try {
    land = new RangeLand(ctx.core);
    view = new RangeView(land, ctx.earth.uniforms);
    ctx.near.add(view.close);
  } catch (e) { failed = `The mountains cannot be drawn: ${e.message || e}`; }
}

/** The ground's height under a point of the site frame, m over the sphere: the core's own; nought where there is only the plain. */
export function groundUnder(p) {
  if (!map) return 0;
  const [x, y, , up] = map.of(p);
  if (!up || x * x + y * y > RANGE.out ** 2) return 0;
  const r = Math.hypot(p[0], p[1], p[2] + 6371000), { east, north, up: u } = ctx.siteEcef;
  const q = [0, 1, 2].map((i) => (east[i] * p[0] + north[i] * p[1] + u[i] * (p[2] + 6371000)) / r);
  return ctx.core.m._oc_range_height((Math.asin(q[2]) * 180) / Math.PI, (Math.atan2(q[1], q[0]) * 180) / Math.PI);
}

export const range = {
  init(c) {
    ctx = c;
    map = mapFrom(ctx.START.lat, ctx.START.lon);
    ctx.siteEcef = ctx.frames.siteAxes(ctx.START.lat, ctx.START.lon);
    ctx.groundUnder = groundUnder;
    ctx.range = { map, among: false, get land() { make(); return land; }, get view() { return view; }, enter };   // among: a pilot flies low between them
    // asked for by the address, and nobody has gone there yet
    const s = ctx.s;
    if (new URLSearchParams(location.search).get('scene') === 'range' && Math.hypot(...map.of([s.siteE, s.siteN, s.siteU]).slice(0, 2)) > RANGE.half) enter();
  },

  // the eye over the ground, however the drag or the hill behind swings it
  pose(c, base, { up }) {
    const eye = base.eye, [x, y, h, there] = map.of(eye);
    if (!there || x * x + y * y > RANGE.out ** 2) { lifted = 0; return null; }
    const lacks = groundUnder(eye) + OFF_GROUND - h;
    lifted = Math.max(lacks, lifted * Math.exp(-c.dt * 1.5));   // up at once, and gently down again
    if (lifted < 0.01) { lifted = 0; return null; }
    return { ...base, eye: eye.map((v, i) => v + up[i] * lifted) };
  },

  update(c) {
    const eye = map.of(c.cam), off = Math.hypot(eye[0], eye[1], eye[2]), at = map.of(c.P);
    c.range.among = at[3] && Math.hypot(at[0], at[1]) < RANGE.half * 1.3 && at[2] < 9000 && Math.round(c.s.auto) === c.AUTO.off;
    if (off < READY) make();
    if (!view) return;
    const on = eye[3] && off < SIGHT;
    view.on = on;
    view.close.visible = view.under.visible = on;
    if (!on) return;
    view.near = { low: 1.4, medium: 2, high: 2.6, ultra: 3.2 }[c.quality.name] || 2;
    view.fill(c.renderer, eye, view.count.made ? 3 : 90);   // the first time, enough to stand on
    view.update(eye, map, c.camera);
  },

  // between the globe and the near things: all of it that is further off than SPLIT, with depths of its own
  under(c) {
    if (!view || !view.on || !view.under.geometry.instanceCount) return;
    const cam = c.camera, was = [cam.near, cam.far];
    c.renderer.clearDepth();
    cam.near = SPLIT * 0.95;
    cam.far = 6e5;
    cam.updateProjectionMatrix();
    c.renderer.render(view.far, cam);
    [cam.near, cam.far] = was;
    cam.updateProjectionMatrix();
  },

  status() { return failed ? { line: failed, hint: '' } : null; },
};

// The start point, for the address (?scene=range) and whoever else asks: as any start is taken, the flight and the eye afresh.
function enter() {
  if (ctx.core.m._oc_scene(START_AT) !== 1) return false;
  sky.begin(ctx, 'range');
  const s = ctx.core.read(), hands = ctx.input.hands;
  Object.assign(hands, { throttle: s.throttle, gear: false, brake: 0, pitch: 0, roll: 0, yaw: 0 });
  Object.assign(ctx.state, { warp: 1, skipping: false, debt: 0, view: 0, heading: null, cut: true });
  Object.assign(ctx.input.look, { az: 0, el: 0.2, dist: 70 });
  return true;
}
