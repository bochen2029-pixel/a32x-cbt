// export-shapes.mjs — the page's own craft and Ring as binary glTF files, made from the page's code: what the plugin draws
// on the first day in place of its plain shapes, and what can be imported to make real assets from.
//
//     (cd flight/web && npm ci)                                        once: it is the page's three.js that builds them
//     node flight/orbit/unreal/tools/export-shapes.mjs [--out <folder>] [--tier low|medium|high|ultra] [--painted] [--land]
//
// Writes craft.glb, a node for each of its moving parts; ring.glb; ring-open.glb, the Ring with no roof and the land in it
// (open-ring.mjs); mast.glb and arrays.glb. Without --out they go to the plugin's Shapes folder, which git ignores: they are
// made, not written, and the plugin draws them where it finds them (Private/RtrShapes.cpp, Load). With --land that land's
// maps and lists go in a folder beside them, land/: heights in 16 bits, colours, masks, every tree, house and lamp; land.json
// says how to read them.
// With --painted the page's painted textures go in as well, for Unreal's importer; the plugin's own reader wants none, and
// without it each material has the average of its paint. Then axes.glb is written too: arrows of 1, 2 and 3 m along the
// file's x, y and z, to see what an importer makes of them before trusting it with anything else.
//
// The shapes are the page's own (web/src/craft-parts.js, ring.js) built in Node, each part where it stands, in metres, x
// forward, y up, z right for the craft, and y the axis for the Ring. Left out are what only a shader draws: the plume, the
// lamps' glow, the glass's frames, the lettering and the tiles' lines on the craft. glTF 2.0 is written here by hand (the Khronos Group's specification); node's built-ins
// and three.js, nothing else. MIT.

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { deflateSync } from 'node:zlib';
import { deckParts, landFiles, openRing } from './open-ring.mjs';

const here = dirname(fileURLToPath(import.meta.url)), web = join(here, '..', '..', 'web', 'src');
// flight/web's three.js, or the sketch's own where it is a repository by itself (flight/orbit/tools/standalone.mjs)
const homes = [join(here, '..', '..', '..', 'web', 'node_modules', 'three'), join(here, '..', '..', 'node_modules', 'three')];

/** The page's modules, with three.js found for them. Null where three.js has not been installed. */
export async function page() {
  const three = homes.find((h) => existsSync(join(h, 'build', 'three.module.js')));
  if (!three) return null;
  const main = pathToFileURL(join(three, 'build', 'three.module.js')).href, addons = pathToFileURL(join(three, 'examples', 'jsm')).href;
  register(`data:text/javascript,export async function resolve(s, c, next) {
    if (s === 'three') return { url: ${JSON.stringify(main)}, shortCircuit: true };
    if (s.startsWith('three/addons/')) return { url: ${JSON.stringify(addons)} + s.slice('three/addons'.length), shortCircuit: true };
    return next(s, c);
  }`);
  // One texture of the Ring's is drawn on a canvas, which is a browser's. Here its strokes go nowhere, and the part it is
  // for has its plain colour (CANVASED, below).
  if (!globalThis.document) {
    const pen = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => pen), set: (o, k, v) => ((o[k] = v), true) });
    globalThis.document = { createElement: () => ({ width: 1, height: 1, canvas: true, getContext: () => pen }) };
  }
  const at = (f) => import(pathToFileURL(join(web, f)).href);
  const [THREE, parts, shape, ring, quality, core] = [await import('three'), await at('craft-parts.js'), await at('craft-shape.js'), await at('ring.js'), await at('quality.js'), await at('core.js')];
  // and the open Ring's: its plan, its paint, what is built on it, its walls (open-ring.mjs)
  const [land, paint, built, walls, light, open, leaves, house] = [await at('ring-land.js'), await at('ring-land-paint.js'), await at('ring-built.js'), await at('ring-walls.js'), await at('ring-light.js'), await at('ring-open.js'), await at('ring-tree-paint.js'), await at('ground-house.js')];
  return {
    THREE, buildCraft: parts.buildCraft, ZONE: parts.ZONE, BONES: shape.BONES, Ring: ring.Ring, SETTINGS: quality.SETTINGS,
    land, paint, built, walls, WASHES: house.WASHES, light: light.openLight, OPEN_TIERS: open.OPEN_TIERS, paintTrees: leaves.paintTrees, wall: { HALF: core.RING.width / 2, rim: core.RING.rim, hull: core.RING.hull, yoke: core.RING.yoke.r1 },
  };
}

