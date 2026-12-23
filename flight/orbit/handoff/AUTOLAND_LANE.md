# The autoland lane: where it stands, and how to pick it up

Working notes of the lane that builds the autoland (branch `lane/autoland`), kept up to date at each
milestone so that whoever takes it up, on a new machine or with none of the talk that went before,
can carry on from here. Read this first, then the files in §2, then `git log origin/lane/autoland`.
Everything a player or a developer needs lives in the README, INVARIANTS.md and the spec; this file is
only for the work in progress, and goes when the lane is merged for good.

**To resume:** read §1 to §4; run `date; git fetch origin; git status; git log --oneline -5`; look at §6
for what is next; do it; bring §4 to §7 up to date in the same commit as the work.

## 1. The brief, in its own words

> "Nobody is watching you: decide, don't ask. Aim for work the owner will be delighted to fly, not for a
> minimum."
>
> Lane: autoland (C++ core). Branch `lane/autoland`.
>
> Build the autoland, OC_AUTO_AUTOLAND = 7: the craft flies into the open Ring as an airliner flies an
> approach, on a glide path fixed in the turning frame that follows the wheel's turn and curve, then
> converts like a jump jet to a hover and a vertical landing. `flight/orbit/handoff/RING_AIR_SPEC.md` is
> the design: you build section 4 and its steps A5 to A8, with tests RA8 to RA13 and RA15.
>
> 1. The law from a state set at the final approach fix: FINAL, CONVERT, the hand-over to the deck crew's
>    hover, descent and touchdown, and WAVE-OFF. Start here at once. deck.cpp's helpers (overOf, navOf,
>    forceFor, vectored, hover, crewDescent, padOf ...) sit in an anonymous namespace: move what you need
>    into core/deck_internal.h without changing behaviour. The deck crew's flights must not move by a bit.
> 2. The open world's shape (no roof, no bulkheads) comes from the ring-air lane, on origin/lane/ring-air,
>    within about an hour. Merge it as soon as it is there; until then test the law where the roofed shape
>    does not get in the way, or on a local switch of your own.
> 3. CAPTURE from the hold point: deck_plan's end made a parameter (the gate now, the fix for the
>    autoland), planned among the spokes and the yokes. Engage from anywhere the deck crew can be engaged,
>    the hub's port included.
> 4. The refusals, the reserve, the readouts of orbit_autoland.h all filled in, and the flight director's
>    shadow (fd.cpp) so a person can fly it on the cues.
> 5. Monte Carlo pools as the deck's (drive, mass, swivel, navigation wrong): a development pool, and a
>    held-out one run once at the end; report both honestly, crashes and all. Record the propellant and the
>    time; the spec estimates 1.28 t and 200 s.
>
> The spec's numbers are an estimate by a point mass: improve them where flying the real craft says so, and
> write in the spec what changed and why. It must look and feel like an airliner coming down an approach,
> smooth, wings level to the floor, no jerks at a phase change: hold the jerk and the attitude rates to
> what a passenger would accept, and test that.
>
> Stretch, in this order: a departure to match (up off the pad and out along the curve, in the open world);
> any pad by choice; the autoland engaged by a pilot part way down the approach; a tighter, faster "carrier"
> profile as an option.

The owner has since asked, twice, for the highest quality rather than the quickest finish, and for these
notes to be kept current.

**Contracts.** A commit titled "contracts: ..." lands on origin/orbit-sketch: headers, state, hooks,
readouts, exports, test files, page modules and keys, wired empty for every lane. Rebase onto it before the
first change to any shared file. Its headers are the contract between the lanes; to change one, change it and
tell the integrating session.

**Who owns what.** ring-air: core/ring_air.*, core/dock.cpp, deckBand() and the gear's contact in
core/deck.cpp, the air in orbit_core.cpp's localOf and deriv. autoland (this lane): core/autoland.*, the rest
of core/deck.cpp, core/deck_plan.*, core/socp.*, core/fd.cpp. thrust-vectoring: core/tv.*, liftDrag,
airMoment and pilot() in orbit_core.cpp, web/src/tv-*.js. walk: core/walk.cpp, web/src/walk-*.js,
terminal.js. pads-scenes: core/scene.*, web/src/input.js, pads*.js, scenes*.js, hud.js, web/index.html.
ring-scenery: web/src/ring*.js, paint.js. craft-fx: web/src/craft*.js, glow.js, fx*.js, pipeline.js,
quality.js. earth: web/src/earth.js, air.js, land.js, sky*.js, moon-face.js, web/data. autoland-display:
web/src/autoland-*.js, ring-air.js, deck-view.js, deck-hud.js, tour*.js, map*.js. sound: web/src/sound*.js.
unreal: flight/orbit/unreal/, handoff/UNREAL_PORT.md, FIRST_SLICE.md. The integrating session: main.js,
core.js, features.js, CMakeLists.txt, internal.h, orbit_core.h. Touch another's file as little as can be, and
list it in the report.

