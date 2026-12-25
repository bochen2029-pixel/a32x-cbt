// The rim walls' feet near the walker, drawn: the bays of ground-terrace.js, each shape once and put down as many times as
// it stands within reach, joined to the land seen from the air past that, which leaves them out for the while; their
// green, their lamps' light, and whether a window on the stars is among them, so that the sky is drawn behind it. MIT.

import { onFloor } from './ground-land.js';
import { manyGeometry, meshGeometry, putMany, stand } from './ground-mesh.js';
import { BAY, GREATS, LEVELS, RISERS, SMALL, STEPS, STEP_M, STEP_W, bayAt, buildGreat, buildLevel, buildRiser, buildSpout, greatAt } from './ground-terrace.js';
import { EDGE, LAND, along, wrapS } from './ground-plan.js';

const FORMS = 2;                          // drawings of each kind
const MAKE = { riser: [RISERS, buildRiser, 48], level: [LEVELS, buildLevel, 64], great: [GREATS, buildGreat, 16] };

// How far along the wall either way the bays within R m of (.., c) reach, or 0 where the wall is further off than that
export function wallReachOf(c, R) { const d = Math.max(0, LAND - Math.abs(c)); return d < R ? Math.sqrt(R * R - d * d) : 0; }

export class NearWalls {
  constructor(parent, casters, mats, q) {
    Object.assign(this, { parent, casters, q, mats, at: null, greens: {}, windows: 0 });
    this.shapes = null;                   // made when a wall is first come near: most walks see none
  }

  make() {
    this.shapes = {};
    for (const w of new Set(this.falls)) this.shape(`spout.${w}`, 'spout', buildSpout(w), 4);
    for (const [part, [kinds, build, most]] of Object.entries(MAKE)) for (const kind of kinds) for (let f = 0; f < FORMS; f++) this.shape(`${part}.${kind}.${f}`, kind, build(kind, f), most);
  }
  shape(key, name, { kit, greens }, most) {
    const m = stand(this.parent, this.casters, manyGeometry(meshGeometry(kit), most), this.mats.walls, this.mats.castMany);
    m.name = `near.wall.${name}`;
    m.frustumCulled = m.userData.twin.frustumCulled = false;
    m.matrixAutoUpdate = false;
    this.shapes[key] = { mesh: m, greens, list: [] };
  }

  // The bays within reach of (s, c), put down in the frame there. Returns whether anything is there now or was before
  gather(place, s, c, frame) {
    const run = wallReachOf(c, this.q.wallsNear), side = c > 0 ? 1 : -1, was = this.at !== null;
    this.windows = 0;
    this.greens = {};
    if (!run) { if (this.shapes) for (const S of Object.values(this.shapes)) S.mesh.visible = S.mesh.userData.twin.visible = false; this.at = null; return was; }
    if (!this.shapes) { this.falls = place.land.falls.map((f) => f.w); this.make(); }
    this.at = { s: wrapS(s), c };
    for (const S of Object.values(this.shapes)) S.list.length = 0;
    const p = [0, 0, 0], turn = side > 0 ? Math.PI : 0, falls = place.fallsNear(s, run + 40);
    const put = (key, S, C, h, own) => {
      const shape = this.shapes[key];
      onFloor(S, C, h, s, c, p);
      shape.list.push([p[0], p[1], p[2], turn, 1, 1, 1, own]);
      if (Math.hypot(along(S, s), C - c) > this.q.greenFar + 10) return;
      for (const [kind, x, y, z, a, size, mine] of shape.greens) {
        onFloor(S + (side > 0 ? -x : x), C + (side > 0 ? -z : z), h + y, s, c, p);
        p[1] -= (x * x) / 10000;          // the bay is straight, and the floor is not
        (this.greens[kind] || (this.greens[kind] = [])).push([p[0], p[1], p[2], a + turn, size, size, size, (mine + own) % 1]);
      }
    };
    const i0 = Math.floor((wrapS(s) - run) / SMALL) - 1, n = Math.ceil((2 * run) / SMALL) + 2;
    for (let i = i0; i <= i0 + n; i++) for (let k = 0; k < STEPS; k++) {
      const b = bayAt(i, k, side, falls);
      if (!b) continue;
      put(`riser.${b.riser}.${b.form}`, b.s, side * (LAND + k * STEP_W), k * STEP_M, b.own);
      put(`level.${b.level}.${b.form}`, b.s, side * (LAND + k * STEP_W), (k + 1) * STEP_M, b.own);
      if (b.riser === 'stars') this.windows++;
    }
    for (let i = Math.floor((wrapS(s) - run) / BAY) - 1, e = i + Math.ceil((2 * run) / BAY) + 2; i <= e; i++) {
      const b = greatAt(i, side);
      if (!b) continue;
      put(`great.${b.kind}.${b.form}`, b.s, side * EDGE, STEPS * STEP_M, b.own);
      if (b.kind === 'stars') this.windows++;
    }
    for (const f of falls) if (f.side === side && Math.abs(along(f.s, s)) < run + f.w) put(`spout.${f.w}`, f.s, side * LAND, 0, 0.5);
    for (const S of Object.values(this.shapes)) {
      S.mesh.visible = S.mesh.userData.twin.visible = putMany(S.mesh.geometry, S.list) > 0;
      for (const m of [S.mesh, S.mesh.userData.twin]) { m.matrix.copy(frame); m.matrixWorldNeedsUpdate = true; }
    }
    return true;
  }

  // How far from the eye the walls' feet are these, m: none where there are none
  get reach() { return this.at ? this.q.wallsNear : 0; }

  dispose() {
    if (this.shapes) for (const S of Object.values(this.shapes)) { this.parent.remove(S.mesh); this.casters.remove(S.mesh.userData.twin); S.mesh.geometry.dispose(); }
    this.shapes = null;
  }
}

// The lamps along the walls' feet within m of (s, c): { s, c, h }: a lantern in a doorway, one by a path on a level
export function wallLamps(place, s, c, m) {
  const run = wallReachOf(c, m), side = c > 0 ? 1 : -1, out = [];
  if (!run) return out;
  const falls = place.fallsNear(s, run + 40);
  for (let i = Math.floor((wrapS(s) - run) / SMALL), e = i + Math.ceil((2 * run) / SMALL); i <= e; i++) for (let k = 0; k < STEPS; k++) {
    const b = bayAt(i, k, side, falls);
    if (!b) continue;
    if (b.riser === 'door' || b.riser === 'potter' || b.riser === 'stars') out.push({ s: b.s, c: side * (LAND + k * STEP_W - 0.4), h: 2.6 });
  }
  return out;
}
