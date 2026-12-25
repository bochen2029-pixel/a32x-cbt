// The Ring's flight deck, in either of its two worlds: ring.js makes one and puts it in the band. In the open Ring it lies in the
// land under the open sky, with air on it; in the roofed one it is a room open to space between two bulkheads. Its parts
// are modules of their own: the plan (ring-deck-plan.js), the lamps' light worked out from it (ring-deck-light.js), the plating
// (ring-deck-floor.js), the walls about it (ring-deck-walls.js), what stands on it (ring-deck-built.js), its lamps (ring-deck-lamps.js), the Sun's shadows
// (ring-deck-shade.js). What the flight does to it comes from ring-deck-view.js, each frame. MIT.

import * as THREE from 'three';
import { airTexture, openLight } from './ring-light.js';
import { builtMaterial, builtMesh } from './ring-deck-built.js';
import { bakePlates, floorMesh } from './ring-deck-floor.js';
import { shafts, spray } from './ring-deck-haze.js';
import { BEAT, MovingLamps, deckUniforms, lampPoints } from './ring-deck-lamps.js';
import { Life } from './ring-deck-life.js';
import { bakeDeck, bakeMast } from './ring-deck-light.js';
import { Mirror } from './ring-deck-mirror.js';
import { SIGNAL, WALK_MAST, inRing, onDeck } from './ring-deck-plan.js';
import { Shade } from './ring-deck-shade.js';
import { wallsMesh } from './ring-deck-walls.js';

// What each graphics tier (quality.js) draws of it. lit, mast: the light's maps, samples; shade: the Sun's shadows' map, 0 for none; mirror: the size,
// as a share of the picture's, of what the plating mirrors (ring-deck-mirror.js), and how many samples it takes of it.
export const DECK_TIERS = {
  low: { level: 0, lit: [512, 340], mast: 96, shade: 0 },
  medium: { level: 1, lit: [1024, 684], mast: 192, shade: 1024 },
  high: { level: 2, lit: [2048, 1366], mast: 256, shade: 2048, mirror: 0.5, taps: 8 },
  ultra: { level: 3, lit: [2048, 1366], mast: 384, shade: 4096, mirror: 0.75, taps: 12 },
};

