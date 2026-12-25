# The mountains lane's notes

Branch `lane/mountains`, lane 21. The brief is `MOUNTAINS.md`; what the whole is to be, `THE_GAME.md`. Read this, then `git log --oneline -15`, then go on at **Next**.

## What there is

- **The plan** (`core/range_plan.h`): where the Range is, the Way through it place by place (water's height, half the floor's width, the inner gorge's rim and run), the
  river's way out, where a flight starts. One set of numbers for the tool, the core and the page. The Way's line is a cubic B-spline of them (`core/range_way.h`), which
  the core tells the page and the game: `oc_range_way_out`, a place every 25 m or so, 57.7 km round. **Its line and heights are to stay**: jobs are built on them.
- **The land** is made by `tools/range_make.cpp` (a minute): `g++ -O3 -march=native -std=c++17 -Icore tools/range_make.cpp -o build/range_make && build/range_make
  core/range_data.inc <folder>`; a third argument packs again the land a run before left in the folder. When it changes, `test_range the_same_land_in_every_build` prints the two
  hashes to write down in the test.
- **The core** (`core/range.cpp`): unpacks the table when somebody comes near, lays the valleys' floors and the lake over it, works the ground out at the corners of a net
  4 m apart, keeps 32 by 32 pieces of that. `rangeHighest` is for the guard: the highest between two places.
- **The page**: `range-land.js` (reads the core; which squares to draw; no three.js), `range-view.js` (the squares, the window of net corners about the eye), `range-shade.js` (the
  shader), `range.js` (the feature: made when one comes within 900 km, drawn within 420; the eye kept off the ground; `ctx.groundUnder(p)`, `ctx.range`).

## Decisions, and why

- The mountains rise from the core's sphere at nought, whatever the map's own height there: everything else on this Earth stands on that sphere.
- The erosion is done once, on somebody's machine, and packed: a finer land than a page could make while one waits, and the same in every build.
- The ground is a net of triangles and not a smooth curve, so that the page can draw exactly what the core has.

## Files touched outside the lane's own

`core/guard.cpp` (needOf looks at the highest ground between its places; the clearance is from the nose, wings, fins and tail over a hill), `core/skyline.*` (`hitsHill`, `clearOfHills`,
`groundHighest`), `core/orbit_core.cpp` (a wing in a hill is a wreck), `core/scene.cpp` and `orbit_scene.h` (start point 11), `CMakeLists.txt` (64 MB for the WebAssembly), `web/src/main.js` (the hook
`under`), `features.js`, `hours.js` (the Range's hour), `fd-view.js` (no cues to orbit among mountains), `unreal/` (a view and a name for start point 11).

## Next

See the brief: beauty, then the place.
