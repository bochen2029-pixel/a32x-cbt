// The open Ring's inside: the land, what stands on it and moves about it, the rim walls that hold it and the
// yokes, in the Ring's own frame, each part a module of its own (ring-ground.js, ring-trees.js,
// ring-built.js, ring-life.js, ring-walls.js, ring-lamps.js) and all by one light (ring-light.js) and one plan (ring-land.js).
// ring.js makes one when the core says the Ring is open, and lets go of it when it is not. MIT.

import * as THREE from 'three';
import { Houses, OneOffs } from './ring-built.js';
import { gamesMesh } from './ring-games.js';
import { Ground } from './ring-ground.js';
import { hullMesh } from './ring-hull.js';
import { Life } from './ring-life.js';
import { LandMaps } from './ring-land-paint.js';
import { lampPoints } from './ring-lamps.js';
import { airTexture, openLight, skylineTexture } from './ring-light.js';
import { Trees, treeSheets } from './ring-trees.js';
import { skylineAt } from './ring-wall-plan.js';
import { wallMesh } from './ring-walls.js';

// What each graphics tier (quality.js) draws of it. map: the land's maps, samples round the band by across it; ground:
// a patch's cells along and across at its three levels, groundFar: where one gives way to the next, m; trees and houses:
// the most drawn at once, treeFar and houseFar how far off, treeShades and shadeFar the same of their shadows on the ground,
// treeSize the side of a tree's picture, treeShare how much of the woods is drawn; lamps: one in so many of the ways' lamps; round: how finely round things are cut;
// lifeFar: how far off what moves on the land is drawn, m; birds: whether there are any.
export const OPEN_TIERS = {
  low: { level: 0, map: [4096, 128], ground: [[14, 12], [6, 5], [2, 1]], groundFar: [400, 1300], trees: 1100, treeFar: 620, treeSize: 48, treeShades: 300, treeShare: 0.4, houses: 220, houseFar: 1200, shadeFar: 400, lamps: 2, along: 360, round: 8, lifeFar: 1200, birds: false },
  medium: { level: 1, map: [8192, 256], ground: [[36, 30], [14, 12], [4, 3]], groundFar: [600, 1700], trees: 7000, treeFar: 1300, treeSize: 96, treeShades: 1600, treeShare: 0.8, houses: 760, houseFar: 3000, shadeFar: 1300, lamps: 1, along: 720, round: 16, lifeFar: 2600, birds: true },
  high: { level: 2, map: [8192, 512], ground: [[44, 38], [20, 16], [6, 5]], groundFar: [600, 1800], trees: 16000, treeFar: 1900, treeSize: 128, treeShades: 4000, treeShare: 1, houses: 1300, houseFar: 6000, shadeFar: 2500, lamps: 1, along: 1440, round: 24, lifeFar: 4500, birds: true },
};
OPEN_TIERS.ultra = { ...OPEN_TIERS.high, ground: [[60, 52], [26, 22], [8, 6]], groundFar: [800, 2400], trees: 30000, treeFar: 2600, treeSize: 160, treeShades: 8000 };

