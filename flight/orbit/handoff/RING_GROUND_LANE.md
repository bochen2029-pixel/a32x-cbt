# Lane note: ring-ground (a working note; the integrating session may delete it at the merge)

Read this first after a break, then `git log --oneline -15`, `git status`, `git fetch origin`. It says what the lane is,
what is decided, what is done, how to look, and what is next.

## The task, in short

Branch `lane/ring-ground` of a32x-cbt, everything in `flight/orbit`. One lane of a parallel push on Runway to Ring; the
integrating session is `session_01E4nrb6dFnatXPkspSD5nCm` (report with claude-code-remote `send_message`, under 300 words:
branch and head, what works with its measured numbers, what does not, files touched outside the lane, what is next; at the
first handover, at each later milestone, at once if blocked). Nobody watches: decide, do not ask.
The owner looked at the walk on the Ring's floor and said it "looks like crap, so I know it can be improved". Make the
inside of the Ring at eye level a place a person would want to live in, the picture people show each other. In the order
that changes the picture most: light (the Sun's true sweep, cast shadows, ambient, darkening where things meet, the
Ring's night, exposure that adapts); materials; plants; water; architecture; depth and air; life. Both worlds must look
right, the roofed Ring and the open one (`?world=open`); the open one gets the best, because that is where the owner walks.
Mine: `web/src/walk-world.js` and new modules `web/src/ground-*.js`, `tools/walk_shots.mjs`. The walk lane
(session_01E4nrb7xTUXuszxzTx8LkQH) owns walk-view, walk-core, walk-math, terminal*, core/walk.cpp; ring-scenery
(session_01E4nrb9jXtxspXPP985d1FG) owns ring*.js but ring-air.js, and paint.js; craft-fx pipeline.js and quality.js.
Rules: drawn from readouts and seeds, never an unseeded random number; `flight/orbit/build/orbit_run 10 760` ends
7b2cae00; a test with each promise, each shown able to fail; nothing ported, no third-party file; the page one HTML under
4 MB from file://; original design (nothing recognisable from a film or game); no personal names, addresses or AI model
names in files; the air's formula is typed nowhere (airTable); low no more than a tenth slower than it was, medium half as
much again, high what looks right on a big card. Commit early ("wip:"), push every time, no pull request, no screenshots.
Gate, on the head merged with origin/orbit-sketch: every page test one file at a time, `ctest` native, a README section,
INVARIANTS rows with the known gaps; three best pictures before and after by SendUserFile.

## The picture (written before the first shader)

1. The hour: the Sun has just cleared the wall's top, fifty degrees round from overhead: white, hard, and on the move.
2. The light: stone in the Sun glows; the shade is cool, lit by the land overhead, the Earth and the paving's bounce.
3. In front: pale worn setts, darker joints, moss by the kerb, the striped shade of lime trees, a bench, a lamp, coping
   stones and green water a step below them, a boat tied up.
4. The middle: a canal that climbs as it goes, a humped bridge at ninety metres and its reflection, houses in ochre, rose
   and cream over arcades, clay roofs, shutters, balconies spilling green, awnings, people out walking.
5. Behind the last roofs the ground goes on up: a quilt of roofs, orchards and lakes, blue with air for a kilometre and
   then clear again as it climbs out of it.
6. The far floor: a ribbon of land ten kilometres up between two black skies, half in the Sun, the other half its towns' lights.
7. To the sides: cliffs of pale stone, their feet terraced and planted, water falling, windows, one wall lit and one not.
8. The sky: black, starred when the eye has settled, and the Earth's blue edge coming over a wall.
9. The colours: cream and ochre, clay red, deep unsaturated greens of ten kinds, teal water, Earth-blue shade; one red
   awning, one yellow boat.
10. The eye goes along the water to the bridge, up the valley, and overhead before it notices.

## Before (roofed, at 8a5cf90, 1280 x 720 in software, tools/walk_shots.mjs --time: draws / k triangles / ms a frame)

| place | low | medium | high |
|---|---|---|---|
| promenade, day | 73 / 71 / 181 | 93 / 92 / 218 | 93 / 92 / 263 |
| promenade, night | 73 / 71 / 193 | 93 / 92 / 309 | 93 / 92 / 381 |
| a street | 26 / 39 / 71 | 40 / 39 / 126 | 40 / 39 / 176 |
| under the wall | 64 / 70 / 119 | 86 / 91 / 168 | 86 / 91 / 210 |
| straight up | 137 / 126 / 218 | 149 / 126 / 579 | 171 / 163 / 783 |

## Where it stands (2026-12-24, 00:30 UTC)

Handed over, and stopped there on the integrating session's word: the week's allowance is the owner's to spend, so nothing below
is to be started until they have said to go on.

Done, in the open world at medium, high and ultra: light and shadows, sixteen materials, ground, trees, grass, houses, canals,
people, boats, birds; the walls' feet as terraces with windows on the stars; the falls; a pavilion round each lift. The README
section "The open Ring on foot" says what each part does and costs, INVARIANTS N1 to N15 what is promised, GN1 to GN5 the gaps.

Next, in the order that changes the picture most:

1. Medium is 3.7 times the old picture's cost in software and low 1.45, where 1.5 and 1.1 were asked. Timed
   with each part hidden in turn, about half of medium is the land from the air.
2. The roofed world is as it was: `ground-near.js` needs a place with OpenPlace's questions answered from the walk core's plan.
3. Terraces to walk on: the walk lane was asked to move the core's bound from 434 to 470 m; stairs and boxes are this lane's.
4. Trunks solid. ring-scenery's list is ready, the same at every tier: lane/ring-scenery 1bf6184, `web/src/ring-wood.js`, not merged
   here yet. `treesIn(i)` gives the 64 m stretch i as { data, count, alone }, planted when first asked for. `treesNear()` in
   `ground-plan.js` is to ask it (t from 0 to count, id i * 4096 + t) in place of `plant()`, which plants all 162,000 at once
   and takes 0.6 s; and `ground-solid.js` is to give all of `treesIn(i)` as posts. A square round each lift was asked for too.
5. Gardens behind the houses. ring-scenery's plan has 1,085 of them (lane/ring-scenery, `web/src/ring-garden-plan.js`, `gardens()`:
   house, s, c, a, l along the house, d back from it, back, own; not merged here yet) and draws them from the air in
   `ring-gardens.js`: paving 2.2 m deep along the house, a path to the back, plots each side of it, a hedge on the three open
   sides, a shed in some corners, all from `own` by the numbers in that file. They fold away within `uNearM.y` with the houses,
   so until this lane builds them the ground behind a house is bare near the walker.
6. Water: lamps in it by night, a livelier surface. Washing lines, a tram, steam. A cold look by fresh eyes.
7. Never yet run on a real card, nor through Direct3D.

## Decided

- The open world's place is ring-scenery's plan (`ring-land.js`), its light (`ring-light.js`) and its far land
  (`ring-open.js`, OpenRing) from about 300 m out; nearer is this lane's. The roofed world keeps the walk core's own plan.
- What is solid comes from this lane (`ground-solid.js`), from the same functions the meshes are built from.

## How to look

- `node flight/orbit/tools/walk_shots.mjs --world open --tier high --only promenade,street --out <folder>`; `--list` names
  the places; `--at 's=400,c=24,h=1.7,to=20,up=6,hour=day'` for one of your own; `--time` for the cost.
- Rebuild the page first: `node flight/orbit/web/tools/build.mjs --core flight/orbit/build-wasm/orbit_core.js --core-js
  flight/orbit/build-wasm/orbit_core_plain.js`.
