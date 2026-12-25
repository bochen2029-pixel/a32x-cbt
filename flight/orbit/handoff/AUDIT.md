# The audit of the physics

Branch `lane/audit`, 2026-12-23 and 24, on `integration/wip` at 0d81212. Its lane wrote none of what it checked. For each
subject the numbers came first, from first principles or the literature, in programs of its own; then the core was held to
them through its public calls; then the source was read. What is quick to run is `test/test_audit.cpp`: 15 tests that pass and
two of `// DEFECT:` that fail today. Each of the 15 was seen to fail with the core broken one way. `test/audit/` has the longer
programs.

## What was wrong, the most serious first

1. **The guard took good landings and flew off with them** (`guard.cpp`, at 236a55d and 72a19cc). Of 60 ordinary landings by hand
   on 17C, 42 got down; the rest were taken 4 to 5 m up and climbed away with until the tank was dry. *Mended by the
   integrating session (0d81212); 120 of 120 land since, 60 of them from seeds not seen before.* `test/audit/guard/landscan`.
2. **The guard near the Ring flew the craft dry and wrecked it** (`ring_guard.cpp`). Hands that throw the craft about over the open Ring until the
   tank runs low lost 3 flights of 64. Three causes: `toLand` left out the climb the craft was in (one called down at 400 m
   topped out at 1,671); it came down at 8 m/s from any height; and it brought back to land a craft that was leaving the
   wheel, the dearest thing there is. *Mended here (0548ff9): the same 64 flights, none lost.* `the_ring_guard_minds_the_tank`.
3. **A crew called in trouble flew into the ground** (at 236a55d): 118 of 300 calls of Space in a dive. *Mended by the guard's lane (72a19cc).*
4. **A dive from over 180 km was first looked at at 45 km**, too late, 9 of 9. *Mended (0d81212, `topFor`): 4 of 4 saved.*
5. **On its wheels by a terrace the guard had no brakes**: a landed craft nudged at 0.9 m/s struck it, "recovered" by a way down that was
   over. *Mended here (`held`).*
6. **The guard still takes a hand in most slow landings**, for a moment: 30 of 50 in still air, under 6 m up; 44 of 50 in winds of strength 0 to
   2, from as high as 17 m and for up to 4 s. All get down. Open, GK12: whether a person minds it is for a person to say.
7. **The air pushes too hard past 35° of attack from Mach 1 to 5** (`orbit_core.cpp`, `wholeWing`). Open, INVARIANTS G91. No stream can push a
   plate with more than the stagnation pressure behind a normal shock on its face and vacuum at its back (Rayleigh's pitot
   formula, NACA Report 1135): 2.17 of its dynamic pressure at Mach 1.5. The core reaches 3.4. A pilot meets it in thrust
   vectoring, high and fast; the flight home never does. `test_audit no_push_past_the_pitots`.
8. **Edge-on above Mach 1 the push jumps** by 2 to 3 of a coefficient within 0.07°, for the angle of attack has no meaning there. Open, G92.
   `test_audit edge_on_there_is_one_force`.
9. **The Ring's skin would throw out whatever came in**, were its field to hold the air and touch nothing else, as three documents said: the
   pressure falls there by 8 kPa a metre, 7 to 9 g on the craft's 380 m³. The core has none of it, which is a choice; the
   README now says it, and that the spin holds 359 Pa of the floor's 101,325 and the field the rest. G90.
10. **The core's wing is not the drawn one**: 150 m² and an aspect ratio of 2.16, against 283 m² and 1.14; the burst's angles are the second's. Open, G93.
11. **Numbers in the README** that were not so, now put right: off the runway at 39 s, not 43; the orbit 501.2 × 500.0 km once the thrust has died;
    the air above 86 km up to twice too dense between its four anchors, not "within 20 %"; the pad 16° above level at the
    fix, not 15; the capture's push to 133 m/s, not 142; the Sun 21.0° out of the Ring's plane, not 23.7; the tide 1.3
    thousandths of a g, not six ten-thousandths; walls that a craft no longer flies through (GS1). And the tour gave the deck
    a day of 71 s: the Sun is on it for 52 of each 142. `guide/guide.html` still has the first figures (lines 298, 312, 390, 417): the manual's.

