# Lane ring-air: working notes, to pick the work up again

Not part of the product: a working file of this branch. The integrating session drops `.lane/` when it merges
(this lane removes it before its last handover). **On resuming, or after a compaction: read this file first,
then `git log --oneline -15`, `git status`, `git fetch origin`, and the message box (ReadNotifications).**

Last brought up to date: 2026-12-24 23:10 UTC, handed over at that and stopped. **Read the message box before starting anything: twice in one evening it held
something that came first.**

## The task, in short

One lane of a parallel push on Runway to Ring (`flight/orbit`). This lane makes the open Ring real in the C++
core: `flight/orbit/handoff/RING_AIR_SPEC.md` steps A1, A2, A4 (sections 1 to 3; tests RA1 to RA6, RA14, RA16)
and decision D1, the open world's solid shape. Branch `lane/ring-air`, from `orbit-sketch`; push only there, no
pull request. The integrating session is session_01E4nrb6dFnatXPkspSD5nCm (send_message, under 300 words).

Order: (1) the shape, pushed and announced within the first hour, since the autoland lane waits for it; (2) the
air's force and air data in the turning frame, and the suck-down; (3) every readout of `orbit_ring_air.h`; (4) the
tests, each shown able to fail. Stretch, in order: where the jet strikes the floor and how hard; a gentle wind and
gusts in the Ring's frame, off by default; a craft flying fast through the layer.

Owned files: `core/ring_air.*`, `core/dock.cpp`, `deckBand()` and the gear's contact in `core/deck.cpp`, the air in
`core/orbit_core.cpp`'s `localOf` and `deriv`. Others' files: small changes only, listed in the report.

Rules that bind: roofed (the default), bit for bit as before (`orbit_run 10 760` ends 7b2cae00; `orbit_fingerprint`'s
3,985 lines have md5 4add6647b94a52c502dc90c39898ac97 natively at febed09); all state in `oc::State`, hashed; a test
with each change, shown able to fail; no number not run; nothing ported, provenance row for a new source; MIT only;
no personal names, e-mail addresses or model names in files; commit early, push after every commit.

Gate before handover, on the head merged with origin/orbit-sketch: ctest native and WebAssembly; every page test, one
file at a time; a README section; INVARIANTS rows with the known gaps; an attack by a fresh subagent, its finds fixed.

## Machine

- `bash flight/orbit/tools/setup.sh` once (done here; 5 min). WebAssembly shell: `source ~/toolchains/emsdk/emsdk_env.sh`.
- Baseline, untouched, at febed09: scratchpad `base/` (native build and `base_fp.txt`).
- Drafts: scratchpad `dev/`, a copy with stand-ins for the contract's names; experiments in `dev/exp/` (copies here in
  `exp/`, the core's draft as `draft.patch` against febed09). Native suite: 203 tests, 121 s on 4 cores.

## Where it stands

**The second call, 2026-12-24 19:48 UTC** (integrating session, for the owner; `flight/orbit/handoff/DEEP_AIR.md` has the decisions):
the open Ring's air is to be deep. Done, on this branch (no `lane/deep-air`: this lane pushes only here):
- [x] The function alone, c1041a3: exp(-h/75) (1 - (h/300)^4)^2, nothing from 300 m. `OC_AIR_TOP_M` 300, `OC_AIR_SCALE_M` 75; PLATEAU and SKIN gone.
- [x] All in the core that counted on fifty metres; what turned red and whose it is stands in DEEP_AIR.md. RING_AIR_SPEC sections 1 to 3,
      INVARIANTS O20 to O23, the README. `mut_air`, `mut_review`, `mut_deep` (7): all caught.
- [x] **Two faults of the guard with crews, in the page the owner had** (message of 20:15, read at 20:58): a crew called off the port was held
      for ever, an autoland given back on its way in was held till it fell out. The rule asked how the craft lay; now the core flies the crew
      ahead on a copy (`crewClears`, ring_guard.cpp; the autoland looks for itself when the craft is in order, `ringGuardHolds`). Also a
      crew called out of another crew's flight (`oc_auto`). Tables: `exp/crewtable.cpp`, `exp/crewtocrew.cpp`. `crews_on_wip.patch` is the
      mend alone for integration/wip 538357e.
