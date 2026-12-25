// walk-open.js — out in the open world, what the walk has standing on the deck, in the ring's frame, where nothing of the
// ring moves: the craft on its pad (craft.js, borrowed from the flight and given back), lit by the Sun that reaches it
// there, its ladder down and its hatch open; the hangar, the mast and the gates (walk-yard.js); the shadows they throw on
// the plates (walk-shade.js); and, where the near world (walk-world.js) does not draw the open Ring itself, the Ring as the
// flight sees it (ring.js) round them. It is a scene of its own, under lights of its own, drawn over the near world's. MIT.

import * as THREE from 'three';
import { RING } from './core.js';
import { WALK } from './walk-core.js';
import { cooling, overFloor, siteDirToRing, sunReach } from './walk-math.js';
import { HALL } from './walk-yard-parts.js';
import { hatchway } from './walk-hatch.js';
import { Shade } from './walk-shade.js';
import { Yard, floorAxes } from './walk-yard.js';

const SUN = 3.2;                  // as main.js lights the craft above the air

// The light on the deck, where nothing near is in the way: as the open Ring's drawing has it (world.far.light, ring-light.js),
// or, where that is not there to ask, the same numbers.
const LIGHT = { sun: [1.02, 0.99, 0.93], lamp: [0.078, 0.092, 0.115], earth: [0.10, 0.13, 0.19] };
function lightOn(world, at, { sun, lit, litPart, earth }) {
  const L = world && world.far && world.far.light, of = (k, d) => (L && L[k] && L[k].value ? L[k].value.toArray() : d);
  const r = Math.hypot(at[0], at[2]), up = [-at[0] / r, 0, -at[2] / r], sunUp = sun[0] * up[0] + sun[2] * up[2], over = Math.max(0, up[0] * earth[0] + up[2] * earth[2]);
  const vis = lit ? sunReach(at, sun, true) : 0, full = of('uSunLight', lit ? LIGHT.sun : [0, 0, 0]), lamp = of('uLamp', LIGHT.lamp), blue = of('uEarthLight', LIGHT.earth.map((x) => x * litPart));
  const sunLight = full.map((x) => x * vis);
  // from up: the lamps along the walls' tops, the Earth, the sunlit wall across; from down: what the plates give back
  const fill = full.map((x, i) => lamp[i] + blue[i] * (0.3 + 0.7 * over) + 0.09 * [1, 0.93, 0.82][i] * x * Math.max(0, sunUp) * Math.min(1, Math.abs(sun[1]) * 3));
  return { sunLight, fill, bounce: sunLight.map((x, i) => x * Math.max(0, sunUp) * [0.17, 0.165, 0.15][i] + fill[i] * 0.22), sunUp };
}

export class OpenStage {
  constructor(boxes) {
    this.yard = new Yard(boxes);
    this.hallAt = overFloor(HALL.s / RING.floor, 0, HALL.c, 2);
    this.scene = new THREE.Scene();
    this.sun = new THREE.DirectionalLight(0xffffff, SUN);
    this.sky = new THREE.HemisphereLight(0xb9cdf0, 0x6a675e, 0.3);
    this.scene.add(this.sun, this.sun.target, this.sky, this.yard.group);
    this.shade = new Shade();
    floorAxes(HALL.s, HALL.c, this.shade.hangar.matrix);
    this.shade.spill.matrix.copy(this.shade.hangar.matrix);
    this.scene.add(...this.shade.all);
    this.ladder = hatchway();
    this.tube = [0, 0, 0];   // the light of the hangar's screen, and how light it is about it: walk-view.js
    this.room = 0.35;
    this.shadow = -1;
    this.turn = new THREE.Matrix4();
    this.euler = new THREE.Euler();
  }

