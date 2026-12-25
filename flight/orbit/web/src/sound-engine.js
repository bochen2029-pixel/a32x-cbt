// sound-engine.js — the instrument: the flight and the Ring as audio nodes, made as they play by the browser's own Web
// Audio. There is no sound file, no sample and no recording anywhere, and nothing is fetched. sound-mix.js says what is to
// be heard, as numbers; sound-beds.js makes the noises it is heard in; this file is what those numbers play. sound.js is
// the page's part. MIT.
//
// The instrument, in the order the sound flows:
//   loops     the beds, each played round at the speed the mix sets, and a few oscillators. A voice is joined to its
//             loops only while it sounds: silent, it costs nothing
//   the hull  eight resonators, the structure's modes: what the drive shakes and what a knock rings; over
//             the flight deck the swivelled drive's own load, the lift jet, the roll posts, the actuators
//   the air   the roar, the crackle, the wind and the plasma, each as strong as the air is dense; the cabin
//             hears them through its wall, a camera outside hears them, and the hull, late and thinned by
//             the distance, and again off the ground or the deck, and off the top of the open Ring's air
//   the cabin fans and a faint electrical hum, a panel that rattles
//   the open Ring    its answer to the drive, seconds late; and its place: leaves, water, falls, a town, the wheel
//             turning, bells (built when first wanted)
//   the Ring's rooms    their air, the canal, the lifts, a walker's footsteps and a ball, each in its room:
//             the band, the hub's lobby or a car, whose answers are made from their sizes (built when first
//             entered)
//   the others' voices   another part of the page (the sound barrier's) plays on a bus of its own, and may have
//             everything the mix keeps sounding step back while it does (sound-bus.js)
//   master    a limiter, a soft ceiling, the volume

import { SAYINGS } from './sound-alerts.js';
import { BEDS, Bakery, PLACE_BEDS, fillNoise, rng } from './sound-beds.js';
import { FAR, HULL, MAX_DELAY, SHEAR_RATIO } from './sound-mix.js';
import { C_OPEN, GIVES_BACK, TOP_M, inBand } from './sound-ring.js';
import { C_RING, ROOMS, answerOf } from './sound-rooms.js';

// A voice asked for 1 comes out of the instrument at REF_LUFS, ahead of the volume, by its ordinary way to the ear: the
// drive at full power as the chase view hears it. TRIM is each voice's gain to make that so, measured by rendering the
// voice alone (test/sound-render.test.mjs holds every one of them to it).
export const REF_LUFS = -16;
export const TRIM = {
  // the drive, outside
  roar: 0.1, tear: 0.107, crack: 0.0993, wash: 0.1,
  // through the structure
  vib: 0.404, hum: 0.163, shear: 0.272, spool: 0.165, kick: 17.7, windLow: 0.547, eyeWind: 0.129, buffet: 0.268, rcs: 3.23, hover: 0.276, duct: 0.644, whine: 0.0886, posts: 1.58, actuator: 0.234, roll: 0.682, brake: 7.97, wheel: 0.22,
  // the air at the skin, and the cabin
  wind: 0.115, plasma: 0.0982, plasCrack: 0.0975, cabin: 0.108, rattle: 0.0785,
  // the open Ring's place, and the rooms
  tram: 0.113, launch: 0.0993, crickets: 0.073, leaves: 0.0813, water: 0.108, falls: 0.104, town: 0.12, room: 0.141, airy: 0.11, canal: 0.16, draught: 0.17, rush: 0.144, lift: 0.186,
  // the ways to the ear: through the cabin's wall, to a camera outside; the limiter's own gain taken off
  wall: 1.38, out: 1, makeup: 0.74,
  // what a knock, the tyres and the brakes send to a camera outside
  strikeAir: 0.0791, rollAir: 0.16, brakeAir: 0.4,
  // moments, by their peaks
  strike: 56.8, joint: 2.69, thump: 0.451, screech: 3.83, motor: 0.0242, hiss: 0.228, step: 0.299, door: 1.1,
  pad: 0.271, puff: 0.516, boom: 1.77, chime: 0.0291, ball: 0.151, clunk: 0.168, tick: 0.12, creak: 0.35, bell: 0.072, speak: 0.35, breath: 0.12, heart: 0.13, song: 0.067, cry: 0.15, bleat: 0.29,
};

// What a steady note gives the hull's modes. A note is felt through the structure directly; the modes are
// rung by noise and knocks, and only touched by a note, so that one passing over a mode's own frequency (the
// throttle moving the hum, the speed moving the runway's joints) swells a little and never booms.
const TOUCH = 0.12;

// How fast each of the mix's targets is followed, seconds to 1/e: [rising, falling]. The hull's q falls
// back slowly, so that when the drive stops the hull rings down; its pumps run down slowly too; and the place outside
// comes back slowly after something loud, as ears do.
const FOLLOW = {
  kick: [0.01, 0.16], rcs: [0.006, 0.05], rcsPan: [0.03, 0.03], master: [0.12, 0.12], life: [0.3, 0.6], hullQ: [0.4, 1.6],
  spool: [0.35, 2.6], spoolHz: [0.5, 2.4],
  outX: [0.08, 0.08], outY: [0.08, 0.08], outZ: [0.08, 0.08],
  wind: [0.25, 0.25], windLow: [0.25, 0.25], eyeWind: [0.25, 0.25], buffet: [0.12, 0.2], plasma: [0.3, 0.3], plasCrack: [0.3, 0.3], rattle: [0.2, 0.2],
  hullView: [0.15, 0.15], cabinView: [0.15, 0.15], jetAboard: [0.15, 0.15], skinAboard: [0.15, 0.15], out: [0.15, 0.15],
  floorOut: [0.15, 0.15], skyOut: [0.15, 0.15], knocksAir: [0.3, 0.3], outDelay: [0.12, 0.12], floorDelay: [0.12, 0.12], skyDelay: [0.12, 0.12], outHz: [0.15, 0.15],
  hall: [0.1, 0.1], hallOut: [0.15, 0.15], hallAboard: [0.15, 0.15], place: [3.2, 0.3], placeAboard: [3.2, 0.3],
  leaves: [1.2, 1.2], water: [1.2, 1.2], falls: [1.2, 1.2], town: [1.5, 1.5], wheel: [1.5, 1.5], leavesPan: [0.6, 0.6], waterPan: [0.6, 0.6], fallsPan: [0.6, 0.6], townPan: [0.6, 0.6],
  tram: [0.2, 0.2], tramPan: [0.1, 0.1], tramRate: [0.1, 0.1], launch: [0.4, 0.4], launchPan: [0.3, 0.3], crickets: [3, 1.5],
  room: [0.6, 0.6], airy: [0.6, 0.6], ring: [0.5, 0.5],
  lift: [0.25, 0.4], brake: [0.12, 0.2], default: [0.06, 0.06], hz: [0.1, 0.1], rate: [0.12, 0.12],
  hover: [0.25, 0.5], duct: [0.15, 0.3], whine: [0.12, 0.25], posts: [0.03, 0.12], postsPan: [0.03, 0.03], actuator: [0.03, 0.06],
  hullAir: [0.15, 0.15], cabinAir: [0.15, 0.15], canal: [0.4, 0.4], canalPan: [0.3, 0.3], draught: [0.6, 0.9], rush: [0.3, 0.3],
  verbBand: [0.5, 0.5], verbHub: [0.5, 0.5], verbCar: [0.15, 0.3], verbOpen: [0.5, 0.5],
};
const BELL_M = 9;        // m from a bell where it is as loud as TRIM.bell says
const SLOWER = 0.8541;   // the second round's speed over the first's (twice)
const QUIET = 9;   // a voice led to nothing is cut from its loops after this many of its falling times: 78 dB down

const gainOf = (ac, v = 0) => { const g = ac.createGain(); g.gain.value = v; return g; };
const filter = (ac, type, hz, q = 0.707, db = 0) => {
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = hz;
  f.Q.value = q;
  if (db) f.gain.value = db;
  return f;
};
const wire = (...nodes) => { for (let i = 0; i + 1 < nodes.length; i++) nodes[i].connect(nodes[i + 1]); return nodes[nodes.length - 1]; };
const panner = (ac, pan) => {   // a browser without one hears it in the middle
  if (typeof ac.createStereoPanner !== 'function') return gainOf(ac, 1);
  const p = ac.createStereoPanner();
  p.pan.value = pan;
  return p;
};
// A sound put where it is round the listener and heard through a head (HRTF), with no loss by distance (the
// mix spreads it itself): { node, x, y, z }, the position's three parameters, a unit vector in the listener's
// axes (x right, y up, z back). A browser without one hears it in the middle.
const placer = (ac) => {
  if (typeof ac.createPanner !== 'function') return { node: gainOf(ac, 1) };
  const p = ac.createPanner();
  p.panningModel = 'HRTF';
  p.distanceModel = 'inverse';
  p.refDistance = 1;
  p.rolloffFactor = 0;
  if (p.positionZ) p.positionZ.value = -1;
  return { node: p, x: p.positionX, y: p.positionY, z: p.positionZ };
};

// A loop of noise: a carrier only, never heard as itself.
function noiseLoop(ac, seconds, channels, seed, scale) {
  const n = Math.floor(seconds * ac.sampleRate), buf = ac.createBuffer(channels, n, ac.sampleRate);
  for (let c = 0; c < channels; c++) fillNoise(buf.getChannelData(c), seed + 7919 * c, scale);
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.start();
  return src;
}

function oscillator(ac, type, hz) {
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.value = hz;
  o.start();
  return o;
}

function shaper(ac, curve, oversample = 'none') {
  const w = ac.createWaveShaper();
  w.curve = curve;
  w.oversample = oversample;
  return w;
}

// What a cue or a joined voice is given is taken as a number in its range, or its default: a part of the page that
// passes NaN gets the default, not a fault in the browser's audio.
export const fin = (v, d, lo = 0, hi = 1) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const unitDir = (v, d) => {
  const ok = Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), n = ok ? Math.hypot(v[0], v[1], v[2]) : 0;
  return n > 0 ? [v[0] / n, v[1] / n, v[2] / n] : d;
};

