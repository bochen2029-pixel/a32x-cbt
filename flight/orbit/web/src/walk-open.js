// walk-open.js — out in the open world, what the walk has standing on the deck, in the ring's frame, where nothing of the
// ring moves: the craft on its pad (craft.js, borrowed from the flight and given back), lit by the Sun that reaches it
// there, its ladder down and its hatch open; the hangar, the mast and the gates (walk-yard.js); the shadows they throw on
// the plates (walk-shade.js); and, where the near world (walk-world.js) does not draw the open Ring itself, the Ring as the
// flight sees it (ring.js) round them. It is a scene of its own, under lights of its own, drawn over the near world's. MIT.

import * as THREE from 'three';
import { RING } from './core.js';
import { WALK } from './walk-core.js';
import { cooling, overFloor, siteDirToRing, sunReach } from './walk-math.js';
import { HALL, onTheFloor } from './walk-yard-parts.js';
import { Shade } from './walk-shade.js';
import { Yard, floorAxes, padLamps } from './walk-yard.js';

const SUN = 3.2;                  // as main.js lights the craft above the air

// The craft's ladder, in the craft's own axes (x forward, y up, z to the right wing): from its sill by the cockpit down to
// the deck, on the left; and the hatch it leaves by, open, a warm light in it. A stand-in: drawn only while the craft's own
// drawing has no hatch to open (craft.hatch).
function ladder() {
  const g = new THREE.Group();
  g.name = 'walk.ladder';
  const metal = new THREE.MeshStandardMaterial({ color: 0xaeb4bb, roughness: 0.35, metalness: 0.75 });
  const grip = new THREE.MeshStandardMaterial({ color: 0xd8a21c, roughness: 0.6, metalness: 0.1 });
  const x = WALK.ladderX, foot = -WALK.ladderY, top = -1.95, y0 = -3, y1 = -0.05, half = 0.24;   // m
  const lean = Math.atan2(top - foot, y1 - y0), long = Math.hypot(top - foot, y1 - y0);
  const rails = [], rungs = [];
  for (const side of [-1, 1]) rails.push(new THREE.CylinderGeometry(0.022, 0.022, long, 8).translate(side * half, long / 2, 0));
  for (let k = 0; k < 9; k++) rungs.push(new THREE.BoxGeometry(2 * half, 0.03, 0.075).translate(0, 0.22 + (k * (long - 0.36)) / 8, 0));
  const flight = new THREE.Group();
  for (const r of rails) flight.add(new THREE.Mesh(r, metal));
  for (const r of rungs) flight.add(new THREE.Mesh(r, grip));
  for (const side of [-1, 1]) flight.add(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.16).translate(side * half, 0.01, 0), grip));   // its feet
  // the flight's own x is along the craft, its y up the ladder
  flight.position.set(x, y0, foot);
  flight.rotation.x = lean;
  g.add(flight);
  // the hatch: a dark opening in the skin's side, a lit cabin wall within it, and the door swung up over it
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.15, 0.72) });
  const dark = new THREE.MeshStandardMaterial({ color: 0x14171b, roughness: 0.8, metalness: 0.2 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xcfd2d4, roughness: 0.45, metalness: 0.1 });
  const box = (w, h, d, m, px, py, pz, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(px, py, pz); b.rotation.x = rx; g.add(b); return b; };
  box(0.98, 0.98, 0.06, dark, x, 0.42, -2.0, 0.16);
  box(0.8, 0.8, 0.04, glow, x, 0.42, -2.035, 0.16);
  box(0.98, 0.07, 0.9, skin, x, 1.06, -2.4, -0.45);
  g.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = m.material !== glow; } });
  return g;
}

