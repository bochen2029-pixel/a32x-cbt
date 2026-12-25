// map-ring.js — the map's close view when the craft is flying to the Ring's deck, or on it: the wheel from its side, seen
// down its axis and turning with it, so that the pads and the glide path stand still and the craft comes round to them; the
// way it has come; and beside it the arc of floor there is still to go, drawn as large as it will go. The same picture as
// the autoland's instrument has (autoland-math.js, wheelView), with room for its names. It draws with map.js's own hands. MIT.

import { AL_PH, byHand, wheelsUp } from './autoland-hud.js';
import { DECIDE_OUT, FIX_OUT, arcOf, gateList, leftToGo, padAngle, pathHeight, ringFrame, wheelView } from './autoland-math.js';
import { AUTO, RING, SAS } from './core.js';
import { WITHIN_M, padName } from './deck-hud.js';
import { fixed, fmtDistance } from './hud.js';
import { AIR_TOP_M } from './ring-air.js';

const R = RING.floor, TAU = 2 * Math.PI, PATH = '#ff7ad9', GREEN = '#6fe08a';
const GATES = gateList();
const TRACK_EVERY_S = 0.5, TRACK_MAX = 1600;

// Whether the close view is the wheel: the craft by the Ring and on its way to the deck, from it, or on it.
export function showsWheel(s, al, deck) {
  if (!deck || !al || !(s.ringRange < WITHIN_M + 1500)) return false;
  const auto = Math.round(s.auto);
  return auto === AUTO.autoland || auto === AUTO.deck || auto === AUTO.takeoff || deck.onDeck > 0.5 || byHand(s, al) || (auto === AUTO.off && Math.round(s.sas) === SAS.deck);
}

// Where the craft is on the wheel: m of floor from the pad, + spinward, and m over the floor.
export function onWheel(s, pad) {
  const p = ringFrame(s).place([s.siteE, s.siteN, s.siteU]), a = Math.atan2(p[0], p[2]) - padAngle(pad);
  return { s: R * Math.atan2(Math.sin(a), Math.cos(a)), h: R - Math.hypot(p[0], p[2]), c: p[1] };
}

// The way the craft has come over the wheel, a point every half second of flight; begun again when the flight is.
export function keepTrack(track, s) {
  const last = track[track.length - 1];
  if (last && (s.t < last.t || s.t - last.t > 60)) track.length = 0;
  if (track.length && s.t - track[track.length - 1].t < TRACK_EVERY_S) return track;
  const at = onWheel(s, 1);   // kept from the middle pad, whichever the approach is for
  track.push({ t: s.t, s: at.s, h: at.h });
  if (track.length > TRACK_MAX) track.splice(0, 200);
  return track;
}

// The two pictures' places in the map's area: side by side where it is wide, one over the other where it is tall.
export function wheelAreas(a) {
  if (a.w > 1.25 * a.h) { const d = Math.min(a.h, a.w * 0.46); return [{ x: a.x, y: a.y, w: d, h: a.h }, { x: a.x + d + 10, y: a.y, w: a.w - d - 10, h: a.h }]; }
  const d = Math.min(a.w, a.h * 0.56);
  return [{ x: a.x, y: a.y, w: a.w, h: d }, { x: a.x, y: a.y + d + 8, w: a.w, h: a.h - d - 8 }];
}

