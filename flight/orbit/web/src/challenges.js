// challenges.js — flying against a mark, without a browser: five tasks, each on a start point and flown by hand, with a judge
// that watches the readouts, says how it goes, and when it is over what it was worth. A judge reads the flight and changes
// nothing in it: its notes (run) are its own, and it goes by the flight's clock, so the same flight has the same score.
// challenges-view.js shows them; the best of each is kept in the browser. MIT.

import { DOT } from './autoland-hud.js';
import { Flown } from './autoland-score.js';
import { AUTO, RING } from './core.js';
import { DECK_V, padName, verdictText as deckWords } from './deck-hud.js';
import { DPH, VERDICT, hitText } from './dock-hud.js';
import { RE } from './frames.js';
import { fmtDistance } from './hud.js';
import { SCENE } from './scenes-cards.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
// A part of a score: of most, all of it at full and beyond, none at none, evenly between.
export const share = (most, v, full, none) => Math.round(most * clamp01((v - none) / (full - none)));
export const fmtTime = (s) => `${Math.floor(Math.max(0, s) / 60)}:${(Math.max(0, s) % 60).toFixed(1).padStart(4, '0')}`;

// ---- the slalom's gates --------------------------------------------------------------------------------------------

// Seven rings on the way in from over Dallas to the runway's numbers: how far along the line from the start point to the
// threshold each stands, how far to the right of it, how high. m, chosen: from one side to the other the bends ask 40
// degrees of bank at 200 m/s and 60 at 300, so whoever wants the time has to fly it; the last is over 17C's numbers.
export const GATE_R = 70;
const FROM = { bearing: (126 * Math.PI) / 180, range: 17000 };   // scene.cpp, AERO_*: where the craft starts
export const GATES = [[2500, 0, 2850], [4900, 150, 2500], [7300, -150, 2100], [9700, 150, 1700], [12100, -150, 1250], [14500, 120, 750], [16950, 0, 160]]
  .map(([along, right, alt]) => {
    // on the round Earth, in the site's frame: the line runs through the threshold, on the bearing the craft comes from
    const out = FROM.range - along, [sb, cb] = [Math.sin(FROM.bearing), Math.cos(FROM.bearing)];
    // the way in is the bearing turned about; to the right of it is the bearing less a right angle
    const e = sb * out - cb * right, n = cb * out + sb * right, over = Math.hypot(e, n) / RE;
    const r = RE + alt, k = over > 0 ? (r * Math.sin(over)) / Math.hypot(e, n) : 0;
    return { at: [e * k, n * k, r * Math.cos(over) - RE], way: [-sb, -cb, 0] };
  });

// Where the way from a to b goes through a gate's plane, the way it is flown, and how far from its middle: { f, off }, f the
// part of the way done there; or null.
export function through(gate, a, b) {
  const d = (p) => gate.way.reduce((sum, w, i) => sum + w * (p[i] - gate.at[i]), 0);
  const da = d(a), db = d(b);
  if (!(da < 0 && db >= 0)) return null;
  const f = da / (da - db);
  return { f, off: Math.hypot(...a.map((x, i) => x + (b[i] - x) * f - gate.at[i])) };
}

// ---- the tasks -----------------------------------------------------------------------------------------------------

