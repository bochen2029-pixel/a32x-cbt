// The walls about the flight deck. In both worlds the first 50 m of the side walls: a row of hangars, their mouths 78 m wide and 31 tall, some
// shut, some half open, most lit to the back with craft and machines standing in them; on the port side, behind the middle pad, the hall
// where people arrive. In the roofed Ring also what shuts the deck in: the side walls on up to the rim, and at each end a bulkhead 300 m tall and a
// kilometre wide, made as a great window is: ribs that rise from the deck and part near the top, glass between them, and behind the glass the lamps of
// the town. It is all one mesh and one shader; what is seen through a mouth or a pane is worked out where the look ends, in a room that is not built. MIT.

import * as THREE from 'three';
import { RING } from './core.js';
import { BAY, DECK_ANGLE, FOOT, HALF_C, HALF_S, MOUTHS, RF, inRing, mouthShines, mouthTop } from './ring-deck-plan.js';
import { DECK_LIGHT } from './ring-deck-floor.js';
import { LAMP_LEVELS } from './ring-deck-lamps.js';
import { DECK_AIR, DECK_SUN } from './ring-deck-sun.js';
import { RING_LIGHT } from './ring-light.js';

const f = (x) => { const t = Number(x).toFixed(5).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const PART = { foot: 0, upper: 1, end: 2, jamb: 3 };
const TOP = RING.floor - RING.roof;            // 300 m: the bulkheads' height
const RIM = RING.floor - RING.rim;             // 380 m: the side walls'

const VERTEX = /* glsl */ `
  attribute vec4 aAt;          // m along it, m up it, which part, which side it is on
  varying vec3 vPos;
  varying vec3 vN;
  varying vec4 vAt;
  void main() {
    vPos = position;
    vN = normal;
    vAt = aAt;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Each side's bays: what sort of mouth, how it shines, how far up it is open
const KINDS = ['open', 'half', 'shut', 'lift', 'arrivals'];
const table = (side) => MOUTHS.filter((m) => m.side === side).map((m, i) => `if (i < ${i + 0.5}) return vec4(${f(KINDS.indexOf(m.kind))}, ${f(mouthShines(m))}, ${f(mouthTop(m))}, ${f((m.seed % 997) / 997)});`).join(' ');

const FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  ${DECK_SUN}
  ${LAMP_LEVELS}
  ${DECK_LIGHT}
  uniform vec4 uFire[3];
  uniform vec3 uFireLight[3];
  varying vec3 vPos;
  varying vec3 vN;
  varying vec4 vAt;
  vec4 bayAt(float side, float i) { if (side > 0.0) { ${table(1)} } else { ${table(-1)} } return vec4(2.0, 0.0, 0.0, 0.0); }

  float edge(float d, float px) { return 1.0 - smoothstep(-0.75 * px, 0.75 * px, d); }
  float cell(float x, float w) { return (fract(x / w) - 0.5) * w; }
  float lineAt(float x, float period, float w, float px) {
    float d = abs(cell(x + 0.5 * period, period));
    return mix(edge(d - w, px), min(1.0, 2.0 * w / period), smoothstep(period * 0.3, period, px));
  }
  float boxAt(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, d = p - a; return length(d - e * clamp(dot(d, e) / dot(e, e), 0.0, 1.0)); }
  float numeral(vec2 p, float k) {   // as the plating's
    if (k < 0.5) return min(seg(p, vec2(0.06, -1.0), vec2(0.06, 1.0)), seg(p, vec2(0.06, 1.0), vec2(-0.32, 0.62)));
    if (k < 1.5) return min(min(seg(p, vec2(-0.46, 0.62), vec2(-0.2, 1.0)), seg(p, vec2(-0.2, 1.0), vec2(0.2, 1.0))), min(min(seg(p, vec2(0.2, 1.0), vec2(0.46, 0.66)), seg(p, vec2(0.46, 0.66), vec2(0.46, 0.3))), min(seg(p, vec2(0.46, 0.3), vec2(-0.46, -1.0)), seg(p, vec2(-0.46, -1.0), vec2(0.5, -1.0)))));
    return min(min(seg(p, vec2(-0.44, 1.0), vec2(0.44, 1.0)), seg(p, vec2(0.44, 1.0), vec2(0.0, 0.22))), min(min(seg(p, vec2(0.0, 0.22), vec2(0.2, 0.22)), seg(p, vec2(0.2, 0.22), vec2(0.46, -0.08))), min(min(seg(p, vec2(0.46, -0.08), vec2(0.46, -0.66)), seg(p, vec2(0.46, -0.66), vec2(0.2, -1.0))), min(seg(p, vec2(0.2, -1.0), vec2(-0.2, -1.0)), seg(p, vec2(-0.2, -1.0), vec2(-0.46, -0.7))))));
  }
  float person(vec2 p, float who) {
    p.y /= (1.62 + 0.2 * who) / 1.75;
    return min(max(abs(p.x) - 0.21 * (1.0 - 0.35 * (1.0 - smoothstep(0.1, 1.0, p.y))), max(p.y - 1.47, -p.y)), length(p - vec2(0.0, 1.63)) - 0.115);
  }
  // Craft seen end on or side on, as dark shapes with a lit back: a blunt lifting body on its legs. p from under its middle, m.
  float hull(vec2 p, float kind) {
    if (kind < 0.5) {                                                          // side on: 30 m long, a fin at its tail
      float body = max(abs(p.x) - 15.0, max(p.y - (4.6 - 0.011 * (p.x + 3.0) * (p.x + 3.0)), 1.7 - p.y + 0.004 * (p.x - 4.0) * (p.x - 4.0) * step(4.0, p.x)));
      float fin = max(max(p.y - 9.4, 3.0 - p.y), max(-13.8 - p.x + 0.0, p.x + 13.8 - 5.6 + 0.62 * (p.y - 3.0)));
      float leg = min(boxAt(p - vec2(9.0, 0.9), vec2(0.18, 1.0)), boxAt(p - vec2(-6.0, 0.9), vec2(0.35, 1.0)));
      return min(min(body, fin), leg);
    }
    float body = length(vec2(p.x * 0.62, p.y - 3.3)) - 1.75, wing = max(abs(p.x) - 9.0, abs(p.y - 2.5 - 0.06 * abs(p.x)) - 0.28);   // nose on
    float fins = min(seg(p, vec2(-2.1, 3.6), vec2(-3.4, 8.0)), seg(p, vec2(2.1, 3.6), vec2(3.4, 8.0))) - 0.22, legs = min(boxAt(vec2(abs(p.x) - 3.4, p.y - 1.0), vec2(0.3, 1.0)), boxAt(p - vec2(0.0, 0.9), vec2(0.2, 0.9)));
    return min(min(body, wing), min(fins, legs));
  }

  // What stands behind an open mouth: a hall 62 m deep, by where the look into it ends. q: where it goes in, m from the mouth's middle and up; e: its way, z inward.
  vec3 hangar(vec2 q, vec3 e, float half_, float tall, vec4 b, float px) {
    float deep = 62.0, tx = (sign(e.x) * half_ - q.x) / (abs(e.x) > 1e-4 ? e.x : 1e-4), ty = e.y > 0.0 ? (tall - q.y) / max(e.y, 1e-4) : -q.y / min(e.y, -1e-4), tz = deep / e.z, t = min(tx, min(ty, tz));
    vec3 w = vec3(q, 0.0) + e * t, warm = vec3(1.0, 0.66, 0.32), room;
    float pz = px * (1.0 + 0.02 * w.z) / max(abs(e.z), 0.15);
    if (t == ty && e.y > 0.0) {                                               // the roof: trusses across it, lamps in rows between
      float rows = lineAt(w.x + 6.0, 13.0, 1.0, px) * lineAt(w.z, 7.75, 1.9, pz);
      room = vec3(0.075, 0.062, 0.045) + warm * 4.2 * rows;
      room *= 1.0 - 0.6 * lineAt(w.z + 3.9, 7.75, 0.35, pz);
    } else if (t == ty) {                                                       // the floor: pale, polished, the lamps lying in it
      float shine = (1.0 - smoothstep(0.0, 0.35, abs(e.y)));
      room = vec3(0.3, 0.235, 0.155) * (0.85 + 0.15 * step(0.5, fract(w.x / 13.0)));
      room += warm * 0.7 * shine * lineAt(w.x + 6.0, 13.0, 1.6, px);
      room = mix(room, vec3(0.75, 0.47, 0.06), lineAt(w.x + 13.0, 26.0, 0.2, px) * 0.8);
    } else if (t == tz) {                                                       // the back: a gallery with a lit window along it, doors under
      room = vec3(0.3, 0.23, 0.145) * (0.62 + 0.5 * smoothstep(0.0, 27.0, w.y));
      float win = step(abs(w.y - 17.0), 1.9) * step(abs(w.x), 31.0);
      room = mix(room, warm * 1.5 * (0.6 + 0.4 * hash12(floor(vec2(w.x / 3.1, b.w * 90.0)))), win * (1.0 - lineAt(w.x, 3.1, 0.2, px)));
      room = mix(room, vec3(0.13, 0.12, 0.11), step(w.y, 7.0) * step(abs(abs(w.x) - 20.0), 5.0));
      room *= 1.0 - 0.35 * lineAt(w.y, 6.2, 0.25, px);
    } else {                                                                    // its sides: racks, a stripe at the height of a wing
      room = vec3(0.29, 0.22, 0.14) * (0.6 + 0.5 * smoothstep(0.0, 27.0, w.y)) * (1.0 - 0.4 * lineAt(w.z, 7.75, 0.4, pz));
      room = mix(room, vec3(0.72, 0.42, 0.05), step(abs(w.y - 4.0), 0.35));
    }
    room *= mix(1.0, 0.72, smoothstep(0.0, deep, w.z));
    // two craft, or one and machines, in planes of their own, each dark below and lit along its back
    for (int i = 1; i >= 0; i--) {
      float z = i == 0 ? 17.0 : 41.0, tt = z / e.z, who = fract(b.w * (i == 0 ? 13.7 : 29.3));
      if (tt > t || who > 0.86) continue;
      vec2 p = q + e.xy * tt - vec2((who - 0.43) * 42.0, 0.0);
      float d = hull(p, step(0.45, fract(who * 7.0)));
      vec3 skin = mix(vec3(0.05, 0.05, 0.055), warm * (0.34 + 0.4 * fract(who * 17.0)), smoothstep(1.8, 5.2, p.y));
      room = mix(room, skin, edge(d, px * 1.3));
      room *= 1.0 - 0.55 * edge(length(vec2(p.x / 15.0, (p.y - 0.15) / 0.5)) - 1.0, 0.1) * step(p.y, 0.6);
    }
    // the people at work about them
    for (int i = 0; i < 2; i++) {
      float z = i == 0 ? 7.0 : 28.0, tt = z / e.z;
      if (tt > t) continue;
      vec2 p = q + e.xy * tt;
      float id = floor(p.x / 7.0), who = hash12(vec2(id, b.w * 311.0 + float(i)));
      if (who < 0.5) room = mix(room, vec3(0.045, 0.045, 0.05) + vec3(0.7, 0.3, 0.02) * 0.5 * step(0.9, p.y) * step(p.y, 1.4), edge(person(vec2(cell(p.x, 7.0) + (who - 0.25) * 8.0 + 0.4 * sin(uTime * 0.21 + who * 40.0), p.y), fract(who * 9.0)), px * 1.2));
    }
    return room * b.y;
  }

  // The hall where people come in: three floors of galleries behind one sheet of glass, warm as a station is at dusk; people on every floor.
  vec3 arrivals(vec2 q, vec3 e, float px) {
    float tall = 27.0, deep = 34.0, ty = e.y > 0.0 ? (tall - q.y) / max(e.y, 1e-4) : -q.y / min(e.y, -1e-4), tz = deep / e.z, t = min(ty, tz);
    vec3 w = vec3(q, 0.0) + e * t, warm = vec3(1.0, 0.6, 0.27), room;
    if (t == ty && e.y > 0.0) room = warm * (0.22 + 2.4 * lineAt(w.x, 9.0, 0.5, px) * step(3.0, w.z));
    else if (t == ty) room = vec3(0.34, 0.225, 0.12) * (0.8 + 0.2 * step(0.5, fract((w.x + w.z) / 4.0))) + warm * 0.4 * (1.0 - smoothstep(0.0, 0.3, abs(e.y)));
    else room = vec3(0.42, 0.265, 0.13) * (0.8 + 0.25 * lineAt(w.x, 9.0, 2.6, px)) + warm * 0.5 * step(abs(fract(w.y / 9.0) - 0.62), 0.05);
    for (int i = 1; i >= 0; i--) {                                             // two galleries across it, each a slab with its rail and its lamps under
      float y = i == 0 ? 9.0 : 18.0, z = i == 0 ? 15.0 : 21.0, tt = z / e.z;
      if (tt > t) continue;
      vec2 p = q + e.xy * tt;
      if (abs(p.y - y) < 0.55) room = warm * (p.y < y - 0.3 ? 2.6 : 0.5);
      else if (p.y > y && p.y < y + 1.15) room = mix(room, warm * 0.55, 0.45);
      if (p.y > y) { float id = floor(p.x / 2.3), who = hash12(vec2(id, 3.0 + float(i))); if (who < 0.5) room = mix(room, vec3(0.1, 0.08, 0.07), edge(person(vec2(cell(p.x, 2.3) + (who - 0.25) * 2.4, p.y - y - 0.5), who * 2.0), px)); }
    }
    { float tt = 5.0 / e.z; vec2 p = q + e.xy * tt; if (tt < t) { float go = 0.9 * uTime, id = floor((p.x + go) / 2.6), who = hash12(vec2(id, 11.0)); if (who < 0.55) room = mix(room, vec3(0.09, 0.07, 0.065), edge(person(vec2(cell(p.x + go, 2.6) + (who - 0.27) * 2.6, p.y), fract(who * 5.0)), px)); } }
    return room;
  }

  void main() {
    float x = vAt.x, h = vAt.y, part = vAt.z, side = vAt.w;
    vec3 n = normalize(vN), up = upAt(vPos), spin = vec3(-up.z, 0.0, up.x), v = uEye - vPos, way = part > 1.5 && part < 2.5 ? vec3(0.0, 1.0, 0.0) : spin;
    float far = length(v);
    v /= far;
    float px = max(fwidth(x), 1e-3), py = max(fwidth(h), 1e-3), p1 = max(px, py), sunUp = dot(up, uSun), sn = dot(n, uSun);
    float vis = deckReach(vPos + n * 0.6), night = deckDusk(sunUp);
    if (vis > 0.0 && sn > 0.0 && h < 60.0) vis *= deckShade(vPos + n * 0.3);
    vec3 e = vec3(dot(-v, way), dot(-v, up), max(dot(-v, -n), 0.03));
    vec3 albedo = vec3(0.3, 0.305, 0.31), emit = vec3(0.0);
    float glass = 0.0, shade = 1.0, mean = 0.85 + 0.2 * vnoise(vec2(x * 0.045, h * 0.09)) + 0.1 * vnoise(vec2(x * 0.5, h * 0.05));

    if (part < 0.5) {
      // ---- the foot: hangars
      float i = floor(x / ${f(BAY)} + ${f(MOUTHS.length / 4)}), bx = cell(x + ${f(BAY / 2)}, ${f(BAY)});
      vec4 b = bayAt(side, i);
      vec2 q = vec2(bx * 1.0, h);
      bool hall = b.x > 3.5;
      float half_ = hall ? 48.0 : 39.0, tall = hall ? 27.0 : 31.0;
      // a portal round each mouth: a deep frame of steel, clipped at its shoulders, a line of light inside its edge
      float clip = max(max(abs(q.x) - half_, q.y - tall), (abs(q.x) + q.y - (half_ + tall - 7.0)) * 0.7071), hole = edge(clip, p1), frame_ = edge(clip - 2.4, p1) * (1.0 - hole);
      albedo *= mean * (1.0 - 0.3 * max(lineAt(x, 12.5, 0.1, px), lineAt(h, 6.25, 0.1, py)));
      // over the mouths: a band of plant, louvres and pipes, and a cornice lit from under
      if (h > 35.0) { albedo *= 1.0 - 0.35 * lineAt(h, 1.1, 0.3, py) * step(0.45, vnoise(vec2(x * 0.05, 3.0))) * step(h, 45.0); }
      albedo = mix(albedo, vec3(0.5, 0.49, 0.47) * mean, edge(abs(h - 47.2) - 1.7, py));
      emit += vec3(1.0, 0.62, 0.3) * night * edge(abs(h - 45.0) - 0.2, py) * 2.4;
      albedo = mix(albedo, vec3(0.42, 0.415, 0.4) * mean, frame_);
      emit += vec3(1.0, 0.76, 0.46) * edge(abs(clip - 0.55) - 0.24, p1) * mix(0.25, 2.6, night) * step(0.0, h);
      if (hole > 0.0) {
        float ajar = b.z;                                                       // m the door is up
        vec3 room = hall ? arrivals(q, e, p1) * 1.05 : hangar(q, e, half_, tall, b, p1);
        if (hall) {                                                             // its glass and the bars of it
          float bar = max(max(lineAt(x, 6.0, 0.16, px), lineAt(h, 4.5, 0.09, py)), edge(abs(h - 4.2) - 0.35, py) * step(abs(q.x), 40.0));
          emit += hole * room * (1.0 - bar) * mix(0.45, 1.0, night);
          albedo = mix(albedo, mix(vec3(0.03), vec3(0.4), bar), hole);
          glass = hole * (1.0 - bar);
          if (abs(q.x) < 7.0 && h < 5.5) emit += vec3(1.0, 0.8, 0.5) * 0.25 * hole;
        } else {
          float open_ = edge(h - ajar, py);
          vec3 door = vec3(0.23, 0.235, 0.245) * (1.0 - 0.4 * max(lineAt(h, 2.2, 0.07, py), lineAt(q.x, 13.0, 0.18, px))) * mean;
          door = mix(door, vec3(0.6, 0.36, 0.03) * mix(0.15, 1.0, step(0.5, fract((q.x + h) / 3.0))), edge(abs(h - ajar - 0.9) - 0.8, py));
          albedo = mix(albedo, mix(door, vec3(0.0), open_), hole);
          emit += hole * open_ * room * mix(0.55, 1.0, night);
          shade = mix(1.0, open_ > 0.5 ? 0.0 : 0.8, hole);
        }
      }
      // on the wall between two mouths a pad's numeral, 13 m tall, in light, across from the pad
      float pk = nearestPad(x), nx = x - padS(pk) - 50.0;
      if (abs(nx) < 9.0 && h > 8.0 && h < 34.0) {
        float d = numeral(vec2((side > 0.0 ? -nx : nx) / 5.2, (h - 21.0) / 8.0), pk) - 0.13;
        float ink = edge(d, p1 / 6.0), mine = (1.0 - step(0.5, abs(pk - uYours.x))) * uYours.y;
        albedo = mix(albedo, vec3(0.5), ink);
        emit += ink * mix(vec3(0.4, 0.62, 1.0) * 0.4, vec3(0.2, 1.0, 0.42) * 1.5, mine) * mix(0.4, 1.0, night);
      }
      shade *= 1.0;
    } else if (part < 1.5) {
      // ---- the side walls on up, in the roofed Ring: bays of 25 m between tall fins, in each a slot of glass the whole way up, its floors lit here and there
      float bay = 25.0, bx = cell(x, bay), id = floor(x / bay), hh = (h - ${f(FOOT)}) / ${f(RIM - FOOT)};
      float fin = edge(abs(abs(bx) - 12.5) - 1.6, px), lift = step(mod(id + 0.5, 6.0), 1.0);
      albedo = vec3(0.2, 0.207, 0.22) * mean * (1.0 - 0.3 * lineAt(h, 11.0, 0.12, py));
      albedo = mix(albedo, vec3(0.36, 0.36, 0.355) * mean, fin);
      float slot = edge(max(abs(bx) - mix(4.4, 6.6, lift), max(64.0 - h, h - 344.0)), p1), floor_ = floor((h - 64.0) / 5.0), fy = fract((h - 64.0) / 5.0);
      float who = hash12(vec2(id * 3.0 + side, floor_)), whole = smoothstep(0.52, 0.66, vnoise(vec2(id * 0.23 + side * 9.0, floor_ * 0.055)));
      float on = mix(step(0.9, who), step(0.2, who), whole) * (0.35 + 0.8 * fract(who * 31.0)), fine = 1.0 - smoothstep(1.4, 5.0, py);
      float bars = max(lineAt(h - 64.0, 5.0, 0.35, py), lineAt(bx, 2.2, 0.09, px));
      on = mix(mix(0.07, 0.42, whole), on * (0.55 + 0.6 * fy), fine);
      vec3 tint = mix(vec3(1.0, 0.6, 0.28), vec3(1.0, 0.8, 0.54), fract(who * 7.0));
      if (lift > 0.5) { on = 0.16 + 3.0 * edge(abs(h - 80.0 - 240.0 * (0.5 + 0.5 * sin(uTime * 0.043 + id * 1.9))) - 3.2, py); tint = vec3(0.75, 0.86, 1.0); }
      emit += slot * (1.0 - bars) * tint * on * mix(0.35, 1.0, night) * 0.95;
      albedo = mix(albedo, mix(vec3(0.03, 0.035, 0.04), vec3(0.3), bars), slot);
      glass = slot * (1.0 - bars);
      emit += vec3(0.55, 0.72, 1.0) * edge(abs(bx - 12.5) - 0.22, px) * step(0.5, mod(id, 2.0)) * smoothstep(60.0, 80.0, h) * (1.0 - smoothstep(330.0, 350.0, h)) * night * 0.9 * (1.0 - smoothstep(1.0, 5.0, px));
      albedo = mix(albedo, vec3(0.45), edge(abs(h - 372.0) - 5.0, py));
      emit += vec3(0.8, 0.9, 1.0) * edge(abs(h - 366.0) - 0.8, py) * 1.2;
    } else if (part < 2.5) {
      // ---- a bulkhead: a great window. Ribs rise 50 m apart and part into three near the top; the glass between glows with the town's evening behind it.
      float bay = 47.0, bx = cell(x, bay), id = floor(x / bay), spring = 196.0;
      float lean = max(0.0, h - spring), wide = mix(3.4, 1.5, smoothstep(0.0, 260.0, h));
      float rib = abs(abs(bx) - 23.5) - wide;                                    // the piers
      float curve = abs(abs(bx) - 23.5 * pow(max(1.0 - lean / 92.0, 0.0), 0.55)) - 1.15, second = abs(abs(bx) - 11.75 * (1.0 - 0.0 * h)) - 0.62;
      float arch_ = h > spring ? curve : 99.0, mullion = h < spring + 58.0 ? second : 99.0;
      float solid = min(min(rib, arch_), mullion);
      solid = min(solid, abs(cell(h, 49.0)) - 0.75);                              // bridges across, floor over floor
      solid = min(solid, h - 41.0);                                               // its foot is plate, and the doors
      solid = min(solid, 291.0 - h);
      float bone = edge(solid, p1), lace = max(lineAt(bx, 3.9, 0.12, px), lineAt(h, 5.44, 0.12, py));
      albedo = mix(vec3(0.03, 0.034, 0.04), vec3(0.4, 0.395, 0.38) * mean, max(bone, lace * 0.6));
      // through it: the town going up and away, its lamps and its windows, hazy; brighter low down
      vec2 w = vec2(x, h) + e.xy * (150.0 / e.z);
      float low = (1.0 - smoothstep(20.0, 250.0, w.y)), street = smoothstep(0.62, 0.85, vnoise(w * vec2(0.02, 0.035))), spark = 0.0;
      for (int i = 0; i < 2; i++) { float s2 = i == 0 ? 9.0 : 5.0; vec2 c2 = floor(w / s2), r2 = hash22(c2 + 3.0 * float(i)); float on = step(0.62, r2.x); spark += on * exp(-dot(w / s2 - c2 - 0.25 - 0.5 * r2, w / s2 - c2 - 0.25 - 0.5 * r2) * 40.0) * (0.4 + r2.y); }
      spark = mix(spark, 0.09, smoothstep(1.0, 5.0, p1));
      vec3 glow = vec3(1.0, 0.62, 0.32) * (0.05 + 0.34 * low * low + 0.16 * street * low) + vec3(1.0, 0.74, 0.44) * spark * (0.35 + 1.4 * low);
      glow += vec3(0.1, 0.16, 0.24) * 0.35 * (1.0 - low);
      emit += glow * (1.0 - bone) * (1.0 - lace) * mix(0.35, 1.0, night);
      glass = (1.0 - bone) * (1.0 - lace);
      // the ribs are lit from their feet
      emit += vec3(1.0, 0.72, 0.42) * bone * night * 0.42 * exp(-max(h - 41.0, 0.0) * 0.016) * edge(min(rib, arch_), p1);
      emit += vec3(0.75, 0.87, 1.0) * edge(abs(cell(h, 49.0)) - 0.16, py) * night * 0.9 * step(41.0, h) * (1.0 - smoothstep(1.5, 6.0, py));
      // the foot: plate, and in the middle three pairs of doors to the town, each 60 m wide, shut, their edges lit
      if (h < 41.0) {
        float dx = cell(x + 75.0, 150.0), there = step(abs(x), 225.0), d = max(abs(dx) - 34.0, h - 30.0), in_ = edge(d, p1) * there;
        albedo = mix(vec3(0.3, 0.3, 0.3) * mean * (1.0 - 0.3 * max(lineAt(x, 11.75, 0.12, px), lineAt(h, 6.8, 0.12, py))), vec3(0.2, 0.205, 0.215) * (1.0 - 0.45 * max(lineAt(dx, 8.5, 0.16, px), lineAt(h, 3.0, 0.08, py))), in_);
        albedo = mix(albedo, vec3(0.6, 0.36, 0.03) * mix(0.12, 1.0, step(0.5, fract((dx + h) / 3.2))), in_ * edge(h - 1.7, py));
        emit += vec3(1.0, 0.72, 0.4) * edge(abs(d - 0.9) - 0.3, p1) * there * mix(0.3, 2.4, night) + vec3(1.0, 0.7, 0.4) * in_ * edge(abs(dx) - 0.14, px) * 1.6 * night;
        emit += vec3(1.0, 0.62, 0.3) * edge(abs(h - 38.5) - 0.25, py) * night * 2.0;
        glass = 0.0;
      }
    } else albedo *= mean;

    // ---- its light: the Sun, the lamps along the rims, and what comes up off the lit deck
    float s = part > 1.5 && part < 2.5 ? side * ${f(HALF_S)} : x, c = part > 1.5 && part < 2.5 ? x : side * ${f(HALF_C)};
    vec3 deck = litAt(vec2(s, c) * 0.985).rgb * night;
    vec3 light = uSunLight * max(sn, 0.0) * vis + fillLight(vPos, n) + deck * 0.55 * exp(-h * 0.055) + vec3(1.0, 0.66, 0.36) * 0.05 * night * exp(-h * 0.02);
    for (int i = 0; i < 3; i++) { vec3 d = uFire[i].xyz - vPos; float l2 = dot(d, d); if (uFireLight[i].b > 0.0 && l2 < 400000.0) light += uFireLight[i] / l2 * max(dot(n, d / sqrt(l2)), 0.0); }
    vec3 colour = albedo * light * mix(shade, 1.0, 0.25) + emit;
    if (glass > 0.0) {
      vec2 tilt = (hash22(floor(vec2(x / 3.8, h / 4.875)) + 0.5) - 0.5) * 0.012;
      vec3 r = reflect(-v, normalize(n + way * tilt.x + up * tilt.y));
      float fres = 0.05 + 0.75 * graze(max(dot(v, n), 0.0));
      colour += glass * fres * uEarthLight * vec3(0.55, 0.75, 1.0) * 1.2 * smoothstep(0.32, 0.45, dot(r, uEarth));
      colour += glass * uSunLight * vis * (18.0 * pow(max(dot(r, uSun), 0.0), 2600.0) + 0.5 * pow(max(dot(r, uSun), 0.0), 90.0));
    }
    ${DECK_AIR}
  }
`;

export function wallsMesh(uniforms, tier, open, around = 24) {
  const pos = [], nor = [], at = [], idx = [];
  const quad = (pts, n, ats) => { const o = pos.length / 3; for (const p of pts) pos.push(...p); for (let k = 0; k < 4; k++) nor.push(...n); for (const a of ats) at.push(...a); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (const side of [-1, 1]) {
    const c = side * HALF_C, inward = [0, -side, 0];
    for (let i = 0; i < around; i++) {
      const a = -HALF_S + (2 * HALF_S * i) / around, b = -HALF_S + (2 * HALF_S * (i + 1)) / around;
      const up = (h0, h1, part, y) => quad([inRing(a, y, h0), inRing(b, y, h0), inRing(b, y, h1), inRing(a, y, h1)], inward, [[a, h0, part, side], [b, h0, part, side], [b, h1, part, side], [a, h1, part, side]]);
      up(0, FOOT, PART.foot, c);
      if (!open) up(FOOT, RIM, PART.upper, c);
    }
    if (open) continue;
    // a bulkhead: its face is the deck's end, a plane through the Ring's axis
    const s = side * HALF_S, t = DECK_ANGLE + s / RF, n = [-side * Math.cos(t), 0, side * Math.sin(t)], w = HALF_C - 2;
    for (let i = 0; i < 4; i++) { const y0 = -w + (2 * w * i) / 4, y1 = -w + (2 * w * (i + 1)) / 4; quad([inRing(s, y0, 0), inRing(s, y1, 0), inRing(s, y1, TOP), inRing(s, y0, TOP)], n, [[y0, 0, PART.end, side], [y1, 0, PART.end, side], [y1, TOP, PART.end, side], [y0, TOP, PART.end, side]]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 4));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: tier, OPEN: open ? 1 : 0 }, side: THREE.DoubleSide, uniforms }));
  m.frustumCulled = false;
  m.name = 'deck.walls';
  return m;
}
