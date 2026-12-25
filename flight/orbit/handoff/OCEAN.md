# The Gulf: a sea that moves, and the great wave

Out of the free hand the owner gave on 2026-12-24: mountains, rivers, oceans, tidal waves; be creative; go all out. Read `THE_GAME.md` first: job 6, Twenty Seconds, is what this is for.

## What it should be

- **A sea.** Off the Gulf's coast, some 450 km south-south-east of 17C, and from there as far as one likes to fly: swell with the wind's own sea on it, long, heavy, blue-black, the sky and the Sun in it, foam that is born on the crests and stays behind in
  streaks, green light through a crest against the Sun. It moves as deep water does (the long waves faster), and it does not repeat where one can see it. Low over it at speed one feels every metre: the craft's shadow, spray torn off, and at Mach 1, thirty metres
  up, the water standing up behind it in two white walls. Hovering, the jets dig a dish in it and drive a ring of spray out.
- **A shore,** for the scale and for the wave to come to: a long low island with a beach, breakers, dunes, a lighthouse, a harbour with a few boats.
- **A platform,** sixty kilometres out: legs, decks, a crane, a flare, lamps, a landing deck one can set the craft down on, a crew of nine in orange. A supply ship that rolls. Both solid.
- **The great wave.** Not a wall of foam from a film: a long smooth hill of water a hundred metres and more high, kilometres from side to side, that comes on without hurry and without end, dark, with the light through its top; far off a line on the horizon that is a little too
  thick; then the sea drawing down round the platform's legs and showing what is under; then the sound; then it. Where the ground rises under it, it steepens, and breaks. A solitary wave has a known shape and speed (for a hundred metres in a hundred and
  fifty of water, some fifty metres a second): use them. One can outrun it, fly along its face, go over the crest with a few metres to spare, and see what it does to the island. The people are out in time if one is.
- **Later, the storm** (job 5): a hurricane to fly into: rain, lightning, the wall, the eye. Its wind in the core.

## What is there

- `core/sea.*`: three functions, empty: `seaNear` (cheap, asked at every step anywhere), `seaHeight(place, t)`, `seaMost()`. Fill them in. The wreck and the guard already go by them, at the time they will come to a place, through `groundHeight`
  (`core/skyline.cpp`): so the guard will see a wave coming and take the craft over it. The surface is a function of place and time of the flight and nothing else: no state but when the great wave was let go (in `oc::State`).
- What counts in the core may be simpler than what is drawn: a few of the long waves, the same in both; the small ones are paint. What is drawn must never stand higher than what is solid by more than a hand's breadth.
- `core/guard.cpp`, `needOf`, `past`: how it goes over things. The integrating session keeps it: tell it what a sea does to somebody who flies ten metres over it on purpose; that is a stunt, not a crash.
- Platforms and ships are boxes, as the towers are (`core/skyline.cpp`, `Tower`): make that table serve things that stand elsewhere, and the ship that moves. The craft lands on the platform's deck as it does on the ground (`hillAt` in `core/orbit_core.cpp`, for its wheels).
- The globe's sea is a colour and a glint worked out in `web/src/earth*.js` (the lane has stopped; its files are open to you, small changes, said in your notes). Far off yours must become it, without an edge. The air, the clouds and the Sun are `earth-air.js`, `earth-cloud.js`,
  `earth-sky.js`. The Ring's lake is `ground-water.js`. The lanes look and speed are changing exposure and how shaders are made: read their branches, ask them. thrust-vectoring makes the hover (`FREE_HANDS.md`, then a hold over a spot anywhere).
- Everything drawn is made by code: no picture, no mesh from outside. Papers may be read and told of (`docs/provenance.md`, 1h).

## In this order

1. **Within an hour and a half: a sea that is solid and moves,** plain but right in its motion, with its tests (deterministic; the same natively and as WebAssembly; what is drawn against what is solid; the guard on: thrown about over it, nobody touches it), and a start point,
   `OC_SCENE_GULF` (12): fifty metres over it, two hundred metres a second, late light, the platform ahead. Push, and tell the integrating session.
2. **The great wave,** let go by a call (`oc_wave`), solid, seen from ten kilometres and from ten metres. Then the platform with its deck. Push: the game lane builds Twenty Seconds on it.
3. **Beauty:** the water, the foam, the spray, the shore, the people.
4. **The storm,** in its own handover.

Files: `core/sea*.{h,cpp}`, `test/test_sea.cpp`, `web/src/sea*.js`, `web/test/sea*.test.mjs`; `core/scene.cpp` for the start point (shared with the game lane: one small addition each).

## How to know that it is done

Film it from the platform's deck: the thick line on the horizon; the water going down the legs; nine people running; the craft with its jets lit; and then lift off, and turn round, and look at it. If nobody says a word, it is done.
