// The near world: everything the walk draws within a couple of hundred metres of the walker, in either world, built
// about them as they go, joined to the land seen from the air past that. This file holds the parts together: what each
// graphics tier draws, when each is built again, and the order of the passes a frame needs before its own. MIT.

import * as THREE from 'three';
import { NEAR_LIGHT, Shades, brightness, exposureFor, nearLight, settle } from './ground-light.js';
import { Field, NearGround, OverMap, WayMap, floorFrame, waysUniforms } from './ground-land.js';
import { stuffMaterials } from './ground-mesh.js';
import { paintMaterials } from './ground-paint.js';
import { OpenPlace, along, wrapS } from './ground-plan.js';
import { NearThings } from './ground-things.js';
import { NearTown } from './ground-town.js';
import { NearGrass } from './ground-grass.js';
import { NearLife } from './ground-life.js';
import { NearTrees } from './ground-trees.js';
import { NearFalls } from './ground-falls.js';
import { NearWalls, wallLamps } from './ground-walls.js';
import { STATION, stationLamps, stationsNear } from './ground-station.js';
import { NearWater } from './ground-water.js';
import { KINDS } from './ring-tree-paint.js';
import { SPECIES } from './ring-land-paint.js';
import { sunOver } from './ring-sun.js';

export { NEAR_LIGHT };

// What each graphics tier (quality.js) draws near the walker.
//   reach        m from the eye to where the land seen from the air takes over
//   stuff        the painted materials' side, texels
//   shades       the shadow maps: [half a side in m, texels], the smallest first; soft: samples to an edge; shadeEvery:
//                1 to draw the nearest map each frame, or n for once in n, and the others between
//   aniso        the painted materials' filtering at glancing angles, at most
//   ways, wayM   the map of the ways: its side in texels, and in m; over: the map of what stands over the ground
//   grid*        the ground's mesh: cells of gridFine m out to gridInner m, then gridCoarse
//   treesNear, treesMid   m to which trees are drawn with all their limbs, and with fewer; most*: how many at once
//   treeKinds    how many of each kind are grown; leafSize: a leaf sheet's side, texels
//   housesNear   m to which houses are built in full; greenFar, mostClumps: how far off their green is drawn, and how much
//   thingsFar    m to which lamps, benches, boats, bridges and the quays' walls are drawn
//   wallsNear    m to which the rim walls' feet, their terraces and great arches, are drawn in full; falls: the sheets of water
//                in each fall there, and the patches of its spray
//   twinFar      m within which a house throws its own shape's shadow, and past which a plain one's
//   folk, folkFar   how many people at most, and how far off, m; folkNear: within how many m they are drawn whole; folkFine: and past it, of how many pieces, 1 being all
//   grass        the beds of grass about the feet, the finest first (ground-grass.js)
//   mirror       the size of the bank's picture in the water, as a share of the picture's own
export const NEAR_TIERS = {
  medium: { level: 1, reach: 130, stuff: 512, aniso: 4, shades: [[30, 1024], [120, 1024]], soft: 1, shadeEvery: 3, twinFar: 0, ways: 1024, wayM: 340, over: 512, gridFine: 2, gridInner: 48, gridCoarse: 8, treesNear: 14, treesMid: 90, mostNear: 12, mostMid: 160, mostCast: 160, treeKinds: 1, leafSize: 128, mirror: 0.25, housesNear: 60, thingsFar: 80, wallsNear: 70, falls: [1, 24], folk: 40, folkFar: 70, folkNear: 11, folkFine: 0.42, grass: [{ step: 0.3, side: 60, blades: 7, joints: 1, wide: 0.022, spread: 0.2 }], greenFar: 45, mostClumps: 1600 },
  high: { level: 2, reach: 200, stuff: 1024, aniso: 16, twinFar: 45, shades: [[20, 2048], [80, 2048], [230, 2048]], soft: 8, shadeEvery: 1, ways: 2048, wayM: 480, over: 1024, gridFine: 2, gridInner: 80, gridCoarse: 8, treesNear: 48, treesMid: 170, mostNear: 60, mostMid: 700, mostCast: 700, treeKinds: 2, leafSize: 256, mirror: 0.5, housesNear: 120, thingsFar: 150, wallsNear: 130, falls: [2, 60], folk: 120, folkFar: 140, folkNear: 20, folkFine: 0.55, grass: [{ step: 0.17, side: 120, blades: 7, joints: 2, wide: 0.009, spread: 0.13 }, { step: 0.45, side: 128, blades: 9, joints: 1, wide: 0.022, spread: 0.32 }], greenFar: 90, mostClumps: 6000 },
  ultra: { level: 3, reach: 230, stuff: 1024, aniso: 16, twinFar: 70, shades: [[14, 4096], [48, 4096], [130, 4096], [260, 4096]], soft: 12, shadeEvery: 1, ways: 2048, wayM: 520, over: 1024, gridFine: 2, gridInner: 96, gridCoarse: 8, treesNear: 80, treesMid: 230, mostNear: 160, mostMid: 1200, mostCast: 1200, treeKinds: 3, leafSize: 512, mirror: 0.75, housesNear: 180, thingsFar: 210, wallsNear: 200, falls: [3, 130], folk: 260, folkFar: 200, folkNear: 34, folkFine: 0.68, grass: [{ step: 0.12, side: 200, blades: 7, joints: 3, wide: 0.0065, spread: 0.1 }, { step: 0.3, side: 200, blades: 8, joints: 2, wide: 0.013, spread: 0.22 }, { step: 0.8, side: 160, blades: 10, joints: 1, wide: 0.03, spread: 0.55 }], greenFar: 140, mostClumps: 16000 },
};