const CANVASED = { colour: [0.05, 0.055, 0.06], roughness: 0.6, metallic: 0.55 };
const linear = (b) => { const v = b / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const toSrgb = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));

/** A material as glTF has them, with its paint, if any, as pictures: { name, colour, alpha, roughness, metallic, glow, map, mask, normal, light, doubleSided, blend }. */
function material(THREE, m, shared) {
  if (m.isShaderMaterial) return { colour: [0.03, 0.03, 0.035], alpha: 1, roughness: 0.5, metallic: 0.8, glow: [0, 0, 0], doubleSided: true };   // the bells' insides, which only the drive lights
  const o = {
    colour: [m.color.r, m.color.g, m.color.b], alpha: 1, roughness: m.roughness, metallic: m.metalness,
    glow: [m.emissive.r, m.emissive.g, m.emissive.b].map((v) => v * m.emissiveIntensity), doubleSided: m.side === THREE.DoubleSide, blend: false,
  };
  const bytes = (t) => (t && t.image && t.image.data && !t.image.canvas ? t.image : null), n = (t) => t.width * t.height;
  if ((m.map && !bytes(m.map)) || (m.emissiveMap && !bytes(m.emissiveMap))) return { ...o, ...CANVASED, glow: [0, 0, 0] };
  const map = bytes(m.map), mask = bytes(m.roughnessMap);
  if (map) {
    const sum = [0, 0, 0], lamp = [];
    for (let i = 0; i < n(map); ++i) { for (let k = 0; k < 3; ++k) sum[k] += linear(map.data[4 * i + k]); lamp.push(map.data[4 * i + 3]); }
    o.average = sum.map((v, k) => (v / n(map)) * o.colour[k]);
    o.map = map;
    // the lit windows: in the mask's red, or, where a map says so, in the paint's own alpha (ring.js, surface)
    const lit = m.customProgramCacheKey && /diffuseColor\.a/i.test(m.customProgramCacheKey()) ? lamp : mask ? Array.from({ length: n(mask) }, (_, i) => mask.data[4 * i]) : null;
    if (lit && lit.some((v) => v > 0)) {
      const gain = shared ? shared.uGlowGain.value : 1, c = shared ? shared.uGlowColour.value : { r: 1, g: 1, b: 1 };
      o.light = { width: map.width, height: map.height, of: lit, colour: [c.r, c.g, c.b], gain };
      if (lit.length !== n(map)) Object.assign(o.light, { width: mask.width, height: mask.height });
    }
  }
  if (mask) {
    let r = 0, k = 0;
    for (let i = 0; i < n(mask); ++i) { r += mask.data[4 * i + 1]; k += mask.data[4 * i + 2]; }
    o.averageRoughness = (o.roughness * r) / n(mask) / 255;
    o.averageMetallic = (o.metallic * k) / n(mask) / 255;
    o.mask = mask;
  }
  o.normal = bytes(m.normalMap);
  if (m.alphaTest > 0 && m.alphaMap) { o.alpha = 1; o.cut = bytes(m.alphaMap); }
  if (m.transparent) { o.blend = true; o.alpha = 0.25; }   // the roof's glass: its frames and reflections are its shader's
  return o;
}