// A mark's shape (deck-view.js) laid on the floor's curve for the feet, or null for one that is not made of flat pieces.
function laidOut(g) {
  const P = g.attributes.position, p = g.index && P ? onTheFloor(P.array, g.attributes.uv ? g.attributes.uv.array : null, g.index.count) : null;
  if (!p) return null;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(p.at, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(p.normal, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2));
  out.setIndex(p.index);
  out.computeBoundingSphere();
  return out;
}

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
    this.scene.add(this.shade.craft, this.shade.hangar);
    this.lamps = null;       // the pads' lamps as they are from beside them
    this.ladder = ladder();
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
    this.dressMarks(ctx);
    // the hangar and the rest, and the light on them
    const light = lightOn(world, this.hallAt, { sun, lit, litPart, earth });
    this.yard.light({ ...light, eye: view.eye, sun, t: o.t, tube: this.tube });
    this.room = Math.min(1, 0.4 + 0.25 * light.sunLight[1] * Math.max(0, light.sunUp));
    const level = light.sunLight[1] * Math.max(0, light.sunUp);
    this.shade.both.uSun.value.set(...sun);
    this.shade.both.uShare.value = level / (level + light.fill[1]);
    this.castInto(world, ctx.craft);
    // the craft, on its legs: where the flight's readouts have it at the step's end, which on the ring is where it is
    const craft = ctx.craft;
    craft.group.visible = this.shade.craft.visible = o.craft > 0.5;
    this.scene.add(craft.group);
    if (!(o.craft > 0.5)) return;
    floorAxes(o.craftS, o.craftC, this.shade.craft.matrix);
    this.shade.craft.material.uniforms.uTurn.value.set(Math.cos(o.craftTurn), Math.sin(o.craftTurn));
    const B = fr.bodyAxes([s.qw, s.qx, s.qy, s.qz]), at = siteDirToRing(F0, fr.sub([s.siteE, s.siteN, s.siteU], F0.centre));
    const fwd = siteDirToRing(F0, B.fwd), up = siteDirToRing(F0, fr.scale(B.down, -1)), right = siteDirToRing(F0, B.right);
    craft.update(at, fwd, up, right, s, now, pr, up);
    this.quench(craft);
    if ('hatch' in craft) craft.hatch = 1;
    else if (this.ladder.parent !== craft.group) craft.group.add(this.ladder);
    if (craft.heat === undefined && craft.bellHeat) craft.bellHeat.uniforms.uHeat.value = cooling(s.t - (ctx.core.deck ? ctx.core.deck.tdT : NaN));   // the bells, cooling since it came down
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

  // The deck's marks, made for the air (deck-view.js), as somebody on foot has them: its paint laid on the plates along the
  // floor's curve, where each mark was one flat piece a step over them; and its lamps, balls of light a pace across, as the
  // fittings they are.
  dressMarks(ctx) {
    const marks = ctx.ring && ctx.ring.spin.getObjectByName('deck-marks');
    if (!marks) return;
    if (!this.paint) {
      this.paint = [];
      for (const m of marks.children) {
        const flat = m.isMesh && !m.isInstancedMesh && laidOut(m.geometry);
        if (flat) this.paint.push({ m, was: m.geometry, now: flat });
      }
    }
    for (const { m, now } of this.paint) m.geometry = now;
    if (!this.lamps) {
      const at = [], m = new THREE.Matrix4(), c = new THREE.Color(1, 1, 1);
      marks.children.forEach((g) => {
        if (!g.isInstancedMesh) return;
        for (let i = 0; i < g.count; i++) {
          g.getMatrixAt(i, m);
          if (g.instanceColor) g.getColorAt(i, c); else c.setRGB(1, 0.85, 0.55);
          at.push({ x: m.elements[12], y: m.elements[13], z: m.elements[14], tint: [c.r, c.g, c.b] });
        }
      });
      this.lamps = padLamps(at, this.yard.material);
      this.scene.add(this.lamps);
    }
    for (const g of marks.children) if (g.isInstancedMesh || (g.geometry && g.geometry.type === 'SphereGeometry')) g.visible = false;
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
    const marks = ctx.ring && ctx.ring.spin.getObjectByName('deck-marks');
    for (const { m, was } of this.paint || []) m.geometry = was;
    if (marks) for (const g of marks.children) if (g.isInstancedMesh) g.visible = true;
    for (const [m, was] of this.flames || []) m.visible = was;
    this.flames = null;
    this.ladder.parent?.remove(this.ladder);
    if (this.reflecting) this.reflecting.traverse((o) => { if (o.material && o.material.envMapRotation) o.material.envMapRotation.set(0, 0, 0); });
    if (ctx.craft && 'hatch' in ctx.craft) ctx.craft.hatch = 0;
  }
}
