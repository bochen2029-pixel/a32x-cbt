# The Range: mountains to fly through

Asked for by the owner on 2026-12-24. They had said three times that the craft must not be made to crash into the ground, mountains or any terrain; the Earth here has none
but painted ones; asked whether they want mountains or a canyon to fly low through, they said: add mountains; and then gave the whole push a free hand. Read `THE_GAME.md` first.

## What it should be

A range of our own, made up as Dallas's towers are, where the map has high country already (the southern Rockies, some 900 km north-west of 17C, are the obvious place), sixty kilometres or so
across, and worth the journey by itself.

- **To fly in, it is a place with a way through it:** a broad valley with a river in it that narrows between walls to a gorge three hundred metres wide and six hundred deep, bends, passes under a natural arch
  or a high bridge, opens on a lake with a dam or a sill at its end, climbs past a hanging glacier to a pass between two peaks, and drops back to where it began: a loop of some fifty kilometres, five minutes at
  a fighter's speed, the best five minutes of low flying anybody has had in a browser. Side valleys, a hut, a village with lights, a road, a ledge in the gorge wide enough for a craft to hover beside.
- **To look at, it is mountains:** rock that has been worn by water and ice, not noise: ridges that branch, gullies, scree fans, flat valley floors, a tree line, snow that lies by height, slope and side, shadow
  that fills a valley at evening while the peaks still burn. Air between the ridges, each paler than the one before. Scale one can feel: trees, a road, birds, one's own shadow coming up the slope.
- **It is solid, and the same everywhere:** what one sees is what one hits, to a hand's breadth near the craft.

## What is there

- `core/range.*`: three functions, empty: `rangeNear` (cheap, asked at every step anywhere on the Earth), `rangeHeight(place)`, `rangeMost()`. Fill them in. The wheels, the wreck and the guard already go by them, through
  `groundHeight` (`core/skyline.cpp`); `test/test_skyline.cpp`, `nor_into_a_hill` flies a made-up range through the door for a host's; `.lane/integration/city.cpp hills` attacks one.
- **The guard goes over what is in its way** (`needOf`, `past`, `passes` in `core/guard.cpp`): it looks 24 places ahead along the track and follows its recovery's path in strides of five metres or more. It never turns away sideways. In a
  gorge that means that it lifts the craft out of it, over the wall: right for a save, but have a look at how often it does so to somebody who flies the gorge decently, and tell the integrating session, who keeps the
  guard, with cases. It asks for the height some hundreds of times a step near by: a table and an interpolation, not a sum of sines. (Some 0.6 ms a step with my made-up one.)
- The globe is a smooth sphere with painted relief (`web/src/earth*.js`; its lane has stopped, its files are open to you, small changes, said in your notes). Its map has a height for each place (`earth-below.js`), for telling
  mountain from plain. The air's light and haze are `earth-air.js`'s, the clouds `earth-cloud.js`'s and `earth-cumulus.js`'s: use them, so that your mountains stand in the same air. The lanes look (exposure, cameras)
  and speed (shaders made ahead, one light set-up) are changing how things are drawn right now: read their branches before you decide, and ask them.
- Everything drawn is made by code, in this repository's own way: no picture, no mesh, no height map from outside; if you want the shape of the land from real erosion, erode it (in a tool, with the outcome kept small in
  the page and the same table in the core; or when one first goes there, out of the frame's way). The page is one file; you may add a megabyte and a half to it, not more.

## In this order

1. **Within an hour and a half: solid and plain.** The height, in the core, with its tests (deterministic, continuous, the same natively and as WebAssembly; the guard on: thrown about and flown head-on, nobody hits it;
   off: they do). The mesh drawn from the same function in plain shading, near and far, without cracks. A start point, `OC_SCENE_RANGE` (11): in the mouth of the valley, two hundred metres over the river, two hundred metres a second, in the
   morning, the hands the player's. Push, and tell the integrating session: the game lane builds on it.
2. **Then beauty:** the shape first (it is most of it), light and shadow, rock, snow, trees, water, haze; then the small things that give the scale.
3. **Then the place:** arch or bridge (solid), lake, dam, hut, village, ledge, glacier, waterfalls; wind that blows over the ridges and drops behind them; clouds that hang on the peaks. What the sound needs of you, tell the sound lane: walls that
   answer, a river, wind on a ridge, the boom rolling round a valley.

Files: `core/range*.{h,cpp}`, `test/test_range.cpp`, `web/src/range*.js`, `web/test/range*.test.mjs`; `core/scene.cpp` for the start point (shared with the game lane: one small addition each).

## How to know that it is done

Film the loop from the chase view and from the cockpit, thirty frames a second, at medium. Look at it as a stranger would. The mouth goes dry in the gorge; one breathes out over the lake; and at the pass, with the whole range lying there in
the evening, one takes the hand off the stick and just looks.