// What the Ring's materials are, in the order its class lists them (ring.js, build), for the names in the files. Where the
// list is not as long as this expects it has changed, and the parts are numbered instead.
function namesOf(ring, q, open = false) {
  const names = new Map(), give = (list, of) => { if (list.length === of.length) of.forEach((m, i) => names.set(m, list[i])); };
  give(['hull', 'end walls', 'inner walls', 'hub', 'town', 'metal', 'plain', 'dark', 'radiators', 'cells', 'glass', 'lamps',
    ...(q.city >= 2 && !open ? ['facades', 'roofs'] : []), ...(q.struts ? [] : ['lattice']), 'fittings', 'lifts', 'port', 'port mouth'], ring.materials);
  return names;
}

/** Everything drawn under root, but what skip names, as parts: { material, position, normal, uv, colour, index }, each where it stands in root. */
export function partsOf(THREE, root, { skip = () => false, shared = null, names = new Map() } = {}) {
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert(), byMaterial = new Map();
  const walk = (o) => {
    if (skip(o)) return;
    if (o.isMesh && o.geometry && o.visible) {
      const base = back.clone().multiply(o.matrixWorld), copies = o.isInstancedMesh ? o.count : 1;
      for (let c = 0; c < copies; ++c) {
        const at = base.clone();
        if (o.isInstancedMesh) { const own = new THREE.Matrix4(); o.getMatrixAt(c, own); at.multiply(own); }
        add(o.geometry, o.material, at);
      }
    }
    for (const k of o.children) walk(k);
  };
  const add = (g, m, at) => {
    if (!byMaterial.has(m)) byMaterial.set(m, { material: { ...material(THREE, m, shared), name: names.get(m) || `part ${byMaterial.size + 1}` }, position: [], normal: [], uv: [], colour: [], index: [] });
    const p = byMaterial.get(m), first = p.position.length / 3, turn = new THREE.Matrix3().getNormalMatrix(at), v = new THREE.Vector3();
    if (!g.attributes.normal) g.computeVertexNormals();
    const { position, normal, uv, color } = g.attributes;
    for (let i = 0; i < position.count; ++i) {
      v.fromBufferAttribute(position, i).applyMatrix4(at); p.position.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize(); p.normal.push(v.x, v.y, v.z);
      p.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      if (m.vertexColors && color) p.colour.push(color.getX(i), color.getY(i), color.getZ(i));
    }
    const mirror = at.determinant() < 0;   // a part drawn through a mirror has its triangles turned over
    const n = g.index ? g.index.count : position.count;
    for (let i = 0; i < n; i += 3) {
      const t = [0, 1, 2].map((k) => first + (g.index ? g.index.getX(i + k) : i + k));
      p.index.push(t[0], mirror ? t[2] : t[1], mirror ? t[1] : t[2]);
    }
  };
  walk(root);
  return [...byMaterial.values()].filter((p) => p.index.length);
}

// ---- the file ----

