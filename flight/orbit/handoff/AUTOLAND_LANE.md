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

## 1b. The second brief: a way solved as it is flown, down through deep air (24 December, 19:48 to 20:22)

**Read `handoff/DEEP_AIR.md`** (on integration/wip and lane/ring-air): the owner's idea and what is decided. The integrating
session's words to this lane, whole:

> on top of my last message and more important than its second and third points: the owner looked at a picture of you on the final
> (1.2 km out, 79.9 m up, "AIR begins 30 m below, 0 %") and has an idea. Read flight/orbit/handoff/DEEP_AIR.md [...]. In short: the
> Ring's air becomes deep, almost vacuum at your fix and thickening all the way to the floor (ring-air pushes the function to
> lane/deep-air within the hour and tells you), and the autoland is to figure the way out and solve it in real time, all the way
> down, visibly: from anywhere, one key; starting on the drive and thrusters in nothing, the wings taking the weight share by share as
> the air comes up, drag doing the braking, then up onto the jets and down; the rest of the way solved again a few times a second from
> where the craft really is, in the air and wind it really has. So: (1) as I wrote, first the refusal-or-stop where it is called from
> the middle of something else (attack ring 7015, 7051 with crews), while the air is being made. (2) Then the way down through the deep
> air: choose the speeds so that the wings really come into it (come in faster if that makes the landing better; clearances, loads,
> comfort and reserve stand), re-solve as you go, and write out for the display what it needs: the solved way ahead (points), the
> foreseen touch (where, when, how fast), how often and how well it was solved, and who carries the craft now: wings, drive,
> thrusters, as shares of its weight in the Ring's frame; agree the readouts with autoland-display. Pools as before, in still air and in
> a wind, held out too. The deck's crew and the departure must still work. The carrier's approach (05cb3c8) is perhaps your start for the
> faster way in. Report when the first landing through the deep air works, with its numbers.