function map(bytes, w, h, { mips = true, anisotropy = 1, one = false } = {}) {
  const t = new THREE.DataTexture(bytes, w, h, one ? THREE.RedFormat : THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.generateMipmaps = mips;
  t.anisotropy = anisotropy;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
const kept = new Map();   // the light's maps by their size: a tier gone back to, or a world changed, does not work them out again
function baked(key, make) { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); }

export class FlightDeck {
  // quality: a tier's settings (quality.js); light: the open Ring's uniforms (ring-light.js), or null in the roofed one; pixelRatio: a uniform, shared
  constructor({ quality, light = null, pixelRatio }) {
    const q = this.q = DECK_TIERS[quality.name] || DECK_TIERS.medium;
    this.open = Boolean(light);
    this.group = new THREE.Group();
    this.group.name = 'ring.deck';
    if (!light) {   // a light of its own, and no air to see it through
      this.noAir = airTexture([0, 0]);
      light = openLight();
      light.uAir.value = this.noAir;
    }
    this.light = light;
    this.deck = {
      ...deckUniforms(),
      uLit: { value: map(baked(`deck ${q.lit}`, () => bakeDeck(...q.lit)), ...q.lit, { anisotropy: quality.anisotropy || 4 }) },
      uMast: { value: map(baked(`mast ${q.mast}`, () => bakeMast(q.mast, !q.level)), q.mast, q.mast, { mips: false, one: true }) },
      uCraft: { value: new THREE.Vector3(0, 1e6, 0) }, uNose: { value: new THREE.Vector3(1, 0, 0) }, uWing: { value: new THREE.Vector3(0, 1, 0) },
      uFire: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 1e6, 0, 1)) }, uFireLight: { value: [0, 1, 2].map(() => new THREE.Vector3()) },
      uHot: { value: new THREE.Vector2() }, uFoot: { value: 0 }, uWet: { value: this.open ? 1 : 0 }, uPlates: { value: null },
    };
    this.pixel = { uPixelRatio: pixelRatio, uPixel: { value: 0.0015 }, uMirrored: { value: 0 } };
    const uniforms = { ...this.light, ...this.deck };
    this.shade = q.shade ? new Shade(q.shade, uniforms) : null;
    if (this.shade) this.shade.clear();
    this.built = builtMaterial(uniforms, q.level, this.open);
    this.floor = floorMesh(uniforms, q.level, this.open);
    this.things = builtMesh(this.built, q.level);
    this.walks = builtMesh(this.built, q.level, true);      // what the walk draws for itself when someone is on foot here
    this.walls = wallsMesh(uniforms, q.level, this.open);
    if (this.shade) { for (const m of [this.built, this.floor.material, this.walls.material]) m.defines.SHADE = 1; this.shade.add(this.things); this.walksShade = this.shade.add(this.walks); }
    this.points = lampPoints(this.light, this.deck, this.pixel, fixedLamps());
    this.life = new Life(uniforms, q.level, this.open, this.shade);
    this.moving = new MovingLamps(this.points.material);
    this.group.add(this.floor, this.walls, this.things, this.walks, this.points, this.life.group, this.moving.points);
    // where there is air, what the light and the blast make of it
    this.strike = { uStrike: { value: new THREE.Vector4(0, 0, 0, 0) }, uSteam: { value: new THREE.Vector4(0, 0, 0, 0) } };
    this.air = this.open ? [...(q.level ? [shafts(uniforms, q.level)] : []), spray(uniforms, this.strike, q.level)] : [];
    if (this.air.length) this.group.add(...this.air);
    if (q.mirror) {
      this.mirror = new Mirror(q.mirror);
      const m = this.floor.material;
      m.uniforms = { ...m.uniforms, ...this.mirror.uniforms };
      Object.assign(m.defines, { MIRROR: 1, TAPS: q.taps });
      for (const o of [this.things, this.walks, this.points, this.moving.points]) this.mirror.mark(o);
      this.mirror.mark(this.life.group, [this.life.darks.mesh]);
    }
    this.inverse = new THREE.Matrix4();
    this.eye = new THREE.Vector3(0, 0, 0);
    this.ahead = new THREE.Vector3(1, 0, 0);
    // Where the eye is in the Ring's frame is asked as the picture is about to be drawn, for others move the camera after ring.js has
    // placed the Ring; three.js calls this first of all in a render. The camera is known from the frame before.
    const own = this.group.updateMatrixWorld.bind(this.group);
    this.group.updateMatrixWorld = (force) => { own(force); this.see(); };
    this.floor.onBeforeRender = (renderer, scene, camera) => { this.camera = camera; const t = renderer.getRenderTarget(), h = t ? t.height : renderer.domElement.height; if (camera.isPerspectiveCamera) this.pixel.uPixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(1, h);
      if (this.mirror && this.due) { this.due = false; this.mirror.draw(renderer, scene, camera, this.group, Math.abs(this.deck.uCraft.value.y) < 1e4 ? this.deck.uCraft.value : null, (eye) => this.mirrored(eye)); }   // once a frame, whichever slice of it comes first
    };
  }

  // The deck's shaders told that they draw for the mirror: whose eye, and how fine; returns what tells them again of the picture.
  mirrored(eye) {
    const L = this.light.uEye.value, P = this.pixel, was = [L.clone(), P.uPixel.value, P.uPixelRatio.value];
    L.copy(eye);
    P.uPixel.value /= this.q.mirror;
    P.uPixelRatio.value *= this.q.mirror;
    P.uMirrored.value = 1;
    return () => { L.copy(was[0]); P.uPixel.value = was[1]; P.uPixelRatio.value = was[2]; P.uMirrored.value = 0; };
  }

  // The eye and where it looks, in the Ring's frame.
  see() {
    this.inverse.copy(this.group.matrixWorld).invert();
    this.eye.set(0, 0, 0);
    if (this.camera) this.eye.setFromMatrixPosition(this.camera.matrixWorld);
    this.eye.applyMatrix4(this.inverse);
    this.light.uEye.value.copy(this.eye);
    if (this.camera) this.ahead.set(0, 0, -1).transformDirection(this.camera.matrixWorld).transformDirection(this.inverse);
  }

  // sun, earth: the unit ways to them in the Ring's frame; daylight: 1 in the Sun, 0 in the Earth's shadow; t: the flight's clock, s
  update({ sun, earth, daylight = 1, t = 0 }) {
    const L = this.light;
    this.deck.uBeat.value = ((t % BEAT) + BEAT) % BEAT;
    if (this.open) return;                                   // there the light is the open Ring's to say (ring-open.js)
    L.uTime.value = t;
    if (sun) L.uSun.value.copy(sun);
    L.uSunLight.value.set(1, 0.965, 0.905).multiplyScalar(1.3 * daylight);
    if (earth) {
      L.uEarth.value.copy(earth);
      const full = Math.min(1, Math.max(0, 0.5 - 0.62 * earth.dot(L.uSun.value)));
      L.uEarthLight.value.set(0.8, 0.92, 1.1).multiplyScalar(0.125 * full * full);
    }
  }

  // What the flight does here (ring-deck-view.js): { craft: { at, nose, wing } in the Ring's frame or null, yours: [pad, how much it is looked for,
  // down, s since], floods: [three levels], fire: [{ at, size, light }], hot: [two], sway: [four], strike: [s, c, how hard],
  // steam: [s, c, how much], crew: ring-deck-crew.js's, t: the flight's clock }
  setFlight({ craft, yours, floods, fire, hot, sway, strike, steam, crew, t }) {
    this.strike.uStrike.value.set(...inRing(strike[0], strike[1], 0), strike[2]);
    this.strike.uSteam.value.set(...inRing(steam[0], steam[1], 0), steam[2]);
    this.crew(crew, t);
    const d = this.deck;
    if (craft) { d.uCraft.value.copy(craft.at); d.uNose.value.copy(craft.nose); d.uWing.value.copy(craft.wing); } else d.uCraft.value.set(0, 1e6, 0);
    d.uYours.value.set(...yours);
    d.uPad.value.set(...floods);
    for (let i = 0; i < 3; i++) { const l = fire[i]; if (l) { d.uFire.value[i].set(l.at.x, l.at.y, l.at.z, l.size); d.uFireLight.value[i].set(...l.light); } else d.uFireLight.value[i].set(0, 0, 0); }
    d.uHot.value.set(...hot);
    d.uSway.value.set(...sway);
  }

  // Someone is out on the deck on foot, or is not: the walk has a hangar and a mast of its own, and lays the Sun's shadows of them and of the craft (walk-open.js).
  onFoot(on) {
    this.walks.visible = !on;
    if (this.walksShade) this.walksShade.visible = !on;
    this.deck.uFoot.value = on ? 1 : 0;
  }

  // The people and the trucks where they are at t, and the trucks' lamps.
  crew(crew, t) {
    const [s, c, h] = onDeck(this.eye.toArray());
    this.life.group.visible = Math.hypot(Math.max(0, Math.abs(s) - 750), Math.max(0, Math.abs(c) - 500), h) < 2600;
    if (!this.life.group.visible) { this.moving.points.visible = false; return; }
    this.life.update(crew, t, { s, c, h }, this.q.level ? 900 : 300, { night: this.night ?? 1, floods: this.deck.uPad.value.toArray() });
    const L = this.moving;
    L.begin();
    for (const b of this.life.beacons) {
      const turn = ((t * (b.fire ? 1.5 : 0.9) + b.phase) % 1) * 2 * Math.PI, to = Math.atan2(c - b.c, s - b.s), flash = Math.max(0, Math.cos(turn - to)) ** 14 + 0.06;   // a lamp that turns: bright as it comes round to the eye
      L.put(b.s, b.c, b.h, b.fire ? [11 * flash, 0.9 * flash, 0.4 * flash] : [12 * flash, 5.4 * flash, 0.7 * flash], 0.5, true);
      const cs = Math.cos(b.turn), sn = Math.sin(b.turn), ahead = Math.max(0, (cs * (s - b.s) + sn * (c - b.c)) / Math.max(1, Math.hypot(s - b.s, c - b.c, h))) ** 3;
      for (const g of [-0.9, 0.9]) L.put(b.s + 2.7 * cs - g * sn, b.c + 2.7 * sn + g * cs, 0.85, [5 * ahead + 0.25, 4.7 * ahead + 0.23, 4 * ahead + 0.2], 0.45);
    }
    L.end();
  }

  // The Sun's shadows, drawn before the picture is: only by day, and only from where the deck is seen.
  before(renderer) {
    this.due = true;
    if (!this.q.level && !this.plates) { this.plates = bakePlates(renderer, this.floor.material.uniforms); this.deck.uPlates.value = this.plates.texture; }   // at low the plating is painted once, for the view from the air
    {
      const sun = this.light.uSun.value, mid = 0.5 * -sun.x - Math.cos(Math.PI / 6) * sun.z;      // how high it stands over the deck's middle
      this.deck.uDay.value = this.light.uSunLight.value.x > 0.01 && mid > -0.2 ? 1 : 0;
    }
    if (!this.shade) return;
    const sun = this.light.uSun.value, [s, c, h] = onDeck(this.eye.toArray()), a = Math.atan2(this.eye.x, this.eye.z);
    const up = new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a)), day = this.light.uSunLight.value.x > 0.05 && sun.dot(up) > 0.03;
    if (!day || Math.abs(s) > 2600 || Math.abs(c) > 900 || h > 1500 || h < -5) { if (this.shade.drawn) this.shade.clear(); return; }
    const foot = new THREE.Vector3(...inRing(Math.max(-750, Math.min(750, s)), Math.max(-500, Math.min(500, c)), 0));
    this.shade.draw(renderer, { foot, h }, this.ahead, sun, up);
  }

  dispose() {
    for (const m of [this.floor, this.walls, this.things, this.walks, this.points, ...this.air]) { m.geometry.dispose(); m.material.dispose(); }
    this.life.dispose();
    this.moving.dispose();
    this.plates?.dispose();
    this.deck.uLit.value.dispose();
    this.deck.uMast.value.dispose();
    this.shade?.dispose();
    this.mirror?.dispose();
    this.noAir?.dispose();
    this.group.parent?.remove(this.group);
  }
}

// The lamps that are nobody's pool of light: red ones on whatever stands high, the signal house's.
function fixedLamps() {
  const red = [9, 0.55, 0.25], out = [];
  out.push({ at: [0, SIGNAL.c1 + 2, SIGNAL.top + 0.2], colour: red, size: 0.5, always: true });
  out.push({ at: [WALK_MAST.s, WALK_MAST.c, WALK_MAST.tall + 0.3], colour: red, size: 0.5, always: true }, { at: [WALK_MAST.s, WALK_MAST.c + 1.1, 24], colour: red, size: 0.4, always: true });
  return out;
}
