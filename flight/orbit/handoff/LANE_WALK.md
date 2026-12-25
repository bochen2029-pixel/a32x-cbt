# Lane note: walk (a working note; the integrating session may delete it at the merge)

Read this first after a break, then `git log --oneline -15`, `git status`, `git fetch origin`.

## The task, in short

Branch `lane/walk`, everything in `flight/orbit`. One lane of a parallel push on Runway to Ring; the integrating session is
`session_01E4nrb6dFnatXPkspSD5nCm` (report with claude-code-remote `send_message`, under 300 words: branch and head, what
works with measured numbers, what does not, files touched outside the lane, what is next; at the first handover, at later
milestones, at once if blocked). Nobody watches: decide, do not ask.

Mine: `core/walk.cpp`, `core/walk_land.h`, `core/orbit_walk.h`, `test/test_walk.cpp`, `web/src/walk-*.js` but
`walk-world.js`, `web/src/terminal*.js`, their tests. The near world's drawing (`walk-world.js`, `ground-*.js`) is the
ring-ground lane's, `session_01E4nrb7GX99GQTfLy2YDb4D`, since 21:33 UTC on 2026-12-23.
Rules: deterministic, 0.02 s steps, no clock, no unseeded random; all the walk's state in `walk.cpp` and its hash; the open
world off, everything as before (`build/orbit_run 10 760` ends 7b2cae00); a test with each change, each shown able to fail;
nothing ported, no third-party asset; MIT only; one page file; failure visible; original design; no personal names, addresses
or AI model names in files; commit early, push every time, no pull request, no screenshots.

## What there is

| file | is |
|---|---|
| `core/walk.cpp`, `walk_land.h` | the walk; in the open world the deck's own things, the craft as a solid, the land it is told in tiles, the air, the breath, the mast, the ball in the air |
| `web/src/walk-view.js` | the page's walk: starting and stopping, the hands, the view, the passes |
| `walk-math.js`, `walk-core.js` | its arithmetic and words; the wrapper over the core and the header's numbers |
| `walk-open.js` | what of the flight and the deck is in the picture: the craft, its light, the marks, the shadows' twins |
| `walk-hatch.js` | the hatch, its cabin and the ladder |
| `walk-yard.js`, `walk-yard-parts.js` | the hangar, the mast, the gates, the lifts' tube, the pads' lamps: one material; their shapes, without three.js |
| `walk-shade.js` | the shadows on the plates, and the light out of the hangar and the hatch |
| `walk-ball.js` | the ball's path and the Earth's |
| `walk-land.js` | the land told to the core from the near world's plan (`world.plan`, `ground-solid.js`) |
| `terminal.js`, `terminal-gas.js`, `terminal-type.js` | the screen in the hangar, its gas, its letters |

What the near world gives the walk: `world.open`, `plan` (groundAt, wetAt, solids, placeAt), `scene`, `setLight`, `update`,
`before(renderer, camera)`, `exposure`, `skyWindow`, `jump()`, `near.shades.casters`, `far.light`.

## To look

The page in a browser at `?world=open&walk=craft` (on the pad), `&walk=floor` (by lift 1), `&walk=lift` (at the hub), `&q=low`
to `ultra`. `window.orbitSketch.ctx.walk` has `v` (the state: `v.core.put(s, c)`, `v.look`), `start`, `stop`, `frame(dt)`.

## Next

People and machines at work on the deck; a swim; a bicycle along the floor, lighter antispinward; a windsock and the
anemometer turning in the breeze.
