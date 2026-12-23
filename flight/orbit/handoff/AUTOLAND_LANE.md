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

Those marked *flown* are measured on the core; the rest are a point mass's (34 t at the fix), to be replaced.

1. **The spec's path does not suit the craft.** Its 6° path with a constant 2.05 then 1.18 m/s² needs the thrust
   to lean back 30.8° from the vertical at the fix, 18.8° at 20 s, a step to 10.6° at the decision point. The
   swivel stops at straight down, so the craft would pitch 31° nose up, past the spec's own 30°, and jerk at the
   decision point.
2. **So the lean is what is held, not the deceleration.** The thrust leans back a constant 13°, and the slowing
   grows by itself as the weight comes on; both are eased to nothing over the last 8 s (a smoothstep). The cabin
   sits at a constant 15° nose up, eased off with the lean, so the swivel (about 88°) does the fine work and the
   cabin is still: the push is always through the seat. At the fix the pad is 15° above the local horizontal, the
   floor curving up, so the nose points at it.
3. **3° path, the fix 3,200 m out, 188 m up.** 69.4 s, 761 kg, 81 m/s at the fix, 42.7 m/s at the air's top, jerk at
   most 0.42 m/s³, pull 0.39 g growing to 1 g. (Lean 11°: 839 kg; 15°: 702 kg; a 6° path: 799 kg.) The fix lies
   beyond the spoke and yoke 2,618 m spinward of the deck's centre for all three pads, so that the capture's burn is
   wholly in the clear between yokes (2,618 to 7,854 m) and the final passes under the yoke, 136 to 178 m up under
   its 300.
4. **The reference is a clock, not a speed looked up by place.** The schedule is a table worked back from the hover
   point; the craft's offset from it when the final begins is carried in the reference and eased to nothing,
   critically damped, so that no phase starts with a step. The feedback is the deck hover's own (0.09 and 0.6 along
   and across, 0.3 and 1.0 in height), so that the end of the path is the deck crew's hover, with nothing to hand over.
5. **Comfort is held by construction and tested.** The feedback's acceleration is slewed at a bounded jerk; sideways
   corrections up to about 0.35 m/s² are the small thrusters', so the wings stay level; the descent's start is ramped
   (the deck crew's steps its sink by 2 m/s). The limits tested are chosen, and said to be.
6. **The wave-off flies on.** Stopping where it is would leave up to 3 km to hover at 6 m/s, tonnes of propellant. It
   levels at 60 m, or climbs to it, above the air, keeps the same slowing schedule to a hover over the pad, and takes
   the pad from there.
7. **The capture.** One plan, as the deck crew's, ending at the fix with the final's own force; force ramped linearly
   between nodes (first-order hold) so that its rate is bounded where the deck crew's steps; at most about 1 g; 90 m off
   the plane among the spokes, for RA10's 30 m; belly first, nose coming down to 15° at the fix.
8. **Refused** with the roof on (the open world off), under the reserve, and wherever the deck crew is refused.

## 4. Where it stands

| | state |
|---|---|
| the deck's helpers in `core/deck_internal.h` (oc::deck), `vectored` split into `allocate` and `push` | done; hash 7b2cae00, `orbit_fingerprint` and all 45 deck tests' output the same bytes; 203 native tests green at 2dce3c7 |
| contracts commit on origin/orbit-sketch | not landed at 21:22 UTC, 23 December |
| origin/lane/ring-air (the open world, the air) | not there yet |
| the law from the fix | being written: `core/autoland.cpp` |

## 5. How to build, test and compare

From `flight/orbit`: `bash tools/setup.sh` on a new machine; `cmake --build build -j4`;
`ctest --test-dir build -j4` (about two minutes; the deck's 45 are a minute of it); for WebAssembly
`source ~/toolchains/emsdk/emsdk_env.sh`, then the same in `build-wasm`. To show the deck crew has not moved: build
`orbit_fingerprint` and `test_deck` at febed09, keep their output, and `cmp` with the same from the head (20 s, and a
minute with the tests run four at a time by name).

## 6. Next, in order

1. FINAL, CONVERT, the hover, descent, touchdown and WAVE-OFF from a state set at the fix (RA9, RA11, RA15, comfort).
2. The contracts and the open world merged; the hooks for mode 7.
3. CAPTURE from the hold point and the hub's port; RA8 on the three pads, RA10, RA12, RA13; refusals, reserve, readouts.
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