export class NearWorld {
  // scene: the walk's; ctx: the page's; q: one of NEAR_TIERS; open: the borrowed Ring's inside (ring-open.js)
  constructor(scene, ctx, q, open) {
    this.scene = scene;
    this.ctx = ctx;
    this.q = q;
    this.far = open;
    this.group = new THREE.Group();
    this.group.name = 'near';
    this.group.renderOrder = -2;             // drawn before the land seen from the air, much of which it hides
    scene.add(this.group);
    const r = ctx.renderer, aniso = Math.min(r.capabilities.getMaxAnisotropy(), q.aniso);
    this.place = new OpenPlace(open.trees.planted);
    this.shades = new Shades();
    this.shades.set(q.shades);
    this.stuff = paintMaterials(r, q.stuff, aniso);
    this.field = new Field(this.place);
    this.ways = new WayMap(q.ways, q.wayM);
    this.waysNear = new WayMap(q.ways, 72);
    this.over = new OverMap(q.over, q.wayM);
    this.own = nearLight(this.shades);
    this.uniforms = {
      uGridAt: { value: new THREE.Vector2() }, ...open.light, ...this.own, ...this.field.uniforms, ...waysUniforms(this.ways, this.waysNear), ...this.over.uniforms,
      uStuff: { value: this.stuff.colour }, uRelief: { value: this.stuff.relief }, uColour: { value: open.maps.colour }, uDetail: { value: open.maps.detail }, uMirror: { value: 0 },
    };
    this.defines = { TIER: q.level, SHADES: q.shades.length, SOFT: q.soft };
    this.ground = new NearGround(this.uniforms, q, this.defines);
    this.group.add(this.ground.mesh);
    this.trees = new NearTrees(this.group, this.shades.casters, this.uniforms, q, this.defines);
    this.mats = stuffMaterials(this.uniforms, this.defines);
    this.water = new NearWater({ ...this.uniforms, uReach: this.ground.uniforms.uReach }, q, this.defines);
    this.group.add(this.water.mesh);
    this.town = new NearTown(this.group, this.shades.casters, this.mats, q);
    this.things = new NearThings(this.group, this.shades.casters, this.mats, q);
    this.walls = new NearWalls(this.group, this.shades.casters, this.mats, q);
    this.falls = new NearFalls(this.group, this.uniforms, q, this.defines);
    this.life = new NearLife(this.group, this.shades.casters, this.uniforms, this.mats, q, this.defines);
    this.grass = new NearGrass(this.group, this.uniforms, q, this.defines);
    this.frame = new THREE.Object3D();       // the floor's frame about the walker, that near things are put down in
    this.at = null;                          // where that is: s, c
    this.mapped = null;                      // and where the maps from above were last drawn about
    this.exposure = null;
    this.inverse = new THREE.Matrix4();
    this.glow = open.light.uGlow.value.clone();   // the lamps' light as the flight sees it: those by the ways,
    this.high = open.light.uLamp.value.clone();   // and those along the walls' tops
  }