const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; ++k) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** A PNG of width by height texels, `channels` bytes to each (1, 3 or 4), as at(i, k) gives them; or of 16 bits of grey, from their bytes. */
export function png(width, height, channels, at, sixteen = null) {
  const wide = width * (sixteen ? 2 : channels), rows = Buffer.alloc(height * (1 + wide));
  if (sixteen) for (let y = 0; y < height; ++y) sixteen.copy(rows, y * (1 + wide) + 1, y * wide, (y + 1) * wide);
  else for (let y = 0, o = 0; y < height; ++y) { rows[o++] = 0; for (let x = 0; x < width; ++x) for (let k = 0; k < channels; ++k) rows[o++] = at(y * width + x, k); }
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(data.length); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = sixteen ? 16 : 8; head[9] = sixteen || channels === 1 ? 0 : channels === 4 ? 6 : 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** The bytes of a .glb: a node and a mesh for each of nodes ([{ name, parts }]); painted: with their pictures. */
export function glb(nodes, { painted = false } = {}) {
  const bin = [], views = [], accessors = [], materials = [], images = [], textures = [], meshes = [], made = new Map();
  let size = 0;
  const put = (buffer, target) => {
    const pad = (4 - (buffer.length % 4)) % 4;
    views.push({ buffer: 0, byteOffset: size, byteLength: buffer.length, ...(target ? { target } : {}) });
    bin.push(buffer, Buffer.alloc(pad));
    size += buffer.length + pad;
    return views.length - 1;
  };
  const floats = (list, type, bounds) => {
    const a = Float32Array.from(list), per = { VEC2: 2, VEC3: 3 }[type], o = { bufferView: put(Buffer.from(a.buffer), 34962), componentType: 5126, count: a.length / per, type };
    if (bounds) { o.min = [0, 1, 2].map((k) => a.reduce((m, v, i) => (i % 3 === k && v < m ? v : m), Infinity)); o.max = [0, 1, 2].map((k) => a.reduce((m, v, i) => (i % 3 === k && v > m ? v : m), -Infinity)); }
    accessors.push(o);
    return accessors.length - 1;
  };
  const texture = (width, height, channels, at) => {
    images.push({ bufferView: put(png(width, height, channels, at)), mimeType: 'image/png' });
    textures.push({ source: images.length - 1, sampler: 0 });
    return { index: textures.length - 1 };
  };
  const used = new Set();
  const painting = (m) => {   // its place among the file's materials, made once however many parts wear it
    if (made.has(m)) return made.get(m);
    const whole = painted && m.map, colour = whole || !m.average ? m.colour : m.average;
    const g = {
      name: m.name,
      pbrMetallicRoughness: {
        baseColorFactor: [...colour, m.alpha],
        roughnessFactor: painted && m.mask ? m.roughness : m.averageRoughness ?? m.roughness,
        metallicFactor: painted && m.mask ? m.metallic : m.averageMetallic ?? m.metallic,
      },
      ...(m.doubleSided ? { doubleSided: true } : {}), ...(m.blend ? { alphaMode: 'BLEND' } : {}),
    };
    if (whole) g.pbrMetallicRoughness.baseColorTexture = texture(m.map.width, m.map.height, 3, (i, k) => m.map.data[4 * i + k]);
    if (painted && m.mask) g.pbrMetallicRoughness.metallicRoughnessTexture = texture(m.mask.width, m.mask.height, 3, (i, k) => (k === 0 ? 0 : m.mask.data[4 * i + k]));
    if (painted && m.normal) g.normalTexture = texture(m.normal.width, m.normal.height, 3, (i, k) => m.normal.data[4 * i + k]);
    if (painted && m.cut) { g.pbrMetallicRoughness.baseColorTexture = texture(m.cut.width, m.cut.height, 4, (i, k) => (k < 3 ? 255 : m.cut.data[4 * i + 1])); g.alphaMode = 'MASK'; g.alphaCutoff = 0.5; }
    let glow = m.glow, strength = 1;
    if (painted && m.light) {
      const { width, height, of, colour: c, gain } = m.light;
      g.emissiveTexture = texture(width, height, 3, (i) => toSrgb(of[i] / 255));
      glow = c;
      strength = gain;
    } else strength = Math.max(1, ...glow);
    if (glow.some((v) => v > 0)) {
      g.emissiveFactor = glow.map((v) => Math.min(1, v / (painted && m.light ? 1 : strength)));
      if (strength > 1) { g.extensions = { KHR_materials_emissive_strength: { emissiveStrength: strength } }; used.add('KHR_materials_emissive_strength'); }
    }
    materials.push(g);
    made.set(m, materials.length - 1);
    return materials.length - 1;
  };
  for (const { name, parts } of nodes) meshes.push({ name, primitives: parts.map((p) => {
    const material = painting(p.material);
    const attributes = { POSITION: floats(p.position, 'VEC3', true), NORMAL: floats(p.normal, 'VEC3'), TEXCOORD_0: floats(p.uv, 'VEC2') };
    if (p.colour.length === p.position.length) attributes.COLOR_0 = floats(p.colour, 'VEC3');
    const wide = p.position.length / 3 > 65535, idx = wide ? Uint32Array.from(p.index) : Uint16Array.from(p.index);
    accessors.push({ bufferView: put(Buffer.from(idx.buffer), 34963), componentType: wide ? 5125 : 5123, count: idx.length, type: 'SCALAR' });
    return { attributes, indices: accessors.length - 1, material, mode: 4 };
  }) });
  const json = {
    asset: { version: '2.0', generator: 'flight/orbit/unreal/tools/export-shapes.mjs', copyright: 'MIT: flight/orbit/LICENSE' },
    scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes: nodes.map(({ name }, i) => ({ name, mesh: i })), meshes, materials, accessors, bufferViews: views, buffers: [{ byteLength: size }],
    ...(images.length ? { images, textures, samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }] } : {}), ...(used.size ? { extensionsUsed: [...used] } : {}),
  };
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]);
  const word = (...v) => { const b = Buffer.alloc(4 * v.length); v.forEach((x, i) => b.writeUInt32LE(x, 4 * i)); return b; };
  const body = Buffer.concat(bin);
  return Buffer.concat([Buffer.from('glTF'), word(2, 12 + 8 + text.length + 8 + body.length), word(text.length, 0x4e4f534a), text, word(body.length, 0x004e4942), body]);
}