// What a footfall sounds like on each surface: its parts, each a burst of filtered noise (noise: the filter's
// type, hz, q) or a note (tone: hz, falling to `to`), its peak, attack and decay (s to 1/e), and when it comes
// after the heel. Made up; the surfaces are the floor's plan's (sound-walk.js, underfoot).
const STEPS = {
  grass: [{ noise: 'lowpass', hz: 450, q: 0.7, peak: 0.55, attack: 0.006, decay: 0.035 }, { noise: 'bandpass', hz: 3200, q: 0.7, peak: 0.12, attack: 0.008, decay: 0.05, at: 0.01 },
    { tone: 70, peak: 0.18, attack: 0.004, decay: 0.03 }],
  paving: [{ noise: 'bandpass', hz: 2400, q: 0.9, peak: 1.0, attack: 0.0005, decay: 0.01 }, { noise: 'bandpass', hz: 1200, q: 1.4, peak: 0.35, attack: 0.001, decay: 0.012 },
    { tone: 110, peak: 0.25, decay: 0.02 }, { noise: 'bandpass', hz: 3000, q: 1.2, peak: 0.22, attack: 0.002, decay: 0.01, at: 0.065 }],
  tarmac: [{ noise: 'bandpass', hz: 1500, q: 0.8, peak: 0.62, attack: 0.0008, decay: 0.01 }, { noise: 'bandpass', hz: 700, q: 1.2, peak: 0.35, attack: 0.001, decay: 0.016 },
    { tone: 100, peak: 0.3, decay: 0.02 }, { noise: 'bandpass', hz: 2500, q: 1, peak: 0.18, attack: 0.002, decay: 0.012, at: 0.07 }],
  gravel: [{ tone: 80, peak: 0.2, decay: 0.02 }, ...[0, 0.009, 0.017, 0.026, 0.038, 0.047, 0.061].map((at, k) => (
    { noise: 'bandpass', hz: 2600 + 450 * ((k * 5) % 3), q: 0.8, peak: 0.25 + 0.06 * ((k * 3) % 4), attack: 0.0005, decay: 0.004, at }))],
  deck: [{ noise: 'bandpass', hz: 1800, q: 1, peak: 0.55, attack: 0.0006, decay: 0.008 }, { tone: 140, peak: 0.35, decay: 0.09 },
    { tone: 310, peak: 0.15, decay: 0.05 }],
  grip: [{ noise: 'lowpass', hz: 600, q: 0.7, peak: 0.55, attack: 0.002, decay: 0.025 }, { tone: 85, peak: 0.25, decay: 0.03 },
    { noise: 'bandpass', hz: 1500, q: 1, peak: 0.1, attack: 0.001, decay: 0.01 }],
  water: [{ noise: 'bandpass', hz: 850, q: 0.7, peak: 0.55, attack: 0.012, decay: 0.07 }, { noise: 'bandpass', hz: 2700, q: 0.8, peak: 0.35, attack: 0.02, decay: 0.1, at: 0.015 },
    { tone: 420, to: 780, peak: 0.16, attack: 0.003, decay: 0.03, at: 0.06 }, { tone: 640, to: 1150, peak: 0.1, attack: 0.003, decay: 0.024, at: 0.11 }],
  rung: [{ noise: 'bandpass', hz: 2500, q: 1.2, peak: 0.34, attack: 0.0005, decay: 0.006 }, { tone: 287, peak: 0.3, decay: 0.11 }, { tone: 771, peak: 0.13, decay: 0.08 }, { tone: 1490, peak: 0.05, decay: 0.05 }],
  car: [{ noise: 'bandpass', hz: 1600, q: 1, peak: 0.4, attack: 0.0006, decay: 0.008 }, { tone: 190, peak: 0.25, decay: 0.12 },
    { tone: 512, peak: 0.12, decay: 0.07 }, { tone: 1130, peak: 0.06, decay: 0.04 }],
};
const STEP_EAR_M = 1.6;   // the feet from the ear
const BUBBLE = 0.012;     // a canal bubble's peak, against the lapping's 0.007 at the bank

// The deck's plating struck by the gear: a plate's first modes, inharmonic (chosen), as [hz, peak, decay].
const PLATE = [[118, 1, 0.7], [287, 0.55, 0.45], [523, 0.3, 0.3], [911, 0.15, 0.18]];

// The beds, made once for however many instruments there are (a test makes several).
export const SHARED = new Bakery();
// In the order they are wanted: the cabin is heard first, then the drive lights.
export const FIRST_BEDS = Object.keys(BEDS);