  // Whoever stands at eye (the Ring's frame), with `at` { s, c } under them: what is near is built again where it is too far
  // from where it was. ahead: the way they look; cos: the cosine of the picture's half-angle to its corner
  update(eye, at, ahead, cos, dt, sky, all = false) {
    const { q } = this;
    if (this.field.reach(at.s, q.reach + 12)) this.mapped = null;
    if (!this.mapped || Math.abs(along(at.s, this.mapped.s)) > 24 || Math.abs(at.c - this.mapped.c) > 24) this.map(at);
    const G = this.ground.stand(at.s, at.c);
    this.field.uniforms.uFieldAt.value.set(along(G.s, this.field.s0), G.c + 472);
    this.water.stand(G.s, G.c);
    this.grass.stand(G, this.ground.mesh.matrix, at.s, at.c);
    this.waysNear.draw(this.ctx.renderer, this.place, at.s, at.c, 12);
    this.ways.from(G);
    this.waysNear.from(G);
    this.over.uniforms.uOverAt.value.copy(this.ways.at);
    if (!this.at || Math.abs(along(at.s, this.at.s)) > 6 || Math.abs(at.c - this.at.c) > 6) {
      this.at = { s: wrapS(at.s), c: at.c };
      floorFrame(this.frame, at.s, at.c);
      this.inverse.copy(this.frame.matrix).invert();
      this.trees.gather(this.place, at.s, at.c, this.frame.matrix);
      this.town.gather(this.place, at.s, at.c, all);
      if (this.things.gather(this.place, this.field, at.s, at.c, all)) this.life.settle(this.things);
      this.walls.gather(this.place, at.s, at.c, this.frame.matrix);
      this.falls.gather(this.place, at.s, at.c, this.frame.matrix, this.walls.reach);
      this.green = true;
    } else if (this.town.next(this.place)) this.green = true;
    if (this.green) {
      const lists = {};
      this.town.greens(lists, this.at.s, this.at.c);
      for (const [kind, list] of Object.entries(this.walls.greens)) (lists[kind] || (lists[kind] = [])).push(...list);
      // the street's own is in the frame it was gathered in, which is not always this one
      const T = this.things.at, dx = along(T.s, this.at.s), dz = T.c - this.at.c;
      for (const [kind, list] of Object.entries(this.things.greens)) (lists[kind] || (lists[kind] = [])).push(...list.map((q) => { const x = q[0] + dx; return [x, q[1] + (x * x - q[0] * q[0]) / 10000, q[2] + dz, q[3], q[4], q[5], q[6], q[7]]; }));
      this.trees.green(lists, this.frame.matrix);
      this.green = false;
    }
    const e = new THREE.Vector3(...eye).applyMatrix4(this.inverse), a = new THREE.Vector3(...ahead).transformDirection(this.inverse);
    this.town.sort(eye);
    this.things.move(sky.t);
    this.life.move(this.place, this.frame.matrix, this.at.s, this.at.c, sky.t, { s: at.s, c: at.c, h: at.h || 0, turn: Math.atan2(a.z, a.x), speed: at.speed || 0, step: at.step || 0 });
    this.trees.sort(e.toArray(), a.toArray(), cos, q.shades[q.shades.length - 1][0]);
    // the land from the air leaves the walker's surroundings to this, for this frame; and for someone on
    // foot the evening is darker than for a craft in the sky, whose picture has the whole lit wheel in it (chosen)
    this.far.light.uNear.value.set(...eye);
    this.far.light.uNearM.value.set(q.reach, q.housesNear, q.treesMid, this.walls.reach);
    this.far.light.uGlow.value.copy(this.glow).multiplyScalar(0.7);
    this.far.light.uLamp.value.copy(this.high).multiplyScalar(0.62);
    this.light(eye, at, sky, dt);
  }

  // The maps from above, drawn again about the walker
  map(at) {
    const r = this.ctx.renderer, m = this.ways.side / 2, s = Math.round(at.s / 4) * 4, c = Math.round(at.c / 4) * 4;
    this.mapped = { s, c };
    this.ways.draw(r, this.place, s, c);
    const trees = this.place.treesNear(s, c, m).map((t) => ({ s: t.s, c: t.c, r: t.h * CROWN[t.kind] }));
    const lamps = [...this.place.lampsNear(s, c, m).map((l) => ({ s: l.s, c: l.c, h: l.kind === 'quay' || l.kind === 'street' ? 5 : 3.4 })), ...wallLamps(this.place, s, c, m)], roofs = stationsNear(s, c, m);
    for (const { k } of roofs) lamps.push(...stationLamps(k));
    this.over.draw(r, s, c, [...this.place.housesNear(s, c, m), ...roofs.map((q) => ({ s: q.s, c: q.c, a: 0, l: 1.7 * STATION.floor, w: 1.7 * STATION.floor }))], trees, lamps);
  }

