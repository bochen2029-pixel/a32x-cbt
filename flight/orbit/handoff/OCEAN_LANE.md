# The Gulf: notes of the lane that makes it

Branch `lane/ocean`, begun from `integration/wip` at 5860c07 on 2026-12-24. The brief is `OCEAN.md`; the game it is for, `THE_GAME.md`, job 6. Kept so that another machine can carry on.

## Where it stands

- **The sea (first handover).** `core/orbit_sea.h` says what there is. Fourteen waves, a function of place and time; solid (`seaTakes`); the guard takes it for a level 2.5 m up (`seaKept`), on which nothing is landed. `OC_SCENE_GULF` (12), `?scene=gulf`.
  Drawn by `web/src/sea.js` (the feature), `sea-water.js` (mesh and shader), `sea-level.js` (all that needs no browser).
- **The great wave and the platform (second handover).** `oc_wave(seconds)`: the crest is at the platform then (30 to 3600; 0 takes it away). `oc_sea_out`'s `OC_SEA_WAVE_*` say where it is: `ETA`, `AWAY` (m ahead of the crest), `HIGH`. `orbit_rig.h`: the boxes, the landing
  deck (40 m up, 56 m square, its middle 46 m to seaward), `OC_RIG_ON_DECK`, `OC_RIG_GONE`. On the page `ctx.sea.letGo(ctx, seconds)`.
- **Next:** beauty: foam, spray, a finer sea than fourteen ripples (an FFT), the shore, the ship, the people (the look lane's kit); then the storm.

## What was decided, and why

- **The platform is at 28.79 N, 94.53 W, and is the middle of the Gulf's own level** (x east, y north, metres). The coast there runs NE, 60 km to the NW; Natural Earth's line has no barrier island there, so ours can stand on its own.
- **A wave is where the core says, to a hand's breadth.** The page takes the waves' numbers from the core (`oc_sea_waves_out`) and works out each one's phase under the eye in doubles, so that the shader's floats never see a number over a turn; the shader's height is held to
  `oc_sea_level_at` in the page's test. Waves under 30 m long are paint: slopes only.
- **The guard does not see waves, only how high they come.** With a crest every few seconds under a craft at 200 m/s, going over them one by one would shake it to pieces and cost thousands of sums of sines a step. The highest crest there can be is 4.97 m; the level is 2.5 and it keeps 3 over that.
- **Water bears no wheels.** Down on it is a wreck, wheels or no wheels; half a metre of a wing may cut a crest. (`hillAt(r, t, true)` is what bears a wheel.)
- **The wave's shape is the real one**, so that it is slow where a film's is fast. What was chosen for the wonder of it is said to be: the sea drawing down before it, and its run in to the shore.
- **The wave has a mesh of its own** (`ridge` in `sea-water.js`): strips along its crest, close together at the top. On the fan, whose rings are 280 m apart ten kilometres off, its top went up and down as the rings slid under it.
- **The platform's boxes are what casts its shadows**, in its own shader and in the water's, and what the water mirrors of it. So the light cannot disagree with what is solid.
- **What a pixel cannot tell is counted, not dropped:** a wave shorter than some pixels goes from the normal into the roughness, which widens the Sun's road and dulls the mirror. So the near sea becomes the far one without an edge.
- **On a host's own Earth there is no Gulf** (`oc_begin`, `oc_ground_by`; `seaHere`).

## Looking at it

`NODE_PATH=$(npm root -g) node web/tools/gulf.mjs --out <folder> --only start,side,low,high` takes stills (some 20 s each in software); `--film <shot> --secs 4 --fps 15` the frames of a film.

## Files of others touched

`core/guard.cpp` (a level and "water" in `Sky`: nothing is landed on it, the lowest part counts), `core/skyline.*` (`groundHilly`, `groundLevel`; the trough of a wave lies under the sphere), `core/orbit_core.cpp` (`hillAt` for wheels; the wreck),
`core/skyline.*` again (each town along ways of its own, boxes with an underside: `townAbout` takes a place on the Earth and a time), `core/scene.cpp`, `orbit_scene.h` (the start), `web/src/features.js`, `fd-view.js` (one condition), `scenes-cards.js`, `scenes-art.js`, the Unreal bridge's lists.

Morning is the wave's hour: `?scene=gulf&date=2026-11-12T10:20Z` puts the Sun low behind it. `rig-wave-8`, `rig-wave-20`, `wave-face` in the tool are the pictures to show.