- [x] The guard's last moments in either air: `exp/moments.cpp`.

What would come next, if asked: a guard that watches crews all the way (GK8); an "up" for thrust vectoring in the Ring (GV9).


- [x] D1, A2, A4, the jet's strike, the wind, the wheels, the walls and terraces; the review's nine findings. Handed over at
      81a110b (23:05 UTC); merged by the integrating session into integration/wip 2b6cca7, whose own cure of the false boom stays.
- [x] The gate at 81a110b: native 290, WebAssembly 291, page 44 of 45 (`earth-half` fails on the base alone, too); with the whole
      integration merged, native 350 of 350.
- [x] **Flying by hand inside the Ring on the page** (asked of this lane by the integrating session, 23:24): `web/src/ring-fly.js`,
      its test, small edits in ring-air.js, deck-view.js (pose), input.js (who moved the lever), main.js (`going`), features.js,
      scenes-cards.js (look 0). Found on the way: the hold leaned its tail into the floor low down (`LEAN_CLEAR`, deck.cpp).
- [x] **The guard's Ring half** (`core/ring_guard.cpp`, `ring_guard_state.h`, `test/test_ring_guard.cpp`, 18 tests; hooks in guard.cpp),
      behind the guard's one switch. A fresh reader of the code thought of five ways past it, each of which wrecked the craft when flown:
      no brakes on the wheels, a tank that runs dry over the walls' tops, a dry tank pushed by the small thrusters, the port's edge, a crew
      called while the craft falls. All mended (`a_reviewers_five`). On the final code: 440 flights of two minutes by the integrating session's
      attack (`atk.sh ring A B 1`), nothing struck; with crews called at random (`atk.sh ring A B 1 crews`) 7 of 260, each under a crew that
      had the craft (GK8). `mut_guard.py`: 12 of 14 caught; the two that survive are rules no flight here has needed.
- [x] Off the hold at 80 m/s and faster the craft goes over onto its wing by itself (`pilot()` in orbit_core.cpp, `off_the_hover_onto_the_wings`).
      It was pushed before the word to leave it out was read; the integrating session may drop it.
- [x] The README's open-Ring numbers under the merged aerodynamics; README and INVARIANTS (K8 to K10, GK5, GK8 to GK11) for the guard's Ring half.

**Told to stop here** (integrating session, 01:57 and 02:00: the owner's new week of usage is being spent, and they have not said whether the
lanes go on). Do nothing new before the owner or the integrating session asks. What would come next, if they do:
- The autoland called from over the deck or inside the wheel flies into a wall or the floor (5 of 260 flights), and taken up one second after
  hands off at the page's `approach` start it wrecks the craft with no guard at all (`exp/crewwatch.cpp`, before-numbers in both worlds): autoland's.
- A guard that watches crews too must know their own flight ahead as one of the ways, or it stops the take-off by a spoke (`crewwatch.cpp`).
- The spikes (GK9): take the craft at once and look on over the next steps. A step costs 0.4 ms native on the mean, a third more in WebAssembly.
- The nose held to 5 degrees on the wheels in the open Ring (tail strikes at 6); a wind on the page (`oc_ring_wind`).
- [ ] Nothing on the page sets the wind yet.

Tools: `quick.sh`, `mutate.py` with `mut_*.py`; `mut_fly.py flight/orbit` (the page's part; works on a copy: a mutant once ran for
ever and its killed run left the source broken); `look/` flies the built page by real keys (`wasd.mjs`, `wings.mjs`) or by the
page's controls (`lap.mjs --page ... --stops ... --hud`) and photographs it. Give every long command a `timeout`.

## The review (its programs are in `attack/`), and what was done

1. The hold flew the craft into the floor unless it went nose first: `heightFirst`, `holdsAttitudeTo` and the bound on the
   kept speed (deck.cpp). `the_hold_keeps_its_height_every_way`.