// ---- which parts go in which file ----

/**
 * The craft: one skin on forty bones (craft-parts.js, buildCraft), each corner on one of them. Each bone's part is a node of
 * its own here, by the bone's name, as it is drawn, at rest: what moves it is the poses (craft-shape.js; in the plugin,
 * Bridge/Rig.h). A material for each look the page gives a corner: its colour, how rough, how metal. { nodes: [{ name, parts }] }.
 */
function craftNodes({ buildCraft, ZONE, BONES }, detail) {
  const built = buildCraft(detail), zones = Object.fromEntries(Object.entries(ZONE).map(([n, z]) => [z, n])), looks = new Map(), used = new Map(), nodes = BONES.map((name) => ({ name, parts: [], by: new Map() }));
  const look = (shape, k, glass) => {
    const [r, g, b, zone] = shape.tone.slice(4 * k, 4 * k + 4), [rough, metal] = shape.surf.slice(3 * k, 3 * k + 2), key = [glass, r, g, b, zone, rough, metal].join();
    if (!looks.has(key)) {
      const name = glass ? 'glass' : zones[zone], n = (used.get(name) || 0) + 1;
      used.set(name, n);
      looks.set(key, { name: n > 1 ? `${name} ${n}` : name, colour: [r, g, b], alpha: glass ? 0.3 : 1, roughness: rough, metallic: metal, glow: [0, 0, 0], doubleSided: false, blend: glass });
    }
    return looks.get(key);
  };
  for (const [shape, glass] of [[built.craft, false], [built.glass, true]]) for (let i = 0; i < shape.idx.length; i += 3) {
    const node = nodes[shape.bone[shape.idx[i]]], m = look(shape, shape.idx[i], glass);
    if (!node.by.has(m)) { const p = { material: m, position: [], normal: [], uv: [], colour: [], index: [], seen: new Map() }; node.by.set(m, p); node.parts.push(p); }
    const p = node.by.get(m);
    for (let j = 0; j < 3; ++j) {
      const c = shape.idx[i + j];
      if (!p.seen.has(c)) { p.seen.set(c, p.seen.size); p.position.push(...shape.at(c)); p.normal.push(...shape.normal(c)); p.uv.push(shape.uv[2 * c], shape.uv[2 * c + 1]); }
      p.index.push(p.seen.get(c));
    }
  }
  return nodes.filter((n) => n.parts.length).map(({ name, parts }) => ({ name, parts }));
}

const shaded = (o) => o.isPoints || Boolean(o.isMesh && o.material && o.material.isShaderMaterial);

/** The open Ring: what is outside its band from the page's Ring, built as it is in that world but for what the band holds, which is open-ring.mjs's to make solid. */
export function openShapes(P, tier) {
  const ring = new P.Ring(P.SETTINGS[tier]);
  ring.air = { sigma: [1, 0] };   // there is some: which world it is
  ring.buildOpen = () => {};
  ring.build();
  return openRing(P, tier, partsOf(P.THREE, ring.spin, { skip: shaded, shared: ring.shared, names: namesOf(ring, P.SETTINGS[tier].ring, true) }));
}

