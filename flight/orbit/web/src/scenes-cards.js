// scenes-cards.js — the start points as the page tells them (orbit_scene.h): each one's name, its two sentences, what to
// press first, and how the page is set for it (the view, the way the eye looks). No browser here: scenes.js shows them,
// scenes-art.js draws their pictures, and scenes.test.mjs holds the scenes to the header and every key named here to the
// core, which must take it. MIT.

import { AUTO } from './core.js';

// orbit_scene.h's, held equal to it by a test
export const SCENE = { runway: 0, aerobatics: 1, final: 2, edge: 3, orbit: 4, port: 5, approach: 6, hover: 7, deck: 8, entry: 9, glide: 10, range: 11, gulf: 12 };

// What to press first. key: as a keyboard has it; touch: the same on a screen, null where a screen has no such thing; does:
// what it does (doesTouch where a screen's words differ). For a test to press it: cmd, the page's command where it is one, and auto, who then flies; or hands, what
// the hands ask. The first is the one to press.
// homeward: a flight home is under way, so that the crew handed the craft lands it. built: false would say that the core has
// no such scene yet.
//
// The cards are in the order of the journey: out, at the Ring, and home; and then the two places that are on no way to anywhere.
export const CARDS = [
  {
    scene: SCENE.runway, name: 'Runway 17C', where: 'Dallas/Fort Worth', part: 'out',
    text: 'Sixty tonnes, twelve and a half minutes from orbit. The crew lets the brakes go at twenty seconds and flies it all the way, unless you take it.',
    press: [
      { key: 'Space', touch: 'CREW', does: 'take the controls', cmd: 'crew', auto: AUTO.off },
      { key: 'O', touch: 'TO ORBIT', does: 'skip ahead to orbit', cmd: 'orbit', auto: AUTO.crew },
      { key: 'F4', touch: 'SHOW', does: 'a display, flown over the field', cmd: 'show', auto: AUTO.show },
    ],
    view: 'chase', look: { az: 0, el: 0.2, dist: 70 },
    say: 'On 17C',
  },
  {
    scene: SCENE.aerobatics, name: 'Over Dallas', where: '3 km up, 200 m/s', part: 'out',
    text: 'Half a tank and clear air, and nothing the craft will not do: pull until it has gone right round, roll it, stall it. The guard sees to the ground.',
    press: [
      { key: 'S D', touch: 'the stick', does: 'held: S a loop, D rolls', doesTouch: 'pitch and roll; THR for power', hands: { pitch: 1, roll: 0.5 } },
      { key: '`', touch: 'TV', does: 'turned on its own thrust', cmd: 'tv' },
      { key: 'R', touch: 'RETURN', does: 'the crew lands it', cmd: 'return', auto: AUTO.return },
    ],
    view: 'chase', look: { az: 0, el: 0.16, dist: 62 }, homeward: true,
    say: 'Over Dallas, 3 km up. Your controls',
  },
  {
    scene: SCENE.edge, name: 'The edge of space', where: '100 km up, climbing', part: 'out',
    text: 'The sky has gone black, the drive is at full power, and most of the speed is still to come. Seven and a half minutes to orbit.',
    press: [
      { key: 'Space', touch: 'CREW', does: 'take it; fly the magenta ring', cmd: 'crew', auto: AUTO.off },
      { key: '.', touch: 'TIME +', does: 'time faster', cmd: 'faster' },
    ],
    view: 'chase', look: { az: 0.5, el: 0.12, dist: 78 },
    say: 'The edge of space, the crew flying',
  },
  {
    scene: SCENE.orbit, name: 'In orbit', where: 'the Ring 25 km ahead', part: 'ring',
    text: 'The engine off, and ahead a wheel ten kilometres across that turns once in two minutes and twenty-two seconds. Dock at its hub, or land on its deck.',
    press: [
      { key: 'P', touch: 'DOCK', does: 'the crew docks', cmd: 'dock', auto: AUTO.dock },
      { key: 'C', touch: 'LAND DECK', does: 'the crew lands on the deck', cmd: 'deck', auto: AUTO.deck },
      { key: '.', touch: 'TIME +', does: 'time faster, on the way', cmd: 'faster' },
    ],
    view: 'chase', look: { az: -0.2, el: 0.1, dist: 64 },   // the crew's shot there (crew-shots.js, AHEAD)
    say: 'In orbit, the Ring 25 km ahead',
  },
  {
    scene: SCENE.port, name: 'At the hub', where: '300 m off the port', part: 'ring',
    text: 'Lined up on the port and turning with it, the last three hundred metres to go. Go in at a walk, and touch at a tenth of a metre a second.',
    press: [
      { key: 'I K', touch: null, does: 'close in, back off', hands: { tx: 1 } },
      { key: 'P', touch: 'DOCK', does: 'the crew docks', cmd: 'dock', auto: AUTO.dock },
    ],
    view: 'cockpit', look: { az: 0, el: 0.2, dist: 70 },
    say: 'Off the hub\'s port, held on it. Your thrusters',
  },
  {
    scene: SCENE.approach, name: 'Into the Ring', where: 'the glide path along the band', part: 'ring',
    text: 'Two hundred metres over a town that curves up ahead, and the air thickens all the way down. The wings take the craft; at the end the drive does.',
    press: [
      { key: 'Space', touch: 'CREW', does: 'take it, and fly the gates', cmd: 'crew', auto: AUTO.off },
      { key: 'Shift-C', touch: 'AUTOLAND', does: 'another pad; or go round', cmd: 'autoland' },
    ],
    view: 'chase', look: { az: 0, el: 0.2, dist: 70 },
    say: 'The autoland has it: a minute to the pad',
  },
  {
    scene: SCENE.hover, name: 'Over the deck', where: 'hovering, 20 m up', part: 'ring',
    text: 'Still over pad 2, the drive pointing straight down, in a hold that keeps what you leave it with. Four minutes of propellant: fly about, or set it down.',
    press: [
      { key: '= −', touch: 'THR', does: 'climb and sink', hands: { throttle: 0.9 } },
      { key: 'W S A D', touch: 'the stick', does: 'fly about the deck', hands: { pitch: -1 } },
      { key: 'C', touch: 'LAND DECK', does: 'the crew sets it down', cmd: 'deck', auto: AUTO.deck },
    ],
    view: 'chase', look: { az: 0, el: 0.2, dist: 62 },   // behind the nose, by the Ring's up (ring-fly.js)
    say: 'Hovering over pad 2. Your controls, the deck hold',
  },
  {
    scene: SCENE.deck, name: 'On the deck', where: 'pad 2, at one g', part: 'ring',
    text: 'Parked on the inside of the wheel, held down by nothing but its turning. Go down the ladder and walk about, or fly out again.',
    press: [
      { key: 'Enter', touch: 'WALK', does: 'down the ladder, on foot', cmd: 'walk' },
      { key: '7', touch: 'TAKE OFF', does: 'the crew takes off', cmd: 'takeoff', auto: AUTO.takeoff },
      { key: '=', touch: 'THR', does: 'lift off yourself', hands: { throttle: 0.9 } },
    ],
    view: 'chase', look: { az: 0, el: 0.16, dist: 62 },
    say: 'On pad 2, the brakes on',
  },
  {
    scene: SCENE.entry, name: 'The entry', where: '115 km up, coming home', part: 'home',
    text: 'The burn is behind you and the air thirteen seconds ahead, at seven and a half kilometres a second. The whole Pacific to slow down over, and then Texas.',
    press: [
      { key: '.', touch: 'TIME +', does: 'time faster: it takes 48 min', cmd: 'faster' },
      { key: 'Space', touch: 'CREW', does: 'take it from the crew', cmd: 'crew', auto: AUTO.off },
    ],
    view: 'chase', look: { az: 0.55, el: 0.18, dist: 80 },
    say: 'The entry begins, the crew flying',
  },
  {
    scene: SCENE.final, name: 'Long final', where: '15 km from 17C, gear down', part: 'home',
    text: 'The runway dead ahead, and two minutes to fly it. Follow the magenta gates down, and raise the nose before the ground does it for you.',
    press: [
      { key: 'W S', touch: 'the stick', does: 'down the gates; up at the flare', hands: { pitch: -0.5 } },
      { key: '= −', touch: 'THR', does: 'the power', hands: { throttle: 0.5 } },
      { key: 'R', touch: 'RETURN', does: 'the crew lands it', cmd: 'return', auto: AUTO.return },
    ],
    view: 'chase', look: { az: 0, el: 0.16, dist: 62 }, homeward: true,
    say: 'Long final to 17C. Your controls: fly through the gates',
  },
  {
    scene: SCENE.range, name: 'Into the mountains', where: '200 m up, 200 m/s', part: 'away',
    text: 'Up a river to its gorge, over a lake, past a glacier and through a pass between two peaks. As low as you dare: the guard sees to the rock.',
    press: [
      { key: 'S D', touch: 'the stick', does: 'follow the water up', hands: { pitch: 0.5, roll: 0.5 } },
      { key: '= −', touch: 'THR', does: 'the power', hands: { throttle: 1 } },
      { key: '`', touch: 'TV', does: 'stop, and hang on the thrust', cmd: 'tv' },
    ],
    view: 'chase', look: { az: 0, el: 0.2, dist: 70 },
    say: 'The mouth of the valley, the mountains ahead. Your controls',
  },
  {
    scene: SCENE.gulf, name: 'Over the Gulf', where: '50 m up, 200 m/s', part: 'away',
    text: 'An oil platform with a deck to land on, and open sea all round it. Or send the great wave: a hundred and eleven metres of water, two minutes out.',
    press: [
      { key: 'Shift-T', touch: 'WAVE', does: 'the great wave; again: gone', cmd: 'wave' },
      { key: '`', touch: 'TV', does: 'stop, and hang on the thrust', cmd: 'tv' },
      { key: 'G', touch: 'GEAR', does: 'wheels down, to land on it', cmd: 'gear' },
    ],
    view: 'chase', look: { az: 0, el: 0.13, dist: 58 }, homeward: true,
    say: 'Fifty metres over the Gulf, the platform ahead. Your controls',
  },
];