2. The push jumped in a sideslip: the thrust-vectoring lane's `airForce` cures it; not touched here.
3. The crew's take-off by a wall: turned at once, the nose slid the craft 36 m aside; now turned steadily, over the terraces.
4. The hold let down onto a wall's top: a margin in `topUnder`.
5. Fast wrecks under the floor, called the hull's: the floor's face in the sweep, and legs that fold (`LEG_FOLDS`).
6. The hold's 2 m/s from a kilometre up: the ease the autoland's lane wrote, word for word.
7. The worlds parted beside the walls: `topUnder`, `k.near`. `beside_the_walls_the_worlds_are_one`.
8. `oc_world`'s refusal says why: `OC_RA_REFUSED`.
9. RA14's scan finds the formula in plain numbers.
Its open questions, answered: every crew asked from the floor or a hover in the open Ring does as in the roofed one
(refuses with its reason, or flies out unharmed; `exp/asked.cpp`); a person's flight replays (`replays_by_hand`).

## Decisions taken

- In the layer the Ring's air stands in place of the Earth's (4e-13 of it at 500 km), so RA5 is exact. Above 50 m the
  air data is the Earth's, as before: TAS steps from about 7,100 m/s to the Ring's at the skin.
- The push fades to nothing in the Ring's air; over the Earth the model's old threshold of 0.5 m/s stays (bit for bit).
- The suck-down is the specification's less its value at 30 m, so that it begins from nothing (0.4 % of itself less).
- `lessAir` (deck_internal.h) takes the push off once for every deck law, led by the throttle's lag; `ringPush` is the
  crew's reckoning, `ringSuck` the jets'; both in `ring_air.cpp`. The autoland uses `lessAir` or it is wrong.
- The damping moment is against the air's own turn, in `deriv` and `rateLoop` alike.
- L.up, pitch, roll and heading stay the Earth's in the readouts; the hand-flying air law alone uses the floor's horizon
  (`ringFloor`), which turns, and the pull there.
- The deck crew keeps its refusals at the sector's ends in the open world.
- In a wind the crew reckons with the wind at the craft, now (its air data against its navigation), not the field ahead.
- Take-off from off a pad: straight up where the craft is; under a yoke, from beside it on the nearer side; with a spoke
  within 1,500 m antispinward the plan keeps out of the spokes' plane from the start.
- The context setting the integrating session asked for was made by the owner in this session itself; nothing to do.

## Measured (native)

| what | number |
|---|---|
| roofed | orbit_run 7b2cae00; orbit_fingerprint md5 4add6647b94a52c502dc90c39898ac97, as at febed09 |
| the contact against a separate model | 2,000,000 points, none different |
| take-offs from every 2 deg of the floor at 5 places across (150, 4 t of propellant) | none touched anything; 844 kg on the mean, about 1,500 from under a yoke |
| the crew's landing, the same 200 draws | roofed 198 (one firm, one crash: draw 40062), open 197 (two firm, the same crash); sink 0.312 / 0.318 m/s on the mean |
| without the feed-forward / without its lead | 5 of 40 / 38 of 40 |
| the turning frame's energy over a 12 s glide | falls by the drag's work to 2 parts in 10^7 |
| the hold at 80 m/s, 3.9 kPa | 20 m kept to 13 mm; braking, off by 2.7 m at most (21 without the feed-forward) |
| on the wings, 100 m/s against the spin | 0.33 g, rides the skin at 34 to 38 m |
| mutations | mut_shape.py 17 of 17, mut_air.py 24 of 24, mut_wind.py 19 of 19 caught |
| the hover's jet, 200 / 60 / 40 / 20 / 3 m up | 68 / 12 / 4.3 / 1.8 / 1.2 m to half its pressure; 17 Pa to 53 kPa; dust to 0 / 34 / 46 / 51 / 53 m |
| 24 landings in winds to 16 m/s; the hold in the strongest | all inside every tolerance; within 3 mm for a minute (1.8 m blind to it) |

## Tools here

`quick.sh "test_x name" ...` builds the working tree in a side copy and runs tests side by side; `exp.sh name args` builds
an experiment of `exp/` (kept in the scratchpad's exp/) against it; `mutate.py file` runs a mutation file over four copies.
