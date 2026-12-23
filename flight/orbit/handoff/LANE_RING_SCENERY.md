# Lane note: ring-scenery (a working note; the integrating session may delete it at the merge)

Read this first after a break. It says what the lane is, what is decided, what is done, how to look, and what is next.
Last updated: 2026-12-23 21:30 UTC.

## The task, in short
Branch `lane/ring-scenery` of a32x-cbt, everything in `flight/orbit`. One lane of a parallel push; the integrating
session is `session_01E4nrb6dFnatXPkspSD5nCm` (report to it with send_message, under 300 words: branch and head,
what works with measured numbers, what does not, files touched outside the lane, what is next; at the first
handover, at later milestones, at once if blocked). Nobody watches: decide, do not ask.
Make the OPEN Ring (handoff/RING_AIR_SPEC.md, D1: no roof, no bulkheads, yokes across the band at the spokes' ends)
the picture that sells the whole thing. Drawn when `ctx.core.ringAir.open`; the roofed world must draw as it did.
1 open world; 2 landscape (nothing outside the deck over 25 m); 3 air layer 50 m deep from the core's table
(`airTable`, web/src/ring-air.js, from the contracts commit; NEVER retype the density formula); 4 light: the Sun's
true sweep every 142 s, the Ring's own lamps, shadows of spokes and walls over the land; 5 speed: low not slower,
medium and high at most about a third dearer, draws and triangles measured before/after from the same places;
6 the plan as plain numbers for other lanes (placeAt), tested without three.js.
Stretch: mist on the water at the Ring's dawn, lanterns, boats, small moving life, the craft's shadow on the land.
Rules: deterministic, no unseeded random, no third-party assets or code, page stays one file://-able HTML, original
design (nothing recognisable from a film or game), no personal names or AI model names in files (commit trailer is
fine), comments say why in plain English, a test with each change and each test shown able to fail, README section,
INVARIANTS rows (promises and known gaps), do not commit screenshots, no pull request, push only to the lane branch,
commit early ("wip:") and push every time. With new features off `flight/orbit/build/orbit_run 10 760` ends 7b2cae00.
Mine: web/src/ring.js, ring-plan.js, ring-*.js (not ring-air.js), paint.js. Keep touches elsewhere small and listed.
Gate for a handover, on the head merged with origin/orbit-sketch: ctest native and wasm green; every page test green one
file at a time (`cd flight/orbit/web; for f in test/*.test.mjs; do node --test --test-timeout=900000 "$f"; done`);
README + INVARIANTS; screenshots reviewed cold by a fresh subagent and fixed.

## Decided (the design)
- Coordinates: s = m round the floor from spoke 0, spinward, 0..31416 (the walk's own); c = m along the axis; deck
  s 1868..3368 (middle 2618); spokes at 0, 5236, 10472, 15708, 20944, 26180; the point opposite the deck is 18326.
- Six reaches between the spokes: the Landing, the Lakes, the Fields, the Round Town, the Woods, the Gardens.
- One water all the way round (canal in towns, river, lakes, culvert under the deck), pumped up at the spokes.
- The Landing's town is a THEATRE: arc streets about a basin at the deck's antispinward edge, so every row sees the
  landing over the one before. Spinward of the deck, under the approach: "the Long Water", nothing tall.
- The Round Town opposite the deck: rings about a round basin, seen overhead from the pad, glowing at night.
- Rim walls: three planted terraces (8 m steps, 12 m deep) at the foot, falls of water off the second (16 m; they
  lean antispinward by fallLean, true physics), a lit cornice at 50 m that marks the top of the air, sealed glazed
  galleries above, lamps along the tops. No lift towers in the band (300 m clear): lifts go by the yoke and walls.
- A turn clock (a 24 m mast on a dial; its shadow goes round with the Ring), a maze, a rose garden, games grounds.
- Night: cool light from the wall-top lamps, warm lamps along ways and in windows; lamps go out in sunlight and come
  on behind the shadow. Lakes reflect the far side of the wheel and the Earth.

## Built so far
- web/src/ring-land.js: the plan (land(), Column, placeAt, waterAt, heightAt, fallLean). Fast because it is asked a
  column at a time.
- web/src/ring-land-paint.js: LandMaps (three RGBA8 maps: colour+lamplight, distances+heights, slopes+rows+woods),
  lamps(), plant() (150 k trees in 64 m cells). 8192 x 256 in about 1.9 s in node, 4096 x 128 in 0.7 s.
- web/src/ring-light.js: the light and air as uniforms + GLSL, and sunOver() in plain numbers.
- NEXT: web/src/ring-open.js (the meshes), ring.js `setOpen`, then the look-and-fix loop.

## How to look
- Toolchain is set up by `bash flight/orbit/tools/setup.sh`; rebuild the page with
  `node flight/orbit/web/tools/build.mjs --core flight/orbit/build-wasm/orbit_core.js --core-js flight/orbit/build-wasm/orbit_core_plain.js`.
- scratchpad/shots.mjs (not in the repo): Playwright; overrides ring.update/earth.update to put the eye anywhere in the
  Ring's frame, steps the core until the Sun stands where wanted, takes a picture, prints draws and triangles.
  `node shots.mjs --q medium --only hub,app200 --out shots/x`. If the machine is lost, write it again that way.

## Before (roofed world at febed09, 1280 x 720, draws / triangles)
| place | low | medium | high |
|---|---|---|---|
| 25 km out | 44 / 37,169 | 57 / 134,806 | 57 / 196,442 |
| beside the hub | 30 / 33,797 | 44 / 131,534 | 44 / 193,170 |
| high over the band | 20 / 25,703 | 33 / 123,264 | 33 / 184,850 |
| approach, 200 m | 29 / 32,673 | 42 / 130,310 | 42 / 191,946 |
| 60 m; hover on the pad | 27 / 31,373 | 40 / 129,010 | 40 / 190,646 |
| from the deck, looking up | 42 / 35,869 | 55 / 133,506 | 55 / 195,142 |
Points: low 10,074, medium 12,570, high 16,890 (stars included).
