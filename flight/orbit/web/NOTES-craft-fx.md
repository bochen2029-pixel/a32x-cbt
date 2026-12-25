# Resume: the craft-fx lane

A prompt to pick this lane up cold: after a compaction, on another machine, or by another session. Read it
first, then `git log --oneline -15`, then go on from "Next". Kept up to date at each milestone; the last line
of "State" says when.

## The job

Runway to Ring's graphics of the craft and what the flight does to it (`flight/orbit`, three.js), on branch
`lane/craft-fx`, one lane of several merged by an integrating session (id `session_01E4nrb6dFnatXPkspSD5nCm`,
reached with the claude-code-remote `send_message` tool; report under 300 words at each milestone). Owned here:
`web/src/craft*.js`, `glow.js`, `fx*.js`, `pipeline.js`, `quality.js`, and the entry's drawing in
`return-view.js`. Anything else touched is kept small and listed in the report. Commit early, push after every
commit to this branch only, no pull request, no screenshots committed. The bar: a picture that looks like
programmer art is not done; the owner wants the graphics as a whole better, so be ambitious.

The list, in order: (1) the craft; (2) the plume by the pressure round it, following gimbal, swivel and
throttle, lighting the craft, the runway and the deck, dust where it strikes a floor in air; (3) wing-tip and
leading-edge vortices and lift condensation at high attack and high g, contrails between about 8 and 12 km,
tyre smoke, brake glow, heat haze; (4) the entry: a plasma sheath on the belly, a wake, tiles glowing and
cooling, flashes over the cockpit; (5) the small thrusters' puffs in vacuum; (6) navigation, strobe and
landing lights that light the ground. Stretch: a cockpit to fly from, a chase camera with weight, a flyby
camera, wreckage. **Not ours:** everything of Mach 1 (the vapour cone, shock waves, the shake) went to the lane
`sonic-boom`; it wants a screen-space distortion pass, so `pipeline.js` must offer a slot others can write
offsets into, skipped when nothing writes, and the report must say how to use it.

Binding: the page draws from the core's readouts and seeds only, never an unseeded random number; pure maths in
`fx-math.js`, tested, each test shown able to fail; no third-party asset; no new runtime dependency; one HTML
file that opens from `file://`; low must not get slower, medium and high at most about a third dearer;
`flight/orbit/build/orbit_run 10 760` ends with hash `7b2cae00`; no personal names, e-mail or model names in
files; a paper or dataset used gets a row in `docs/provenance.md` 1h.

## How to build and look

    bash flight/orbit/tools/setup.sh                       # once: toolchain, both cores, the page (under 2 min here)
    cd flight/orbit/web && node tools/build.mjs --core ../build-wasm/orbit_core.js --core-js ../build-wasm/orbit_core_plain.js
    NODE_PATH=$(npm root -g) node tools/shoot.mjs --out /tmp/shots --only runway-rear,rotate [--q low|medium|high]
    for f in test/*.test.mjs; do node --test --test-timeout=900000 "$f"; done    # one file at a time

`tools/shoot.mjs --list` names the views. Four sessions run side by side on this machine; a shot takes 5 to 15 s.

## Decisions taken

- **The craft stays 34 m long**, not the 28 m the lane was given: the core's hard points (`deck.cpp`, `HARD`) put
  the probe at x 18, the nose at 15.5 and the ducts' lips at -17.8. The gear's contacts are `internal.h`'s `GEAR`.
- `craft-mesh.js`: a pure modelling kit (surfaces over a domain, cut by convex outlines into real openings;
  lathes, rods, boxes; bones as twelve-number matrices). `craft-shape.js`: the design's numbers, the heights
  `topY`/`lowY`, the fins, lights, thrusters, every bone's `pose()`, the nozzle's `mouth()`. `craft-parts.js`:
  builds two buffers, the craft (one skinned draw call) and the glass, at three details.
- One material for the whole craft (`craft-skin.js`): a zone number at each corner picks the pattern (panels,
  tiles, carbon, petals, rubber, screens), drawn in the shader so it is sharp at any distance. Painted edges are
  signed distances at the corners (`mark`), cut at nought in the shader.
- Bones are matrices written straight into the skeleton's texture; the skinned mesh is bound detached.
- No three.js lights are added (each would recompile every material): plume, plasma and lamp light on the craft
  are uniforms of its own material, and light on the ground is an additive pool.
- The gimbal: + pitch sends the exhaust up (nose up), + yaw sends it right (nose right).
- `deck-view.js`'s `jetParts()` and `dock-view.js`'s `probe()` draw what the craft now draws itself: they are to
  be skipped with one line each when the craft has its own.

## Numbers to beat (before this lane, at 1280 x 720; calls, triangles)

| view | low | medium | high |
|---|---|---|---|
| runway-rear | 45, 35.5 k | 57, 38.4 k | 63, 60.4 k |
| rotate | 45, 35.7 k | 57, 38.6 k | 63, 60.6 k |
| climb10 | 25, 16.6 k | 37, 19.5 k | 41, 40.4 k |
| orbit-sun | 61, 44.1 k | 73, 145 k | 78, 228 k |

Medium: entry 44, 23.3 k; final 42, 26.9 k; deck-hover 76, 141 k; deck-down 60, 139 k.

## State

- 2026-12-23, 23:05 UTC: second version. A subagent read the first version's pictures cold and wrote fifteen faults; all but
  the lens flares (sky.js, the earth lane's) and the split rudder are dealt with. New since the first: the cockpit
  (`craft-panel.js`), the craft's light printed as the Earth's is, the exhaust and the entry rewritten, the edge pass, the
  field lowered to the round ground (`main.js`), the exposure closing for an entry.
- Tests: `test_craft` in the core; in `web/test`: `craft`, `panel`, `fx`, `fx-page` (compiles every effect's shader at every
  tier: a comment once swallowed half a shader line and nothing but a picture showed it).
- `earth-half.test.mjs` fails on the main line at a2eb90a with or without this lane's work (the new Earth's; reported).
- Lessons: cast rays only where the gas is; one bone a corner needs one matrix fetched, not four; a sheet laid on the floor
  must be no bigger than what it shows; puffs keep their places in the picture's axes from the start point; the
  environment map is drawn from the printed Earth, so it must be taken back before the craft is printed; paint edges
  belong in the shader as curves, never interpolated from corners; an edge blur must leave letters alone.

## Next

1. The stretch list: the chase camera's weight and a flyby camera (`main.js`, `cameraPose`; the sonic-boom lane moves that
   camera too: read `boom-view.js` first), wreckage that is more than a stop, a split rudder on the roll-out.
2. The open Ring's deck: look at the exhaust's last fifty metres there (`?world=open`), with the air's readouts live.
3. High and ultra: look at them (the Sun's shadow map on the craft), and time them again.