## What is sound

| subject | held against | how near |
|---|---|---|
| free fall, 2,000 km up, a revolution | Kepler's equation, solved here | 5 µm; energy and angular momentum to 10⁻¹³ |
| the Ring's turning frame | places among the stars, turned back here | 10⁻¹³ in all four readouts; the tide across the wheel is in it, 30 m in 100 s |
| the walk, a jump, a thrown ball | straight lines seen from outside | 10⁻⁶ m |
| a craft tumbling in a vacuum | Euler's equations in steps forty times finer | 1.5 × 10⁻⁶ rad after two minutes and twelve turns over |
| the layer's hydrostatics to 30 m | exp(−ω²(R² − r²) / 2RT) | 10⁻⁸ |
| a glide in the layer | the drag's own work, and the tide's | 0.2 %, and 2 × 10⁻⁴ J/kg of 675 not accounted for |
| the air's push, 400,000 directions, to Mach 25 | the second law | it never drives the craft: drag coefficient 0.020 at the least |
| the glide path | its equation of motion, solved here with a lean of 13° | 47.52 m/s at the decision point after 39.6 s; the core 47.53 and 39.6 |
| the autoland, asked for at random round the wheel, in winds | 294 starts | 292 landed at 0.25 m/s, 2 given back, none wrecked (at dd76ebc) |
| over 50 m on the way in | vacuum | 1.4 × 10⁻⁵ Pa of dynamic pressure, the Earth's last trace |
| the flight home | its places alone, a standard atmosphere and Sutton and Graves written here | peaks of heat, load and dynamic pressure to 0.1 %; lift over drag 1.15 at 40°, the Shuttle's about 1.1 |
| the standard atmosphere to 86 km | its definition | 9 × 10⁻⁶ |
| Mach 1 on the climb | the same | 98.88 s, 7,455 m |
| the first shock down from the climb | a ray tracer of ours, round Earth | leaves within 0.02 s, lands within 0.3 s of 553 and 460 m of 100 km |
| who hears a pass, how often and when | straight rays | one, one, none, two, one; within 0.08 s |
| measured booms, on the core's own rays | NASA's fact sheet FS-016-DFRC | F-104 0.84 lb/ft² for 0.80; Concorde 1.91 for 1.94; SR-71 1.10 for 0.90 and the Shuttle 1.72 for 1.25, whose weights and areas we guessed |
| the cloud at Mach 1 | moist air's thermodynamics | forms where it should, thins with height, none from 20 km |
| the Sun and the Moon | astropy 8.0.3 (ERFA), nine dates from 1968 to 2088 | 27″ and 26″ at the most, most of it UT1 taken for UTC |
| the Sun on the Ring's floor | a line walked past the walls | the same but for the yokes' shadows, which that line leaves out |
| the walls and terraces | their drawn sizes, 1.5 by 1.7 m | the same everywhere |
| good hands near the Ring, the guard on | docking at 1 and 2 m/s, letting down, along the deck and back, up 117 m and down | never touched |

The first shock's row, and two of the ways the tumbling and the air's push were looked at, are from this audit's helpers on the 23rd, whose
notes were kept and whose own programs were not run again after the merge.

## What was not looked at

The docking and the roofed deck's crew (three audits before had them), the page's sound beyond how a listener on the ground
hears the craft (it has no Doppler shift of the drive's noise, and claims none), the thrust-vectoring figures' own times in the
README, the Shuttle's boom with its real shape, and the guide. The guard was attacked in still air and in winds to strength 3 near the Ring, over
Dallas in still air but for 50 landings.

## Worth knowing

- The guard near the Ring looks 12 s ahead. A way down that takes longer is taken for safe until its last 12 s, and what goes wrong
  after that (a tank that ends) it sees too late. The propellant's sums now stand in for the rest; a longer look would be surer.
- Its promise rests on flights flown, as GK10 says. Sixty-four more found nothing; the next thousand may.