**The air** (ring-air's words): merge c1041a3 from `lane/ring-air` (the function alone); since then 8514014, 53df024 and later have the
rest. Density over the floor's: exp(-h/75) (1 - (h/300)^4)^2: 0.045 at 200 m, 0.257 at 100, 0.448 at 60, 0.67 at 30, 1 on the
floor, exactly 0 from 300 m. One temperature; it turns with the Ring; `oc_ring_air` as before. `OC_AIR_TOP_M` is 300,
`OC_AIR_SCALE_M` 75; `OC_AIR_PLATEAU_M` and `OC_AIR_SKIN_M` are gone. What it turned red of this lane's: `the_air_comes_at_fifty_metres`,
`tracks_the_path`, `comfort`, `waves_off_and_lands`, `from_anywhere`, `from_all_over_the_wheel`, both pools, `scene.starts_in_balance`
(`autolandAtFix` is balanced for no air).

**The readouts, as autoland-display has them** (its page is built on exactly these, `web/src/autoland-way.js`, with a made-up solver;
told if one is renamed). Appended to `oc_autoland_out()` after OC_AL_FD_VERTICAL, in this order, valid whenever the craft is on the
approach, by hand too where possible:

- OC_AL_UP_AIR, UP_DRIVE, UP_RCS: m/s² toward the Ring's axis, what the air on wings and body, the drive and the small thrusters each
  push with, signed, of the step as flown, so that they add up to the weight; OC_AL_BACK_AIR, BACK_DRIVE, BACK_RCS: the same
  against the craft's way over the floor; OC_AL_TURN_AIR: 0 to 1, the surfaces' share of the turning moment asked for;
- OC_AL_SOLVE_N (ways solved and taken up since it was asked for), SOLVE_AGE (s), SOLVE_STATE (OC_AL_SV_NONE 0, SOLVED 1, HELD 2: the
  last try was no better, or failed), SOLVE_MOVED (m: the most the new way differs from the one before at the same place);
- OC_AL_TOUCH_T (s from now, 0 none), TOUCH_S, TOUCH_C (m from the pad's centre, + spinward, + toward +axis), TOUCH_SINK (m/s),
  TOUCH_SPREAD (m, one standard deviation or a bound: say which);
- `const double* oc_autoland_way(void); int oc_autoland_way_len(void);` OC_AL_WAY_NODES 32 rows (unused: T = -1) of
  OC_AL_WAY_FIELDS 6: T s from now, S m of floor to the pad (as TO_GO), H m over the floor (centre of mass), C m across, SPEED m/s
  over the floor, PITCH degrees nose up from the floor. The first row is the craft now, the last the touch;
- if the crew learns them: OC_AL_LEARNT_THRUST (fraction off nominal), OC_AL_LEARNT_WIND (m/s).

What autoland-display saw of the present law in the deep air: from the fix and the hub it lands as before (0.25 m/s, 1,182 kg
against 1,370, at most 0.92 dots off); taken by hand for 5 s at 2.6 km and handed back it pitches to -24 degrees against the wings'
lift, runs 8 m/s fast, waves off and climbs 40 m over the path nose 30 up (its `web/test/autoland-core.test.mjs`).

## 2. What to read, in order

`handoff/RING_AIR_SPEC.md` §4 and §6 (the design and the tests' numbers); `core/deck_internal.h` (the hands the
autoland flies with), `core/deck.cpp` (why each is as it is), `core/deck_plan.h` (the plans), `core/fd.cpp` (the
director's shadow), `core/orbit_core.cpp` from `stepOnce` on (the step and `oc_auto`), `test/test_deck.cpp` to
line 330 and its Monte Carlo (the pattern the pools follow), INVARIANTS.md, the README's deck sections.

## 3. Design decisions, with their numbers

All flown on the core in the open Ring's own shape and air (the ring-air lane's, merged). The numbers are
`test/test_autoland.cpp`'s as it prints them; run it before quoting any.

1. **The spec's path does not suit the craft.** Its 6° path with a constant 2.05 then 1.18 m/s² needs the thrust to lean
   back 30.8° from the vertical at the fix and 10.6° at the decision point, with a step there. The swivel stops at
   straight down, so the craft would pitch 31° nose up, past the spec's own 30°, and jerk at the decision point.
2. **So the lean is what is held, not the deceleration.** 13° back all the way down; the slowing grows by itself as the
   weight comes on; both eased to nothing over the last 8 s (a smoothstep). The cabin sits at a constant 15° nose up, so
   the swivel (88°) does the fine work and the push is always through the seat. At the fix the floor's curve puts the pad
   15° above the horizontal: the nose points at it.
3. **3° path; the fix at 200 m and 80 m/s, 3,435 m out; the decision point at 60 m and 47.6 m/s, 763 m out; the hover at
   20 m.** 72 s from the fix to the hover. The contract's OC_AL_GLIDE_DEG went from 6 to 3 and OC_AL_DECIDE_SPEED from 30
   to 47.6 (the integrating session has been told).
4. **The reference is a clock, not a speed looked up by place.** The craft's offset from the path when a phase begins is
   carried in the reference and eased away with its speed, its pull and its jerk all bounded (`tick`): no phase starts with
   a step. Near the ground, sinking, comfort gives way (`hardness`). The feedback is the deck hover's own, so the end of
   the path is that hover.
5. **The wave-off is the same approach 40 m higher**: it keeps the schedule and stops in a hover over the pad at 60 m, over
   the air, then goes down from there.
6. **The capture** is one convex plan (`planRamped`, deck_plan.h: the force runs straight from node to node, so its rate is
   bounded everywhere) solved by `core/socp.*`, ending as the final begins, force and all; at most 9 m/s², 1 m/s³ (0.6 in
   its last 18 s), and a push that turns no faster than 4°/s, because the cabin turns with it. That last is a cone about
   the ways of the plan before, so a plan is chosen with its turn free and made again three times about its own ways. 17
   plans in the choice, one a step (0.34 s).
7. **Every way is looked at whole before it is flown** (`planClear`, `transferClear`): 30 m clear of every part of the Ring
   by the core's own contact, the solar arrays as the drum they sweep. A plan that is not: the hold point first; that way
   not clear either: refused (OC_DECK_NO_PLAN), or given back to the pilot within a second. The way to the hold point is
   flown ahead to its end, as the craft goes now.
7a. **Joined over the deck or part way down, the whole landing is flown ahead on a copy** (`landsFrom`: `stepOnce` until it
   stands on the pad), and refused if it is not one, or would leave less than the reserve. Only then is the craft touched. With
   the guard on and the craft out of order (`ringGuardHolds`) that look waits: the guard brings it to order, and its crewBegins
   makes the same call again from there (K10).
7b. **Out of hand, it is stopped first and then flown** (`wild`, `thrown`, `steady`): the passengers' law sheds a craft's turn at
   3°/s² and its pull at 0.8 m/s³ (0.3 across), and by then the craft was over. Steadying has no memory: the deck crew's hover
   gains, at up to 2.5 m/s² along and across and 4 up; the drive held up while the craft is far over, because it feeds the roll
   jets; the turn slowed in time for them. The reference goes along, and is taken up from the craft when it sits still. In
   flight it comes in only past what any flight in good order lags its reference by (24 m and 3 m/s along, joined 20 m/s fast
   from 4,300 m out; 5 m and 1 m/s up or across), so those flights are the same to the bit with it and without.
8. **By place, for a person** (`cueAt`, `autolandByHand`): the cues and the director have no clock and no memory, so a hand
   flight is never chasing a reference. In the open world the deck hold lets the craft sink faster the higher it is, or the
   path could not be flown by hand.
9. **The crew knows the Ring's air** (`lessAir`, ring-air's), or its model learns the wing's lift as thrust and it flies
   the conversion 4 m low.

Traps already fallen into: a force node left free at the end of a long interval is a push all along that interval; a cone
on a node where nothing pushes stalls the solver (status 5, sigma far over |u|, hence `lossless < 0.1`); quiet and way
depend on each other, so the time to turn never shrinks between the goes; a replan inside 8 s of the push turns the cabin
at 10°/s; a State is 17 kB and WebAssembly's stack 64.

## 4. Where it stands

| | state |
|---|---|
| the law from the fix, wave-off, the hand-over to the pad | done |
| the capture, mode 7 from orbit, the hold point, the port, inside the wheel, over the deck, part way down | done |
| refusals, reserve, every readout, `oc_autoland_pad`, `oc_autoland_waveoff` | done |
| the flight director's shadow (OC_FD_PH_AL_CAPTURE, FINAL, CONVERT, DESCEND) and the cues by place | done |
| the start point at the fix (OC_SCENE_APPROACH, in pads-scenes' `core/scene.cpp`) | done |
| stretch: the departure (`oc_autoland_depart`), any pad, taken part way down, the carrier's manner (`oc_autoland_manner`) | done |
| called in the middle of something: steadied, looked at, flown or refused | done (24 December) |
| `test/test_autoland.cpp`, 34 tests; the development pool, draws 1 to 100, and the held-out one, 40001 to 40100: all land | done |
| each test shown able to fail: `.lane/autoland/mut_autoland.py`, 69 breakages | see §6 |
| README, INVARIANTS.md (O26 to O29, O39, O40, G50 to G55), the spec's section 4 as built | done |
| an independent review of 16a0413 | came on 24 December; what became of each finding is in §8 |
| the held-out pool | flown once by the integrating session on 9105b34 (100 of 100), and since then by the suite like any other test |
| the gate on the final head, both builds and the page; the handover report | see §6 |

Nominal, from the hold point, any pad: 213 s, 1,364 kg; the coast at 22 s, the fix at 125, the decision point at 165, the
hover at 194; sink 0.25 m/s, 0.00 m off; at most 1.02 m/s³, 5.5°/s, 1.06 g, the push within 3.4° of the seats; 79 m clear.
The way out 191 s, 1,250 kg. As onto a carrier 151 s, 1,036 kg, 1.30 g.

**Contracts changed:** told to the integrating session on 23 December, but for the last line of these: GLIDE 3, DECIDE_SPEED
47.6; `oc_autoland_pad(pad)`, `oc_autoland_waveoff()`, OC_AL_PAD_LATE_S; four OC_FD_PH_AL_* phases and their labels in
`web/src/fd-hud.js`; the pilot's deck hold sinks faster from higher in the open world; OC_AL_REFUSED also says why a craft was
given back. **And to tell:** `oc_autoland_depart()`, OC_AL_PH_LIFT, CLIMB, AWAY (10 to 12), OC_AL_HOME_KG;
`oc_autoland_manner(manner)`, OC_AL_AIRLINER, OC_AL_CARRIER. The page has nothing that asks for either yet.

**Files touched outside this lane's:** `core/scene.cpp`, `test/test_scene.cpp` (the start point at the fix),
`core/dock.cpp` and `core/internal.h` (dockSafeAim from a place and a time), `core/ring_guard.cpp` (`ringGuardHolds`, one line), `CMakeLists.txt` (WebAssembly's stack),
`web/src/autoland-hud.js` (two numbers, and why it is refused over the deck), `web/src/fd-hud.js`, `web/test/fd.test.mjs` (the director's phases),
`web/src/scenes-cards.js` (the approach's card), `test/test_invariants.cpp` (FdState's size).

## 5. How to build, test and compare

From `flight/orbit`: `bash tools/setup.sh` on a new machine; `cmake -S . -B build && cmake --build build -j4` (sources and
tests are found by themselves, so configure again after adding one); `ctest --test-dir build -j4` (about 4 minutes; 319
tests); one test by name: `build/test_autoland comfort`. For WebAssembly `source ~/toolchains/emsdk/emsdk_env.sh`, then the
same in `build-wasm` (6 minutes); then the page, `node web/tools/build.mjs --core build-wasm/orbit_core.js --core-js
build-wasm/orbit_core_plain.js`, and its tests: `cd web; for f in test/*.test.mjs; do node --test --test-timeout=900000 "$f";
done` (7 minutes). Two things must never move: `build/orbit_run 10 760` ends with hash 7b2cae00, and `build/orbit_fingerprint`
prints what it does at febed09 (20 s): the deck crew's flights to the bit. The mutations: `python3 .lane/ring-air/mutate.py
.lane/autoland/mut_autoland.py <a scratch folder>` (10 minutes); a mutation's old text must stand in its file exactly once.

## 6. Next, in order

**Now: §1b, the deep air.** Its point (1) is done (90420da). What follows here is the message before it (24 December, 19:39): in this order, (1) the autoland called from the middle of something
else must refuse, or first stop the craft and then fly it, with a test; (2) the way out and the carrier's manner only if nearly
done; (3) no placeholder left in the README or INVARIANTS.md; then hand over and stop: the week's allowance has to last the week.

1. (1), (2) and (3) are done. The mutations again, all of them; the whole gate on the head merged with origin/integration/wip;
   the handover report, under 300 words. Then stop.
2. After that only as asked for: the page's commands for the departure and the manner have no lane yet.

Seeds the deck's pools have used: 1 to 100, 9001 to 9100, 20001 to 20100, 30001 to 30100. The autoland's tests use 1 to 100
(and 1 to 40 of them with winds of the same number, for the way out and the carrier's).

`web/test/earth-half.test.mjs` fails on origin/orbit-sketch at a2eb90a by itself, with its own core: not this lane's.

## 7. Found on the way

- `deckAfterStep` counts the autoland as the crew: the drive learnt, the delta-v summed, the craft handed to the pilot on
  the pad, unless it is on its way out.
- The deck hover's descent term (0.45 m/s² of easing) is on whenever the sink is over 0.3 m/s, so its steady 2 m/s
  is flown at 1.63. Left as it is for the deck crew; the autoland eases only while the profile does.
- The deck's own crew, asked for from beside the hub or among the radiators, plans with no knowledge of them: it struck
  something in 19 of 123 starts there (G50). Its flights must not move by a bit with the open world off, so that is left.
- `oc_auto(mode)` returns at once when that mode already flies: whatever is to be asked of the autoland while it has the
  craft needs a call of its own.

## 8. The review of 16a0413, and what became of it

Its own programs, and one that sweeps all of them over four processes (`mid.cpp`), are not kept; the tests are.

1. Taken while turning or being pushed it crashed (36 of 39 calls while banking over the pad). **Cured**: 7b, and
   `called_in_the_middle_of_something`. Swept: the stick held over at four heights on either hold, 640 calls, 554 taken, all land;
   given back by a hand that had been following the cues, 504 of 504; after any stick for up to 8 s on the way in, 522 taken of
   692, all land; a thousand craft tilted up to 60° and turning up to 40°/s anywhere on the way in or over the deck, 899 taken of
   985, all land.
2. Thrown upward to a kilometre and more by the same. **Cured**: at most 78 m, for a craft already going up at 24 m/s.
3. The hover had no way out of a large error. **Cured** for throws (`thrown_about_it_is_steadied`); G54 and G55 are what is left.
4. The way to the hold point not looked at from outside the wheel: 50 of 240 struck. **Cured**: 53 refused, none strikes
   (`looked_at_to_the_hold_point`).
5. Joining the final under a yoke not looked at. **Cured** by 7a: 1,279 joins taken from up to 115 m above the path, none strikes.
6. Taken over the deck too fast to stop. **Cured**: 672 calls at 3 to 24 m/s, 640 taken, all land.
7. The reserve not kept for a landing joined on the way. **Cured** by 7a, to 2 kg (`keeps_the_reserve`).
8. The time and the propellant left wrong off the usual way in (63 s and a tonne). **Cured** to 8 s and 17 %, and said so.
9. A craft thrown at 3 m/s in the coast flown into the floor: not since 9105b34 (30 throws, none strikes; 12 given back).
10. Words that claimed more than was so: put right in the README, INVARIANTS.md and here.
