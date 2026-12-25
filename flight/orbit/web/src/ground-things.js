// The street's own things drawn near the walker: the quays' walls, the bridges and the jetties, the lifts' pavilions, and the shapes that stand
// about in numbers (lamps, benches, posts, troughs, boats, stones), each kind one draw. What stands where is
// ground-street.js's to say. MIT.

import * as THREE from 'three';
import { Kit } from './ground-kit.js';
import { floorFrame, onFloor } from './ground-land.js';
import { manyGeometry, meshGeometry, putMany, stand } from './ground-mesh.js';
import { WATER_M, along, wrapS } from './ground-plan.js';
import { SHAPES, buildBridge, buildPier, furniture, quayWall, shoreLines, shoreThings } from './ground-street.js';
import { buildStation, stationsNear } from './ground-station.js';

const MOST = { lamp: 160, lampLow: 160, bench: 160, bollard: 220, trough: 60, skiff: 24, barge: 12, rock: 260 };
const CASTS = ['lamp', 'lampLow', 'bench', 'trough', 'barge', 'skiff'];

export class NearThings {
  constructor(parent, casters, mats, q) {
    Object.assign(this, { parent, casters, mats, q, at: null, built: new Map(), greens: {}, lists: {} });
    this.shapes = {};
    for (const [name, make] of Object.entries(SHAPES)) {
      const m = stand(parent, CASTS.includes(name) ? casters : null, manyGeometry(make(), MOST[name]), mats.many, mats.castMany);
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.name = `near.${name}`;
      if (m.userData.twin) m.userData.twin.frustumCulled = false;
      this.shapes[name] = m;
    }
    this.quays = stand(parent, casters, new THREE.BufferGeometry(), mats.one, mats.castOne);
    this.quays.name = 'near.quays';
  }

