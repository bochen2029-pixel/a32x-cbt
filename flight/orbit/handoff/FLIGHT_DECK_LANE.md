# Lane note: flight-deck (a working note; the integrating session may delete it at the merge)

Read this first after a break, then `git log --oneline -15`, `git status`, `git fetch origin`. It says what the lane is,
what is decided, what is done, how to look, and what is next.

## The task, in short

Branch `lane/flight-deck` of a32x-cbt, everything in `flight/orbit`. One lane of a parallel push on Runway to Ring; the
integrating session is `session_01E4nrb6dFnatXPkspSD5nCm` (report with claude-code-remote `send_message`, under 300 words:
branch and head, what works with its measured numbers, what does not, files touched outside the lane, what is next; at the
first handover, at each later milestone, at once if blocked). Nobody watches: decide, do not ask.
The landing on the Ring's flight deck is the climax of the flight and it was a black hall; the owner, shown before and
after, said it "still pretty much looks the same". Make the deck a place with a job, by day and by night, in both worlds
(the open Ring, which is what the owner lands in, and the roofed one, a sector in vacuum between two bulkheads):
1 the deck itself (plating, joints, tie-downs, scorch, worn paint, wet, the pads as made objects, marks that read at 200 m
and hold at 2 m); 2 light with sources (the Sun's sweep with long shadows, floodlight masts, edge lights, your pad's ring
pulsing, guide lights running to it, hangar mouths, the plume lighting the deck); 3 what stands round it (hangars in the
walls, blast fences, a control room behind glass, lifts, walkways, tanks, a wind sock, trucks and people who clear the pad
for a landing, seeded); 4 both worlds, the walls and bulkheads designed too; 5 the landing's show (dust and spray, light
racing over the plates, lamps swaying, steam, the crew coming in); 6 the view of the last 60 m and the first minute, agreed
with autoland-display (session_01E4nrb9JLqSwN4d6mFhN3Uo).
Neighbours: ring-scenery (session_01E4nrb9jXtxspXPP985d1FG) ring*.js; ring-ground (session_01E4nrb7GX99GQTfLy2YDb4D) the Ring
at eye level; craft-fx (session_01E4nrb6rdTbMdLaobe5Dcyk) the craft, the plume, pipeline.js, quality.js; walk
(session_01E4nrb7xTUXuszxzTx8LkQH) a person stepping out onto it, whose core has a hangar, a mast and end walls on the deck.
Tiers: low no more than a tenth slower than before, medium half as much again, high and ultra what looks right (ultra: a
frame of about 12 ms at 4K on the fastest card). Measure draws, triangles and frame time before and after.
Rules: drawn from readouts and seeds, never an unseeded random number; `flight/orbit/build/orbit_run 10 760` ends 7b2cae00;
a test with each promise, each shown able to fail; nothing ported, no third-party file; one HTML under 5 MB from file://;
original design (nothing recognisable from a film or a real place); no personal names, addresses or AI model names in
files; nothing over 25 m high near where craft fly; commit early ("wip:"), push every time, no pull request, no screenshots.
Gate, on the head merged with origin/orbit-sketch: every page test one file at a time, `ctest` native, a README section,
INVARIANTS rows with the known gaps; best pictures before and after by SendUserFile.

## The picture: the night landing, finished (written before the first shader)

1. The light has places it comes from: four bowed masts round each pad, warm white, their pools crossing on it; yours at
   full, the other two banked low like fires.
2. In front, a metre or two from the lens: dark plates, damp where they have been hosed, every joint and lashing point
   raked by the light, long streaks of amber and white lying toward the eye.
3. The middle: the pad, a made thing: rings of worn ceramic plate, a number as tall as a house, two gratings where the jets
   strike, a circle of lamps drawing inward for the one that is yours; and the craft coming down into its own light.
4. Round it, dark against the lit deck: the fences' slats, a truck with its beacon turning, the crew waiting in a row
   behind the glass, the wind sock.
5. A thread of white lights runs up the deck to the pad, over and over, between two lines of blue.
6. The far floor: pools getting smaller, the other pads' rings, then the town's lamps climbing the curve of the world.
7. The walls: two cliffs of windows with a row of tall gold mouths at the foot, craft standing in them.
8. The colours: blue-black steel, amber and gold, one cold white, one green for the pad that is yours, small reds up high.
9. The eye goes to the craft's own shadow, four ways at once, shrinking to meet it in the middle of the light.
10. Then the drive stops: the light falls back to the lamps, the gratings tick and glow and steam, and the crew walks in.

## Decided

- Coordinates: s, m along the deck from its middle, spinward (-750 to 750); c, m along the axis (-500 to 500); h over the floor.
  Pads at s -400, 0, 400. A landing comes from spinward. The deck's middle is 2,618 m round from spoke 0.
- One class, `FlightDeck` (web/src/ring-deck.js), made by ring.js for both worlds, and one feature (ring-deck-view.js) that
  tells it the flight. The light is ring-scenery's (ring-light.js), with the lamps of the deck added.
- The plan is plain numbers (ring-deck-plan.js, no three.js), with the rule for what may stand where; the lamps' light on
  the plating is worked out once from it into a map (ring-deck-light.js), so that every pool has its lamp and every
  shadow its thing.
- ring-scenery keeps the walls over the deck from 50 m up (its blocks and arches); the deck and the walls' first 50 m are this lane's. ring-scenery made
  a deck too: on 24 December the two became this one, with its threshold, its sister craft and its tugs, and its files went.
- At high and ultra the plating mirrors what stands on it (ring-deck-mirror.js): a second eye under the deck, camera layer 11.
- The floods are a clear white and tight about the pad; the town is warm. That contrast is the night's picture.

## How to look

`NODE_PATH=$(npm root -g) node flight/orbit/tools/deck_shots.mjs --world both --tier medium,ultra --hour night,day,dusk --out <folder>`;
`--list` names the places; `--at 's=30,c=-26,h=2.6,to=-4:2:4,fov=58'` for one of your own; `--time` for the cost.
Rebuild the page first: `node flight/orbit/web/tools/build.mjs --core flight/orbit/build-wasm/orbit_core.js --core-js
flight/orbit/build-wasm/orbit_core_plain.js`.

## Where it stands

- 00:45 UTC, 24 December: merged with integration/wip e1805ee, one deck; handed over. The numbers are in the README, "The flight deck, as a place".
- Next, if it goes on: the walk to take `standing()` as solid things (a person walks through the fences now); the craft in the mirror on foot; the
  bus, the crates and the signal house's stair are plain close to; a cold look by fresh eyes at every tier and hour, in both worlds.