export class Engine {
  // ac: an AudioContext, or an OfflineAudioContext to measure the instrument without hearing it. wait: true where the beds
  // are made between frames (the page), each voice joining in as its bed is ready; else all are made now. fine: false for
  // a phone, where the rooms' answers are shorter and the ceiling is worked out once a sample and not twice.
  constructor(ac, { bakery = SHARED, wait = false, fine = true } = {}) {
    this.ac = ac;
    this.bakery = bakery;
    this.wait = wait;
    this.fine = fine;
    this.keys = [];
    this.params = [];
    this.scales = [];
    this.up = [];
    this.down = [];
    this.last = [];
    this.wires = [];       // what joins each followed level's voice to its sound: [[from, to], ...], or null: joined for good
    this.on = [];          // whether they are joined
    this.idle = [];        // since when a voice has been led to nothing, s
    this.loops = new Map();
    this.buffers = new Map();
    this.random = rng(0x5017d);   // for what varies from one moment to the next, the same in every run
    this.nextStrike = 0;
    this.nextThump = 0;
    this.shots = 0;
    this.roomsBuilt = false;
    this.openBuilt = false;
    this.hallAsked = false;
    this.asked = new Set();   // the rooms whose answers are asked for

    // a second of noise that each moment plays a piece of, through nodes made for it and let go after
    this.noiseBuf = ac.createBuffer(1, Math.floor(2.3 * ac.sampleRate), ac.sampleRate);
    fillNoise(this.noiseBuf.getChannelData(0), 0x5eed5, 0.5);
    const nA = noiseLoop(ac, 4.1, 1, 0xc0ffee, 0.5), nB = noiseLoop(ac, 6.7, 1, 0xbead, 0.5);
    this.nA = nA; this.nB = nB;

    // ---- buses. What the mix keeps sounding goes into each through a gate that duck() draws down; the moments and
    // the others' voices (bus) go past it, into the same places.
    this.ducked = [];
    this.hullIn = gainOf(ac, 1); this.hullOut = gainOf(ac, 1); this.jet = gainOf(ac, 1); this.skin = gainOf(ac, 1); this.cabin = gainOf(ac, 1);
    this.hullIn.channelCount = 1; this.hullIn.channelCountMode = 'explicit';   // one structure: its modes are rung by what both sides shake
    const hullIn = this.rest(this.hullIn), hullOut = this.rest(this.hullOut), jet = this.rest(this.jet), skin = this.rest(this.skin), cabin = this.rest(this.cabin);
    // (around: what stands about a camera or a walker, and the breeze at the ear: beside ext, the craft's way to that ear, which the
    // sound barrier's part shuts while someone on the ground is listening)
    const aboard = gainOf(ac, 1), ext = gainOf(ac, 1), around = gainOf(ac, 1), life = gainOf(ac, 1), mixBus = gainOf(ac, 1);
    // what a knock, a thump or the tyres send out through the air to a camera: as much as there is air to carry it
    const knocks = gainOf(ac, 1);
    this.mixBus = mixBus; this.ext = ext; this.around = around; this.aboard = aboard; this.life = life; this.knocks = knocks;

    // ---- the hull: the structure's modes, and under them the push itself. Under the drive's load each mode's
    // q, and with it its gain at its own note, rises by hullQ: the hull rings, and when the drive stops it rings
    // down; a knock starts as loud whatever the q and rings the longer the higher it is.
    const left = panner(ac, -0.25), right = panner(ac, 0.25);
    for (const m of HULL) {
      const bp = filter(ac, 'bandpass', m.hz, m.q), g = gainOf(ac, m.gain);
      wire(this.hullIn, bp, g, m.pan < 0 ? left : right);
      this.follow('hullQ', bp.Q, m.q);
      this.follow('hullQ', g.gain, m.gain);
    }
    left.connect(this.hullOut);
    right.connect(this.hullOut);
    wire(this.hullIn, filter(ac, 'lowpass', 150, 0.6), gainOf(ac, 0.05), this.hullOut);
    const gHullView = gainOf(ac), gCabinView = gainOf(ac);
    wire(this.hullOut, gHullView, aboard);
    this.follow('hullView', gHullView.gain);
    wire(this.cabin, gCabinView, aboard);
    this.follow('cabinView', gCabinView.gain);

    // ---- the drive, through the air: the roar, its torn edge, the crackle, and its flow on a deck
    this.twice('roar', 'roar', 'roarRate', jet);
    this.voice('tear', this.loop('wind', 'tear'), jet);
    this.follow('tearRate', this.loop('wind', 'tear').playbackRate);
    this.voice('crack', this.loop('crackle'), jet);
    this.follow('crackRate', this.loop('crackle').playbackRate);
    this.voice('wash', this.loop('fire', 'wash', 1.35), jet);

    // ---- the drive, through the structure: rumble, the machinery's hum and shear, its pumps, the throttle's kick
    wire(this.twice('vib', 'rumble', '', hullIn), gainOf(ac, 0.22), hullOut);
    const gHum = this.voice('hum', this.loop('drone'), hullOut);
    wire(gHum, gainOf(ac, TOUCH), hullIn);
    this.follow('humHz', this.loop('drone').playbackRate, 1 / 40);   // the drone's own lowest note (sound-beds.js, DRONE_HZ)
    // the shear: a sine whose frequency a second sine, pi times as high, swings by shearDev hertz; the
    // highpass takes off what the swing folds down to nothing
    const carrier = oscillator(ac, 'sine', 240), modulator = oscillator(ac, 'sine', 240 * SHEAR_RATIO), swing = gainOf(ac), shearHP = filter(ac, 'highpass', 20, 0.7), shearLP = filter(ac, 'lowpass', 900, 0.6);
    wire(swing, carrier.frequency);
    wire(shearHP, shearLP);
    const gShear = this.voice('shear', shearLP, hullOut, [[carrier, shearHP], [modulator, swing]]);
    wire(gShear, gainOf(ac, TOUCH), hullIn);
    this.follow('shearHz', carrier.frequency);
    this.follow('shearHz', modulator.frequency, SHEAR_RATIO);
    this.follow('shearDev', swing.gain);
    const spin = oscillator(ac, 'triangle', 900), blades = oscillator(ac, 'sine', 2500), spoolIn = gainOf(ac, 1), bladesG = gainOf(ac, 0.25);
    bladesG.connect(spoolIn);
    this.voice('spool', spoolIn, hullOut, [[spin, spoolIn], [blades, bladesG]]);
    this.follow('spoolHz', spin.frequency);
    this.follow('spoolHz', blades.frequency, 2.76);
    const kickLP = filter(ac, 'lowpass', 420, 0.7);
    this.voice('kick', kickLP, hullIn, [[nB, kickLP]]);

    // ---- the air over the skin: wind, its rumble through the skin, buffet, an entry's fire
    // beside the windows, a hand's breadth from the pilot's head, the rush's own hiss comes in past the wall: it is by this that
    // a speed is heard, over a drive whose noise is all low
    const gWind = this.voice('wind', this.loop('wind'), skin);
    wire(gWind, filter(ac, 'bandpass', 2100, 0.45), gainOf(ac, 0.3), cabin);
    this.follow('windRate', this.loop('wind').playbackRate);
    this.voice('windLow', this.loop('rumble', 'windLow', 1.4), hullIn);
    this.voice('eyeWind', this.loop('wind', 'eyeWind'), this.rest(around));
    this.follow('eyeWindRate', this.loop('wind', 'eyeWind').playbackRate);
    const gBuffet = this.voice('buffet', this.loop('buffet'), hullIn);
    wire(gBuffet, gainOf(ac, 0.5), hullOut);
    this.follow('buffetRate', this.loop('buffet').playbackRate);
    const gPlasma = this.voice('plasma', this.loop('fire'), skin);
    wire(gPlasma, gainOf(ac, 0.5), hullIn);
    this.follow('plasmaRate', this.loop('fire').playbackRate);
    this.voice('plasCrack', this.loop('crackle', 'spit', 0.62), skin);

    // ---- the small thrusters: a hiss through the structure, from the side they are on
    const rcsPan = panner(ac, 0), rcsBP = filter(ac, 'bandpass', 1500, 0.7), gRcs = this.voice('rcs', rcsBP, rcsPan, [[nA, rcsBP]]);
    wire(rcsPan, filter(ac, 'lowpass', 900, 0.5), hullOut);
    wire(gRcs, gainOf(ac, 0.3), hullIn);
    this.follow('rcsPan', rcsPan.pan);

    // ---- the flight deck, through the structure. The hover's load goes into the airframe at the swivel's
    // bearing and rings a mode of its own: a thrum, its note swelling and falling as the mode beats with its
    // neighbour, rung also by the drive's rumble. The flow turned in the duct roars into the hull. The nose's
    // lift jet whines under the cockpit, its note and its narrow hiss rising with its flow. The roll posts hiss
    // from the side that works. The swivel's actuators: a motor's note and a bearing's grind.
    const hoverOsc = oscillator(ac, 'sawtooth', 38), beat = oscillator(ac, 'sine', 3.2), hoverLP = filter(ac, 'lowpass', 190, 0.9), thrum = gainOf(ac, 0.6), beatG = gainOf(ac, 0.4), hoverIn = gainOf(ac, 1), load = filter(ac, 'bandpass', 40, 6);
    wire(hoverLP, thrum, hoverIn);
    wire(beatG, thrum.gain);
    wire(load, gainOf(ac, 1.6), hoverIn);
    const gHover = this.voice('hover', hoverIn, hullOut, [[hoverOsc, hoverLP], [beat, beatG], [this.loop('rumble'), load]]);
    wire(gHover, gainOf(ac, TOUCH), hullIn);
    this.follow('hoverHz', hoverOsc.frequency);
    this.follow('hoverHz', beat.frequency, 0.085);
    const gDuct = this.voice('duct', this.loop('wind', 'duct', 0.9), hullIn);
    wire(gDuct, gainOf(ac, 0.12), hullOut);
    const whineLP = filter(ac, 'lowpass', 6500, 0.7), wobble = oscillator(ac, 'sine', 5.3), whineWires = [];
    for (const [ratio, g] of [[1, 1], [2.003, 0.35], [3.01, 0.14]]) {
      const o = oscillator(ac, 'sine', 2100 * ratio), og = gainOf(ac, g), shake = gainOf(ac, 6 * ratio);
      og.connect(whineLP);
      shake.connect(o.frequency);
      whineWires.push([o, og], [wobble, shake]);
      this.follow('whineHz', o.frequency, ratio);
    }
    const whineNoise = filter(ac, 'bandpass', 2100, 14);
    wire(whineNoise, gainOf(ac, 3), whineLP);
    this.follow('whineHz', whineNoise.frequency);
    this.voice('whine', whineLP, hullOut, [...whineWires, [nA, whineNoise]]);
    const postsPan = panner(ac, 0), postsBP = filter(ac, 'bandpass', 1100, 0.8), gPosts = this.voice('posts', postsBP, postsPan, [[nA, postsBP]]);
    wire(postsPan, filter(ac, 'lowpass', 2400, 0.6), hullOut);
    wire(gPosts, gainOf(ac, 0.25), hullIn);
    this.follow('postsPan', postsPan.pan);
    this.postsPan = postsPan;
    const actOsc = oscillator(ac, 'sawtooth', 150), actLP = filter(ac, 'lowpass', 700, 1.2), grind = filter(ac, 'bandpass', 95, 3), actIn = gainOf(ac, 1);
    actLP.connect(actIn);
    wire(grind, gainOf(ac, 2.5), actIn);
    const gAct = this.voice('actuator', actIn, hullOut, [[actOsc, actLP], [nB, grind]]);
    wire(gAct, gainOf(ac, TOUCH), hullIn);
    this.follow('actuatorHz', actOsc.frequency);
    this.follow('actuatorHz', actLP.frequency, 4.2);

    // ---- the gear on the runway: the tyres, the joints passing under them, the brakes
    const gRoll = this.voice('roll', this.loop('tyres'), hullIn);
    wire(gRoll, gainOf(ac, 0.12), hullOut);
    const tyresOut = this.rest(knocks);
    wire(gRoll, gainOf(ac, TRIM.rollAir), tyresOut);
    this.follow('rollRate', this.loop('tyres').playbackRate);
    const brakeBP = filter(ac, 'bandpass', 210, 5), gBrake = this.voice('brake', brakeBP, hullOut, [[nB, brakeBP]]);
    wire(gBrake, gainOf(ac, 0.3), hullIn);
    wire(gBrake, gainOf(ac, TRIM.brakeAir), tyresOut);

    // ---- the cabin
    this.voice('cabin', this.loop('cabin'), cabin);
    this.twice('rattle', 'rattle', '', cabin);

    // ---- moments: knocks on the hull, thumps, the tyres' chirp, the gear's motor, a hiss of air
    this.strikes = [];
    for (let k = 0; k < 4; k++) {
      const f = filter(ac, 'lowpass', 600, 0.7), g = gainOf(ac);
      wire(f, g, this.hullIn);
      wire(g, gainOf(ac, TRIM.strikeAir), knocks);   // to a camera outside, the knock itself; aboard, the hull's ring
      this.strikes.push({ f, g });
    }
    this.thumps = [];
    for (let k = 0; k < 3; k++) {
      const g = gainOf(ac);
      wire(g, this.hullOut);
      wire(g, gainOf(ac, 0.7), knocks);
      this.thumps.push({ g });
    }
    this.bumps = [];   // the runway's joints under the wheels: a dull knock each, felt more than heard
    const bumpLP = filter(ac, 'lowpass', 140, 0.8), bumpsTouch = gainOf(ac, TOUCH);
    bumpsTouch.connect(this.hullIn);
    for (let k = 0; k < 4; k++) {
      const g = gainOf(ac);
      wire(bumpLP, g, this.hullOut);
      g.connect(bumpsTouch);
      this.bumps.push(g);
    }
    this.nextBump = 0;
    this.join('joint', [[nB, bumpLP]]);

    // ---- where the ear is. Aboard: the cabin's wall takes the high notes from what the air brings.
    const gJetAboard = gainOf(ac), gSkinAboard = gainOf(ac), wall = filter(ac, 'lowpass', 420, 0.6);
    wire(gJetAboard, wall, gainOf(ac, TRIM.wall), aboard);
    wire(gSkinAboard, wall);
    this.wall = wall;
    this.follow('jetAboard', gJetAboard.gain, 1, [[this.jet, gJetAboard]]);
    this.follow('skinAboard', gSkinAboard.gain, 1, [[this.skin, gSkinAboard]]);
    // Outside: what the air carries to the camera, late by the way there, thinned by it, and from where the
    // drive is: the drive, and the hull and the cabin as they sound through the skin. Then the same by the ground or the
    // deck, and by the top of the open Ring's air: two more ways, each a little longer. The shelf gives back the low notes
    // that placing a sound through a head takes off.
    const outIn = gainOf(ac, 1), late = ac.createDelay(MAX_DELAY + 0.5), gOut = gainOf(ac), absorb = filter(ac, 'lowpass', 18000, 0.5), where = placer(ac);
    this.outIn = outIn; this.late = late;
    late.delayTime.value = 0.2;
    wire(outIn, late, gOut, absorb, filter(ac, 'lowshelf', 75, 0.7, 5), where.node, ext);
    const gHullAir = gainOf(ac), gCabinAir = gainOf(ac), gKnocksAir = gainOf(ac);
    for (const g of [gHullAir, gCabinAir, gKnocksAir]) g.connect(outIn);
    this.follow('out', gOut.gain, TRIM.out, [[this.jet, outIn], [this.skin, outIn]]);
    this.follow('hullAir', gHullAir.gain, 1, [[this.hullOut, gHullAir]]);
    this.follow('cabinAir', gCabinAir.gain, 1, [[this.cabin, gCabinAir]]);
    this.follow('knocksAir', gKnocksAir.gain);
    knocks.connect(gKnocksAir);
    this.follow('outDelay', late.delayTime);
    this.follow('outHz', absorb.frequency);
    this.follow('outX', where.x);
    this.follow('outY', where.y);
    this.follow('outZ', where.z);
    // A plume is no point: it sounds along tens of metres of itself, so an echo of it strengthens and takes out only the
    // lowest notes, and the rest come from too many places to agree: those are left out of the echoes.
    const low = filter(ac, 'lowpass', 340, 0.5);
    this.low = low;
    for (const way of ['floor', 'sky']) {
      const d = ac.createDelay(MAX_DELAY + 0.5), g = gainOf(ac);
      d.delayTime.value = 0.2;
      wire(low, d, g, absorb);
      this.follow(`${way}Out`, g.gain, TRIM.out);
      this.follow(`${way}Delay`, d.delayTime);
    }
    this.join('out', [[outIn, low]]);
    wire(aboard, life, mixBus);
    ext.connect(life);
    around.connect(life);
    this.follow('life', life.gain);

    // ---- master: a limiter for the moments, a soft ceiling, the volume. Beside it the page's own tones (the
    // tour's, the pilot's alerts), at the volume but not ducked by a fast clock: they are not sounds of the world.
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -8;
    comp.knee.value = 6;
    comp.ratio.value = 8;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;
    const ceiling = new Float32Array(4097);
    for (let i = 0; i < ceiling.length; i++) ceiling[i] = 0.87 * Math.tanh(1.15 * 4 * ((2 * i) / (ceiling.length - 1) - 1));
    this.master = gainOf(ac);
    this.limiter = comp;   // for a voice of another part's that is to be under the limiter and nothing else
    wire(mixBus, comp, gainOf(ac, 0.25 * TRIM.makeup), shaper(ac, ceiling, fine ? '2x' : 'none'), this.master, ac.destination);
    this.follow('master', this.master.gain);
    this.ui = gainOf(ac);
    this.ui.connect(ac.destination);
    this.follow('ui', this.ui.gain);
  }