  // What the light here is made of, from where the Sun and the Earth stand
  light(eye, at, sky, dt) {
    const { sun, lit } = sky, r = Math.hypot(eye[0], eye[2]), up = [-eye[0] / r, 0, -eye[2] / r], sunUp = sun[0] * up[0] + sun[2] * up[2];
    const vis = lit ? sunOver(eye, sun) : 0, L = this.far.light.uSunLight.value, here = vis * Math.max(sunUp, 0);
    this.own.uBounce.value.copy(L).multiply(new THREE.Vector3(0.27, 0.245, 0.19)).multiplyScalar(here);
    // the far side's day is this one's night: the lit land overhead, a tenth of a steradian of it
    this.own.uOverhead.value.copy(L).multiply(new THREE.Vector3(0.9, 1, 0.8)).multiplyScalar(0.03 * Math.max(0, -sunUp));
    this.own.uWind.value.set(0.9, 0.5, 0.045, sky.t);
    const E = this.far.light.uEarthLight.value, O = this.own.uOverhead.value, want = exposureFor(brightness(vis, sunUp, lit ? 1 : 0, 0.6 * (E.y + O.y)));
    this.exposure = settle(this.exposure, want, dt);
    this.now = { vis, sunUp, up, at };
  }

  // The passes that come before the picture's own: the Sun's maps, and the bank turned over in the water.
  before(eye, sky, camera, all = false) {
    const n = this.now, r = this.ctx.renderer;
    if (!n) return;
    this.shades.draw(r, eye, n.up, sky.sun, sky.lit && n.sunUp > 0.02 && n.vis > 0.001, all, this.q.shadeEvery);
    // only where there is water near enough to look into
    let wet = false;
    for (let i = 0; i < 24 && !wet; i++) { const a = i * 2.4, d = 4 + i * 5; wet = this.field.at(n.at.s + d * Math.cos(a), n.at.c + d * Math.sin(a), 1) > 0; }
    this.water.mesh.visible = wet;
    if (!wet) return;
    const flat_ = [this.ground.mesh, this.water.mesh, this.life.feet, this.falls.mesh, this.falls.mist, ...this.grass.beds.map((b) => b.mesh)].filter((m) => m.visible);
    for (const m of flat_) m.visible = false;
    this.water.draw(r, this.mirrorScene(), camera, this.uniforms.uMirror);
    this.scene.add(this.group);
    for (const m of flat_) m.visible = true;
  }
  mirrorScene() {   // the near things alone, for the moment
    if (!this.alone) this.alone = new THREE.Scene();
    this.alone.add(this.group);
    return this.alone;
  }

  // The slice of the picture past `from` m: what ends nearer than that is left out of it (off), and all else is there
  past(from, off) {
    for (const b of this.grass.beds) if (b.side / 2 < from) off(b.mesh);
    if (this.q.treesNear + 9 < from) for (const T of this.trees.kinds) off(T.near);
    this.trees.share(0);
    this.life.share(0);
  }
  // And the slice before `to` m: of what is drawn many times, the ones near enough, which come first
  before40(to) { this.trees.share(to); this.life.share(to); }

  // The frame is drawn: the Ring's land is whole again, and its lamps the flight's
  giveBack() {
    this.far.light.uNearM.value.set(0, 0, 0, 0);
    this.far.light.uGlow.value.copy(this.glow);
    this.far.light.uLamp.value.copy(this.high);
  }

  // Whether something near is still to be built
  get busy() { return this.town.waiting.length > 0; }

  dispose() {
    this.giveBack();
    for (const k of ['ground', 'water', 'things', 'walls', 'falls', 'life', 'grass', 'town', 'trees', 'ways', 'waysNear', 'over', 'shades', 'stuff', 'mats']) this[k].dispose();
    this.field.texture.dispose();
    this.scene.remove(this.group);
  }
}

// How wide each kind of crown is, half its width over its height
const CROWN = SPECIES.map((k) => ({ oak: 0.46, lime: 0.36, poplar: 0.15, pine: 0.27, birch: 0.28, blossom: 0.46, willow: 0.5, shrub: 0.5 }[k] || 0.4));
export { KINDS };
