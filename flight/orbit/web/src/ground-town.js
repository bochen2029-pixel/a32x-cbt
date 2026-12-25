// The town round the walker: the plan's houses built in full (ground-house.js) within reach, one at a time and ahead of
// need, and let go of behind; their green; and the simple shapes of every house near enough to throw its shadow here.
// Past them the houses of the land seen from the air stand in the same places. MIT.

import * as THREE from 'three';
import { Kit, IDENTITY, turned } from './ground-kit.js';
import { buildHouse, castHouse } from './ground-house.js';
import { floorFrame, onFloor } from './ground-land.js';
import { meshGeometry } from './ground-mesh.js';
import { RF, along } from './ground-plan.js';

export class NearTown {
  constructor(parent, casters, mats, q) {
    this.parent = parent;
    this.casters = casters;
    this.mats = mats;
    this.q = q;
    this.built = new Map();                 // house -> { mesh, twin, plants, turn, ground, x, y, z }
    this.waiting = [];
    this.shade = new THREE.Mesh(new THREE.BufferGeometry(), mats.castOne);
    this.shade.frustumCulled = false;
    this.shade.matrixAutoUpdate = false;
    casters.add(this.shade);
    this.shadeAt = null;
  }

  // What should stand near (s, c). all: build every one now. Returns whether the greens' lists have changed.
  gather(place, s, c, all) {
    const far = this.q.housesNear + 30, near = place.housesNear(s, c, far), keep = new Set(near);
    let changed = false;
    for (const [h, b] of this.built) if (!keep.has(h) && Math.hypot(along(h.s, s), h.c - c) > far + 40) { this.drop(h, b); changed = true; }
    this.waiting = near.filter((h) => !this.built.has(h)).sort((a, b) => Math.hypot(along(a.s, s), a.c - c) - Math.hypot(along(b.s, s), b.c - c));
    if (all) { while (this.waiting.length) this.build(place, this.waiting.shift()); changed = true; }
    if (!this.shadeAt || Math.abs(along(s, this.shadeAt.s)) > 30 || Math.abs(c - this.shadeAt.c) > 30) this.shadows(place, s, c);
    return changed;
  }
  // One more of those waiting, if there is one. Returns whether there was.
  next(place) { if (!this.waiting.length) return false; this.build(place, this.waiting.shift()); return true; }

  build(place, h) {
    const stands = place.standing(h), b = buildHouse(stands.house, { town: stands.town }), g = meshGeometry(b.kit), mesh = new THREE.Mesh(g, this.mats.one), twin = new THREE.Mesh(g, this.mats.castOne);
    // where it stands: the floor's frame there, turned as it lies, its front to the way
    floorFrame(mesh, h.s, h.c, stands.ground);
    mesh.matrix.multiply(new THREE.Matrix4().makeRotationY(-stands.turn));
    twin.matrixAutoUpdate = false;
    twin.matrix.copy(mesh.matrix);
    twin.matrixWorldNeedsUpdate = true;
    mesh.name = 'near.house';
    this.parent.add(mesh);
    this.casters.add(twin);
    const e = mesh.matrix.elements;
    this.built.set(h, { mesh, twin, plants: b.plants, turn: stands.turn, ground: stands.ground, x: e[12], y: e[13], z: e[14] });
  }

  // Seen from eye (the Ring's frame): which are drawn, and which throw their whole shape's shadow and not the plain one's
  sort(eye) {
    for (const b of this.built.values()) {
      const d = Math.hypot(b.x - eye[0], b.y - eye[1], b.z - eye[2]);
      b.d = d;
      b.mesh.visible = d < this.q.housesNear;
      b.twin.visible = d < this.q.twinFar;
    }
  }

  // The green of the houses drawn, in the frame about (s, c): added to lists by kind
  greens(lists, s, c) {
    const out = [0, 0, 0];
    for (const [h, b] of this.built) {
      if (Math.hypot(along(h.s, s), h.c - c) > this.q.greenFar) continue;
      const ca = Math.cos(b.turn), sa = Math.sin(b.turn);
      for (const [kind, x, y, z, turn, size, own] of b.plants) {
        onFloor(h.s + x * ca - z * sa, h.c + x * sa + z * ca, b.ground + y, s, c, out);
        // the house stands straight on the curved floor: its ends are a little lower over it than its middle
        out[1] -= ((x * ca - z * sa) ** 2) / (2 * RF);
        (lists[kind] || (lists[kind] = [])).push([out[0], out[1], out[2], b.turn + turn, size, size, size, own]);
      }
    }
  }

  // Every house near enough to shade what is near, as plain walls and roofs, one shape for them all
  shadows(place, s, c) {
    this.shadeAt = { s, c };
    const k = new Kit(6000), m = this.q.shades[this.q.shades.length - 1][0] + 70, p = [0, 0, 0];
    for (const h of place.housesNear(s, c, m)) {
      const w = place.standing(h);
      onFloor(h.s, h.c, w.ground, s, c, p);
      const t = along(h.s, s) / RF;
      k.F = turned(0, 0, 0, w.turn, [p[0], p[1], p[2], Math.cos(t), Math.sin(t), 0, -Math.sin(t), Math.cos(t), 0, 0, 0, 1]);
      castHouse(k, w.house, w.town);
    }
    k.F = IDENTITY;
    this.shade.geometry.dispose();
    this.shade.geometry = meshGeometry(k);
    this.shade.visible = k.nv > 0;
    floorFrame(this.shade, s, c);
  }

  drop(h, b) { this.parent.remove(b.mesh); this.casters.remove(b.twin); b.mesh.geometry.dispose(); this.built.delete(h); }
  dispose() { for (const [h, b] of [...this.built]) this.drop(h, b); this.casters.remove(this.shade); this.shade.geometry.dispose(); }
}