export function drawWheelMap(g, area, { s, al, deck, ra, track }, c, { text, marker, polyline }) {
  const pad = al.pad >= 0 ? Math.round(al.pad) : deck.pad >= 0 ? Math.round(deck.pad) : 1, me = onWheel(s, pad), [A, B] = wheelAreas(area), off = R * (padAngle(1) - padAngle(pad));
  const phase = Math.round(al.phase), approach = Math.round(s.auto) === AUTO.autoland || byHand(s, al) || phase === AL_PH.landed;
  // the whole wheel, the pad at its foot
  const rad = Math.min(A.w, A.h) / 2 - 14, cx = A.x + A.w / 2, cy = A.y + A.h / 2, k = rad / R;
  const at = (q, h) => { const t = q / R, r = R - h; return [cx - r * Math.sin(t) * k, cy + r * Math.cos(t) * k]; };
  const round = (from, to, h, n = 96) => Array.from({ length: n + 1 }, (_, i) => at(from + ((to - from) * i) / n, h));
  const spokes = Array.from({ length: RING.spokes }, (_, j) => R * ((j / RING.spokes) * TAU - padAngle(pad)));
  for (const q of spokes) polyline(g, [at(q, R - RING.hub), at(q, 300)], c.target, 1, null, 0.45);
  polyline(g, round(0, TAU * R, 0, 160), c.target, 2.2, null, 0.9);
  g.strokeStyle = c.target; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, Math.max(3, RING.hub * k), 0, TAU); g.stroke();
  const mid = R * ((RING.deck.angle * Math.PI) / 180 - padAngle(pad));
  polyline(g, round(mid - RING.deck.arc / 2, mid + RING.deck.arc / 2, -40, 16), c.ink, 3.5, null, 0.85);
  if (approach) polyline(g, Array.from({ length: 41 }, (_, i) => { const q = (FIX_OUT * i) / 40; return at(q, pathHeight(q)); }), PATH, 2);
  polyline(g, track.map((q) => at(q.s + off, q.h)), c.vector, 1.3, null, 0.7);
  const [x, y] = at(me.s, me.h), [x1, y1] = at(me.s - (deck.along > 0 ? -60 : 60), me.h + (Math.abs(deck.along) > 1 ? (60 * deck.vertical) / Math.abs(deck.along) : 0));
  marker(g, x, y, 'craft', c.vector, 5, Math.atan2(y1 - y, x1 - x));
  const [px, py] = at(0, 0);
  marker(g, px, py, 'dot', GREEN, 6);
  text(g, padName(pad), px, py + 16 < A.y + A.h ? py + 14 : py - 8, c.ink, 'center', 10.5);
  // which way it turns
  const turn = round(R * 2.45, R * 2.05, 620, 10), [tx, ty] = turn[0], [ux, uy] = turn[1], ta = Math.atan2(ty - uy, tx - ux);
  polyline(g, turn, c.dim, 1.2);
  polyline(g, [[tx - 6 * Math.cos(ta - 0.5), ty - 6 * Math.sin(ta - 0.5)], [tx, ty], [tx - 6 * Math.cos(ta + 0.5), ty - 6 * Math.sin(ta + 0.5)]], c.dim, 1.2);
  if (A.w > 200) text(g, 'turning with the wheel, once in 142 s', A.x + 4, A.y + 11, c.dim, 'left', 9.5);

  // what there is still to go, as large as it goes
  if (B.w > 120 && B.h > 50) {
    const coming = phase === AL_PH.depart || phase === AL_PH.capture, v = wheelView(coming ? leftToGo(al.toGo) : Math.max(0, me.s), me.h, B.w, B.h, { edge: 12 });
    const to2 = (q, h) => { const p = v.at(q, h); return [B.x + p[0], B.y + p[1]]; }, arc = (from, to, h) => arcOf(v, from, to, h).map((p) => [B.x + p[0], B.y + p[1]]);
    g.save();
    g.beginPath(); g.rect(B.x, B.y, B.w, B.h); g.clip();
    g.strokeStyle = c.grid; g.lineWidth = 1; g.strokeRect(B.x + 0.5, B.y + 0.5, B.w - 1, B.h - 1);
    const air = [...arc(v.from, v.to, 0), ...arc(v.from, v.to, AIR_TOP_M).reverse()];
    if (ra && ra.open > 0.5) { g.fillStyle = 'rgba(150, 210, 255, 0.16)'; g.beginPath(); air.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.fill(); }
    polyline(g, arc(v.from, v.to, 0), c.target, 1.8, null, 0.95);
    if (approach) {
      polyline(g, arc(0, FIX_OUT, null), PATH, 1.7);
      for (const q of GATES) {
        const [gx, gy] = to2(q.s, q.h), [hx, hy] = to2(q.s, q.h + 10), n = Math.hypot(hx - gx, hy - gy) || 1, half = Math.max(q.kind === 'gate' ? 3 : 6, 5 * v.k);
        polyline(g, [[gx - ((hx - gx) / n) * half, gy - ((hy - gy) / n) * half], [gx + ((hx - gx) / n) * half, gy + ((hy - gy) / n) * half]], q.kind === 'gate' ? PATH : c.ink, q.kind === 'gate' ? 1 : 1.5);
      }
      const name = (q, str) => { const [nx, ny] = to2(q, pathHeight(q)); if (nx > B.x + 6 && ny > B.y + 16) text(g, str, nx + 6, ny - 9, c.dim, 'left', 9.5); };
      if (v.k > 0.03) { name(FIX_OUT, 'the fix'); name(DECIDE_OUT, 'decide'); }
    }
    polyline(g, track.map((q) => to2(q.s + off, q.h)), c.vector, 1.3, null, 0.7);
    polyline(g, arc(-RING.deck.padRadius, RING.deck.padRadius, 0), GREEN, 4);
    const [bx, by] = to2(me.s, me.h), [b1, b2] = to2(me.s - (deck.along > 0 ? -20 : 20), me.h + (Math.abs(deck.along) > 1 ? (20 * deck.vertical) / Math.abs(deck.along) : 0));
    marker(g, bx, by, 'craft', c.vector, 6, Math.atan2(b2 - by, b1 - bx));
    // a scale, in round metres
    const span = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].filter((m) => m * v.k < B.w * 0.3).pop() || 5, w = span * v.k;
    polyline(g, [[B.x + 10, B.y + 16], [B.x + 10, B.y + 20], [B.x + 10 + w, B.y + 20], [B.x + 10 + w, B.y + 16]], c.ink, 1.3);
    text(g, fmtDistance(span), B.x + 10 + w / 2, B.y + 13, c.ink, 'center', 9.5);
    g.restore();
  }
  const over = wheelsUp({ height: me.h }), sigma = ra ? ra.sigma : 0, inbound = phase === AL_PH.capture || phase === AL_PH.depart;
  return [
    ['pad', inbound ? `${padName(pad)}   ${fmtDistance(leftToGo(al.toGo))} to go, round the wheel` : `${padName(pad)}   ${fmtDistance(Math.abs(me.s))} ${me.s >= 0 ? 'to go' : 'past it'}`],
    ['height', `${fmtDistance(over)} over the floor${approach && phase >= AL_PH.final && phase <= AL_PH.convert ? `   ${fixed(Math.abs(al.gs), 1)} m ${Math.abs(al.gs) < 0.05 ? 'off' : al.gs > 0 ? 'over' : 'under'} the path` : ''}`],
    ['moving', `${fixed(Math.hypot(deck.along, deck.across), 1)} m/s over the floor   ${deck.vertical <= 0 ? 'sinking' : 'climbing'} ${fixed(Math.abs(deck.vertical), 1)}`],
    ['weight', `${fixed(deck.apparentG, 2)} g, where the floor's is 1`],
    ['air', !(ra && ra.open > 0.5) ? 'the Ring is roofed: vacuum over the deck' : sigma > 0 ? `${fixed(sigma * 100)} % of the floor's` : `none yet: it begins ${fmtDistance(Math.max(0, over - AIR_TOP_M))} below`],
  ];
}