  // Plain noise in stereo, for a voice of another part's to cut its own sound from; made if one asks.
  get bed() { return this.plainBed || (this.plainBed = noiseLoop(this.ac, 3.7, 2, 0x51ade, 1)); }
  get air() { return this.plainAir || (this.plainAir = noiseLoop(this.ac, 5.3, 2, 0x0a1e, 1)); }

  // ---- the parts' own parts

  // The mix's target `key`, times scale, is what `param` is led to. wires: what is joined only while that is not nothing.
  follow(key, param, scale = 1, wires = null) {
    if (!param) return;
    const f = FOLLOW[key] || (key.endsWith('Hz') ? FOLLOW.hz : key.endsWith('Rate') ? FOLLOW.rate : FOLLOW.default);
    this.keys.push(key);
    this.params.push(param);
    this.scales.push(scale);
    this.up.push(f[0]);
    this.down.push(f[1]);
    this.last.push(NaN);
    this.wires.push(wires);
    this.on.push(false);
    this.idle.push(NaN);
  }

  // Wires joined while the mix's `key` is not nothing, though nothing follows it: a moment's own source.
  join(key, wires) { this.follow(key, { setTargetAtTime() {}, setValueAtTime() {} }, 1, wires); }

  // A voice: from what makes it, through its own gate, into a place. 1 comes out at REF_LUFS. wires: what is joined to
  // its first nodes while it sounds; a loop straight into the gate if there are none. Gives the gate.
  voice(key, from, into, wires = null) {
    const g = gainOf(this.ac);
    g.connect(into);
    if (wires) from.connect(g);
    this.follow(key, g.gain, TRIM[key], wires || [[from, g]]);
    return g;
  }

  // A voice of two rounds of one bed, the second a little slower and begun elsewhere: what a listener might come to know
  // in a few seconds of noise going round (a swell, a knock) then never comes round the same.
  twice(key, bed, rate, into) {
    const both = gainOf(this.ac, Math.SQRT1_2), a = this.loop(bed), b = this.loop(bed, `${bed} again`, SLOWER);
    if (rate) { this.follow(rate, a.playbackRate); this.follow(rate, b.playbackRate, SLOWER); }
    return this.voice(key, both, into, [[a, both], [b, both]]);
  }

  // A gate into a place that duck() draws down.
  rest(into) { const g = gainOf(this.ac, 1); g.connect(into); this.ducked.push(g.gain); return g; }

  // A bed played round, by its name; a second of the same bed has an id of its own, and starts elsewhere in it. In a page
  // it is silent until its samples are made.
  loop(name, id = name, rate = 1) {
    const had = this.loops.get(id);
    if (had) return had;
    const ac = this.ac, src = ac.createBufferSource();
    src.loop = true;
    src.playbackRate.value = rate;
    this.loops.set(id, src);
    const fill = (bed) => {
      let buf = this.buffers.get(name);
      if (!buf) {
        buf = ac.createBuffer(bed.channels.length, bed.channels[0].length, bed.fs);
        bed.channels.forEach((x, c) => buf.getChannelData(c).set(x));
        this.buffers.set(name, buf);
      }
      src.buffer = buf;
      src.start(0, id === name ? 0 : 0.381966 * buf.duration);
    };
    if (this.wait) this.bakery.get(name, fill); else fill(this.bakery.now(name));
    return src;
  }

  // The open Ring's: built the first time it is wanted. Its answer to the drive (open: the roofed one has none) goes back to wherever
  // the drive is heard from; its place, beds that the mix sets by what is near the ear, each from its side, straight to an ear outside or
  // through the cabin's wall; and the wheel's own turning, through the structure to a craft that stands on it.
  openAir(open = true) {
    if (open && !this.hallAsked) { this.hallAsked = true; this.openAir(false); this.answer(this.hallRoom, 'hall'); }
    if (this.openBuilt) return;
    this.openBuilt = true;
    const ac = this.ac;
    const place = gainOf(ac, 1), gPlace = gainOf(ac), gInside = gainOf(ac);
    this.place = place;
    for (const key of ['leaves', 'water', 'falls', 'town']) {
      const p = panner(ac, 0);
      this.twice(key, key, '', p);
      this.follow(`${key}Pan`, p.pan);
      p.connect(place);
    }
    // what goes about there: the nearest tram, its motor and its wheels, higher as it comes and lower as it goes; the nearest launch;
    // the crickets at night
    const tramPan = panner(ac, 0), tramIn = gainOf(ac, 1), motor = oscillator(ac, 'sawtooth', 96), motorLP = filter(ac, 'lowpass', 520, 0.8), motorG = gainOf(ac, 0.5), rails = this.loop('tyres', 'rails on the land', 1.5);
    wire(motorLP, motorG, tramIn);
    this.voice('tram', tramIn, tramPan, [[motor, motorLP], [rails, tramIn]]);
    this.follow('tramRate', motor.frequency, 96);
    this.follow('tramRate', rails.playbackRate, 1.5);
    this.follow('tramPan', tramPan.pan);
    tramPan.connect(place);
    const launchPan = panner(ac, 0), launchIn = gainOf(ac, 1), putter = oscillator(ac, 'triangle', 61), puttG = gainOf(ac, 0.9), wash = this.loop('water', 'a launch\'s wash', 1.2);
    puttG.connect(launchIn);
    this.voice('launch', launchIn, launchPan, [[putter, puttG], [wash, launchIn]]);
    this.follow('launchPan', launchPan.pan);
    launchPan.connect(place);
    this.voice('crickets', this.loop('crickets'), place);
    this.voice('wheel', this.loop('wheel'), place);
    const gWheel = gainOf(ac);
    gWheel.connect(this.rest(this.hullOut));
    this.follow('wheel', gWheel.gain, TRIM.wheel, [[this.loop('wheel'), gWheel]]);
    gPlace.connect(this.rest(this.around));
    gInside.connect(this.rest(this.wall));
    this.follow('place', gPlace.gain, 1, [[place, gPlace]]);
    this.follow('placeAboard', gInside.gain, 1, [[place, gInside]]);
    // the band's answer to the drive
    const hallIn = gainOf(ac), conv = ac.createConvolver(), gHallOut = gainOf(ac), gHallAboard = gainOf(ac);
    conv.normalize = false;
    wire(hallIn, conv, gHallOut, this.ext);
    wire(conv, gHallAboard, this.wall);
    this.follow('hall', hallIn.gain, TRIM.out, [[this.jet, hallIn]]);
    this.follow('hallOut', gHallOut.gain);
    this.follow('hallAboard', gHallAboard.gain, 1 / TRIM.out);
    this.hallRoom = conv;
  }

  // The Ring's rooms, built the first time one is wanted. Their air: everything far off in the roofed band, the
  // air handling, the canal, the draught at an open lift door, a car's ride and its motor.
  // What happens near the ear (footsteps, a ball, doors) comes in two ways: dry, thinned by its distance, and
  // into the room's answer, which is not; each room (sound-rooms.js, ROOMS: the band, the open band, the hub's lobby, a
  // car) has its own, made from its size and surfaces, and the mix leads the sound into the one the ear is in.
  ring() {
    if (this.roomsBuilt) return;
    this.roomsBuilt = true;
    const ac = this.ac;
    const near = gainOf(ac, 1), wet = gainOf(ac, 1), out = gainOf(ac, 1), gRing = gainOf(ac);
    this.near = near;
    this.wet = wet;
    this.voice('room', this.loop('town', 'far', 0.62), near);
    this.voice('airy', this.loop('wind', 'airy', 1.15), near);
    const liftLP = filter(ac, 'lowpass', 300, 0.7), o1 = oscillator(ac, 'sawtooth', 52), o2 = oscillator(ac, 'sawtooth', 104.5);
    const gLift = this.voice('lift', liftLP, near, [[o1, liftLP], [o2, liftLP]]);
    wire(gLift, gainOf(ac, 0.3), wet);
    this.follow('liftHz', o1.frequency);
    this.follow('liftHz', o2.frequency, 2.01);
    // the canal: its water, from the side it is on
    const canalPan = panner(ac, 0), gCanal = this.voice('canal', this.loop('water'), canalPan);
    canalPan.connect(near);
    wire(gCanal, gainOf(ac, 0.5), wet);
    this.follow('canalPan', canalPan.pan);
    this.canalPan = canalPan;
    // the draught at an open lift door: wind in gusts
    const gust = gainOf(ac, 0.6), g1 = gainOf(ac, 0.3), g2 = gainOf(ac, 0.15), gusts = this.loop('wind', 'draught', 0.8);
    g1.connect(gust.gain);
    g2.connect(gust.gain);
    const gDraught = this.voice('draught', gust, near, [[gusts, gust], [oscillator(ac, 'sine', 0.37), g1], [oscillator(ac, 'sine', 0.83), g2]]);
    wire(gDraught, gainOf(ac, 0.3), wet);
    // a car moving: the air in its tube and the rails' rumble
    const rushBP = filter(ac, 'bandpass', 400, 0.6), rushIn = gainOf(ac, 1), rails = gainOf(ac, 0.5);
    rushBP.connect(rushIn);
    rails.connect(rushIn);
    const gRush = this.voice('rush', rushIn, near, [[this.loop('wind', 'rush'), rushBP], [this.loop('rumble', 'rails', 1.5), rails]]);
    wire(gRush, gainOf(ac, 0.4), wet);
    this.follow('rushHz', rushBP.frequency);
    // the rooms' answers, each made the first time the ear is in that room (roomFor)
    this.rooms = {};
    for (const [name, key] of [['band', 'verbBand'], ['hub', 'verbHub'], ['car', 'verbCar'], ['open', 'verbOpen']]) {
      const conv = ac.createConvolver(), send = gainOf(ac);
      conv.normalize = false;
      wire(send, conv, out);
      this.follow(key, send.gain, 1, [[wet, send]]);
      this.rooms[name] = conv;
    }
    // the wheel itself, turning, in the roofed ones (in the open band it is among the place's)
    const gTurning = gainOf(ac);
    gTurning.connect(near);
    this.follow('turning', gTurning.gain, TRIM.wheel, [[this.loop('wheel'), gTurning]]);
    near.connect(out);
    wire(out, gRing, this.rest(this.mixBus));
    this.follow('ring', gRing.gain);
  }