function mapTexture(bytes, w, h, srgb, anisotropy) {
  const t = new THREE.DataTexture(bytes, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = THREE.RepeatWrapping;      // once round the wheel and on
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

// The land itself, painted, and the trees' pictures: what takes a second or two to make, and what a change of
// tier need not make again. It is kept from one open Ring to the next, and does for any tier that asks no finer map than
// it has round the band, nor twice as fine a one across it; forgetLand lets it go, when the roofed Ring is back.
let kept = null;
function landFor(q, tier, anisotropy) {
  if (kept && kept.w >= q.map[0] && 2 * kept.h >= q.map[1] && 1.4 * kept.treeSize >= q.treeSize) return kept;
  forgetLand();
  const maps = new LandMaps(...q.map).paint(), { w, h } = maps;
  kept = {
    w, h, treeSize: q.treeSize, trees: treeSheets(q.treeSize),
    maps: { colour: mapTexture(maps.colourBytes(), w, h, true, anisotropy), distance: mapTexture(maps.distanceBytes(), w, h, false, tier ? anisotropy : 1), detail: mapTexture(maps.detailBytes(), w, h, false, tier ? anisotropy : 1) },
  };
  return kept;
}
export function forgetLand() {
  if (kept) for (const t of [...Object.values(kept.maps), ...kept.trees]) t.dispose();
  kept = null;
}

export class OpenRing {
  // quality: a tier's settings (quality.js); air: airTable's (ring-air.js); pixelRatio: a uniform, shared
  constructor(quality, air, pixelRatio) {
    const q = OPEN_TIERS[quality.name] || OPEN_TIERS.high, tier = q.level, around = (quality.ring || quality).around;
    this.q = q;
    this.group = new THREE.Group();
    this.group.name = 'ring.open';
    this.light = openLight();
    this.air = airTexture(air);
    this.light.uAir.value = this.air;
    this.skyline = skylineTexture(skylineAt, (c) => (c.depth > 0 ? 0.16 + 0.3 * ((c.own * 7.31) % 1) : 0.05));   // about what the shader's rooms add up to (ring-walls.js, busy)
    this.light.uSkyline.value = this.skyline;
    const land = landFor(q, tier, quality.anisotropy || 4);
    this.maps = land.maps;
    this.ground = new Ground(this.light, this.maps, q, tier);
    this.trees = new Trees(this.light, land, q, tier);
    this.houses = new Houses(this.light, this.maps, q, tier);
    this.ones = new OneOffs(this.light, q, tier);
    this.life = new Life(this.light, q, tier);
    this.still = [hullMesh(this.light, this.maps, around, tier), wallMesh(this.light, this.maps, around, tier), gamesMesh(this.light, this.maps, tier), lampPoints(this.light, pixelRatio, { every: q.lamps, along: q.along })];
    this.group.add(this.ground.group, this.trees.mesh, this.trees.shade, this.houses.mesh, this.houses.shade, this.ones.group, this.life.group, ...this.still);
    // Where the eye is in the Ring's frame is asked as the picture is about to be drawn: others move the camera, by
    // moving the Ring, after ring.update has placed it (deck-view.js). three.js calls this first of all in a render.
    const own = this.group.updateMatrixWorld.bind(this.group);
    this.group.updateMatrixWorld = (force) => { own(force); this.see(); };
    // and the camera itself is known from the frame before
    this.ground.group.children[0].onBeforeRender = (renderer, scene, camera) => { this.camera = camera; };
    this.inverse = new THREE.Matrix4();
    this.eye = new THREE.Vector3();
    this.ahead = new THREE.Vector3();
  }

  // The eye, at the world's origin as main.js draws (the camera's own place), in the Ring's frame; and what stands near it.
  see() {
    this.inverse.copy(this.group.matrixWorld).invert();
    this.eye.set(0, 0, 0);
    if (this.camera) this.eye.setFromMatrixPosition(this.camera.matrixWorld);
    this.eye.applyMatrix4(this.inverse);
    this.light.uEye.value.copy(this.eye);
    let ahead = null, cos = -1;
    if (this.camera) {
      ahead = this.ahead.set(0, 0, -1).applyQuaternion(this.camera.quaternion).transformDirection(this.inverse);
      const t = Math.tan((this.camera.fov * Math.PI) / 360);
      cos = Math.cos(Math.min(1.5, Math.atan(t * Math.hypot(1, this.camera.aspect)) + 0.06));
    }
    this.ground.refresh(this.eye);
    this.trees.refresh(this.eye, ahead, cos);
    this.houses.refresh(this.eye);
    this.ones.refresh(this.eye);
    this.life.refresh(this.eye, this.light.uTime.value);
  }

  // sun, earth: the unit ways to them in the Ring's frame; daylight: 1 in the Sun, 0 in the Earth's shadow; t: s of the
  // flight's clock, for what moves; craft: { at, nose, wing } in the Ring's frame, or null.
  update({ sun, earth, daylight, t, craft }) {
    const L = this.light;
    L.uTime.value = t;
    if (sun) L.uSun.value.copy(sun);
    L.uSunLight.value.set(1, 0.95, 0.86).multiplyScalar(1.8 * daylight);   // against the 1.02 main.js's Sun gives a white wall (3.2 over pi): an eye used to the lamps (chosen)
    if (earth) {
      L.uEarth.value.copy(earth);
      // its face toward the Ring, by how much of it the Sun is on: a third of what falls on it comes back; chosen: a tenth of the Sun's, at full
      const full = Math.min(1, Math.max(0, 0.5 - 0.62 * earth.dot(L.uSun.value)));
      L.uEarthLight.value.set(0.8, 0.92, 1.1).multiplyScalar(0.125 * full * full);
    }
    const c = this.ground.craft;
    if (craft) { c.uCraft.value.copy(craft.at); c.uNose.value.copy(craft.nose); c.uWing.value.copy(craft.wing); } else c.uCraft.value.set(0, 1e6, 0);
  }

  dispose() {
    this.ground.dispose();
    this.trees.dispose();
    this.houses.dispose();
    this.ones.dispose();
    this.life.dispose();
    for (const m of this.still) { m.geometry.dispose(); m.material.dispose(); }
    this.air.dispose();
    this.skyline.dispose();
    this.group.parent?.remove(this.group);
  }
}