// Each: where it starts, what to do in a sentence, its picture's name (scenes-art.js), par (s, a made-up pilot's time or a
// little over: challenges.test.mjs), and
//   begin(now): the judge's notes;
//   watch(run, now): null while it goes on, or how it ended: { points, parts: [[words, points, most], ...] } or { lost: why };
//   line(run, now): how it goes, in a line.
// now: { s, dock, deck, ret, al }, the core's readouts.
export const CHALLENGES = [
  {
    id: 'dock', name: 'Dock by hand', scene: SCENE.port, par: 240, art: 'touch',
    goal: 'Go in along the axis and touch the port in its middle at a tenth of a metre a second.',
    press: { key: 'I K · J L · U M', touch: null },   // the screen has no small thrusters
    begin: ({ dock }) => ({ contacts: 0, cT: dock.cT }),
    watch(run, { s, dock }) {
      if (s.crashed > 0) return { lost: dock.hit > 0 ? hitText(dock) : 'The craft is lost' };
      if (dock.cT !== run.cT) {
        run.cT = dock.cT;
        if (Math.round(dock.verdict) !== VERDICT.captured) run.contacts++;
      }
      if (Math.round(dock.phase) < DPH.captured) return null;
      const t = dock.cT - run.t0;
      const parts = [
        [`touched at ${dock.cSpeed.toFixed(2)} m/s`, share(400, Math.abs(dock.cSpeed - 0.1), 0.02, 0.2), 400],
        [`${(dock.cOffset * 100).toFixed(0)} cm off the middle`, share(300, dock.cOffset, 0.02, 0.3), 300],
        [`in ${fmtTime(t)}`, share(300, t, this.par, 2 * this.par), 300],
      ];
      if (run.contacts) parts.push([`${run.contacts} ${run.contacts > 1 ? 'touches' : 'touch'} the latches refused`, -100 * run.contacts, 0]);
      return { parts };
    },
    line: (run, { dock }) => `${dock.gap.toFixed(1)} m to go · closing ${dock.closing.toFixed(2)} m/s · off ${Math.hypot(dock.offY, dock.offZ).toFixed(2)} m`,
  },
  {
    // judged as the display judges any approach (autoland-score.js): by place, not by time, and by the touch
    id: 'path', name: 'Down the glide path', scene: SCENE.approach, par: 0, art: 'band',
    goal: 'Take it from the autoland at the fix, two hundred metres up in the open Ring, and fly the gates down to the pad.',
    press: { key: 'W S A D · = −', touch: 'the stick · THR' },
    begin: ({ deck }) => ({ tdT: deck.tdT, flown: new Flown() }),
    watch(run, { s, deck, dock, al }) {
      if (s.crashed > 0) return { lost: Math.round(deck.tdVerdict) === DECK_V.crashed && deck.tdT !== run.tdT ? deckWords(deck) : dock.hit > 0 ? hitText(dock) : 'The craft is lost' };
      if (deck.tdT === run.tdT) { run.flown.see(al, true); return null; }
      const r = run.flown.result(deck);
      if (!r || r.at[0].s < 1500) return { lost: 'Down, but the path was hardly flown: the gates are the way to the pad' };
      const { got, gates, touch, worst } = r, part = (words, n, most) => [words, Math.round(10 * n), most];
      return {
        parts: [
          part(`${gates.clean} of ${gates.flown} gates, ${worst.dots.toFixed(1)} dots off at the most`, got.path, 600),
          part(`down at ${touch.sink.toFixed(2)} m/s`, got.sink, 140),
          part(`drifting ${touch.drift.toFixed(2)} m/s`, got.drift, 80),
          part(`${touch.off.toFixed(1)} m from the middle`, got.off, 120),
          part(`${touch.tilt.toFixed(1)}° off level`, got.tilt, 60),
        ],
      };
    },
    line(run, { al }) {
      const dots = (v, dot, plus, minus) => (Math.abs(v) < 0.2 * dot ? '' : `${Math.abs(v).toFixed(0)} m ${v > 0 ? plus : minus}`), off = [dots(al.gs, DOT.gs, 'high', 'low'), dots(al.loc, DOT.loc, 'left', 'right')].filter(Boolean);
      return `${fmtDistance(Math.max(0, al.toGo))} to go · ${al.height.toFixed(0)} m up · ${off.join(', ') || 'on the path'}`;
    },
  },
  {
    id: 'pad', name: 'Over to pad 3', scene: SCENE.hover, par: 60, pad: 2, art: 'over',
    goal: 'Fly the length of the deck from pad 2, stop over pad 3 and set it down in the middle.',
    press: { key: 'W S A D · = −', touch: 'the stick · THR' },
    begin: ({ deck }) => ({ tdT: deck.tdT }),
    watch(run, { s, deck, dock }) {
      if (s.crashed > 0) return { lost: Math.round(deck.tdVerdict) === DECK_V.crashed && deck.tdT !== run.tdT ? deckWords(deck) : dock.hit > 0 ? hitText(dock) : 'The craft is lost' };
      if (deck.tdT === run.tdT) return null;
      if (Math.round(deck.tdPad) !== this.pad) return { lost: `That is ${padName(Math.round(deck.tdPad))}: ${padName(this.pad)} is the one` };
      const t = deck.tdT - run.t0;
      return {
        parts: [
          [`${deck.tdOff.toFixed(1)} m from the middle`, share(400, deck.tdOff, 0.5, 10), 400],
          [`down at ${deck.tdSink.toFixed(2)} m/s`, share(200, deck.tdSink, 0.3, 1.5), 200],
          [`drifting ${deck.tdDrift.toFixed(2)} m/s`, share(100, deck.tdDrift, 0.1, 1), 100],
          [`in ${fmtTime(t)}`, share(300, t, this.par, 3 * this.par), 300],
        ],
      };
    },
    // the way along the floor to the pad asked for, whichever is nearest
    line(run, { deck }) {
      const to = padAlong(this.pad) - deck.sectorS;
      return `pad 3 ${fmtDistance(Math.abs(to))} ${to >= 0 ? 'ahead' : 'behind'} · ${Math.abs(deck.c).toFixed(1)} m ${deck.c >= 0 ? 'right' : 'left'} · ${Math.max(0, deck.height - 3).toFixed(1)} m up`;
    },
  },
  {
    id: 'glide', name: 'The tank dry', scene: SCENE.glide, par: 0, art: 'glide',
    goal: 'No drive, one try: glide in to 17C, touch down 300 to 600 m past the threshold and stop on the runway.',
    press: { key: 'W S A D · G · B', touch: 'the stick · GEAR · BRAKES' },
    begin: ({ ret }) => ({ tdT: ret.tdT }),
    watch(run, { s, ret }) {
      if (s.crashed > 0) return { lost: run.down ? 'It did not hold together on the ground' : `Into the ground ${fmtDistance(Math.hypot(s.siteE, s.siteN))} from the threshold` };
      if (ret.touched > 0.5 && ret.tdT !== run.tdT) {
        run.down = true;
        if (ret.tdAlong < 0) return { lost: `Down ${fmtDistance(-ret.tdAlong)} short of the runway` };
        if (ret.tdAlong > 4085 || Math.abs(ret.tdOff) > 23) return { lost: `Down ${ret.tdAlong > 4085 ? 'past the runway\'s end' : `${Math.abs(ret.tdOff).toFixed(0)} m to its ${ret.tdOff > 0 ? 'right' : 'left'}`}` };
      }
      if (!run.down || !(ret.stopped > 0.5)) return null;
      const away = Math.max(0, Math.abs(ret.tdAlong - 450) - 150);
      return {
        parts: [
          [`down ${ret.tdAlong.toFixed(0)} m past the threshold`, share(400, away, 0, 900), 400],
          [`at ${ret.tdSink.toFixed(1)} m/s`, share(300, ret.tdSink, 0.8, 3), 300],
          [`${Math.abs(ret.tdOff).toFixed(1)} m off the centre line`, share(200, Math.abs(ret.tdOff), 1, 20), 200],
          [`stopped ${Math.abs(ret.stopOff).toFixed(1)} m off it`, share(100, Math.abs(ret.stopOff), 2, 23), 100],
        ],
      };
    },
    line: (run, { s, ret }) => (run.down ? `down: brakes, and straight · ${s.tas.toFixed(0)} m/s`
      : `${fmtDistance(Math.hypot(s.siteE, s.siteN))} to go · ${fmtDistance(s.alt)} up · needs ${s.alt > 20 ? (Math.hypot(s.siteE, s.siteN) / s.alt).toFixed(1) : '–'} : 1 of its 5.7`),
  },
  {
    id: 'slalom', name: 'Seven rings to 17C', scene: SCENE.aerobatics, par: 58, art: 'rings',
    goal: 'From over Dallas to the runway\'s numbers through seven rings, the clock running from the first.',
    press: { key: 'W S A D · = − · `', touch: 'the stick · THR · TV' },
    begin: () => ({ next: 0, missed: 0, from: null, at: null, passed: [] }),
    watch(run, { s }) {
      if (s.crashed > 0) return { lost: 'Into the ground' };
      const at = [s.siteE, s.siteN, s.siteU], was = run.at, tWas = run.t;
      run.at = at;
      run.t = s.t;
      if (!was) return null;
      const hit = through(GATES[run.next], was, at);
      if (!hit) return null;
      const t = tWas + (s.t - tWas) * hit.f, ok = hit.off <= GATE_R;
      run.passed.push(ok);
      if (!ok) run.missed++;
      run.said = ok ? `${run.next + 1} of ${GATES.length}` : `Past ring ${run.next + 1}, ${hit.off.toFixed(0)} m from its middle`;
      if (run.from === null) run.from = t;
      if (++run.next < GATES.length) return null;
      if (run.missed > 3) return { lost: `${run.missed} rings of ${GATES.length} missed` };
      const took = t - run.from;
      return {
        parts: [
          [`${GATES.length - run.missed} rings of ${GATES.length}`, Math.round((500 * (GATES.length - run.missed)) / GATES.length), 500],
          [`in ${fmtTime(took)}`, share(500, took, this.par, 2 * this.par), 500],
        ],
      };
    },
    line(run, { s }) {
      const g = GATES[run.next], d = g ? Math.hypot(g.at[0] - s.siteE, g.at[1] - s.siteN, g.at[2] - s.siteU) : 0;
      return `ring ${Math.min(run.next + 1, GATES.length)} of ${GATES.length} · ${fmtDistance(d)}${run.from !== null ? ` · ${fmtTime(s.t - run.from)}` : ''}${run.missed ? ` · ${run.missed} missed` : ''}`;
    },
  },
];
export const challengeOf = (id) => CHALLENGES.find((c) => c.id === id) || null;
// Along the deck's floor from its middle, + spinward, to a pad: the core's sectorS there.
export const padAlong = (k) => (k - (RING.deck.pads - 1) / 2) * RING.deck.padSpacing;