  // The room the ear is in, for a scene (1 the band, 2 the hub's lobby, 3 a car), its answer made if it is not yet: a tenth of a
  // second's work or two, done once, in a page between its frames; until it is there the room is dry.
  roomFor(scene, open = false) {
    const name = ['', open ? 'open' : 'band', 'hub', 'car'][Math.round(scene)];
    if (!name) return;
    this.ring();
    if (name === 'open') this.openAir();
    if (!this.asked.has(name)) { this.asked.add(name); this.answer(this.rooms[name], name); }
  }

  // A room's answer into its convolver: on a phone the first half of it, which is all but a decibel of it.
  answer(conv, name) {
    const ac = this.ac, key = this.answerOf(name), put = (made) => {
      const ir = ac.createBuffer(2, made.channels[0].length, made.fs);
      made.channels.forEach((x, c) => ir.getChannelData(c).set(x));
      conv.buffer = ir;
    };
    if (this.wait) this.bakery.get(key, put); else put(this.bakery.now(key));
  }
  // Its name among the bakery's: made once for each length and sample rate.
  answerOf(name) {
    const room = ROOMS[name], fs = this.ac.sampleRate, n = Math.floor(room.seconds * (this.fine || room.seconds < 2 ? 1 : 0.5) * fs);
    return this.bakery.add(`${name}'s answer, ${n} at ${fs}`, { fs, make: () => answerOf(new Float32Array(n), new Float32Array(n), fs, room) });
  }
  // What a craft near the Ring will want before long, asked for now: the open band's answer or none, and the place's beds; and what someone
  // who has landed or docked will walk into.
  soon(open, walk) {
    this.openAir(open);
    this.bakery.want([...Object.keys(PLACE_BEDS), ...(walk ? ['hub', 'car', open ? 'open' : 'band'].map((n) => this.answerOf(n)) : [])]);
  }

  // ---- the others' voices (sound-bus.js says what each part of a bus is for)

  // Everything the mix keeps sounding steps back by depth dB from t, holds and comes back. A second one before the
  // first has come back takes over from it.
  duck({ t = this.ac.currentTime, depth = 12, attack = 0.02, hold = 0.2, release = 0.8 } = {}) {
    const to = Math.pow(10, -fin(depth, 12, 0, 60) / 20), a = fin(attack, 0.02, 0.002, 2), h = fin(hold, 0.2, 0, 10), r = fin(release, 0.8, 0.02, 10);
    for (const p of this.ducked) {
      p.cancelScheduledValues(t);
      p.setTargetAtTime(to, t, a / 3);
      p.setTargetAtTime(1, t + a + h, r / 3);
    }
  }

  // A bus for a joined voice. where: what tells it where the ear is.
  bus(name, where = () => null) {
    const ac = this.ac, gains = [], input = (into) => { const g = gainOf(ac, 1); g.connect(into); gains.push(g.gain); return g; };
    const ear = input(this.ext);
    return {
      name, ac, where, ear, hull: input(this.hullIn), body: input(this.hullOut), cabin: input(this.cabin), skin: input(this.skin),
      now: () => ac.currentTime + 0.005,
      at: (dir) => {
        const g = gainOf(ac, 1), p = placer(ac), d = unitDir(dir, [0, 0, -1]);
        if (p.x) { p.x.value = d[0]; p.y.value = d[1]; p.z.value = d[2]; }
        wire(g, p.node, ear);
        return g;
      },
      level: (v, seconds = 0.05) => { for (const g of gains) g.setTargetAtTime(fin(v, 1, 0, 4), ac.currentTime, fin(seconds, 0.05, 0.005, 5) / 3); },
      duck: (how) => this.duck(how),
      noise: (t, seconds) => this.noise(t, fin(seconds, 0.5, 0.005, 2)),
    };
  }

  // Forget what apply() last sent, so that it sends every target again: after a parameter was moved by hand
  // (the mute), what it remembers is no longer what the parameter is heading for.
  forget() { this.last.fill(NaN); }

  // The mix's targets onto the instrument. Each is followed smoothly, so nothing steps and nothing clicks;
  // a target that has not moved is left alone. A voice led to something is joined to its loops first, and one long led to
  // nothing is let go. `now` is the context's time; atOnce: no following (to measure).
  apply(m, now, atOnce = false) {
    const { keys, params, scales, up, down, last, wires, on, idle } = this;
    for (let i = 0; i < keys.length; i++) {
      const v = m[keys[i]] * scales[i], was = last[i];
      if (wires[i]) {
        if (v !== 0) {
          idle[i] = NaN;
          if (!on[i]) { for (const [a, b] of wires[i]) a.connect(b); on[i] = true; }
        } else if (on[i]) {
          if (Number.isNaN(idle[i])) idle[i] = now;
          else if (now - idle[i] > QUIET * down[i] + 0.1) { for (const [a, b] of wires[i]) a.disconnect(b); on[i] = false; }
        }
      }
      if (!(Math.abs(v - was) <= 1e-5 + 0.002 * Math.abs(was))) {   // also true the first time, when was is NaN
        if (atOnce) params[i].setValueAtTime(v, now);
        else params[i].setTargetAtTime(v, now, v > was ? up[i] : down[i]);
        last[i] = v;
      }
    }
  }

  // ---- moments. t is the context's time at which each starts.

  // A knock on the hull: a few milliseconds of noise, darker the softer the thing that knocks. The hull rings.
  strike(t, strength, hz = 600, seconds = 0.012) {
    const v = this.strikes[this.nextStrike++ % this.strikes.length];
    v.f.frequency.setValueAtTime(hz, t);
    this.noise(t, 6 * seconds).connect(v.f);
    v.g.gain.setTargetAtTime(strength * TRIM.strike, t, 0.0015);
    v.g.gain.setTargetAtTime(0, t + seconds, seconds * 0.6);
  }

  // A wheel over a joint in the runway.
  bump(t, strength) {
    const g = this.bumps[this.nextBump++ % this.bumps.length].gain;
    g.setTargetAtTime(strength * TRIM.joint, t, 0.002);
    g.setTargetAtTime(0, t + 0.012, 0.022);
  }