**Rules that bind.** Whole 0.02 s steps, no clock, no unseeded random number, all state in oc::State and in
the hash, a run stopped and resumed the same as the straight one. With the new features off nothing changes:
`build/orbit_run 10 760` ends with hash 7b2cae00. A test with each change, each shown able to fail. A test
states physics or a promise. Say what is measured and what is chosen; no number that was not run. Implement,
do not port; nothing GPL, LGPL or CC BY-SA; no asset that code did not make; a new outside source gets a row
in docs/provenance.md §1h. A refusal says why in a readout. No name or design from a film or game, no claim of
a real vehicle's fidelity. In files "the owner", "they"; no personal names, addresses or AI model names.
Comments say why, in plain English. Do not read or copy from the account's other repositories.

**Git.** Push after every commit, only to `lane/autoland`; no pull request (the integrating session has one);
no force-push; if a push is refused, fetch and merge the branch, then push. Bring in origin/orbit-sketch when it
moves in a way that touches this lane, and before handing over.

**Handing over.** A solid first version, then the stretch list. The gate, on the head merged with
origin/orbit-sketch: `ctest` native and WebAssembly all green; every page test green one file at a time
(`cd flight/orbit/web; for f in test/*.test.mjs; do node --test --test-timeout=900000 "$f"; done`); a README
section (what it does, its numbers, how they were measured); INVARIANTS.md rows for what it promises and the
gaps. Before calling it done, a fresh agent attacks the work with the brief, and what it finds is fixed. Then a
report to the integrating session (the harness's send_message, to the parent session), under 300 words: branch
and head, what works with its measured numbers, what does not, files touched outside this lane's, what is next.
Report at the first handover, at each later milestone worth merging, and at once if blocked.

## 2. What to read, in order

`handoff/RING_AIR_SPEC.md` §4 and §6 (the design and the tests' numbers); `core/deck_internal.h` (the hands the
autoland flies with), `core/deck.cpp` (why each is as it is), `core/deck_plan.h` (the plans), `core/fd.cpp` (the
director's shadow), `core/orbit_core.cpp` from `stepOnce` on (the step and `oc_auto`), `test/test_deck.cpp` to
line 330 and its Monte Carlo (the pattern the pools follow), INVARIANTS.md, the README's deck sections.

## 3. Design decisions, with their numbers

Those marked *flown* are measured on the core, so far on local stand-ins for the open Ring's shape and air (§4).

1. **The spec's path does not suit the craft.** Its 6° path with a constant 2.05 then 1.18 m/s² needs the thrust to lean
   back 30.8° from the vertical at the fix and 10.6° at the decision point, with a step there. The swivel stops at
   straight down, so the craft would pitch 31° nose up, past the spec's own 30°, and jerk at the decision point.
2. **So the lean is what is held, not the deceleration.** 13° back all the way down; the slowing grows by itself as the
   weight comes on; both eased to nothing over the last 8 s (a smoothstep). The cabin sits at a constant 15° nose up, so
   the swivel (88°) does the fine work and the push is always through the seat. At the fix the floor's curve puts the pad
   15° above the horizontal: the nose points at it.
3. **3° path; the fix at 200 m and 80 m/s, 3,435 m out; the decision point at 60 m and 47.6 m/s, 763 m out.** A point mass:
   72 s, 780 kg to the hover point, 0.42 m/s³ at most, 0.38 g growing to 1 g. The contract's OC_AL_GLIDE_DEG went from 6
   to 3 and OC_AL_DECIDE_SPEED from 30 to 47.6 (the integrating session has been told). The final passes under the yoke
   2,618 m spinward of the deck's centre, 136 to 178 m up; the capture's burn is wholly in the clear before it.
4. **The reference is a clock, not a speed looked up by place.** The craft's offset from the path when a phase begins is
   carried in the reference (three equal lags, so its place, rate and acceleration all start as the craft's) and eased
   away: no phase starts with a step. The feedback is the deck hover's own, so the end of the path is that hover.
5. **Comfort is held by construction and tested.** The feedback slewed (0.6, 1.0, 0.4 m/s³), the cabin's turns at most
   5°/s and 3°/s², sideways up to 0.35 m/s² by the small thrusters so the wings stay level, the descent's start eased.
6. **The wave-off is the same approach 40 m higher**: it keeps the schedule and stops in a hover over the pad at 60 m, over
   the air, then goes down from there. *Flown*: shoved off seventeen ways it waves off and lands every time.
7. **The capture** is one convex plan (`planRamped`: the force runs straight from node to node, so its rate is bounded
   everywhere), ending as the final begins, force and all; at most 9 m/s², 1 m/s³ (0.6 in its last 18 s), and a push that
   turns no faster than 4°/s (a cone about the ways of the plan before), because the cabin turns with it. 85 m off the
   plane among the spokes. Out from the hold point nose at the hub, the push lifting the craft away through the seats;
   one slow turn in the coast; belly first into the burn; the nose comes down from 80° to 15° by the fix.
8. **The crew's model of its drive includes the Ring's air** (`airPush`, in the open world only), or it learns the wing's
   lift as thrust and flies the conversion 4 m low.
9. **Refused** with the roof on, under the reserve, and wherever the deck crew is refused (`landingBarred`, shared).

## 4. Where it stands

| | state |
|---|---|
| the deck's helpers in `core/deck_internal.h` (oc::deck); `vectored` split; refusals shared | done; hash 7b2cae00 and `orbit_fingerprint` the same bytes; 203 native tests green at 2dce3c7 |
| contracts (8acf1c7) merged | done |
| the law from the fix | written; *flown*: 87.5 s, 971 kg, at most 0.18 m/s³ to the hover; 100 of 100 draws off the fix land |
| the capture, mode 7 from the hold point | written; *flown*: 209 s, 1,357 kg (capture 122 s), clear of everything by 89 m, 1.07 m/s³ at most, sink 0.29 m/s |
| the open Ring's shape and air | the ring-air lane's, not in yet: flown on **uncommitted** stand-ins in `core/dock.cpp` (`touch`) and `core/orbit_core.cpp` (`deriv`, `localOf`), each marked DEV ONLY. Drop them when lane/ring-air is merged |
| tests, readouts of time and propellant, the director, the pools, the docs | not yet |

## 5. How to build, test and compare

From `flight/orbit`: `bash tools/setup.sh` on a new machine; `cmake --build build -j4`;
`ctest --test-dir build -j4` (about two minutes; the deck's 45 are a minute of it); for WebAssembly
`source ~/toolchains/emsdk/emsdk_env.sh`, then the same in `build-wasm`. To show the deck crew has not moved: build
`orbit_fingerprint` and `test_deck` at febed09, keep their output, and `cmp` with the same from the head (20 s, and a
minute with the tests run four at a time by name).

## 6. Next, in order

1. Engage from the port, from orbit, from inside the wheel, from over the deck; all three pads; the readouts in full.
2. `test/test_autoland.cpp`: RA8 (nominal), RA9 to RA13, RA15, comfort, hash covers the state, the header's numbers are
   the schedule's. They need the open world's shape, so they go in with lane/ring-air's merge.
3. Merge lane/ring-air; drop the stand-ins; fly it all again.
4. The development pool, tuned on; then one fresh held-out pool, once.
5. The flight director's shadow, with tests.
6. The README, INVARIANTS.md, the spec; the full gate; a fresh attack on it; the report.
7. The stretch list.

Seeds the deck's pools have used: 1 to 100, 9001 to 9100, 20001 to 20100, 30001 to 30100. The autoland's held-out pool
must be none of them, nor any flown here before the end.

## 7. Found on the way

- `deckAfterStep` counts only the deck crew's two modes as the crew: the autoland has to be added where the drive is
  learnt, the delta-v summed, and the craft handed to the pilot on the pad.
- The deck hover's descent term (0.45 m/s² of easing) is on whenever the sink is over 0.3 m/s, so its steady 2 m/s
  is flown at 1.63. Left as it is for the deck crew; the autoland eases only while the profile does.