// The start points with no card of their own: a challenge's (challenges.js), reached from there or by ?scene=.
export const OFF_MENU = [
  {
    scene: SCENE.glide, name: 'The tank dry', where: '12 km from 17C, 2.7 km up',
    view: 'chase', look: { az: 0, el: 0.37, dist: 62 }, homeward: true,   // high enough to see the runway over the fins, all the way down
    say: 'Gliding, 12 km from 17C, and nothing in the tank. Your controls',
  },
];

export const cardOf = (scene) => [...CARDS, ...OFF_MENU].find((c) => c.scene === scene) || null;

// ?scene= in the address: a scene's name as above, or its number in the header. undefined when it is not asked for, null
// when there is none of that name.
export function sceneAsked(query) {
  const v = new URLSearchParams(query).get('scene');
  if (v === null) return undefined;
  const name = v.trim().toLowerCase();
  if (Object.hasOwn(SCENE, name)) return SCENE[name];
  return /^\d+$/.test(name) && Object.values(SCENE).includes(Number(name)) ? Number(name) : null;
}
export const sceneNames = () => Object.keys(SCENE).join(', ');

// Whether what is in the tank takes the craft to orbit from here, by the crew's climb: the rocket equation's delta-v against
// the speed still to gain, a tenth more for the steering, and 900 m/s of gravity's and the air's. The crew itself does not
// look: from over Dallas on half a tank it runs dry on the way up. orbit_core's drive: 2,000 s, 30 t dry.
export function reachesOrbit(s) {
  const dv = 2000 * 9.80665 * Math.log(s.mass / (s.mass - s.prop));
  return dv > 1.1 * (7617 - s.vorb) + (s.alt < 60000 ? 900 : 0);
}

// The hands a scene starts with, from the craft as the core has it there: the lever where the drive is, or in the deck
// hold's middle, which holds; the gear as it is; the brakes on a craft that sits.
export function handsFor(s, deck, SAS) {
  const held = Math.round(s.sas) === SAS.deck, sits = s.onGround > 0.5 || (deck && deck.onDeck > 0.5);
  return { pitch: 0, roll: 0, yaw: 0, tx: 0, ty: 0, tz: 0, throttle: held ? 0.5 : s.throttle, gear: s.gear > 0.5, brake: sits ? 1 : 0 };
}