  // A thump: a low note falling, felt in the seat.
  thump(t, strength, from = 70, to = 36, seconds = 0.4) {
    const v = this.thumps[this.nextThump++ % this.thumps.length], o = this.ac.createOscillator();
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + seconds * 0.6);
    o.start(t);
    o.stop(t + 3.2 * seconds);
    o.connect(v.g);
    v.g.gain.setTargetAtTime(strength * TRIM.thump, t, 0.004);
    v.g.gain.setTargetAtTime(0, t + 0.03, seconds / 3);
  }

  hiss(t, seconds = 4, strength = 1) {   // air finding its level: a hiss that falls as the pressures meet
    const ac = this.ac, bp = filter(ac, 'bandpass', 3200, 0.8), g = gainOf(ac), src = this.long(t, 0.3 + 2.4 * seconds);
    bp.frequency.setValueAtTime(3200, t);
    bp.frequency.exponentialRampToValueAtTime(1300, t + seconds);
    g.gain.setValueAtTime(0, t);
    g.gain.setTargetAtTime(strength * TRIM.hiss, t, 0.12);
    g.gain.setTargetAtTime(0, t + 0.3, seconds / 3);
    wire(src, bp, g, this.cabin);
  }

  ignition(t, k = 0.7) { this.thump(t, 0.5 * k, 110, 40, 0.5); this.strike(t, 0.4 * k, 500); }
  shutdown(t, k = 0.6) { this.thump(t, 0.3 * k, 150, 60, 0.2); this.strike(t + 0.02, 0.5 * k, 900); }

  // Through the speed of sound, aboard: one thump, the shock moving over the wing (the cone itself passes a
  // camera outside: nwave).
  boom(t, n = 1) {
    for (let k = 0; k < n; k++) {
      this.thump(t + 0.13 * k, 0.6, 72, 30, 0.45);
      this.strike(t + 0.13 * k, 0.5, 320);
    }
  }

  gear(t, down) {   // the legs' motor for two seconds and a bit, then the lock
    const ac = this.ac, o = ac.createOscillator(), g = gainOf(ac);
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(down ? 172 : 148, t);
    o.frequency.linearRampToValueAtTime(down ? 150 : 176, t + 2.2);
    g.gain.setValueAtTime(0, t);
    g.gain.setTargetAtTime(TRIM.motor, t, 0.05);
    g.gain.setTargetAtTime(0, t + 2.2, 0.06);
    wire(o, filter(ac, 'lowpass', 520, 0.8), g, this.hullOut);
    wire(g, gainOf(ac, TOUCH), this.hullIn);
    o.start(t);
    o.stop(t + 2.9);
    this.strike(t + 2.32, 0.45, 700);
    this.thump(t + 2.32, 0.3, 90, 55, 0.15);
  }

  touchdown(t, strength = 0.6, screech = 0) {
    this.strike(t, 0.7 * strength, 260);
    this.thump(t, 0.7 * strength, 62, 36, 0.35);
    if (screech > 0.05) {   // the tyres brought up to speed
      const ac = this.ac, bp = filter(ac, 'bandpass', 1250, 7), g = gainOf(ac);
      bp.frequency.setValueAtTime(1250, t);
      bp.frequency.exponentialRampToValueAtTime(780, t + 0.35);
      g.gain.setValueAtTime(0, t);
      g.gain.setTargetAtTime(0.5 * screech * TRIM.screech, t, 0.004);
      g.gain.setTargetAtTime(0, t + 0.05, 0.11);
      wire(this.noise(t, 0.9), bp, g, this.knocks);
      wire(g, gainOf(ac, 0.4), this.hullOut);
    }
  }

  crash(t) {   // a heavy impact; the mix then closes to silence
    this.strike(t, 1, 2500);
    this.strike(t, 1, 400);
    this.thump(t, 1, 58, 22, 1.4);
    this.strike(t + 0.07, 0.6, 1200);
    this.strike(t + 0.17, 0.45, 600);
    this.thump(t + 0.09, 0.6, 90, 30, 0.6);
  }

  // Something touches the craft: soft, a clunk; hard, a bang that rings. speed is the closing speed, m/s.
  contact(t, speed = 0.1) {
    const k = Math.min(1, Math.max(0, speed) / 2);
    this.strike(t, Math.min(1, 0.22 + 0.9 * k), 380 + 2600 * k);
    this.thump(t, Math.min(1, 0.2 + 0.9 * k), 85 - 15 * k, 50 - 20 * k, 0.25 + 0.3 * k);
  }

  latch(t, n = 4) {   // the port's latches, one after another
    for (let k = 0; k < n; k++) {
      const at = t + 0.27 * k + (k % 2 ? 0.04 : 0);
      this.strike(at, 0.2, 2400, 0.006);
      this.thump(at, 0.1, 150, 95, 0.08);
    }
  }

  capture(t) { this.contact(t, 0.1); this.latch(t + 0.6, 4); this.hiss(t + 1.9, 4.5); }
  release(t) { this.latch(t, 2); this.hiss(t + 0.6, 0.5, 0.7); this.thump(t + 0.7, 0.2, 80, 50, 0.2); }

  // ---- one-shots: nodes made for a moment and let go when it has sounded

  // A piece of the moments' noise, from t for `seconds`.
  noise(t, seconds) {
    const s = this.ac.createBufferSource();
    s.buffer = this.noiseBuf;
    this.shots = (this.shots + 0.618034) % 1;
    s.start(t, this.shots * Math.max(0, this.noiseBuf.duration - seconds - 0.05), seconds + 0.02);
    return s;
  }

  // The same for as long as it takes, round and round: longer than the piece it is cut from.
  long(t, seconds) {
    const s = this.ac.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    s.start(t);
    s.stop(t + seconds);
    return s;
  }

  // A note from t for `seconds`, falling (or rising) to `to` if given.
  note(t, hz, seconds, to = 0) {
    const o = this.ac.createOscillator();
    o.frequency.setValueAtTime(hz, t);
    if (to > 0) o.frequency.exponentialRampToValueAtTime(to, t + seconds);
    o.start(t);
    o.stop(t + seconds + 0.02);
    return o;
  }

  // Parts of a moment (STEPS shows their form) from t into dest, each scaled by k.
  parts(t, list, dest, k = 1, vary = 0) {
    const ac = this.ac;
    for (const p of list) {
      const at = t + (p.at || 0), attack = p.attack || 0.001, len = 3 * attack + 7 * p.decay, r = vary ? 1 + vary * (2 * this.random() - 1) : 1;
      const g = gainOf(ac);
      g.gain.setValueAtTime(0, at);
      g.gain.setTargetAtTime(k * p.peak * (vary ? 0.85 + 0.3 * this.random() : 1), at, attack);
      g.gain.setTargetAtTime(0, at + 3 * attack, p.decay);
      if (p.noise) wire(this.noise(at, len), filter(ac, p.noise, p.hz * r, p.q), g, dest);
      else wire(this.note(at, p.tone * r, len, p.to ? p.to * r : 0), g, dest);
    }
  }

  // ---- the flight deck's moments, all through the structure

  // The gear meets the deck's plating: the legs' struts take the sink (a heavy thump and the oil's hiss in
  // them), the plating rings under the wheels, the hull rings. No tyre's squeal: that is the air's.
  pad(t, strength = 0.5, sink = 0.3) {
    const k = Math.min(1.2, Math.max(0.05, strength));
    this.strike(t, 0.55 * k, 340);
    this.thump(t, 0.75 * k, 55, 28, 0.5 + 0.2 * k);
    this.parts(t, PLATE.map(([hz, peak, decay]) => ({ tone: hz, peak, decay })), this.hullOut, 0.5 * k * TRIM.pad);
    this.parts(t + 0.02, [{ noise: 'bandpass', hz: 1800, q: 1.2, peak: 0.25, attack: 0.01, decay: 0.08 + 0.1 * Math.min(1, sink) }], this.hullOut, k * TRIM.pad);
    for (const [at, s] of [[0.035, 0.6], [0.06, 0.45]]) this.strike(t + at, s * k * 0.5, 300);   // the other legs
  }

  // The legs come off the deck: each strut tops out with a clunk.
  liftoff(t) {
    for (const at of [0, 0.045, 0.08]) { this.strike(t + at, 0.22, 900, 0.006); this.thump(t + at, 0.14, 120, 80, 0.15); }
  }

  // The swivel comes to rest at the end of a turn: its actuators lock.
  swivelStop(t, k = 0.5) { this.strike(t, 0.18 * k + 0.05, 420, 0.008); this.thump(t, 0.12 * k + 0.04, 95, 60, 0.18); }

  // A roll post's valve opens: a puff of the drive's flow and the valve's knock, from its wing.
  puff(t, strength = 0.5, side = 0) {
    const ac = this.ac, k = Math.min(1, Math.max(0.1, strength)), p = panner(ac, 0.6 * Math.max(-1, Math.min(1, side)));
    p.connect(this.hullOut);
    this.parts(t, [{ noise: 'bandpass', hz: 950, q: 0.8, peak: 0.6, attack: 0.006, decay: 0.07 }, { tone: 85, peak: 0.25, decay: 0.03 }], p, k * TRIM.puff, 0.1);
    this.strike(t, 0.06 * k, 500, 0.008);
  }

  // The cone passing a camera outside: the N-wave, a sharp rise, a fall through nothing to as far below, a sharp
  // return (the bow's shock and the tail's), `seconds` apart, and the air's rumble after it. To the camera's
  // ear as it stands: the cone is at the ear when it is heard, so there is no wait.
  nwave(t, strength = 1, seconds = 0.12) {
    const ac = this.ac, fs = ac.sampleRate, T = Math.max(0.02, seconds), n = Math.floor((T + 0.8) * fs), buf = ac.createBuffer(1, n, fs), y = buf.getChannelData(0);
    const noise = this.noiseBuf.getChannelData(0), rise = Math.exp(-1 / (0.0004 * fs));
    let lp = 0, rumble = 0;
    for (let i = 0; i < n; i++) {
      const s = i / fs, wave = s < T ? 1 - (2 * s) / T : 0;
      lp = wave + rise * (lp - wave);
      rumble = 0.985 * rumble + 0.015 * noise[i % noise.length];
      y[i] = lp + (s > T ? 3 * rumble * Math.exp(-(s - T) / 0.25) : 0);
    }
    const src = ac.createBufferSource(), g = gainOf(ac, Math.min(1.2, Math.max(0, strength)) * TRIM.boom);
    src.buffer = buf;
    wire(src, filter(ac, 'highpass', 18, 0.7), g, this.ext);
    src.start(t);
  }

  // Metal cooling: something hot draws in, sticks, and lets go with a tick. In the structure, and to an ear outside through the
  // air; or, for a walker by the craft, from where it stands (d m off, dir).
  tick(t, strength = 0.5, d = 0, dir = null) {
    const k = Math.min(1, Math.max(0.05, strength)), hz = 1500 + 2900 * this.random(), list = [{ tone: hz, peak: 0.5, attack: 0.0004, decay: 0.012 + 0.02 * this.random() }, { tone: 0.43 * hz, peak: 0.35, attack: 0.0005, decay: 0.02 },
      { noise: 'bandpass', hz: 1.7 * hz, q: 1.5, peak: 0.5, attack: 0.0003, decay: 0.0025 }];
    if (d > 0) { this.parts(t, list, this.placed(d, dir || [0, 0, -1]), k * TRIM.tick * 1.6); return; }
    this.parts(t, list, this.hullOut, k * TRIM.tick * 0.4);
    this.parts(t, list, this.knocks, k * TRIM.tick);
  }

  // The airframe taking a load: a joint sticks and slips, a run of small knocks close enough to be a groan, its pitch their pace,
  // sounding through the frames about it.
  creak(t, strength = 0.5) {
    const ac = this.ac, k = fin(strength, 0.5, 0.1), len = 0.16 + 0.3 * this.random(), pace = 26 + 34 * this.random(), o = ac.createOscillator(), g = gainOf(ac), body = 300 + 420 * this.random();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(pace, t);
    o.frequency.exponentialRampToValueAtTime(pace * (this.random() < 0.5 ? 1.7 : 0.62), t + len);
    g.gain.setValueAtTime(0, t);
    g.gain.setTargetAtTime(k * TRIM.creak, t, 0.02);
    g.gain.setTargetAtTime(0, t + 0.7 * len, 0.12 * len);
    for (const [ratio, a, q] of [[1, 1, 11], [1.63, 0.6, 13], [2.9, 0.3, 15]]) wire(o, filter(ac, 'bandpass', body * ratio, q), gainOf(ac, a), g);
    g.connect(this.hullOut);
    wire(g, gainOf(ac, TOUCH), this.hullIn);
    o.start(t);
    o.stop(t + len + 0.25);
  }

  // A bell a long way off in the open Ring, d m from the ear and to one side: struck at t, heard when the sound has come. It comes
  // straight, and by the top of the air, up and down again more times the later: each way longer, each weaker, upside down
  // every other time. That is what makes a far bell swim. Its high notes stay behind. How loud: by the band's own law (inBand), and what is
  // far nearer the level of what is near than it is, as with all the place's sounds (sound-mix.js, FAR).
  bell(t, ratio = 1, d = 1000, pan = 0, strength = 1) {
    this.openAir(false);
    const ac = this.ac, make = (bed) => {
      let buf = this.buffers.get('bell');
      if (!buf) { buf = ac.createBuffer(1, bed.channels[0].length, bed.fs); buf.getChannelData(0).set(bed.channels[0]); this.buffers.set('bell', buf); }
      const far = filter(ac, 'lowpass', Math.min(9000, 9000 * Math.pow(300 / Math.max(300, d), 0.85)), 0.6), side = panner(ac, Math.max(-0.9, Math.min(0.9, pan)));
      wire(far, side, this.place);
      const at = Math.max(t, ac.currentTime + 0.01), near = Math.max(BELL_M, d), ways = [0, 1, 2, 3, 4].map((n) => Math.hypot(near, 2 * n * TOP_M)), by = ways.map((w, n) => GIVES_BACK.sky ** n * (near / w));
      const loud = (strength * TRIM.bell * Math.pow(inBand(near, BELL_M), FAR)) / Math.sqrt(by.reduce((a, v) => a + v * v, 0));   // all its ways together
      for (const [n, way] of ways.entries()) {
        const s = ac.createBufferSource(), g = gainOf(ac, loud * by[n]);
        s.buffer = buf;
        s.playbackRate.value = ratio;
        wire(s, g, far);
        s.start(at + way / C_OPEN);
      }
    };
    if (this.wait) this.bakery.get('bell', make); else make(this.bakery.now('bell'));
  }

  // A bird singing, d m off and to one side: whose (0..1) says which of five kinds it is, and its song, the same each time it sings.
  sing(t, whose = 0.5, d = 20, pan = 0) {
    this.openAir(false);
    const ac = this.ac, r = rng(1 + Math.floor(whose * 2 ** 30)), o = ac.createOscillator(), g = gainOf(ac), p = panner(ac, fin(pan, 0, -1, 1)), k = TRIM.song * Math.pow(6 / Math.max(6, d), 0.7), kind = Math.floor(5 * r());
    let at = t;
    // a note from hz to `to`, `long` s, as loud as a; and then a rest
    const note = (hz, to, long, a, rest) => {
      o.frequency.setValueAtTime(hz, at);
      o.frequency.linearRampToValueAtTime(to, at + long);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(a * k, at + 0.18 * long);
      g.gain.setValueAtTime(a * k, at + 0.7 * long);
      g.gain.linearRampToValueAtTime(0, at + long);
      at += long + rest;
    };
    const base = 2100 + 1700 * r();
    if (kind === 0) for (let n = 2 + Math.floor(3 * r()); n > 0; n--) { const hz = base * (0.85 + 0.4 * r()); note(hz, hz * (0.9 + 0.16 * r()), 0.14 + 0.18 * r(), 0.9, 0.06 + 0.09 * r()); }        // a whistler
    else if (kind === 1) { const hz = 1.6 * base, every = 0.045 + 0.035 * r(), n = 9 + Math.floor(9 * r()), fall = 0.9 + 0.14 * r(); for (let j = 0; j < n; j++) note(hz * fall ** (j / n), 0.93 * hz * fall ** (j / n), 0.7 * every, 0.5 + 0.4 * (j / n), 0.3 * every); }   // a trill
    else if (kind === 2) { let hz = 1.3 * base; for (let n = 7 + Math.floor(7 * r()); n > 0; n--) { hz = Math.min(5600, Math.max(2300, hz * (0.8 + 0.42 * r()))); note(hz, hz * (0.86 + 0.3 * r()), 0.045 + 0.05 * r(), 0.75, 0.018 + 0.02 * r()); } }   // a warbler
    else if (kind === 3) { const lo = 1.35 * base, hi = lo * (1.12 + 0.12 * r()); for (let j = 0, n = 5 + Math.floor(4 * r()); j < n; j++) note(j % 2 ? lo : hi, (j % 2 ? lo : hi) * 0.94, 0.085, 0.7, 0.14); }   // two notes, turn about
    else { const three = [0, 1, 2].map(() => base * (0.9 + 0.55 * r())); for (let j = 0, n = 2 + Math.floor(2 * r()); j < n; j++) { for (const hz of three) note(hz, hz * 1.03, 0.1 + 0.06 * r(), 0.85, 0.035); at += 0.16; } }   // one that says it again
    wire(o, g, p, this.place);
    o.start(t);
    o.stop(at + 0.05);
  }

  // A flock over the water: two or three of them calling, each a cry that falls.
  cry(t, whose = 0.5, d = 60, pan = 0) {
    this.openAir(false);
    const ac = this.ac, r = rng(7 + Math.floor(whose * 2 ** 30)), k = TRIM.cry * Math.pow(12 / Math.max(12, d), 0.6), p = panner(ac, fin(pan, 0, -1, 1));
    p.connect(this.place);
    for (let n = 2 + Math.floor(3 * this.random()), at = t; n > 0; n--, at += 0.3 + 0.25 * this.random()) {
      const o = ac.createOscillator(), g = gainOf(ac), hz = (1050 + 350 * r()) * (0.95 + 0.1 * this.random()), long = 0.2 + 0.14 * this.random();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(0.8 * hz, at);
      o.frequency.linearRampToValueAtTime(1.25 * hz, at + 0.22 * long);
      o.frequency.exponentialRampToValueAtTime(0.72 * hz, at + long);
      g.gain.setValueAtTime(0, at);
      g.gain.setTargetAtTime(k, at, 0.012);
      g.gain.setTargetAtTime(0, at + 0.6 * long, 0.18 * long);
      wire(o, filter(ac, 'bandpass', 2.1 * hz, 1.6), g, p);
      o.start(at);
      o.stop(at + 2 * long);
    }
  }

  // A sheep: its throat's buzz, shaken eight or ten times a second, through an open mouth. Lower and longer the bigger it is.
  bleat(t, whose = 0.5, d = 20, pan = 0) {
    this.openAir(false);
    const ac = this.ac, r = rng(3 + Math.floor(whose * 2 ** 30)), hz = 135 + 190 * r() * r(), long = 0.5 + 0.45 * r(), o = ac.createOscillator(), shake = ac.createOscillator(), depth = gainOf(ac, 0.38), tremor = gainOf(ac, 0.62), g = gainOf(ac), p = panner(ac, fin(pan, 0, -1, 1));
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(0.93 * hz, t);
    o.frequency.linearRampToValueAtTime(1.06 * hz, t + 0.25 * long);
    o.frequency.linearRampToValueAtTime(0.86 * hz, t + long);
    shake.frequency.value = 7.5 + 3 * r();
    wire(shake, depth, tremor.gain);
    g.gain.setValueAtTime(0, t);
    g.gain.setTargetAtTime(TRIM.bleat * Math.pow(8 / Math.max(8, d), 0.7), t, 0.035);
    g.gain.setTargetAtTime(0, t + 0.72 * long, 0.11 * long);
    for (const [f, a, q] of [[640, 1, 5], [1560, 0.7, 7], [2500, 0.35, 8]]) wire(o, filter(ac, 'bandpass', f * (0.94 + 0.12 * r()), q), gainOf(ac, a), tremor);
    wire(tremor, g, p, this.place);
    for (const x of [o, shake]) { x.start(t); x.stop(t + 1.6 * long); }
  }

  // The craft speaking to its pilot (sound-alerts.js, SAYINGS): over everything, at the volume.
  speak(t, what, strength = 1) {
    const ac = this.ac;
    for (const y of SAYINGS[what] || []) {
      const at = t + y.at, end = at + y.for, o = ac.createOscillator(), g = gainOf(ac), shake = ac.createOscillator(), shakeG = gainOf(ac, 0.012 * y.from);
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(y.from, at);
      o.frequency.linearRampToValueAtTime(y.to, end);
      shake.frequency.value = 5.4;
      wire(shake, shakeG, o.frequency);
      g.gain.setValueAtTime(0, at);
      g.gain.setTargetAtTime(strength * TRIM.speak, at, 0.014);
      g.gain.setTargetAtTime(0, end - 0.03, 0.028);
      [[0, 1, 6], [1, 0.62, 8]].forEach(([k, a, q]) => {
        const f = filter(ac, 'bandpass', y.mouth[0][k], q);
        f.frequency.setValueAtTime(y.mouth[0][k], at);
        f.frequency.linearRampToValueAtTime(y.mouth[1][k], end);
        wire(o, f, gainOf(ac, a), g);
      });
      wire(o, filter(ac, 'lowpass', 500, 0.7), gainOf(ac, 0.18), g);
      if (y.rough) {   // a growl: the voice let through in beats
        const beat = ac.createOscillator(), depth = gainOf(ac, 0.45), gate = gainOf(ac, 0.55);
        beat.frequency.value = y.rough;
        wire(beat, depth, gate.gain);
        wire(g, gate, this.ui);
        beat.start(at); beat.stop(end + 0.3);
      } else g.connect(this.ui);
      for (const x of [o, shake]) { x.start(at); x.stop(end + 0.3); }
    }
  }

  // The port's latches home, the craft hard against the hub: one heavy knock, and the whole of it one structure.
  seated(t) { this.strike(t, 0.7, 420); this.thump(t, 0.75, 64, 34, 0.7); this.strike(t + 0.06, 0.35, 240); }

  // The tour's tone as a caption changes: two soft notes a fifth apart, heard over anything else at the volume.
  chime(t) {
    this.parts(t, [{ tone: 880, peak: 1, attack: 0.012, decay: 0.45 }, { tone: 1318.5, peak: 0.6, attack: 0.02, decay: 0.38 }, { tone: 1760, peak: 0.15, attack: 0.01, decay: 0.2 }],
      this.ui, TRIM.chime);
  }

  // ---- the Ring's moments

  // Where a moment near the walker is heard from: late by its distance over the speed of sound, thinned as
  // 1 / d from its level at a metre, through a head from dir (the ear's axes: x right, y up, z back), and
  // into its room's answer, which does not thin. Returns the node to play the moment into.
  placed(d, dir) {
    this.ring();
    const ac = this.ac, input = gainOf(ac, 1), late = ac.createDelay(1.5), p = placer(ac), thin = gainOf(ac, 1 / Math.max(0.5, d));
    late.delayTime.value = Math.min(1.4, Math.max(0, d) / C_RING);
    if (p.x) { p.x.value = dir[0]; p.y.value = dir[1]; p.z.value = dir[2]; }
    wire(input, late, p.node, thin, this.near);
    input.connect(this.wet);
    return input;
  }

  // A footfall inside the Ring, on a surface (STEPS: grass, paving, tarmac, gravel, deck, grip, car), the
  // foot to one side or the other, as hard as weight (1 a walk at one g). The feet are 1.6 m from the ear.
  step(t, surface = 'grass', side = 0, weight = 1) {
    this.ring();
    const ac = this.ac, list = STEPS[surface] || STEPS.grass, p = panner(ac, 0.22 * Math.max(-1, Math.min(1, side))), dry = gainOf(ac, 1 / STEP_EAR_M);
    wire(p, dry, this.near);
    p.connect(this.wet);
    this.parts(t, list, p, Math.min(1.6, Math.max(0, weight)) * TRIM.step, 0.08);
  }

  // One's own breath, drawn in or let go: a throat's noise shaped by the mouth, open and high going in, lower coming out. It is heard in
  // the head, so in any air or in none.
  breathe(t, draw, strength = 0.5, seconds = 1) {
    this.ring();
    const ac = this.ac, k = fin(strength, 0.5), n = fin(seconds, 1, 0.2, 4), g = gainOf(ac), src = this.long(t, 1.4 * n);
    g.gain.setValueAtTime(0, t);
    g.gain.setTargetAtTime(k * TRIM.breath, t, 0.24 * n);
    g.gain.setTargetAtTime(0, t + 0.62 * n, 0.15 * n);
    for (const [hz, q, a] of draw ? [[1650, 1.4, 1], [3300, 2.2, 0.55]] : [[820, 1.3, 1], [1900, 2, 0.4]]) {
      const f = filter(ac, 'bandpass', hz, q);
      f.frequency.setValueAtTime(0.85 * hz, t);
      f.frequency.linearRampToValueAtTime(1.12 * hz, t + n);
      wire(src, f, gainOf(ac, a), g);
    }
    g.connect(this.near);
  }

  // And one's own heart: two soft thuds, the second a little higher and sooner than half a beat after.
  heart(t, strength = 0.5) {
    this.ring();
    const k = fin(strength, 0.5) * TRIM.heart;
    this.parts(t, [{ tone: 46, to: 38, peak: 1, attack: 0.012, decay: 0.05 }], this.near, k);
    this.parts(t + 0.27, [{ tone: 58, to: 47, peak: 0.7, attack: 0.01, decay: 0.036 }], this.near, k);
  }

  // A jump's landing, or any drop onto the feet: both feet, and the body's weight coming onto them.
  land(t, surface = 'grass', strength = 1) {
    const k = Math.min(1.6, Math.max(0.1, strength));
    this.step(t, surface, -1, k);
    this.step(t + 0.018, surface, 1, 0.8 * k);
    this.ring();
    this.parts(t, [{ tone: 68, peak: 0.5, decay: 0.06 }], this.near, k * TRIM.step / STEP_EAR_M);
  }

  // The ball comes down: a rubber ball's knock and its shell's note, d metres off from dir, on a surface.
  ball(t, strength, d, dir, surface = 'grass') {
    const k = Math.min(1, Math.max(0.03, strength)) * TRIM.ball, soft = surface === 'grass' ? 0.35 : 1, into = this.placed(d, dir);
    this.parts(t, [{ noise: 'bandpass', hz: 2600, q: 0.7, peak: 0.6 * soft, attack: 0.0003, decay: 0.004 }, { tone: 340, to: 310, peak: 0.5, decay: 0.035 },
      { tone: 120, peak: 0.25, decay: 0.02 }], into, k, 0.05);
  }

  // A lift's doors: a second of sliding on their rollers, and the stop; opening, or shutting with the two
  // leaves meeting. d, dir: where they are from the ear.
  door(t, open = true, d = 3, dir = [0, 0, -1]) {
    this.ring();
    const into = d > 0 ? this.placed(d, dir) : this.near, ac = this.ac, g = gainOf(ac), bp = filter(ac, 'bandpass', open ? 380 : 620, 2);
    bp.frequency.setValueAtTime(open ? 380 : 620, t);
    bp.frequency.linearRampToValueAtTime(open ? 620 : 380, t + 0.9);
    g.gain.setValueAtTime(0, t);
    g.gain.setTargetAtTime(0.5 * TRIM.door, t, 0.06);
    g.gain.setTargetAtTime(0, t + 0.9, 0.04);
    wire(this.noise(t, 1.2), bp, g, into);
    wire(this.noise(t, 1.2), filter(ac, 'lowpass', 160, 0.8), gainOf(ac, 0.6), g);
    this.parts(t + 0.93, [{ tone: 95, peak: 0.5, decay: 0.04 }, { noise: 'bandpass', hz: 900, q: 1, peak: 0.4, attack: 0.0008, decay: 0.012 }], into, (open ? 0.6 : 1) * TRIM.clunk);
  }

  // A car's brakes set or let go: a heavy clunk through its frame, loud aboard and faint at its station.
  brake(t, aboardCar = true, d = 0, dir = [0, -1, 0]) {
    const into = aboardCar ? (this.ring(), this.near) : this.placed(d, dir), k = (aboardCar ? 1 : 0.6) * TRIM.clunk;
    this.parts(t, [{ tone: 58, peak: 0.8, decay: 0.08 }, { noise: 'bandpass', hz: 850, q: 1.2, peak: 0.5, attack: 0.0008, decay: 0.015 },
      { tone: 230, peak: 0.2, decay: 0.05 }], into, k);
  }

  // The hatch between the hub and the craft: its latches, the seal's breath, its weight swinging and shut.
  hatch(t, open = true) {
    this.ring();
    const into = this.placed(2.5, [0.3, 0.1, -0.95]), k = TRIM.clunk;
    this.parts(t, [{ noise: 'bandpass', hz: 1200, q: 1.2, peak: 0.5, attack: 0.0008, decay: 0.012 }, { tone: 140, peak: 0.3, decay: 0.03 }], into, k);
    this.parts(t + 0.11, [{ noise: 'bandpass', hz: 700, q: 1.2, peak: 0.45, attack: 0.0008, decay: 0.014 }], into, k);
    this.parts(t + 0.2, [{ noise: 'bandpass', hz: 2600, q: 0.9, peak: 0.12, attack: 0.04, decay: 0.25 }, { noise: 'lowpass', hz: 220, q: 0.7, peak: 0.3, attack: 0.15, decay: 0.3 }], into, k);
    this.parts(t + (open ? 1.1 : 0.95), [{ tone: 62, peak: 0.9, decay: 0.09 }, { noise: 'bandpass', hz: 500, q: 1, peak: 0.4, attack: 0.001, decay: 0.03 }], into, k);
  }

  // A bubble in the canal: a note at Minnaert's frequency for its size (3.26 m/s over the radius, in water at
  // a bar), rising as it nears the surface, ringing for a few of its cycles. From the canal's side.
  bubble(t, radius, k = 1) {
    this.ring();
    const hz = 3.26 / Math.max(0.0015, radius), ac = this.ac, g = gainOf(ac);
    g.gain.setValueAtTime(0, t);
    g.gain.setTargetAtTime(k * BUBBLE, t, 0.0008);
    g.gain.setTargetAtTime(0, t + 0.003, Math.min(0.04, 18 / hz));
    wire(this.note(t, hz, 0.12, hz * 1.35), g, this.canalPan);
  }
}

