// sound-bus.js — how another part of the page plays in the sound: with a voice of its own, on a bus of its own in the
// instrument (sound.js), so that it has a level, a place, and a way to make everything else step back, and is under
// the same limiter, volume and mute as the rest. No browser and no audio here: only who has joined. MIT.
//
// A part joins with a voice, once, at any time: before the sound has started or after (features.js's order does not
// matter).
//
//   import { joinSound } from './sound-bus.js';
//   joinSound({
//     name: 'boom',
//     takes: ['boom', 'nwave', 'transonic'],   // what the instrument then leaves to this voice (TAKES, below)
//     build(bus) { ... },                      // once, when the instrument is made: on the person's first key or tap
//     frame(bus, ctx) { ... },                 // each frame the flight is heard, after the mix; not while the clock
//   });                                        // runs past twice real time or is skipping ahead, nor while muted
//
// The bus. Its inputs are audio nodes to connect to; a sound goes to as many of them as it has ways to the ear:
//   bus.ac      the AudioContext. Start a moment at bus.now() (its clock, a few milliseconds on) or later
//   bus.hull    what shakes the craft: it rings the hull's own modes. Heard aboard; by a camera outside only as much as
//               there is air to carry it, late and thinned as the rest of the craft's sound is
//   bus.body    the push itself, through the structure and the seat, ringing nothing: a thump. Heard as bus.hull is
//   bus.cabin   what sounds in the cabin's own air: a panel, a rattle
//   bus.skin    a sound of the air at the craft's skin: aboard through the cabin's wall, to a camera outside late by its
//               way there, thinned by it and from where the craft is
//   bus.ear     a sound of the air as it meets the ear, wherever the ear is: nothing delays it, thins it or colours it.
//               For a wave that passes the listener, whose time and strength the voice has worked out itself
//   bus.at([x, y, z])  a new input into bus.ear, heard from that direction through a head (HRTF): x right, y up, z back
//   bus.level(v, seconds = 0.05)   the whole bus, 1 to begin with, led there smoothly
//   bus.duck({ t, depth = 12, attack = 0.02, hold = 0.2, release = 0.8 })   everything the mix keeps sounding (the drive,
//               the wind, the cabin, the Ring) steps back by depth dB from t, for hold seconds, and comes back; what goes
//               into this bus, and the other moments, do not
//   bus.noise(t, seconds)   a piece of seeded noise, uniform on -1/2..1/2, started at t: a source to connect
//   bus.where() where the ear is now: { aboard, outside, ring, air (the density at the craft over sea level's), sound (m/s
//               there), delay (s, the craft's sound to the ear), path (m), heard (0..1), dir (to the craft, the ear's axes) }
//
// Levels, at the volume's 1 (measured, over silence): the drive's roar at full power on the runway leaves the instrument at 0.13
// root mean square (REF_LUFS, sound-engine.js). A wave that goes into bus.ear leaves with the peak it has up to 0.3; from there the
// limiter holds it: a peak of 0.5 leaves at 0.46, and one of 1 at 0.54.

// What a joined voice may take over from the instrument: 'boom', the thump aboard going through Mach 1; 'nwave', the
// shock passing a camera outside; 'transonic', the rumble through the skin round Mach 1.
export const TAKES = ['boom', 'nwave', 'transonic'];

const voices = [];
const hearers = [];

// Join. Refused, with an error in the console, for a voice without a name, a second of the same name or one that takes
// what there is not: a voice that silently never sounds is worse.
export function joinSound(voice) {
  const bad = !voice || typeof voice.name !== 'string' || !voice.name ? 'a voice needs a name'
    : voices.some((v) => v.name === voice.name) ? `there is a voice named "${voice.name}" already`
      : (voice.takes || []).some((k) => !TAKES.includes(k)) ? `"${voice.name}" takes what the sound does not have; it has ${TAKES.join(', ')}` : '';
  if (bad) { console.error(`sound: ${bad}`); return false; }
  voices.push(voice);
  for (const f of hearers) f(voice);
  return true;
}

export const joined = () => voices;
// Whether a joined voice has taken this over.
export const taken = (what) => voices.some((v) => (v.takes || []).includes(what));
// For sound.js: to be told of each voice as it joins.
export function onJoin(f) { hearers.push(f); }
// For tests: as at the start.
export function leaveAll() { voices.length = 0; }