  // Everything about (s, c) again, if one has come far enough from where it was last. Returns whether it was.
  gather(place, field, s, c, all = false) {
    if (!all && this.at && Math.abs(along(s, this.at.s)) < 24 && Math.abs(c - this.at.c) < 24) return false;
    const m = this.q.thingsFar, p = [0, 0, 0], L = Object.fromEntries(Object.keys(SHAPES).map((k) => [k, []])), greens = { reed: [], bloom: [], bush: [], ivy: [] };
    this.at = { s: wrapS(s), c };
    const put = (name, S, C, h, turn, size, own) => { onFloor(S, C, h, s, c, p); L[name].push([p[0], p[1], p[2], turn, size, size, size, own]); };
    // the lamps the plan has by the ways, where their light is on the land seen from the air
    for (const l of place.lampsNear(s, c, m)) {
      const broad = l.kind === 'quay' || l.kind === 'street', ground = l.kind === 'bridge' ? l.h - 3.4 : Math.max(0, place.groundAt(l.s, l.c)) - 0.02;
      put(broad ? 'lamp' : 'lampLow', l.s, l.c, ground, place.wayTurn(l.s, l.c) + Math.PI / 2, 1, 0);
    }
    this.furniture = furniture(place, s, c, m);
    for (const f of this.furniture) {
      const g = place.groundAt(f.s, f.c);
      put(f.kind, f.s, f.c, g, f.turn, 1, f.own || 0);
      if (f.kind === 'trough') for (let i = 0; i < 6; i++) { const x = -0.65 + i * 0.26; onFloor(f.s + x * Math.cos(f.turn), f.c + x * Math.sin(f.turn), g + 0.72, s, c, p); greens[(i + f.own * 100) % 3 < 1 ? 'bush' : 'bloom'].push([p[0], p[1], p[2], i * 2, 0.27, 0.27, 0.27, (f.own * 37 + i * 0.03) % 1]); }
    }
    // the water's edge
    const k = new Kit(9000), bend = (x) => (x * x) / 10000;
    for (const line of shoreLines(field, s, c, Math.min(m, 120))) {
      quayWall(k, line, s, c);
      for (const t of shoreThings(line, s, c)) {
        if (t.kind === 'reed') greens.reed.push([t.x, t.y + bend(t.x), t.z, t.turn, t.size, t.size, t.size, t.own]);
        else L[t.kind].push([t.x, t.y + bend(t.x), t.z, t.turn, t.size, t.size, t.size, t.own]);
      }
    }
    this.quays.geometry.dispose();
    this.quays.geometry = meshGeometry(k);
    if (this.quays.userData.twin) this.quays.userData.twin.geometry = this.quays.geometry;
    this.quays.visible = this.quays.userData.twin.visible = k.nv > 0;
    this.place(this.quays, s, c);
    for (const [name, list] of Object.entries(L)) {
      const mesh = this.shapes[name];
      mesh.visible = putMany(mesh.geometry, list) > 0;
      if (mesh.userData.twin) mesh.userData.twin.visible = mesh.visible;
      this.place(mesh, s, c);
    }
    this.lists = L;
    this.greens = greens;
    // bridges and jetties, each built when it is first come to and kept while it is near
    const keep = new Set();
    for (const [list, make] of [[place.bridgesNear(s, c, m), buildBridge], [place.piersNear(s, c, m), buildPier]]) for (const b of list) {
      keep.add(b);
      if (this.built.has(b)) continue;
      const mesh = stand(this.parent, this.casters, meshGeometry(make(b)), this.mats.one, this.mats.castOne), ds = along(b.s1, b.s0);
      floorFrame(mesh, wrapS(b.s0 + ds / 2), (b.c0 + b.c1) / 2, 0);
      mesh.matrix.multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(b.c1 - b.c0, ds)));
      mesh.userData.twin.matrix.copy(mesh.matrix);
      mesh.userData.twin.matrixWorldNeedsUpdate = true;
      mesh.name = 'near.bridge';
      this.built.set(b, mesh);
    }
    // and the lifts' pavilions, there being one to a spoke
    for (const { k, s: S, c: C } of stationsNear(s, c, m)) {
      const key = `station ${k}`;
      keep.add(key);
      if (!this.built.has(key)) {
        const { kit, greens: green } = buildStation(k), mesh = stand(this.parent, this.casters, meshGeometry(kit), this.mats.one, this.mats.castOne);
        mesh.name = 'near.station';
        mesh.userData.green = green;
        this.place(mesh, S, C);
        this.built.set(key, mesh);
      }
      for (const [kind, x, y, z, turn, size, own] of this.built.get(key).userData.green) { onFloor(S + x, C + z, y, s, c, p); greens[kind].push([p[0], p[1], p[2], turn, size, size, size, own]); }
    }
    for (const [b, mesh] of this.built) if (!keep.has(b)) { this.remove(mesh); this.built.delete(b); }
    return true;
  }
  place(mesh, s, c) {
    floorFrame(mesh, s, c);
    if (mesh.userData.twin) { mesh.userData.twin.matrix.copy(mesh.matrix); mesh.userData.twin.matrixWorldNeedsUpdate = true; }
  }

  // Boats lie on water that is never quite still: t, s of the flight's clock
  move(t) {
    for (const name of ['skiff', 'barge']) {
      const list = this.lists[name], a = this.shapes[name].geometry.attributes.aPut;
      if (!list || !list.length) continue;
      const heavy = name === 'barge' ? 0.35 : 1;
      for (let i = 0; i < Math.min(list.length, MOST[name]); i++) { const q = list[i]; a.array[i * 4 + 1] = q[1] + heavy * (0.022 * Math.sin(t * 1.3 + q[7] * 40) + 0.012 * Math.sin(t * 2.1 + q[7] * 90)); a.array[i * 4 + 3] = q[3] + heavy * 0.02 * Math.sin(t * 0.7 + q[7] * 60); }
      a.needsUpdate = true;
    }
  }

  remove(mesh) { this.parent.remove(mesh); if (mesh.userData.twin) this.casters.remove(mesh.userData.twin); mesh.geometry.dispose(); }
  dispose() { for (const m of [...Object.values(this.shapes), this.quays, ...this.built.values()]) this.remove(m); this.built.clear(); }
}
export { WATER_M };