// ---- the judge -----------------------------------------------------------------------------------------------------

// One go at one of them. begin it on the start point; watch it each frame. It is flown by hand: a crew given the craft ends it.
export class Judge {
  constructor(task, now) {
    this.task = task;
    this.run = { t0: now.s.t, ...task.begin(now) };
    this.over = null;   // how it ended: { points, parts } or { lost }
  }

  watch(now) {
    if (this.over) return this.over;
    if (Math.round(now.s.auto) !== AUTO.off) this.over = { lost: 'The crew has it: these are flown by hand' };
    else {
      const end = this.task.watch(this.run, now);
      if (end && end.parts) end.points = Math.max(0, end.parts.reduce((sum, [, n]) => sum + n, 0));
      this.over = end || null;
    }
    return this.over;
  }

  line(now) { return this.over ? '' : this.task.line(this.run, now); }
}

export const MEDALS = [[900, 'gold'], [700, 'silver'], [450, 'bronze']];
export const medal = (points) => (MEDALS.find(([least]) => points >= least) || [0, ''])[1];

// ---- the best of each, kept ----------------------------------------------------------------------------------------

// In the browser where it lets a page keep anything; where it does not, for as long as the page is open.
export const STORE = 'runway-to-ring.bests';
export function loadBests(storage) {
  try {
    const kept = JSON.parse(storage().getItem(STORE) || '{}');
    return Object.fromEntries(CHALLENGES.filter((c) => Number.isInteger(kept[c.id]) && kept[c.id] >= 0 && kept[c.id] <= 1000).map((c) => [c.id, kept[c.id]]));
  } catch { return {}; }
}
// Takes a score in: true if it is a new best.
export function keepBest(bests, id, points, storage) {
  if (bests[id] !== undefined && points <= bests[id]) return false;
  bests[id] = points;
  try { storage().setItem(STORE, JSON.stringify(bests)); } catch { /* nothing to keep it in: it stands while the page is open */ }
  return true;
}