/** Every file's nodes: { craft, ring, mast, arrays }, each [{ name, parts }]; the open Ring apart (openShapes). */
export function shapes(P, tier = 'medium') {
  const { THREE, Ring, SETTINGS } = P, ring = new Ring(SETTINGS[tier]), out = { craft: craftNodes(P, SETTINGS[tier].craft.detail) }, one = (name, parts) => [{ name, parts }];
  if (ring.stale) ring.build();   // it is made when it is first placed (ring.js)
  const names = namesOf(ring, SETTINGS[tier].ring), wings = new Set(ring.wings);
  // what only a shader draws is left out, and the flight deck is one of those: a plain one stands in for it (open-ring.mjs)
  out.ring = one('ring', [...partsOf(THREE, ring.spin, { skip: shaded, shared: ring.shared, names }), ...deckParts(P, tier)]);
  out.mast = one('mast', partsOf(THREE, ring.mast, { skip: (o) => wings.has(o) || o.isPoints, names }));
  // one pair of the arrays, about the origin and untilted: the plugin draws it three times
  const pair = new THREE.Group();
  for (const w of ring.wings) pair.add(new THREE.Mesh(w.geometry, w.material));
  out.arrays = one('arrays', partsOf(THREE, pair, { shared: ring.shared, names }));
  return out;
}

/** Arrows of 1, 2 and 3 m along x (red), y (green) and z (blue). */
export function axes(THREE) {
  const root = new THREE.Group();
  [[1, 0xff0000], [2, 0x00ff00], [3, 0x0000ff]].forEach(([long, colour], k) => {
    const m = new THREE.MeshStandardMaterial({ color: colour }), shaft = new THREE.BoxGeometry(...[0, 1, 2].map((i) => (i === k ? long : 0.1)));
    shaft.translate(...[0, 1, 2].map((i) => (i === k ? long / 2 : 0)));
    root.add(new THREE.Mesh(shaft, m));
  });
  return [{ name: 'axes', parts: partsOf(THREE, root) }];
}

async function main() {
  const { values: a } = parseArgs({ options: { out: { type: 'string' }, tier: { type: 'string', default: 'medium' }, painted: { type: 'boolean', default: false }, land: { type: 'boolean', default: false } } });
  const P = await page();
  if (!P) { console.error('three.js is not installed: npm ci in flight/web'); process.exit(1); }
  if (!P.SETTINGS[a.tier]) { console.error(`no tier called ${a.tier}: ${Object.keys(P.SETTINGS).join(', ')}`); process.exit(2); }
  const out = resolve(a.out ?? join(here, '..', 'RunwayToRing', 'Shapes'));
  mkdirSync(out, { recursive: true });
  const all = { ...shapes(P, a.tier), 'ring-open': openShapes(P, a.tier) };
  if (a.painted) all.axes = axes(P.THREE);
  for (const [name, nodes] of Object.entries(all)) {
    const bytes = glb(nodes, { painted: a.painted }), parts = nodes.flatMap((n) => n.parts);
    writeFileSync(join(out, `${name}.glb`), bytes);
    console.log(`${name}.glb: ${name === 'craft' ? `${nodes.length} moving parts, ` : ''}${new Set(parts.map((p) => p.material)).size} materials, ${parts.reduce((n, p) => n + p.index.length / 3, 0)} triangles, ${(bytes.length / 1e6).toFixed(2)} MB`);
  }
  if (a.land) {
    mkdirSync(join(out, 'land'), { recursive: true });
    for (const [name, bytes] of Object.entries(landFiles(P, a.tier, png))) {
      writeFileSync(join(out, 'land', name), bytes);
      console.log(`land/${name}: ${(bytes.length / 1e6).toFixed(2)} MB`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
