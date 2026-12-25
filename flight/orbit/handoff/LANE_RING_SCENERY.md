# CONTINUE — ring-scenery lane (master copy; the pushed one is flight/orbit/handoff/LANE_RING_SCENERY.md)

Read this first after a break; then `git log --oneline -15`, `git status`, `git fetch origin`.
Updated 2026-12-23 ~23:10 UTC.

## The task in short
Branch `lane/ring-scenery`, repo a32x-cbt, everything in flight/orbit. One lane of a parallel push on Runway to Ring. Integrating
session: session_01E4nrb6dFnatXPkspSD5nCm (report with claude-code-remote send_message, under 300 words: branch and head, what works
with measured numbers, what does not, files touched outside the lane, what is next). Nobody watches: decide, do not ask. Aim: the open
Ring (`?world=open`, `ctx.core.ringAir.open`) as "the picture that sells the whole thing", judged as an art director, by looking.
Mine: web/src/ring.js, ring-*.js (not ring-air.js), paint.js. Others: main.js core.js features.js CMake (integrator), walk-world.js
ground-*.js (ring-ground), craft*.js glow.js fx*.js pipeline.js quality.js (craft-fx). Touch others small, and list it.
Binding rules: deterministic from readouts and seeds; `build/orbit_run 10 760` ends 7b2cae00; a test with each promise, shown able to
fail (scratchpad mutate.mjs); nothing ported, no third-party file; MIT only; one HTML page from file://; original design, nothing
recognisable from a film or game; no personal names, e-mails, AI model names in files; say "the owner"; low no slower, medium/high up to
about a third more; nothing outside the deck over 25 m; the air's formula typed nowhere (airTable). Roofed world must draw as before.
Git: commit early, push every time (`git push -u origin lane/ring-scenery`), "wip:" where unfinished, NO pull request, no screenshots in
git, merge origin/orbit-sketch before a handover. Trailer lines as in the commits so far.
The user asked (2026-12-23): keep this file current and durable, re-read it after a compaction, and go on at the highest quality.

## State
- 2150156 gated and reported (first handover, 23:05): ctest 275/275 native and wasm, 45/46 page files (earth-half fails on orbit-sketch too).
- af69a39 pushed, not gated: after a cold review by a subagent: walls = giant order of 360 arches (a degree each, numbered piers), blocks as
  solids (ring-wall-plan.js -> ring-walls.js), deck in its own module (ring-deck.js), dusk() by the hour only, fillLight's bounce sign fixed,
  Sun 1.8, haze 0.4, tree/house shadows (ring-trees.js, ring-built.js), fronts (ring-fronts.js = ground lane's ground-house.js rule).
## To do (order)
1. Water: reflections less cut out, wake, brown patches. 2. Hull/exterior, hub, spokes from outside (open world only). 3. Things on the
deck's aprons (|c| > 402; the walk lane has a hangar s 2040-2100 c 90-142 and a mast s 2024 c 176: keep off). 4. deck-view.js pad numbers
turned half round. 5. mist at the Ring's dawn, fireflies/lanterns, edge line of the air. 6. look at high, ultra, low; trams, sheep, craft's
shadow. 7. measure (scratchpad table.sh, time.mjs), README table + section, INVARIANTS rows, tests, gate.sh, cold review again, report.
## Tools (scratchpad)
look.sh <out> <tier> <places> [<places>] (two browsers; places in shots.mjs and more.mjs), gate.sh (runs on a worktree copy gate-wt),
mutate.mjs [filter], prof.mjs, meshes.mjs <tier>, time.mjs, table.sh, make.mjs. Build: cd flight/orbit; node web/tools/build.mjs --core
build-wasm/orbit_core.js --core-js build-wasm/orbit_core_plain.js. Browser tests: NODE_PATH=$(npm root -g). Before-page: shots/before.html (febed09).