  // The Sun's shadow on the craft, as the flight has it at this tier (main.js, setShadows).
  shadows(size) {
    if (size === this.shadow) return;
    this.shadow = size;
    const L = this.sun;
    L.castShadow = size > 0;
    if (L.shadow.map) { L.shadow.map.dispose(); L.shadow.map = null; }
    L.shadow.mapSize.set(size || 512, size || 512);
    Object.assign(L.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 200, far: 1000 });
    L.shadow.camera.updateProjectionMatrix();
    L.shadow.bias = -0.0004;
    L.shadow.normalBias = 0.04;
    L.shadow.radius = 2;
  }

  // Everything put where it is, in the ring's frame. view: walk-view.js's viewNow; sun, earth: unit, ring frame; lit: the
  // Sun not behind the Earth; o: the walk's readouts; world: the near world's, or null where it does not draw the open one.
  place(ctx, view, { sun, lit, litPart, earth, o, world }) {
    const fr = ctx.frames, s = ctx.core.s, { F0, F } = view, now = ctx.now / 1000, pr = ctx.renderer.getPixelRatio();
    this.shadows(ctx.quality ? ctx.quality.shadowMap : 0);
    if (!world) {   // the Ring, still, about the frame's own axes
      ctx.ring.update([0, 0, 0], [0, 1, 0], [1, 0, 0], now, sun, lit ? 1 : 0, pr);
      this.scene.add(ctx.ring.group);
      ctx.ring.group.visible = true;
    }
    this.sinkRing(ctx);
    ctx.ring?.deck?.onFoot(true);
    // the hangar and the rest, and the light on them
    const light = lightOn(world, this.hallAt, { sun, lit, litPart, earth });
    this.yard.light({ ...light, eye: view.eye, sun, t: o.t, tube: this.tube });
    this.yard.tubeNear(view.eye);
    this.room = Math.min(1, 0.4 + 0.25 * light.sunLight[1] * Math.max(0, light.sunUp));
    const level = light.sunLight[1] * Math.max(0, light.sunUp);
    this.shade.both.uSun.value.set(...sun);
    this.shade.both.uShare.value = level / (level + light.fill[1]);
    this.castInto(world, ctx.craft);
    // the craft, on its legs: where the flight's readouts have it at the step's end, which on the ring is where it is
    const craft = ctx.craft;
    craft.group.visible = this.shade.craft.visible = this.shade.hatch.visible = o.craft > 0.5;
    this.scene.add(craft.group);
    if (!(o.craft > 0.5)) return;
    floorAxes(o.craftS, o.craftC, this.shade.craft.matrix);
    const ch = Math.cos(o.craftTurn), sh = Math.sin(o.craftTurn), lx = WALK.ladderX - 0.1, ly = -WALK.ladderY - 0.2;
    this.shade.craft.material.uniforms.uTurn.value.set(ch, sh);
    floorAxes(o.craftS + lx * ch - ly * sh, o.craftC + lx * sh + ly * ch, this.shade.hatch.matrix);   // under the open hatch
    const B = fr.bodyAxes([s.qw, s.qx, s.qy, s.qz]), at = siteDirToRing(F0, fr.sub([s.siteE, s.siteN, s.siteU], F0.centre));
    const fwd = siteDirToRing(F0, B.fwd), up = siteDirToRing(F0, fr.scale(B.down, -1)), right = siteDirToRing(F0, B.right);
    craft.update(at, fwd, up, right, s, now, pr, up);
    this.quench(craft);
    if ('hatch' in craft) craft.hatch = 1;
    else if (this.ladder.parent !== craft.group) craft.group.add(this.ladder);
    this.parked(craft, cooling(s.t - (ctx.core.deck ? ctx.core.deck.tdT : NaN)), level);
    // what its skin reflects was drawn about the site's axes (main.js, updateEnv): turned into the ring's
    this.turnReflections(craft, F, fr);
    // its light: the Sun as far as it gets in over the walls to there, and the Earth's and the lamps' from up
    this.sun.intensity = lit ? SUN * sunReach(at, sun, true) : 0;
    this.sun.target.position.set(...at);
    this.sun.position.set(at[0] + sun[0] * 600, at[1] + sun[1] * 600, at[2] + sun[2] * 600);
    const over = Math.max(0, -(at[0] * earth[0] + at[2] * earth[2]) / Math.hypot(at[0], at[2]));   // how high the Earth stands over the deck
    this.sky.position.set(...up);
    this.sky.intensity = 0.3 + 0.45 * litPart * over;
  }

  // The Ring's plates are flat facets between lines on the floor, so between them they stand over it: by 10 mm at the most,
  // under the hangar's floor, but by 41 mm as the low tier cuts them (measured). There the drawing is let out by
  // as much, so that nothing the walker stands on is under it.
  sinkRing(ctx) {
    const spin = ctx.ring && ctx.ring.spin;
    if (!spin) return;
    const k = 1 + (ctx.quality && ctx.quality.name === 'low' ? 0.045 : 0) / RING.floor;
    ctx.ring.group.scale.setScalar(k);
  }

  // The craft standing by, as the flight's own effects (fx.js) would have it if they ran: its drive's mouths still red from
  // the landing and going dark (hot, 0 to 1), its panels and the strips along it lit for the night, no lamp on its gear in
  // anybody's eyes. day: how much of the Sun's light falls on the deck.
  parked(craft, hot, day) {
    const u = craft.uniforms;
    if (!u || !u.uGlow || !u.uGlowTint) { if (craft.bellHeat) craft.bellHeat.uniforms.uHeat.value = hot; return; }
    const night = 1 - Math.min(1, day / 0.25), g = u.uGlow.value;
    g[1] = 2.6 * hot;
    u.uGlowTint.value[1].set(1, 0.16 + 0.32 * hot, 0.03 + 0.12 * hot);
    g[2] = g[3] = g[6] = 0;
    g[5] = 0.55 + 0.35 * night;
    g[7] = 0.9 * night;
    u.uGlowTint.value[7].set(0.62, 1, 0.55);
    if (u.uNight) u.uNight.value = night;
    if (u.uFill) u.uFill.value.set(0.10, 0.11, 0.125).multiplyScalar(0.4 + 0.6 * night);
  }

  // No flame while somebody is out: the drive is off, or they would not have been let down (oc_walk_refusal); but its cones
  // are the flight's to show (craft.js, deck-view.js), which has not drawn since, or not at all.
  quench(craft) {
    if (!this.flames) {
      this.flames = [];
      craft.group.traverse((m) => { if (m.isMesh && m.material.blending === THREE.AdditiveBlending && m.geometry.type === 'ConeGeometry') this.flames.push([m, m.visible]); });
    }
    for (const [m] of this.flames) m.visible = false;
  }

  // What stands here thrown into the near world's shadow maps, where it keeps a scene of what throws one: the yard's twins,
  // which never move, and the craft's, which go where its own parts are.
  castInto(world, craft) {
    const casters = world && (world.casters || (world.near && world.near.shades && world.near.shades.casters));
    if (!casters) return;
    if (this.casters !== casters) {
      this.casters = casters;
      this.twins = [];
      for (const t of this.yard.casters) casters.add(t);
      craft.group.traverse((m) => {
        if (!m.isMesh || !m.castShadow || m.isInstancedMesh) return;
        const twin = new THREE.Mesh(m.geometry, this.yard.shade);
        twin.matrixAutoUpdate = false;
        this.twins.push([twin, m]);
        casters.add(twin);
      });
    }
    for (const [twin, m] of this.twins) {
      let seen = m.visible;
      for (let g = m.parent; seen && g; g = g.parent) seen = g.visible;
      twin.visible = seen;
      twin.matrix.copy(m.matrixWorld);
    }
  }

  // The ring's frame into three.js's site axes, for whatever reads the reflected sky by its direction. three.js looks a
  // reflection up through the inverse of its material's envMapRotation (WebGLMaterials.js), so that is what it is given.
  turnReflections(craft, F, fr) {
    const m = this.turn.makeBasis(new THREE.Vector3(...fr.three(F.x)), new THREE.Vector3(...fr.three(F.y)), new THREE.Vector3(...fr.three(F.z)));
    this.euler.setFromRotationMatrix(m.transpose());
    this.reflecting = craft.group;
    craft.group.traverse((o) => { if (o.material && o.material.envMapRotation) o.material.envMapRotation.copy(this.euler); });
  }

  // One slice of the picture. The Sun's shadow map, where the tier has one, is drawn with the first of them.
  render(renderer, camera, first = true) {
    renderer.shadowMap.autoUpdate = first;
    renderer.render(this.scene, camera);
    renderer.shadowMap.autoUpdate = true;
  }

  // The walk is over: the flight's things as the flight has them.
  leave(ctx) {
    if (this.casters) for (const [twin] of this.twins) this.casters.remove(twin);
    if (this.casters) for (const t of this.yard.casters) this.casters.remove(t);
    this.casters = null;
    if (ctx.ring) ctx.ring.group.scale.setScalar(1);
    ctx.ring?.deck?.onFoot(false);
    for (const [m, was] of this.flames || []) m.visible = was;
    this.flames = null;
    this.ladder.parent?.remove(this.ladder);
    if (this.reflecting) this.reflecting.traverse((o) => { if (o.material && o.material.envMapRotation) o.material.envMapRotation.set(0, 0, 0); });
    if (ctx.craft && 'hatch' in ctx.craft) ctx.craft.hatch = 0;
  }
}