// What ctx.sound.cue() can play, and what each takes. Another part of the page calls these at its own
// moments; the flight's own moments (the drive lighting, the gear, a touchdown, the speed of sound, a capture
// when core.dock.docked goes to 1, a crash), the deck's (the gear on the plating, the swivel, the roll posts)
// and the walk's (footsteps, a landing, the ball, the lifts, the hatch) are found from the readouts and need
// no call. What a cue is given is taken as a number in its range, or its default: a part of the page that
// passes NaN gets the default, not a fault in the browser's audio.
export const CUES = {
  strike: (e, t, p) => e.strike(t, fin(p.strength, 0.5), fin(p.hz, 600, 40, 12000)),
  thump: (e, t, p) => e.thump(t, fin(p.strength, 0.5), fin(p.from, 70, 20, 400), fin(p.to, 36, 15, 400), fin(p.seconds, 0.4, 0.05, 3)),
  contact: (e, t, p) => e.contact(t, fin(p.speed, 0.1, 0, 10)),
  latch: (e, t, p) => e.latch(t, Math.round(fin(p.n, 4, 1, 8))),
  capture: (e, t) => e.capture(t),
  release: (e, t) => e.release(t),
  hiss: (e, t, p) => e.hiss(t, fin(p.seconds, 4, 0.1, 20), fin(p.strength, 1)),
  boom: (e, t, p) => e.boom(t, Math.round(fin(p.n, 2, 1, 3))),
  nwave: (e, t, p) => e.nwave(t, fin(p.strength, 1), fin(p.seconds, 0.12, 0.02, 0.4)),
  ignition: (e, t, p) => e.ignition(t, fin(p.strength, 0.7)),
  shutdown: (e, t, p) => e.shutdown(t, fin(p.strength, 0.6)),
  gear: (e, t, p) => e.gear(t, p.down ?? true),
  touchdown: (e, t, p) => e.touchdown(t, fin(p.strength, 0.6), fin(p.screech, 0.5)),
  pad: (e, t, p) => e.pad(t, fin(p.strength, 0.5), fin(p.sink, 0.3, 0, 5)),
  liftoff: (e, t) => e.liftoff(t),
  swivel: (e, t, p) => e.swivelStop(t, fin(p.strength, 0.5)),
  puff: (e, t, p) => e.puff(t, fin(p.strength, 0.5), fin(p.side, 0, -1, 1)),
  crash: (e, t) => e.crash(t),
  step: (e, t, p) => e.step(t, p.surface ?? 'grass', fin(p.side, 0, -1, 1), fin(p.weight, 1, 0, 1.6)),
  land: (e, t, p) => e.land(t, p.surface ?? 'grass', fin(p.strength, 1, 0, 1.6)),
  ball: (e, t, p) => e.ball(t, fin(p.strength, 0.5), fin(p.distance, 2, 0.3, 300), unitDir(p.dir, [0, -0.6, -0.8]), p.surface ?? 'paving'),
  door: (e, t, p) => e.door(t, p.open ?? true, fin(p.distance, 3, 0.3, 300), unitDir(p.dir, [0, 0, -1])),
  brake: (e, t, p) => e.brake(t, p.aboard ?? true, fin(p.distance, 0, 0, 300), unitDir(p.dir, [0, -1, 0])),
  hatch: (e, t, p) => e.hatch(t, p.open ?? true),
  breathe: (e, t, p) => e.breathe(t, p.draw ?? true, fin(p.strength, 0.5), fin(p.seconds, 1, 0.2, 4)),
  heart: (e, t, p) => e.heart(t, fin(p.strength, 0.5)),
  bubble: (e, t, p) => e.bubble(t, fin(p.radius, 0.005, 0.0015, 0.02), fin(p.strength, 1)),
  tick: (e, t, p) => e.tick(t, fin(p.strength, 0.5), fin(p.distance, 0, 0, 300), unitDir(p.dir, [0, 0, -1])),
  creak: (e, t, p) => e.creak(t, fin(p.strength, 0.5)),
  bell: (e, t, p) => e.bell(t, fin(p.ratio, 1, 0.25, 4), fin(p.distance, 1000, 9, 20000), fin(p.pan, 0, -1, 1), fin(p.strength, 1)),
  seated: (e, t) => e.seated(t),
  sing: (e, t, p) => e.sing(t, fin(p.whose, 0.5), fin(p.distance, 20, 1, 500), fin(p.pan, 0, -1, 1)),
  cry: (e, t, p) => e.cry(t, fin(p.whose, 0.5), fin(p.distance, 60, 1, 2000), fin(p.pan, 0, -1, 1)),
  bleat: (e, t, p) => e.bleat(t, fin(p.whose, 0.5), fin(p.distance, 20, 1, 1000), fin(p.pan, 0, -1, 1)),
  speak: (e, t, p) => e.speak(t, Object.hasOwn(SAYINGS, p.what) ? p.what : 'prop', fin(p.strength, 1)),
  chime: (e, t) => e.chime(t),
};
