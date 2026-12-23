# Runway to Ring — the orbit sketch

A sketch, made on the operator's word of 2026-11-12 and outside `ROADMAP.md`'s phases: a spaceplane
that takes off from KDFW 17C like an aeroplane, keeps climbing, reaches a 500 km orbit and closes on a
ring station there, over an Earth drawn round. Nothing is furnished and nothing is finished. It is here
to show that the airframe has the power and the aerodynamics for the trip, and to be flown.

It stands apart from the A320. `flight/orbit` has its own small core (`core/`), links nothing from
A32NX or JSBSim, and changes no file of the Airbus product. Its page reads four of `flight/web`'s
modules, the KDFW drawing, without changing them. It is MIT (`LICENSE`), unlike the rest of `flight/`:
its owner relicensed it on 2026-11-21, and `NOTICE.md` says what in a built page is others'. It is not
a simulation of any real vehicle and is fit for nothing but a look.

## Open it

Build it (below) and open `flight/orbit/build-web/index.html`. It runs from `file://` and fetches
nothing. **START AT** (or `\`) opens ten places to begin, from the runway to the Ring and home; add
`?scene=hover` to the address to begin at one ("Start points", below), or `?at=775` for any number of
seconds into the crew's flight.

The crew holds the brakes for 20 s, then flies the whole ascent: 12½ minutes to orbit. Time can be
run faster (`.` or TIME +), or **TO ORBIT** skips ahead. Take the controls whenever you like
(**Space** or CREW), and hand them back the same way: the crew picks up from wherever the craft is.

| keys | gamepad | does |
|---|---|---|
| Space | A | the crew on, or the controls to you |
| W S, ↑ ↓ | left stick | pitch down, up |
| A D, ← → | left stick | bank left, right |
| Q E | right stick | yaw; the nose wheel on the ground |
| = and − (+ and the keypad's too); Z, X | triggers | throttle up, down, held; full, cut. Not Shift or Ctrl: Ctrl held with the flying keys gives the browser Ctrl-W, which closes the tab whatever a page asks |
| I K, J L, U M | d-pad | the small thrusters: fore and aft, left and right, up and down |
| 1 2 3 4 5 6 | X cycles | hold attitude, prograde, retrograde, the Ring, the hub's port, the deck (hover) |
| G, B | Y | gear (it comes up only off the ground: with weight on it, on the runway or the deck, it stays locked down); brakes |
| T | | in orbit: the crew flies the approach to the hub |
| P | | in orbit near the Ring: the crew docks at the hub; docked, let go |
| Enter | | docked: go aboard the Ring and walk (WALK) |
| R | | the crew flies home to KDFW 17C (RETURN); again, skip the wait for a pass |
| C | | in orbit near the Ring: the crew lands on the Ring's flight deck |
| Shift-C | | the autoland (AUTOLAND): down a glide path into the open Ring, which it opens if the craft is far enough; again on the way in, another pad; again on the final, wave off |
| 7 | | on the deck: the crew takes off, out of the Ring to the hold point (TAKE OFF) |
| O | Start | skip ahead to orbit |
| , . | bumpers | time slower, faster (up to 100×) |
| V | B | view: chase, cockpit, from the Ring (on the autoland's approach: from beside the pad), from the ground (someone by the runway, or under the path where the boom will come down) |
| F | | the Moon through a telescope, and back |
| 8 | | the flight director: shown while you fly, while the crew flies too, off |
| 9 | | graphics: auto, low, medium, high, ultra (also GFX) |
| drag, wheel | | look round the craft, zoom |
| \\ | | START AT: ten places to begin; then a number, a click, or the arrows and Enter |
| H, Backspace | | help; start again, at the start point last chosen |
| N | | the map: the orbit, the Ring close to, the ground track; shift-N the next of them |
| Y | | sound off, on (it starts on the first key or tap) |
| 0 | | the tour: the whole loop flown by the crew, with words; any key or button takes over |
| Shift-0 | | the landing (THE LANDING): the approach into the open Ring and the landing alone, flown and told, two and a half minutes; `?tour=landing` in the address starts it, `?tour` the whole one |
| F2 | | the frame meter: the frame rate and time, the tier, the picture's size and the draws in a frame; `?perf` shows it at the start |

On a touch screen: a stick under the left thumb, a throttle under the right, and the buttons.

In the air the stick moves pitch and bank targets that the flight law holds, turning in balance, much as
a fly-by-wire airliner's law does. Above the air (dynamic pressure under 400 Pa) it commands rates
and holds the attitude it is left at, or points where 1–4 say.

## What it does, by the numbers

From the tests (`test/test_orbit.cpp`), the crew's flight:

| | |
|---|---|
| brakes off, rotate, airborne | 20 s, 34 s at 95 m/s, 43 s |
| turn to the launch azimuth, 090 | from 300 m, banked 30° |
| highest dynamic pressure | 36.6 kPa, at Mach 0.8 and 2 km, the throttle eased |
| highest load | 2.09 g, at the end of the burn |
| above the air (q̄ under 1 kPa) | 38.6 km, 192 s |
| engine off, in orbit | 753 s: 500.4 × 499.7 km, inclined 32.84° |
| propellant left | 4.39 t of 30: about 2.7 km/s of Δv |
| the Ring | 25.0 km ahead, closing at 0.3 m/s |
| the crew's approach | 729 s to the hold point, 300 m off the hub's port, on the small thrusters |
| one revolution | 5,669 s, Kepler's period for the orbit to 0.02 s |
| the crew docks, from orbit (`test_return`'s `lands_after_undocking`) | at the hub's port at 1,807 s |
| home from the port: let go at 1,817 s, the return engaged at once | the burn at 2,726 s (125 m/s), on 17C at 7,652 s: 437 m past the threshold, 0.02 m off the centreline, sinking 0.73 m/s |

## What is in it

| part | how | from |
|---|---|---|
| the Earth | a sphere of 6,371 km, its gravity a point mass's, turning once a sidereal day; the ground level to the local plumb line, so a parked craft stays parked | ours |
| the air | the 1976 standard atmosphere to 86 km; above it, exponentials through the standard's densities at 86, 120, 200 and 500 km (within 20 %) | the standard's, to 86 km; ours above |
| the wind | none unless set (`oc_wind`, "The wind" below): a field of height, place and time from a seed, the mean wind of MIL-F-8785C's log law near the ground up to a jet stream 10 to 12 km up, and von Kármán's gusts at that specification's intensities and lengths near the ground, its lengths above (the intensity there is the sketch's) | MIL-F-8785C; von Kármán; Kraichnan's random Fourier modes |
| the craft | 60 t, half of it propellant; a delta lifting body, 150 m², 18 m span; Polhamus's lift for a slender delta, blending to Newtonian impact from Mach 1.5 to 5; past 34° of attack at low speed the vortices burst and it is a stalled plate ("Thrust vectoring", below); static and damping derivatives; three gear legs | ours; Polhamus's method; Wentz and Kohlman's burst |
| the drive | 1.2 × the take-off weight, 706 kN, at 2,000 s of specific impulse: **the one fiction**. At 450 s, the best of chemical rockets, half the craft's mass in propellant would buy 3 km/s, a third of what orbit takes. Thrust follows the throttle with a 0.4 s lag | ours |
| control | a rate loop by dynamic inversion, inside what the surfaces (by dynamic pressure), the small thrusters and the drive's gimbal can give; for a pilot who asks for it, thrust vectoring | ours |
| the crew | take-off, climb, a pitch schedule through the air, then a cut-down version of the Shuttle's powered explicit guidance: the sine of the thrust's elevation linear in time, solved each step so that the burn ends at the Ring's height with no climb left and a round orbit's speed | ours, after the Shuttle's method |
| the Ring | 5 km in radius, a 1 km band, spinning at 0.0443 rad/s for 1 g at the floor; a roof 300 m above it, six spokes, a hub with its port 350 m out along the axis. In a round 500 km orbit in the crew's plane, 25 km ahead of where the crew arrives: the core flies the crew once at reset to find that place. Its axis is fixed among the stars, as a spinning wheel's is | ours |
| the Sun, the Moon and the stars | where they really are on 12 November 2026 from 19:00 UTC, one in the afternoon at KDFW, or on another date; they move with the flight's clock. The Moon's face painted from the real maria and craters; 8,615 real stars ("The Sun and the Moon", below) | Meeus's methods; the IAU's Gazetteer; Wikidata |
| the globe | drawn per pixel: each ray meets the sphere exactly, so it is as round from the runway as from orbit; Natural Earth's coastlines and lakes; a single-scattering atmosphere; land coloured by latitude and a few desert boxes, clouds made up, a clear day over Texas; the towns' lights at night | Natural Earth's coastlines and towns; the rest ours |
| KDFW | `flight/web`'s drawing of the field, unchanged | `docs/provenance.md`, 1f |

The readouts give the relative velocity to the Ring in the frame that turns with its orbit, so a craft
keeping station in the same orbit reads zero. The Ring's own frame does not turn that way, so a craft
holding off its hub reads about 0.7 m/s there.

## The parts, and what is coming

The core is one program in parts, each with its own header, readouts and tests: `core/orbit_core.cpp`
(the flight, the crew to orbit, the approach), `return.cpp` (the flight home), `dock.cpp` (docking and
contact with the Ring), `deck.cpp` (the flight deck, and the craft as a jet), `fd.cpp` (the flight
director), `wind.cpp` (the wind), `ring_air.cpp` (the open Ring's air), `ring_wind.cpp` (a wind over its floor),
`autoland.cpp` (the autoland), `tv.cpp` (thrust vectoring), `show.cpp` (its display), `craft.cpp` (what the craft's drawing asks), `boom.cpp` (the sound barrier), `walk.cpp` (a person inside the
Ring), `scene.cpp` (the start points); `internal.h` is what they share. The
page is the same: `web/src/main.js` flies and draws, and each further part is a module of its own
(`web/src/features.js` lists them and says what each may do). The Ring's shape is one set of numbers,
in `orbit_core.h`, that the core and the drawing both use.

### Start points

A landing need not wait for a climb. `oc_scene(n)` (`orbit_scene.h`, `core/scene.cpp`) starts the flight again and
leaves the craft somewhere worth flying from; the page's START AT shows a card for each, and `?scene=` in the
address takes its name. Choosing one is instant: the core takes 0.1 ms for most, 4 ms for the deck (its legs left to
settle), 20 ms for the edge of space and 60 for the orbit, which it flies to. The flight waits while the menu is
open, and starting again (Backspace, RESTART) comes back to the place last chosen.

| `?scene=` | where | who flies | to try first |
|---|---|---|---|
| `runway` | on 17C, as every flight starts | the crew | Space takes it; O skips to orbit |
| `aerobatics` | over Dallas, 3,000 m up, 17 km from the field and flying at it, 200 m/s, 15 t in the tank: thrust 1.6 times the weight | you | loops and rolls; R, or Space: the crew lands it |
| `edge` | 100 km up, climbing at 733 m/s, the drive at full power, 299 s into the crew's climb | the crew | Space, then the director's cues to orbit |
| `orbit` | the crew's own orbit 40 s after its engine stops, the Ring 25.0 km ahead | the crew | P docks, C lands on the deck |
| `port` | 300 m off the hub's port, lined up and turning with it | you, in the hold on the port | I and K |
| `approach` | on the glide path into the open Ring | | not built yet |
| `hover` | 20 m over pad 2, still, on the swivelled drive | you, in the deck hold, the lever in its middle | = and −; W S A D; C lands it |
| `deck` | on pad 2, the drive idle, the brakes on | you, in the deck hold | 7 takes off |
| `entry` | 115.4 km up at 7,542 m/s, 11,015 km from the runway, 13 s before the air begins to glow | the crew | time faster; Space |
| `final` | 14.9 km from 17C and in line, level at 752 m, the gear down, 900 m short of the glide path's start | you | the magenta gates; R: the crew lands it |

**How they are made.** The edge of space and the orbit are the crew's own climb, stopped: flown on from the edge, the
crew ends in the orbit's state to the last bit. The rest are set: the clock, the place, the velocity, the attitude
and the turn, the drive already giving what the first step asks of it, and the hands where they would have to be. In
the air that is steady flight, solved for: the attack, the thrust and the twentieth of a degree of bank that the
Earth's turn wants. At the Ring it is riding with the Ring. The entry is the crew's own flight home (RETURN at 800 s)
as it stood at 4,780 s, written down. The times are chosen for the light, on the sketch's own date: the deck's begin
14 s after the deck's sunrise, the final and Dallas in the last two hours of the afternoon.

From the tests (`test/test_scene.cpp`, 13; `web/test/scenes.test.mjs`), each shown able to fail by breaking the core
one way at a time (18 ways, none unnoticed):

| | |
|---|---|
| the same every time | chosen after another flight with a wind, thrust vectoring on and the deck's instruments made wrong: the same state and every readout, to the last bit |
| hands off for ten seconds | over Dallas +0.02 m and +0.003 m/s, within 0.0007 of one g; on final +0.05 m, 0.02 m off the line; off the port 5 cm of drift, which is the orbit's; over the pad 0.3 mm |
| the crews take it, and finish | docked from the orbit in 1,058 s and from the port in 333; on a pad from the orbit in 868 s, from the port in 118, from the hover in 18; off the pad and at the hold point in 119 s, 734 kg |
| the crew flies it home | from Dallas down in 408 s, from final in 137, from the entry in 2,883; 432 to 484 m past the threshold, 0.02 m off the line, sinking 0.73 to 0.77 m/s |
| by hand | the final flown by the director's cues 0.3 s late: down in 135 s, 310 m past the threshold, 0.02 m off the line, never more than 18 m off the path; docked from the port on the thrusters' keys in 239 s; let down from the hover with the throttle shut, 0.31 m/s |
| replay | from every scene, 3,000 steps of hands and crews: stepped in one go, in sevens with everything read between, and after another flight, the same at 13 marks |

Two things were found on the way and mended. The flight home, handed the craft inside 14 km of the threshold, flew its
whole 31 km circle first, however well lined up, and the director's cues led a pilot off the glide path the same way:
lined up on final it now goes straight in (`return.cpp`, `straightIn`; tried from 63 places down the path, a little
high, low and to either side). And the crew to orbit does not look at its tank: asked for from Dallas, on half of one,
it runs dry on the way up, so the page says so instead (TO ORBIT).

**The pictures** (`web/src/scenes-art.js`) are drawn by code when the menu first opens, in 2 to 12 ms each: the
craft's own skin (`craft-shape.js`) and the Ring's own sizes put through a small camera and painted far to near, over
painted skies.

### Docking

The craft's port is a probe on its nose, on the docking axis (body x), its head 18 m ahead of the centre
of mass and 2 m past the nose. There the pilot looks straight down the axis from the cockpit, the laws
that point the nose point the port, and the thrusters' fore and aft (I K) close and open; a port on the
back would want a second view and a pilot flying sideways. The hub's port is a drogue, a cone with a
socket, at the centre of the hub's face on the Ring's axis, painted round with a target 36 m across: a
bullseye, an alignment cross, and the key, a broad orange bar toward the Ring's ref, with ticks round the
edge. The face turns with the Ring, 2.54°/s, once in 142 s.

To dock is to line up on the axis, roll into phase with the key and turn with it, right wing down at the
Ring's spin, and close slowly. The latches catch the probe's head only if, as it first meets the face:

| | to be caught | why |
|---|---|---|
| closing | 0.03 to 0.30 m/s | slower does not trip the latches; faster, the probe's rebound takes the head out before they close. The crew's 0.1 m/s is the middle on a scale of ratios |
| off the port's centre | under 0.30 m | the drogue's mouth is 0.6 m across, and its cone guides a head in from anywhere inside it |
| across the face | under 0.10 m/s | a head sliding over the mouth skids past it |
| the nose off the axis | under 3° | further, the probe binds in the cone |
| the key out of phase | under 2° | the latches and the hatch's pins must meet |
| the spin against the port's | under 0.30°/s | in the 6 s the latches take to draw the craft in, the key then drifts under 2° |

Outside them the head bounces off the face on the probe's spring and damper: a period of 1.26 s, three
tenths of critical damping, and the craft comes away at about half the speed it came in. A contact that
uses the probe's whole 0.4 m stroke, about 3 m/s, is a crash. Caught, the craft is drawn in over 6 s;
docked, it is part of the hub: its place, velocity, attitude and rates are worked out from the Ring's at
every step, never integrated, so nothing drifts. Letting go (P, DOCK) pushes it off at 0.15 m/s along
the axis, still turning with the port under the hold on the port; 1, the attitude hold, stops the turn.

Every other part of the craft is a few spheres (the probe, the nose, the body, the wingtips, the tail),
swept along each step against the Ring: the band from the roof out to the hull, the rim walls and their
lips, the six spokes, the hub with its collar, the radiators standing out from it on the far side, and
beyond the far face the solar mast and its arrays, which do not turn with the Ring but stay square to the
Sun (the sweep meets them as they stood at each moment of the step). A touch is a crash, the status line says what hit what, and the wreck
stays where it struck, turning with the Ring. Between the spokes, and out through the rim's opening, the
way is free.

**The crew's docking** (P, or DOCK, in orbit within 50 km of the Ring and passing it at under 50 m/s in
the frame turning with its orbit; elsewhere the page says why not): to the hold point, round the outside
of the Ring when the craft is beyond it or inside it, then on to the axis, into phase with the port, in at
1 m/s easing to 0.1 m/s from 20 m, and the catch. The approach (T) goes round the Ring the same way.

**By hand**: 5 holds the craft on the port, lined up and turning with it, so the hands fly translation
only (I K, J L, U M). The cockpit view (V) carries a docking reticle. Its crosshair is the docking axis,
set where it meets the port's face; the port's alignment cross stands where the port is from the probe's
head and turns with the key; a ring shows where the port's axis points; an arc shows the port's turn
against the craft. Offsets and angles are on a soft scale, so a centimetre and a hundred metres both
fit. Each mark is green inside the catch's tolerance and amber outside it. The HUD carries the same
numbers, and the status line the crew's progress or the pilot's.

From the tests (`test/test_dock.cpp`):

| | |
|---|---|
| the crew, from the hold point | lined up in 9 s, caught at 337 s, docked at 343 s: 1.00 m/s easing to 0.10 m/s at the face, within 1 mm of the axis |
| the crew, from where it reaches orbit, 24.6 km out | docked in 1,058 s |
| the crew, from inside the Ring's far end | out of that end, round the hull 5.5 km from the axis, docked in 898 s |
| docked for 10 minutes | the probe's head within 4e-9 m of the port, the nose and the key within 1e-15 rad, the spin the Ring's |
| let go | 3.15 m off the face 20 s on, opening at 0.165 m/s, still turning with the port |
| by hand, on the keys, under the hold on the port | caught 339 s from the hold point, at 0.10 m/s, 0.03 m off the centre |
| in at 1.5 m/s | a bounce: 0.20 m of the stroke, away at 0.69 m/s; in at 5 m/s, a crash at the port |
| 1 m off the centre; at 0.015 m/s; not turning with the port | not caught: off the centre; too slow, then caught at 0.1 m/s; the key out of phase |
| into the roof, a rim wall, a spoke, the hub | a crash, and what hit: the right wing, the probe, the tail, the left wing |
| along the axis beside the hub, between two spokes and out | nothing touched, 199 m from a spoke's line |
| the hub's fittings: into the collar 50 m along the axis, the mast 610 m along it, an array's wing nose on; held still between two radiators | the probe on the collar 200.13 m from the axis (the hub's own wall is 40 m further in), on the mast at 10.12 m, on the wing; the next radiator round in 11.1 s; 30 m past the wing's tip, nothing |
| 48 km behind, drifting 16 m/s in the orbit's frame | docking engages; by the plain difference of velocities it would read 52 m/s |

Every number here is chosen to make a docking that can be flown from a keyboard and fails where it is
flown badly. None of them describes a real docking system.

### The flight deck

The Ring has a deck: an open sector of its band, 1,500 m of the floor's arc and the band's whole 1 km
across, centred 30° round from spoke 0, midway to spoke 1. The roof stops at the sector's ends and the
floor is the deck; the rim walls and the hull go on across it. At each end a pressure bulkhead 20 m thick
stands from the floor to the roof, its face the sector's end and its body under the roof. Three pads, 25 m
in radius, lie on the centreline 400 m apart (`orbit_core.h`, `OC_DECK_*`; the page's `RING.deck`).

**Why it is a hover.** In the Ring's own frame, which turns once in 142 s, the floor stands still and
everything over it is pulled outward at ω²r, one g at the floor: a craft holding still over a spot of the
deck must thrust toward the axis at that. Seen from the stars it is moving with the floor at ωr, 221.5 m/s,
and the thrust bends its path round. A craft at rest among the stars feels no pull at all, and the deck
sweeps past under it at ωr. Moving at u against the deck, along it, the pull is (ωr + u)²/r: flying
spinward makes the craft heavier, antispinward lighter. So to land is to take up the deck's speed while
coming down onto it, and the weight grows from nothing to one g as the speed against the deck goes.

**The craft as a jet.** The drive swivels, as an F-35B's does: from aft (thrust along the nose) to straight
down through the centre of mass (thrust toward the craft's top), at 15°/s, the same drive with the same flow
of propellant. Jet-borne, roll posts in the wings and a lift jet in the nose bleed up to 5 % of its thrust
for attitude, in proportion to the thrust through the swivel: 0.40 rad/s² in roll and 0.14 in pitch at full
thrust, besides the small thrusters and the gimbal. Each law asks for the deck coordinates' accelerations
(along the floor's arc, the height over it, across) and gets the thrust from the exact equations of motion
in a cylinder about the Ring's axis, which is fixed among the stars (ρ̈ − ρψ̇² and ρψ̈ + 2ρ̇ψ̇): the
turning frame's pulls are worked out, not left to feedback, and the tides (the craft and the Ring's centre
falling a little differently, a few thousandths of a metre a second squared) are fed forward. One
allocation turns the force into a level attitude turned as little as will put the force where the swivel
sweeps (banked or yawed square to the wings, the nose pitched for what the swivel cannot reach), the
swivel's angle, the throttle, and the small thrusters for the rest.

**The crew's deck landing** (C, or LAND DECK, in orbit within 50 km of the Ring; within its reach the
craft's own orbit is not asked about, since moving with the deck its lowest point swings by hundreds of
kilometres): to the approach's hold point if the craft is not near it, round the Ring as docking goes; from
there, a plan. In the Ring's own frame, which turns and whose centre falls freely, the motion is linear:
r̈ = u + ω²r⊥ − 2Ω×ṙ + T r, the centrifugal and Coriolis pulls exact and the Earth's tide, T, linear in the
craft's offset. So the landing of least propellant is a convex problem once the thrust per kilogram is
slackened by σ ≥ ‖u‖ and the mass taken by its logarithm (Açıkmeşe and Ploen's lossless convexification): a
second-order cone program, solved in the core by an interior-point solver written for it (`socp.cpp`), and
posed by `deck_plan.cpp` in 40 intervals, crowded at the plan's ends where its burns are. A plan keeps inside
a cone over the pad whose edge passes 40 m over the bulkheads' and rim walls' tops, to its side of the Ring's
plane among the spokes, its thrust not toward the deck in its last 20 s and within 10° of up in its last 3, the
drive lit at a quarter of its thrust or more through its last 20 s, and its force changing no faster than
5 m/s³ (the swivel's 15°/s at full thrust); it asks for 85 % of the drive at most, the rest the tracking's,
and ends at a gate 6 m over the pad's centre, sinking at 1.5 m/s. Its length is chosen by golden section, 13
plans one a step, for the least delta-v and 0.5 m/s for each second. On the crew's grid a window holds on whole
intervals, so that this cost steps as the length moves an interval out of a window: from the hold point it
falls by 8.7 and 9.5 m/s in the seconds to 101 and 145 s, where it is otherwise nearly level, by 8.7 and 11.4 in
those to 70 and 74 s, where it falls 2 to 4 m/s a second, and by 1.0 in that to 113 s, beside its least (the
audit of `60e2582`, a 1 s scan). Golden section assumes one least; from the hold point it finds the least's
region, 403.52 m/s at 112.4 s against the scan's 403.59 at 113 s, but nothing makes it find it from every
start. The crew flies the plan: the plan's force fed forward 0.4 s ahead, the throttle's lag, and a loop on the
place and velocity against the plan's; made again from where the craft is every 8 s while it coasts (every 3 s
with a burn 12 s ahead, so the burn is planned finely) and in a burn when the craft is 10 m or 2 m/s off it,
with the whole drive and a later end if it must. A landing's plan made again that would take the craft under its
gate's height before the gate is refused: the cone may be left at a price, so that a plan is still found from a
craft outside it, but near the pad outside the cone is under the deck.
It learns its drive in flight: the acceleration it sees against the one its model expects, along the thrust.
What that looks like from the hold point: a short burn out, the nose spinward; a weightless coast of a minute
and a quarter while the pad comes round; and one burn, the airliner's approach become the F-35's slam, that
takes up the deck's 192 m/s against it on the way down through the roof's gap, the swivel turning from aft to
straight down as the weight comes on. From the gate the descent eases to 0.3 m/s 0.75 m over the legs' touch
(the navigation's error in height taken at that), and goes on under 5 m only over the pad's centre, still;
else it holds the gate's height until it is. On the deck the drive idles, the brakes go on, and the pilot has
the craft, held on the deck. Relative to the deck the craft comes in tail first: the deck overtakes it, and the
nose points the way the craft must be pushed. A landing is refused docked, crashed, out of orbit away from the
Ring, far, fast past it, on the deck already, or under 1,000 kg of propellant. Riding with the deck over it,
the crew hovers to the nearest pad, or, faster than the hover's 6 m/s, plans the rest at once.

**The crew's take-off** (7, or TAKE OFF, on the deck or hovering low over it): straight up 30 m off the pad,
the nose turned antispinward; then a plan that is the landing's turned round (lit through its first 20 s,
level for its first 3), out through the roof's gap shedding the deck's speed and leaving it, a coast in, and a
gentle stop, at most four tenths of the drive in its last 30 s, at the approach's hold point, where the
approach's crew holds the craft. R flies home from there; on the deck, or riding with it, the core refuses
RETURN, which starts from orbit.

**By hand**: 6 is the deck hold, the F-35B's unified control in the deck's frame. The stick is a velocity
against the deck in the nose's axes, 10 m/s at its stops, and centred the hold keeps the craft's place,
along and across each on its own; held at a stop it also winds up a speed that runs down when let go, so a
long way can be flown on the keys. The throttle is the climb or the sink, 8 m/s at its stops; its middle
holds the height, and near the deck the sink eases itself to a touchdown's, so that a shut throttle lands
the craft. Q E turn the nose. Taking the controls from the crew over the deck gives this hold, the throttle
set to its middle; Space while hovering by hand gives the craft to the deck crew. The HUD carries the deck's
lines (the crew's plan among them: the seconds, delta-v and propellant it has left, and the plans made), and
the approach display the deck's ILS (while the crew flies a plan, the craft's place against the plan's;
else the cone over the pad, its axis the course and its edge the glide path), the hover's plan nose up with
the pad, the craft's velocity and the flight director's, and a height tape: fly the cyan line onto the
magenta circle. While the deck matters the chase view rides with it, behind the craft on its track, so the
deck runs ahead to the pad and rises like a ramp.

The gear meets the deck as it meets the runway, against the deck's motion, and its tyres stick to the spot
where they come to rest, held by a stiff spring up to what friction holds: a craft parked on a pad stays put
under the Earth's tide on the Ring, which a rolling friction alone would rock by a centimetre. The rest of
the craft is a few hard points (the probe, the nose and canopy, the belly, the back, the bells, the
wingtips and wings' edges, the fins), swept along each step against the deck; one on it is a crash. The
bulkheads, and the roof everywhere but over the sector, are docking's solid structure.

| at the touchdown | the crew's aim, and a good landing | a crash past | why |
|---|---|---|---|
| sink | 0.5 m/s | 3 m/s | at 3 m/s the legs' dampers alone load them past 7 g |
| drift, across the deck's face | 0.3 m/s | 2 m/s | faster sideways a tyre trips and a leg folds |
| off level | 2° | 10° | at 10° the low wingtip is under a metre from the deck |
| from a pad's centre | 5 m | | on the deck but off the pad is a landing, and said so |

**The oracle.** The tests ask the same solver for the least propellant a plan of its discretization lands with
from the hold point (`oracle_against_the_crew`): the touch 3 m over the pad's centre sinking at 0.3 m/s, inside
the same cone and to the same side of the spokes, level for its last 3 s, and nothing else of the crew's: the
whole drive, no price on time, no limit on how fast the thrust changes, no lit drive, no gate. It is posed on the
exact grid of `deck_plan.h`, every window's edge a node, not on the crew's, whose windows round to whole
intervals; and it is the best plan of that discretization, not a bound on every guidance: holding the thrust
over each interval and taking the drive's bound by its tangent restrict it, and holding the cone and the spokes'
side only at the nodes relaxes it. Its cost falls as the plan lengthens, smoothly, across 40 to 400 s
(`oracle_length_search`: no step anywhere, at every half second), so its least over that bracket is at the
bracket's end: **301.5 m/s, 525 kg, a plan 400 s long**, at full thrust or shut (out; a burn 600 m over the floor
that then rides the spokes' side to the last node it holds at; the braking burn down the cone; a last one at the
floor), ‖u‖ within 7 × 10⁻⁹ m/s² of σ. Longer plans cost less still, at 80 intervals 298.2 m/s at 600 s, 295.9 at
1,000 s and 293.1 at 1,900 s: the bracket sets the least. It converges: 301.71, 301.51 and 301.48 m/s at 40, 80
and 160 intervals (329.88, 329.79 and 329.78 at 120 s). Kept lit through its last 40 s at a quarter of the drive,
it is still exact where that floor holds it (27 intervals at the floor, none under it). The crew uses **705 kg**
to the touch from the same start: **34 % over the oracle's least over 40 to 400 s**, where the first build used
1,794 kg. Of the 180 kg, 50 are the length (the oracle at the crew's own 117 s needs 575 kg); the rest is the
crew's rules (15 % of the drive kept back to track by, the thrust's rate, the lit final, the gate 6 m up and the
descent from it, its own grid) and the tracking. (Until the audit of `60e2582` this paragraph said 304.7 m/s,
530 kg, a plan 311 s long, the least any guidance could land with, and the crew 33 % over it: the oracle was
posed on the crew's grid, its cost fell in steps of 4 to 7 m/s with the length, and golden section stopped on the
edge of a step.)

**The Monte Carlo.** Each draw starts up to 50 m and 0.5 m/s off the hold point, with the drive's thrust and
the craft's mass each off by 2 % (one standard deviation, held to three), the swivel lagging its command by up
to 0.3 s, and the navigation, which every deck law flies by, wrong by 0.3 m and 0.05 m/s an axis (one
standard deviation, correlated over 2 s: a deck's landing aid, as good as a ship's), while the craft's own
state stays the truth (`oc_deck_disturb`). Draws are seeded (SplitMix64, the draw's number). The guidance
was tuned on a development pool of 100 draws (1 to 100). A held-out pool of 100 (9001 to 9100) came in the
same commit as the guidance it was first flown against, so the history cannot show that it was flown once,
after that guidance was settled (the audit of `60e2582`). Two pools drawn later, while the crew flew the exact
grid for a time (below), 20001 to 20100 and 30001 to 30100, were flown once by this crew, its guidance settled,
and are reported as they came. The rate is stated with its Wilson score interval at 95 %.

| pool | landed inside every tolerance | the envelope (worst of each) | time, propellant |
|---|---|---|---|
| development, 1 to 100 | 100 of 100 (96.3 to 100 %), none crashed; pads 1, 2, 3: 39, 24, 37 | sink 0.426 m/s, drift 0.175 m/s, 1.72 m off the centre, 0.29° off level | 105 to 155 s; 632 to 869 kg, mean 713 |
| held out, 9001 to 9100 | 100 of 100 (96.3 to 100 %), none crashed; pads 1, 2, 3: 34, 30, 36 | sink 0.441 m/s, drift 0.145 m/s, 1.79 m off the centre, 0.24° off level | 106 to 154 s; 623 to 897 kg, mean 719 |
| held out, 20001 to 20100, flown once | 99 of 100 (94.6 to 99.8 %), none crashed, draw 20019 down at 0.513 m/s; pads 1, 2, 3: 32, 40, 27 | sink 0.442 m/s, drift 0.215 m/s, 1.81 m off the centre, 0.32° off level | 105 to 154 s; 618 to 868 kg, mean 704 |
| held out, 30001 to 30100, flown once | 100 of 100 (96.3 to 100 %), none crashed; pads 1, 2, 3: 28, 29, 43 | sink 0.457 m/s, drift 0.161 m/s, 1.82 m off the centre, 0.40° off level | 104 to 155 s; 614 to 867 kg, mean 723 |

Draw 20019, the drive 1.4 % weak, the craft 0.7 % light and the swivel lagging 0.15 s, touched down at
0.513 m/s, 13 mm/s over the tolerance: a firm touchdown, not a crash. So its pool's Wilson interval reaches down
to 94.6 %, not over 95 %, and its test (`monte_carlo_held_out_20001`) is a defect's, run by name and not by ctest
(`INVARIANTS.md`, G20). The refusal of a plan under the gate, added since, changes no landing of the four pools.

**The exact grid, flown by the crew and not kept.** For a time the crew's own plans were posed on the oracle's
exact grid, its length found by a scan of seven before eight plans of golden section, which made its cost
continuous in the length: from the hold point it used 701 kg to the touch and 707 to rest, in 129 s (705 and
711 here, in 119 s), and the take-off 726 kg (730 here), once a plan's first change of force was bounded by the
rate over half its first interval and a climb out's whole-drive try was given the whole drive (it cost 768, then
804, before; G17). But on exact windows its plans brake later and harder, and it met the gate less closely
(G18): its development pool landed 97 of 100 until its descent was made to settle a low, drifting craft before
it commits, and then 100 of 100, in 630 to 1,047 kg (mean 734); the held-out pool 100 of 100 in 649 to 1,436 kg
(mean 738), the heaviest a go-round at the gate after plans made again carried the craft 265 m past the pad. On
the two later pools, each flown once, it landed 99 of 100 each: in 20001 to 20100 draw 20060 crashed, kept on a
plan made again that ran 11 m under the deck (G19: the refusal, kept here), and in 30001 to 30100, after the
refusal, draw 30043 met its gate a metre low and touched down at 0.507 m/s. On the same 200 draws this crew
lands 199, and its heaviest uses 868 kg. The crew keeps its grid and its golden section; the exact grid is the
oracle's.

A plan is made in a step of its own, one at most: through a landing and a take-off, 63 plans, 17 ms on
average in WebAssembly under node (19 ms at the 95th percentile, 34 ms at the most), 15 ms natively; the
other steps take 0.01 ms. On a slow machine a plan's step can cost the page a frame.

From the tests (`test/test_deck.cpp`, `test_socp.cpp`; these numbers are the tests' own and are not yet
certified in `evidence/`):

| | |
|---|---|
| the crew, from the hold point | the burn out at once; the coast at 17 s, the final burn at 92 s, the gate at 112 s, at rest on pad 2 at 119 s: sink 0.296 m/s, drift 0.022 m/s, 0.96 m from the centre, 0.05° off level |
| against the first build, from the hold point | at rest on the pad in 119 s (255 s); 711 kg (1,794); from the roof's height to the touch 18 s and 450 kg (69 s, 1,071 kg); the touchdown 0.30 m/s, 0.02 m/s, 0.96 m off (0.31, 0.00, 0.01, after its 20 m hover) |
| the final burn | from 192.7 m/s against the deck (ωr at that height 192.8) and 0.0000 g to 0.44 m/s and 0.995 g in 20 s; the swivel from 0.4° to 85.6°; under the roof's height only over the sector, 581 m from its centre; on the plan to 0.2 m across, 5.5 m in height |
| the coast, and the plan | the craft on the plan's place to 1.6 cm through the coast; each of a plan's 40 intervals carries its node onto the next to 7.5 × 10⁻⁶ m; the crew's first plan, 112 s, flown open loop in the Earth's gravity onto its nodes to 0.039 m (12.4 m with the tide left out of the plan) |
| the oracle's length | its cost at every half second from 40 to 400 s on the exact grid: no step (each half second's change within 0.001 m/s of lying between its neighbours'), falling all the way; every window's edge a node at every quarter second from 4 to 400 s; the oracle on the crew's grid steps by 7.2 m/s at 311 s |
| among the spokes | until 15 s before its plan's end the craft is at least 59.68 m off the Ring's plane (the side is 60 m), and 72.5 m outside the nearest spoke's square at the closest; with the side not kept, 24.2 m off the plane and 42.9 m outside a spoke |
| its drive learnt | the drive 4 % strong and the craft 2 % heavier than the crew takes it: 0.0574 of the true 0.0608 learnt after the burn out, 0.0598 by the gate, and landed 0.73 m off |
| a plan's rate | from the drive shut, its first force 1.898 m/s² over its first 0.38 s, the rate's reach over that interval, and every change after inside its bound; unbounded, the first force is 20.5 m/s² |
| the least thrust's floor | the crew's first plans, where the drive is held lit: the mass's reference heavier than the craft by d = −0.0046 (the landing) and −0.012 (the take-off), the floor's expansion short by 1.6 × 10⁻⁸ and 2.8 × 10⁻⁷ of itself |
| over the deck | no plan the crew keeps takes the craft under its gate's height before the gate (in the pools, 6.13 m at the lowest); placed 15 m up, 25 m from the pad, sinking at 6 m/s and closing at 20 m/s 9 s before its gate, the crew refuses a plan 3.8 m under the deck and lands; with the refusal cut, it keeps that plan and strikes the deck |
| the crew, from where it reaches orbit, 25.0 km out | at the hold point at 717 s, at rest on the pad at 836 s: 0.30 m/s, 1.00 m off |
| the crew, the moment it is let go from the hub's port | backs off to the hold point first (from beside the hub a plan, which knows nothing of the hub, carried the right wing into it 9 s on: the tour's first run); out from the hold point at 49 s, at rest on pad 1 at 168 s: 0.30 m/s, 0.99 m off; 696 kg |
| engaged at six moments of the Ring's turn | 118.2 to 118.8 s, 697 to 712 kg: no window to wait for (the first build's wait cost a whole turn, 142 s, for a delay over 20 s) |
| taken from the crew at half a g 134 m up, given back 2 s later | landed in 43 s, 0.30 m/s, 0.29 m off, by a plan made at once |
| hovering 20 m over a pad, and 155 m | the felt acceleration 0.99623 g against ω²r 0.99627 g, and 0.96937 against 0.96955 (the tides the difference); the thrust within 0.05° of the way to the axis; the drive's flow 16.66 kg/s against mω²r/(Isp g0) 16.65 |
| parked on the pad ten minutes, the brakes on | moved at most 0.20 mm; felt 0.99938 to 0.999995 g; the legs 5.9 cm compressed |
| by hand, from the hover, on the keys | the stick right 4 s: 9.95 m/s across, the place along held to 11 cm; let go, at rest and held to 0.1 m; the throttle shut: down in 21 s at 0.31 m/s, 0.65 m from the pad's centre |
| by hand, from the pad | the throttle open: 40 m up in 6.3 s; centred, the height held to 4 cm; the stick forward 4 s: 10.7 m/s, let go, at rest 56 m on and held there |
| let go of the hold 12 m up, and 12 cm up | a crash at 12.0 m/s, the gear on the deck, the wreck left there; a firm touchdown at 0.71 m/s |
| the gear asked up on the pad, and on the runway | it stays locked down under the weight, and the craft sits on it; off the deck in the hold, it comes up as asked (the tour found the page's hands holding it up from the docked craft, and the gear folded on the pad) |
| flown at a bulkhead, let down onto the roof 2.1 km from the sector | the probe hits the bulkhead at 48 m/s; the nose hits the roof 304 m over the floor |
| let down over the sector's middle, the gear up | through the roof's height to the deck, and the belly on it |
| flown into the structure | the right wingtip meets a rim wall with the centre of mass 9.18 m from it (the shape reaches 9.20); the fin a bulkhead at 18.13 m (18.20); nose first 1.5 m over the roof's height, the nose the roof's edge at 14.49 m (14.52) |
| the swivel | at most 15.00°/s; from 90° aft again in 6.02 s when the plain hold takes over |
| what it costs, from the hold point | 711 kg of 4,388: 410 m/s of delta-v against the deck's own 221.5 m/s; the burn out 105 kg, the coast 2, the final burn 513, the descent from the gate 91 |
| the take-off | straight up for 8.6 s, the climb out to 28.4 s, the coast to 108.1 s, at the hold point at 122.6 s: 730 kg; up through the roof's height 615 m from the sector's centre and never under it again; held 0.6 m off the hold point 20 s on |
| from the pad, home | the take-off, then RETURN from the hold point: on 17C 1.65 h later, 430 m past the threshold, 0.02 m off the centreline, sinking 0.73 m/s; stopped 2,086 m along; 378 kW/m² at the most, 1.64 g; 413 kg for the flight home |
| the deck's markings and lamps | seven draws: the pads on one texture, the white, yellow and black marks one geometry each, the 48 edge lights and the lead-in lights instanced (455 before); by the frame meter, on the low tier by the Ring, 576 draws a frame before and 128 after |

Every number here is chosen to make a landing that can be flown from a keyboard and shows the physics.
None of them describes a real aircraft, ship or station.

### The open Ring, and its air

There are two Rings, one at a time. The **roofed** one is the default: a glazed roof over the band, and the
flight deck an open sector of it in vacuum, behind bulkheads. The **open** one has no roof and no bulkheads:
the band lies open to space all the way round, and a shallow layer of air lies on its floor
(`handoff/RING_AIR_SPEC.md` is the design). `?world=open` on the page's address asks for it, and `oc_world` in
the core; it is refused while the craft is docked, on the deck or within 8 km, where the walls would move under
it, and kept until it is asked otherwise. Roofed, nothing here touches any flight.

**What stands** (`dock.cpp`, `orbit_core.h`). The rim walls, the hull, the spokes, the hub and its fittings as
before, and where each spoke ends a yoke, a beam 40 m deep and 70 m along the arc from wall to wall, its underside
300 m over the floor, where the roof was. Under 300 m the band is clear all the way round. The floor is as solid and
as landable as the deck, everywhere between the walls: the same gear, the same tyres, the same touchdown limits,
the same crash on anything else. The deck's crew lands on the pads as it does roofed, and refuses what it refuses
there; the pilot's hold (6) works anywhere over the floor, eases a sink to a touchdown on it, and onto a yoke to
a stop 15 m over it. The crew's take-off (7), which roofed knows only the deck, lifts the craft from wherever it
stands: straight up, from beside a yoke when it is under one, and out of the spokes' plane at once where a spoke
stands close antispinward, which is the way a craft goes as it sheds the floor's speed.

**The air** (`ring_air.cpp`, `orbit_ring_air.h`). One function of the height over the floor: sea-level air up to
30 m, held by the spin exactly as the Earth's is by its weight (dp/dh = −ρω²r); then a 20 m skin in which a field
holds the air down, the one fiction; and vacuum, exactly, from 50 m. It turns with the Ring. Whatever feels it
asks that function (`ring-air.test.mjs` finds no second copy of it in the core, the page or the tools).

| over the floor | 0 | 20 m | 30 m | 35 m | 40 m | 45 m | 50 m |
|---|---|---|---|---|---|---|---|
| density, of sea level's | 1 | 0.998 | 0.996 | 0.768 | 0.348 | 0.085 | 0 |

**What it does to the craft.** In the layer the craft's airspeed, Mach number, dynamic pressure, attack and
sideslip are that air's, and so are the lift, the drag and the damping, by the same coefficients as over the Earth
(`orbit_core.cpp`, `airPush`). A craft at rest over the floor feels nothing, though among the stars it goes at
221 m/s; one at rest among the stars has a 221 m/s wind on it, Mach 0.65. Over 50 m the air data are the Earth's
last trace again, as anywhere in orbit, so the airspeed read out steps at the skin from some 7,100 m/s to the
craft's speed over the floor.

Near the floor the jets **suck the craft down**, as a hovering jet's do: 4 % of the thrust that goes down, times
the air's density over sea level's, times the square of 2 m over the nozzle's height (less that at 30 m, where it
begins), never over 5 %. That is the shape measured for a jet blowing down through a plate; the constants are chosen,
and gentle: a flat plate of the craft's shape would lose twenty times as much (`INVARIANTS.md`, G24).

**Where its jet strikes the floor** is read out for the picture and the sound (`OC_RA_JET_*`): the place, how wide the
jet has grown, how hard it presses, how fast it sweeps out and how far that lifts dust. It presses with its whole
thrust, however wide it is. Through vacuum it fans out at 0.4 m a metre; in the air it is a free turbulent jet, 0.095,
as measured; and the skin closes the one into the other, so that over the last 50 m the craft comes down on a column
that tightens under it:

| the hover, the centre of mass over the floor | 200 m | 60 m | 40 m | 20 m | 3 m, the legs down |
|---|---|---|---|---|---|
| from its middle to where it presses half as hard | 68 m | 12 m | 4.3 m | 1.8 m | 1.2 m |
| the pressure at its middle | 17 Pa | 0.5 kPa | 3.9 kPa | 22 kPa | 53 kPa |
| how fast it comes at the floor, and sweeps out | 5 m/s | 29 m/s | 80 m/s | 191 m/s | 294 m/s |
| dust lifted out to (a wash over 10 m/s) | none | 34 m | 46 m | 51 m | 53 m |

**A wind** blows over the floor when one is set, and none does by default (`oc_ring_wind(seed, strength)`,
`ring_wind.cpp`; nothing on the page sets it yet). The seed picks the day, the strength scales it: at 1 a breeze along the
band, one way round or the other, some 3 m/s 10 m up and less near the ground, wandering between the walls in bends of
one to six kilometres that drift and change over tens of minutes, with gusts of half a metre a second in eddies from
300 m down to 12 m; at 3, the most, three times that. It is a flow the layer could have: as much air comes to any place as
leaves it, none goes through the floor or a wall, and it meets itself after once round. It moves the layer's air in the
Ring's frame, and so moves whatever that air pushes; over the skin nothing feels it. `oc_ring_wind_at` gives it anywhere on
the floor, for dust, smoke and flags. The craft measures it, as its airspeed against its speed over the floor, and its
crews and the hold reckon with it.

**Flying in it.** The deck's crews and the pilot's hold know the air's law and take what it gives, or takes, off the
force they ask of the drive (`deck_internal.h`, `lessAir`), led by the drive's 0.4 s lag; and what they learn of
their drive in flight they learn less it. That matters: unaware of the air the crew touches down at 0.69 m/s, a firm
landing. The hold flies the craft jet-borne at any speed, and the air law does not take it over when the dynamic
pressure rises; asked for (1), that law flies the craft on its wings by the floor's own horizon, which turns under
it as it goes round, and turns it by the pull there.

And the wings do carry it. Against the spin the craft weighs less, (ωr − u)²/r: at 100 m/s, 0.3 g. At a fixed
nose-up attitude and a little thrust it climbs to the skin and rides it, since higher the air is too thin to hold it
and lower it is carried up: a stone skipping on the air's surface, round and round the Ring.

**As an aeroplane.** So the floor is a runway, 31 km long and closed on itself. In the plain hold (1) the craft stands and
rolls on it as it does on 17C: the pedals turn the nose wheel, the brakes hold by the weight there is, and the hand-flying
law keeps it level with a floor that turns. It can leave the Ring as it leaves Dallas: nose against the spin, which is the
way a craft gets lighter, the throttle half open, the nose up at 80 m/s, off after half a kilometre; once round under the
yokes in five minutes with a third of its weight on the wings; and down again on its wheels. A touchdown on the open floor
is judged as a runway's is: by the drift across the wheels' way, not along it, and, rolling in, by the bank and not by the
nose's height; 3 m/s across trips a tyre however fast it rolls. The brakes are weak while the craft weighs little: from
79 m/s it takes a kilometre and a half to stop, out past the deck's end. With the spin it is the other way about: at
80 m/s the craft weighs 1.85 g.

From the tests (`test/test_ring_air.cpp`; `invariants.open_ring_ledger`, `invariants.open_ring_finite`):

| | |
|---|---|
| what stands, against a model of it written apart | the same at 2,000,000 points in and round the band, for spheres of 0.15 and 5 m |
| driven at the floor, or a wall, at 50 m/s to 7 km/s | wrecked at its face, 140 m a step or not |
| let down by hand at eleven places round the floor, under yokes and by the walls | down at 0.31 m/s, and 0.2 mm in a minute after |
| the crew, from the hold point and back | on the pad in 119 s for 707 kg, 0.298 m/s, 0.94 m from its centre (roofed 711 kg, 0.296 m/s, 0.96 m); off it and at the hold point in 123 s for 734 kg (730) |
| the crew's take-off from every 2° of the floor at five places across the band, 150 in all | nothing touched; 844 kg on the mean, about 1,500 from under a yoke; from off a pad refused with less than 1,300 kg, and more under a yoke |
| at rest over the floor, at 2,000 places in the layer, turned any way | 2 × 10⁻¹¹ m/s through the air, and no push at all |
| twelve seconds' glide from 110 m/s | the energy in the turning frame falls by the drag's work to 2 parts in 10⁷: the lift, 0.43 g of it, does none, as it must on air that turns with the Ring |
| the work and the energy, down through the skin to the deck, and ten seconds on the wings | the ledger closes to 8 × 10⁻³ J/kg of 10⁵, all of it in the step that crosses the skin's top, and to 10⁻⁶ of 4 × 10⁴; blind to the Ring's air it misses by 7,000 and 16,000 |
| hung still among the stars in the layer | its turn is damped toward the air's, 0.051 rad/s² |
| the suck-down | 3.98 % of the thrust with the legs on the floor, 0.98 % with the nozzle at 4 m, nothing from 30 m up or in vacuum |
| the jet's strike, from 290 m up to the legs down and leaning any way | where the drive points, to 10 µm; it presses the floor with the thrust to 10⁻⁹ of it, by the lean's cosine |
| the crew's landing, 200 draws of the deck's own disturbances, and the suck-down up to a quarter off what the crew reckons | 197 land inside every tolerance and one crashes; roofed, on the same draws, 198 and the same one (`INVARIANTS.md`, G25); 0.318 m/s on the mean against 0.312 |
| the hold along the floor to 80 m/s, 3.9 kPa | its 20 m kept to 13 mm; let go, the craft brakes nose high, on its wings, off its height by 2.7 m at most, and comes back to it |
| on the wings from 100 m/s against the spin, 50 s | 34 to 38 m up, its pitch held over a floor whose level turned 73°; it feels 0.330 g against a pull of 0.331 |
| banked 15° and 30° there | the path bends at the pull times the bank's tangent to 8 %; the sideslip under 0.12° |
| the wind, 60 days of it at 12,000 places | as much air comes as goes to 3 × 10⁻⁷ /s, among gradients of 0.04 /s; through a wall or the floor, 2 × 10⁻¹⁴ m/s |
| 200 days of it at strength 1 | 1.9 m/s on the mean at a person's head, 2.9 at 10 m, 3.5 at 30 m; gusts of 0.45, 0.52 and 0.46 m/s along, across and up; never over 8.5; 106 of the 200 spinward |
| the crew's landing in 24 winds, at strengths 1 and 3, to 16 m/s | all inside every tolerance: 0.30 m/s, 0.97 m off the centre, drift to 0.07 m/s |
| the hold, hands off for a minute 20 m up in six winds of strength 3 | within 3 mm of its place (1.8 m if it knew nothing of the wind) |
| no wind set, or one of strength 0 | the same flight, bit for bit |
| once round, by the pilot's controls alone | off the floor after 515 m at 101 m/s; the lap at 27.99 to 28.04 m up and 0.1 m off the centre line at most, feeling 0.2983 g against a pull of 0.2983, on 3.2 % of the drive; down at 79 m/s, sinking 0.44 m/s, and stopped in 1,465 m on the line; six minutes, 506 kg |
| parked in the plain hold for five minutes, in still air and in a wind of strength 3 | moved 0.2 mm, and 8 mm |
| rolling at 6 to 7 m/s, the pedals over | it turns as its wheel base says, to 7 % |
| a run through the skin in a wind, in pieces, and taken up again from inside it | the same, hash for hash |
| docking and leaving, in either world | the same flight, bit for bit |

Every number of the layer is chosen, and the skin is a fiction; what the air then does is not.

### The walk

Off the craft, through the hatch into the hub, down a spoke in a lift, and out onto a floor that curves up
ahead and behind until it meets itself overhead. The walk has its own core, `core/walk.cpp` (`orbit_walk.h`),
on the flight's fixed steps, and its own page, `web/src/walk-view.js`, which draws the whole frame while
walking. **Enter** (or WALK) starts it when the craft is docked at the hub; to try it without docking,
add `?walk` to the address (`?walk=lift` starts in lift 1's car, `?walk=floor` on the floor by it). At the
hatch, **E** goes back aboard and the flight returns.

| keys | gamepad | touch | does |
|---|---|---|---|
| W S, ↑ ↓; A D | left stick | the stick | walk; step aside |
| ← →, drag, or a click to hold the mouse (Esc lets go) | right stick | drag | turn and look |
| Shift | B | RUN | run |
| Space | A | JUMP | jump |
| E, Enter | X | USE, WALK | ride a lift, call one, go back aboard at the hatch |
| F, G | Y | BALL | drop a ball; throw one |
| , . | bumpers | TIME − + | time 1× to 50× (the lift takes 5½ minutes) |
| Backspace, H | | RESTART, HELP | back to the hatch; help |

The physics is the ring's turning frame and nothing else: a body in it feels the centrifugal pull ω²r
outward and Coriolis's −2ω×v, and whatever holds it. Seen from outside, a body let go goes straight, and the
tests (`test/test_walk.cpp`) work each motion out again that way and hold the two equal:

| | |
|---|---|
| standing on the floor | 1.0004 g; at rest nothing moves in five minutes |
| walking at 1.4 m/s | the floor pushes 1.27 % harder going spinward, 1.26 % softer against: 2ωv, and v²/r besides |
| a 1 m jump | 0.903 s, and it comes down 53.3 mm **spinward**, on the straight line outside to 1e-9 m. On the Earth a jump lands to the west, against the spin; in the ring, up is toward the axis, so a jumper's turn about it speeds up on the way up |
| a ball dropped from 2 m | 0.639 s, and it lands 37.7 mm antispinward of straight below |
| a ball thrown at 12 m/s, 34° up | 14.6 m spinward, 16.7 m antispinward: lighter that way |
| the hub's lobby, 150 m from the axis | 0.03 g. A jump is a leap of 25 m that lasts 21 s and comes down 38.5 m spinward |
| the legs | push up to 4 m/s² on the rim; where the weight is next to nothing the soles are the limit, μ times it (the lobby's grip floor adds 1 m/s²) |
| the lift, hub to floor | 334 s: ω²r at each height, 0.19 g at 560 m, 0.82 g at 4 km; pushed sideways at 2ωv, 1.5 m/s²; at rest at the floor at one g; up the same |
| the floor's plan | 1,785 solid things: 1,467 low blocks, 230 parapets along the canal and across it at the bridges, the spokes' feet, the lifts' shafts, the flight deck's two bulkheads and two lock gates |
| the flight deck | sealed off: walking spinward along the promenade from spoke 1's plaza, the walker stops 0.3 m short of the bulkhead's face, 1.85 km on; a ball thrown at it comes back off it at half its speed |

The lift's ride is chosen for its riders. Coriolis's push 2ωv is sideways and the same at any height, so the
cruise is the speed that holds it to 1.5 m/s², 16.9 m/s. At the hub the riders weigh three hundredths of a g,
and a car that left faster than they fall would leave them on its ceiling: it leaves, and arrives, at half
their weight, which makes its distance from the axis a hyperbolic cosine in time. At the floor it starts and
stops at 1 m/s². While it moves the riders hold its rail.

The flight deck, the open sector between spokes 1 and 2 (the core's 0 and 1; `orbit_core.h`'s OC_DECK_*),
is no part of the walk. A pressure bulkhead 20 m thick and 300 m tall, from the floor to the roof, seals each end, where `orbit_core.h`,
`deck.cpp` and `ring-plan.js` put them (the tests hold all three equal); the canal ends at a lock gate in front
of each; no block stands within 15 m; and the walker cannot be set down between them. From the town a
bulkhead is a great wall with its hangar door, 560 m wide and 210 m tall, its frame lit, a row of windows
under the roof's edge and a red beacon at each top corner; it shades the town beside it. Over the deck there
is no roof, no air and none of the roof's lamps: from a lift, or from across the ring, it lies open between
its bulkheads with its plating, lanes and pads.

The page draws three passes: the real sky first, the flight's own far scene (the ray-cast Earth, its air,
the stars), from where the eye is in the site frame as the ring turns once in 142 s; then the ring's inside
over it, far (40 m to 16 km) and near, in the ring's frame, built from the core's plan so the walker meets
what is drawn. The sky is drawn only in the part of the picture where it can be seen: a coarse grid of rays
from the eye is traced out over the rim walls as the Sun's light is, and the rest is the ring's inside. The floor is painted from where it is (grass, the canal's promenade, streets and bridges, the
spokes' plazas, lanes, paths under the walls); the blocks carry storeys and windows; the roof is glass on a
lattice with lamps along it. The Sun lights the band only where it gets in over a rim wall's top, worked out
for each pixel, with the lattice's soft shadow: on the 12th of November it stands 23.7° out of the ring's
plane, so the middle of the band has about 50 s of sunlight in each turn and the strip under the wall on the
Sun's side none. A fill from the roof's lamps lights the rest, and the band's air hazes what is seen through
it. The view leans a quarter of the way toward the felt up, so the lift's sideways push is felt.

The walk follows the graphics tier (`quality.js`): it draws through the page's pipeline, so it has the tier's
cap on the picture's size and, above low, its multisampling and the glow round what is brighter than white;
the frame rate's controller sizes its picture as it does the flight's, and its sky is the Earth worked out
as the flight's is, at low from half the size, in the part of the picture where it shows.
At low it does less: no shadow of the roof's lattice and none of the bulkheads, no light from the Earth, the
grass in one octave, the blocks' windows as their average, the far side's roof and the small things past
2.5 km (blocks, parapets, lock gates) left out; medium draws those to 7 km, high to the far side. Timed in
SwiftShader, software and so relative only, a 1280 × 720 frame looking along the band takes 0.52 s at low,
1.07 s at medium and 1.22 s at high; looking up through the roof, 0.73, 1.62 and 1.55 s. At low that is 0.63
and 0.93 of what the walk took before it followed the tiers. Above low it is more than before, since the walk
now draws through the pipeline's multisampled picture and its glow, which software pays for as dearly as the
scene and a graphics card hardly at all; before, it drew those tiers with no multisampling.

Not in the walk: people, furnishing, doors into the blocks (they are solid), water to swim in (the parapets
keep the walker out), the flight deck itself, shadows of the blocks, the spokes and the hub on the floor, the
way from the port to the hatch, the Earth's tide across the ring (six parts in ten thousand of a g). The town
the walk is laid out on is its own (`walk.cpp`'s plan); the Ring drawn from outside paints another
(`ring-plan.js`), and the two do not match. The Earth's light is in:
where the Earth stands above the floor's level, the band takes a soft blue light from its sunlit part.

### The wind

The air has its own motion over the turning Earth only when a wind is set: `oc_wind(seed, strength)`
(`orbit_wind.h`, `core/wind.cpp`), kept through everything but a reset. The seed picks the day; the
strength scales the whole field, 1 being MIL-F-8785C's light day (15 knots 20 ft up), 2 its moderate (30),
3 its severe (45). `orbit_core.cpp` takes the wind off the craft's velocity wherever the air's push is
reckoned, so it moves every aerodynamic force and moment and every readout made from the airspeed; nothing
else reads it, and the crews learn it from their instruments or not at all.

- **The mean wind.** Up to 1,000 ft, the specification's log law, W20 ln(h / z₀) / ln(20 ft / z₀) with
  z₀ = 0.15 ft, veering with height through 25° as an Ekman layer does, from the surface wind to the wind
  above it, which may come from anywhere. Above, a smooth climb to a westerly jet stream's core 10 to 12 km
  up (30 m/s at strength 1, give or take 30 %), 30 % of it 8 km higher, an upper wind of 15 m/s from 35 to
  80 km, and nothing from 100 km; its speed and direction wander round the world and through the days, as
  the westerlies' long waves do.
- **The gusts.** Von Kármán's isotropic turbulence, at the specification's intensities and lengths by
  height: near the ground σ_w = 0.1 W20 with L_w the height, and the level gusts stronger and longer by its
  formulae; from 2,000 ft the specification's L = 2,500 ft, and σ = 0.1 W20, which is the sketch's choice (the
  specification gives the intensities up there by their probability of being exceeded, not from the wind at
  20 ft), fading from 15 km to nothing at 25 km. The field
  is a sum of 120 random Fourier modes (Kraichnan's method) in 40 shells from 30 km to 25 m, each turning
  slowly in time at its eddies' rate; shorter gusts the craft's own size averages out. Sampled along any
  straight path it has von Kármán's longitudinal spectrum along the path and the transverse across it.

From the tests (`test/test_wind.cpp`; `invariants.windy_ledger`, `invariants.wind_finite`):

| | |
|---|---|
| no wind (the default, or a strength of 0) | the field never evaluated; every hash and readout as before the wind existed, bit for bit, natively and as WebAssembly (`INVARIANTS.md`, O16) |
| the mean wind near the ground | the log law to 5 × 10⁻¹¹; the veer from 20 to 1,000 ft 11.11°, as the law's share of the 25° says |
| the jet, 50 seeds over KDFW | the strongest wind from 1 to 30 km between 10.0 and 12.0 km up, 17 to 47 m/s; the steepest shear above 300 m 0.008 s⁻¹ |
| the gusts 8 km up, 48 seeds, octaves from 1.6 km to 50 m | within 12 % of the field's own spectrum along and across; down to 100 m within 7 % of MIL-F-8785C's von Kármán, and 95 % off Dryden's in the shortest octave; variance 0.97, 1.00, 1.02 of (0.1 W20)² |
| the gusts 50 ft up, 48 seeds | σ_w 1.006 of 0.1 W20; σ_u 1.853 of it, the specification's 1.839 |
| parked in a 13 m/s wind | the airspeed reads the air's speed past the craft exactly; the craft rocks on its gear at 1 cm/s |
| still air at v − w against the wind at v | the same push, to 2 × 10⁻¹⁴ |
| the crew to orbit through three severe days, 12 to 28 m/s on the runway | 748 to 754 s, 500.4 to 500.5 × 499.6 to 499.7 km: as in still air (753 s, 500.4 × 499.7) within 5 s and 0.1 km |
| the ascent's work and energy in a severe wind | the ledger closes to 4.4 × 10⁻⁵ J/kg; reckoned on the velocity over the ground instead, it misses by 7 × 10⁵ |

The field's numbers are the specification's where it gives them and this sketch's elsewhere (the jet, the
upper wind, the Ekman turn's size, the wander); it describes no real day's weather.

### The sound barrier

Mach 1 is the speed of sound where the craft is, and sound's speed goes with the square root of the air's
temperature: 340 m/s at 15 °C on the runway, 310 at −33 °C where the crew's climb goes through it, 295 in the
cold at 11 km. `core/boom.cpp` and `boom_ray.cpp` (`orbit_boom.h`) watch the flight and work out the rest;
they push on nothing, and nothing of theirs is in the flight's hash.

**What the core works out.** Mach through the wind and the air's temperature, the cone, and each passing of
Mach 1 with its place, height and air. The buffet of the first shocks on the wings: from Mach 0.85, worst
from 0.94 to 1.0, gone by 1.1, in proportion to the dynamic pressure. The bow and tail shocks' jumps near by,
by Whitham's equal-area rule. And the boom on the ground:

- **Rays.** Shocks leave square to the Mach cone and are carried down through the standard atmosphere and the
  day's mean wind, bent by both (Snell's law in moving layers, on a round Earth). Under the cut-off Mach number,
  and past the edge of the carpet, no ray comes down.
- **Strength and length.** H. W. Carlson's simplified prediction (NASA TP-1122, 1978): the craft's area and its
  lift made into his one shape factor, K_S. In place of his charts of the atmosphere, this flight's own ray
  tubes: Blokhintzev's invariant for the thinning, and the second derivative of the arrival over the leaving
  for what the craft's own motion does to it, so that a focus comes out where a craft speeds up or turns.
  High up the exhaust swells to a body bigger than the craft and makes the stronger boom, scaled from his
  Apollo sample.
- **Listeners** ("ears"). For each the core follows when the sound leaving the craft now will arrive. While that
  hour goes forward the craft is slower toward them than its own sound; where it stands still a shock comes. So
  nothing is heard until the cone sweeps over, and a craft speeding up is heard twice: the cone's N-wave, and the
  wave that left earlier and folded at its focus. One stands beside 17C from the start; `oc_boom_ear` puts two
  more anywhere.

**What a player gets.** The first time in a flight, everything. Time comes down to one to one before Mach 0.90,
however fast it ran, and is given back eight seconds after (TIME + in between lets it go). The buffet shakes the
eye and the instruments in five low modes of the hull. The air over the wings, cooled by its own speed, drops its
water: a solid white fist round the craft at 300 m, a thin veil at 10 km. At Mach 1 come the words, with the
height, the temperature and the speed of sound there, and two blows on the hull. The shock begins as a disc
about the craft that grows and folds back into the cone. The chase camera has drawn level with the nose; a
moment later it lets go and hangs in the air, so that both shocks go over it, bow and tail, and then it catches
up. (A hand on the view, or the cockpit, keeps its own eye; a system that asks for less motion gets an eighth of
the shake and no such flight of the camera.) From the cockpit it goes strangely quiet: the drive's roar cannot
catch the craft up. Later crossings are true and brief. Low down the shocks strike the ground in a line that
races along under the craft and raises dust.

**From the ground** (V). Someone 1.7 m tall, with a long lens: beside 17C while the craft is near it, ahead of a
low pass, or where the shocks leaving now will come down. They see the craft go over in silence while the caption
counts down to the core's hour; then two cracks at once, the ground jumps, the lens opens on the dust, and only
behind it comes the drive, from where the craft was when that sound left it.

From the tests and runs (`test/test_boom.cpp`, `web/test/boom*.test.mjs`; native, no wind unless said):

| | |
|---|---|
| the crew's climb | up through Mach 1 at 98.88 s, 7,455 m, −33 °C, 310.4 m/s, 27.0 kPa, the nose 51° up; the buffet 0.095 g rms at its worst, at 92 s |
| what the ground hears of it | nothing for 100 s more: it climbs so steeply that its shocks go up and forward. The first ray down leaves at 199.5 s, Mach 2.10, 41.8 km up, and lands 100 km on at 553 s; the nearest comes to 85 km, where the two families of rays meet |
| a pilot at 300 m over Dallas | through Mach 1 38 s after letting the brakes go, the buffet 0.21 g; 2.3 kPa on the ground at Mach 1.1 (48 lb/ft²; the strongest ever measured is 144, an F-4 at 95 ft), 0.15 s from bow to tail |
| the flight home | down through Mach 1 23.2 km up, 78 km from the field. In still air no boom reaches the runway: the last ray grazes the ground 25 km short of it. On five of six days of light to severe wind a faint one does, 0.2 to 5.7 Pa, from the north-west, 7 to 8½ minutes before the touchdown |
| the ray tubes against TP-1122's charts, 10 to 40 km | the pressure's factor within 3 % (6 % at an effective Mach number of 1.2, where the curve climbs like a wall), the duration's within 3 %, the distance's within 2.5 %. His program's atmosphere was the 1962 standard; no number of his is in ours |
| TP-1122's worked examples | 76.1 Pa and 0.168 s against his 74 and 0.17; the Apollo launch vehicle 188.6 Pa and 3.90 s against 184 and 3.90; a bomber 30 km off its track 39.0 Pa and 0.192 s by his recipe and 32.5 and 0.188 straight through the tubes, against 36.1 and 0.19 (that ray grazes: his presumption that a ray to the side spreads as a level flight's of the same slope is 10 % out there) |
| rays in two layers and in a gradient | the closed forms, to 10⁻¹⁰ and 4 × 10⁻⁴; the cut-off in a wind layer by layer to 10⁻³ |
| a listener's hour against the ray equations integrated by Runge and Kutta | 0.1 ms off in still air, 0.6 ms through a wind, after 45 to 49 s on the way |
| the focus of a craft speeding up at 5 m/s² at Mach 1.3 | at a² M β² / A, 20.7 km along the ray, 3.6 times as strong (flights: "on the order of two to five", NASA SP-2014-622) |
| the front the page draws, over a listener under a low pass | 5 ms and 5 % from the core's own boom |
| the first crossing in the page, time set to 50× | held at 1× throughout; the bow shock over the camera 2.28 s after Mach 1, the tail's 0.28 s later, 1.6 kPa each |
| the boom rendered | nothing above −60 dBFS before the shock, with the craft gone over; two shocks 131.0 ms apart for a wave of 131; −4.6 dBFS at its peak for 2.3 kPa, −14.7 for 34 Pa; aboard, 12 dB quieter in the seconds after Mach 1 than before the buffet |

**What is stronger than life.** A shock bends light by a hundred-thousandth of a radian, a hundredth of a pixel:
the sheets are drawn bending it 400 times as much, and the light and shade along their rims are drawn by eye. The
shake is what a hull this size might do, made large enough to see. The low note under each crack stands for the
infrasound no loudspeaker gives. Aboard a real craft Mach 1 is hardly felt at all; the two blows are the page's.

**What it does not do.** Only the direct rays: none that go up, turn in the stratosphere or the thermosphere and come
down as a second, far, faint boom; no sound creeping into the shadow past the carpet's edge, which is silent here;
the gusts carry no ray, only the mean wind does. A focus is held by a cube-root law with one chosen length, not
solved. The craft has no measured aerodynamics: its area is the drawing's, its boom a sketch's.

### The flight home

**RETURN** (R) hands the craft to the crew to fly home to KDFW 17C from wherever it is in orbit: the
insertion orbit, held off the Ring's hub (it backs away first, on the small thrusters), docked (it lets
go of the port first), or an orbit the pilot has changed. The crew waits for a pass from which the
runway can be reached, burns tail first, falls to the air, flies the entry nose high and banked, glides
round a circle onto a long final from the north, and lands under power. The wait can be most of a day:
**RETURN** again, or TO ORBIT, skips ahead to a minute before the burn. Space takes the controls at any
point and gives them back; the crew picks the flight home up from wherever the craft is.

It is refused, and whoever was flying flies on, on the Ring's deck and within 9 km of the Ring's centre
while the craft moves past it faster than 50 m/s in the frame turning with its orbit, as it does riding
with the deck: its way out, backing away on the small thrusters, is for a craft at rest by the Ring (from
the deck it put the belly on the deck in 0.6 s). The crew to orbit is refused there too: taken on a pad, it
let go of the deck and struck a rim wall. While it waits for its pass the crew keeps clear of the Ring: the
way out leaves the craft on a loop about the Ring's orbit that slides along it a little each turn, and after
the deck's take-off one such loop came back to 820 m from the Ring's centre two orbits on; within 9 km and
closing, the crew backs away again. On the Ring's far side the way out keeps 600 m from the
axis until 1 km out along it, clear of the hub's solar mast, its arrays and its radiators.

How it flies (`core/return.cpp`). Nothing in it writes where the craft is: it commands body rates, the
throttle, the gear and the brakes, as the crew to orbit does, and if its guidance cannot solve the
flight, the craft does not arrive.

- **The plan.** The orbit's plane stands still among the stars while the Earth turns KDFW under it.
  KDFW lies at almost the orbit's inclination, so it passes close to the plane once a day, under the
  orbit's northernmost point. The entry can reach about 1,500 km either side of the plane, and from
  21,000 to 31,000 km along the track after the burn, by how much of its lift it banks away. Within
  1,200 km, the plan's limit, the runway is in reach for about 3½ hours either side of that daily
  passing: four or five passes a day, and a wait of up to about 19 hours. The plan shoots a trial
  entry, finds pass by pass the burn time that puts its end abeam the runway, then shoots the first
  pass in reach properly, moving the burn until the shot, flown with the entry's own law, ends at the
  gate. A pass just missed is still taken by burning at once and banking more. The plan is made again
  every ten minutes while the craft waits.
- **The burn.** Tail first at 30 % thrust, until the orbit's low point is 60 km: cut on the orbit
  flown, not on a clock. 121 to 127 m/s from the round orbit.
- **The entry.** Nose 40° above the air's flow (easing below Mach 5 to hold the lift coefficient),
  the bank's size setting the range: every 2 s a predictor flies the rest of the entry with the core's
  air and lift, and a corrector moves the bank until the predicted end is the gate, 200 km of path short
  of the threshold at 800 m/s. The bank's side sets the cross-range: it reverses when the runway's
  bearing drifts past a deadband of 8 to 12°. A feedback on the sink rate keeps the glide from skipping,
  and the bank is held to what the equilibrium glide allows inside the limits.
- **What it learns.** Each step it feels its own acceleration (the change in velocity, less gravity and
  the known thrust) and compares the drag and lift in it with its model's. Two pairs of fading-memory
  filters keep the ratios. Against the model's air, they scale the entry's predictor and law; against
  the air data's dynamic pressure, below Mach 4, they correct the coefficients the glide and the
  approach fly by.
- **The terminal area.** From Mach 2.6 and about 31 km: a glide to a circle of 5 km radius that touches
  the extended centreline 14 km north of the threshold, round it, and onto the final, the energy spent
  by angle of attack; whole turns round the circle when too high.
- **The approach.** The drive relit at low throttle: level until the 3° glide path comes down, then
  down it as an airliner flies it, gear down, the speed held by the throttle; a flare from 12 m, the
  wheels on, the nose lowered, the brakes, the nose wheel on the centreline. The lateral law feeds
  forward the Earth's turn, which pushes a craft flying south at 100 m/s 8 mm/s² to the right.

The limits (`orbit_return.h`, chosen; the guidance keeps 15 to 20 % inside them): heat 600 kW/m² at the
stagnation point of a 1 m nose, where the skin in radiative equilibrium (emissivity 0.85) is at 1,880 K,
about 1,600 °C, the range reinforced carbon–carbon, the Shuttle's nose cap, is made for; 2.5 g; 20 kPa
of dynamic pressure. The heat flux is Sutton and Graves's; the readouts give it, its peak, its sum, the
skin's temperature and a glow for the page.

From the tests (`test/test_return.cpp`; flown again at the third audit, 2026-11-21: the instruments, the
pass with margin and the glide without power had come in after the first table was made):

| started | burn | entry interface | touchdown | heat, peak | load, peak | propellant |
|---|---|---|---|---|---|---|
| at insertion, 800 s | 2,675 s, 127 m/s | 4,754 s | 7,663 s, 1.9 h later | 387 kW/m², 1,683 K | 1.63 g | 440 kg |
| a pass just missed, 2,620 s | 2,790 s, 127 m/s | 4,869 s | 7,653 s | 412 kW/m² | 1.66 g | 440 kg |
| after the day's last pass, 3,700 s | 75,656 s, 127 m/s (11 passes let go; the runway 270 km off the plane) | 77,736 s | 80,640 s, 21.4 h later | 389 kW/m² | 1.64 g | 444 kg |
| off the Ring's hub, 1,600 s | 2,766 s, 121 m/s | 4,731 s | 7,648 s | 387 kW/m² | 1.65 g | 430 kg |
| docked, let go at 1,817 s | 2,726 s, 125 m/s | 4,738 s | 7,652 s | 387 kW/m² | 1.64 g | 436 kg |
| the far side raised to 806 km | 71,731 s, 196 m/s | 74,198 s | 77,085 s | 387 kW/m² | 1.68 g | 562 kg |

Every one touches down 436 to 437 m past the threshold, 0.02 m left of the centreline, sinking 0.73 to
0.74 m/s at 100 to 101 m/s, and stops 2.15 to 2.16 km down the runway on its centreline. Peak dynamic
pressure 9.2 to 9.4 kPa. The day's last pass in reach of the first table, 1,028 km off the plane, is now
let go for margin (the plan takes the first pass the entry would still reach with lift over drag 20 %
below its model's), and the wait is two hours longer for it. The tests also start it from six times round the day, from a lowered orbit, with the pilot
taking the controls in the entry, the glide and on final and giving them back, and with the
guidance's model wrong at the corners of the box below. They check that the same inputs give the same
flight, and that the guidance's model of the craft is the core's (to 4 × 10⁻⁴ g). In still air with its
instruments exact the guidance promises more than a landing, and these tests hold it to that: the wheels
300 to 600 m past the threshold, sinking 0.5 to 1.0 m/s (the flare's aim and twice it), and within 0.1 m
of the centreline. Looser, they let through an approach that never learned its coefficients and one blind
to the Earth's turn (0.12 m off).

**Robustness.** The guidance's model of the air and the craft made wrong while the craft flies the
core's own (`oc_return_model_error`): the density off by a factor and a wave of 12 km in height, the
lift and drag coefficients each by a factor, all drawn at random, with the return started anywhere in
a day. A landing counts when it touches down in the first 900 m, within 3 m of the centreline, sinking
under 2 m/s, stops on the runway and stays inside the limits. Pools 1 and 2 were flown while the
guidance was being built, and it was changed after them; 2026 and 2027 were drawn afterwards and flown
once, as the table's first figures. The guidance changed after that too (`642cf56`, `76a2b56`, `9546efb`:
the instruments, the pass taken with margin, the glide round without power), so they are held out no
longer; flown again at the third audit (2026-11-21), 2026 lands 200 of 200 and 2027 95 of 100.

| pool | the guidance's model wrong by, each drawn evenly | runs | landed | 95 % interval |
|---|---|---|---|---|
| 1, while building | density ×0.75 to 1.25 and a wave of up to 15 %; lift and drag each ×0.9 to 1.1 | 64 | 64 | 94.3–100 % |
| 2026, held out | the same | 200 | **200**; again at the audit, **200** | **98.1–100 %**; **98.1–100 %** |
| 2, while building | density ×0.6 to 1.4 and a wave of up to 25 %; lift and drag each ×0.8 to 1.2 | 64 | 60 | 85.0–97.5 % |
| 2027, held out | the same | 100 | **91**; again at the audit, **95** | **83.8–95.2 %**; **88.8–97.8 %** |
| 2030, held out, flown once at the audit | the narrow box, with a wind of strength up to 2 (30 knots at 20 ft, a moderate day), the mass and thrust as the guidance knows them each within 3 %, and the instruments' noise | 100 | **93** | **86.3–96.6 %** |

Flown again, every landing in 2026 touches down 436 to 438 m past the threshold, 0.02 m left of the line,
sinking 0.73 to 0.74 m/s, with 414 to 471 kg of propellant (peak heat 322 to 456 kW/m², peak load 1.57 to
1.85 g, peak dynamic pressure 9.5 kPa at most), and every landing in 2027 426 to 439 m past it, within
0.02 m of the line: once the approach has learned the coefficients it flies the same. (When first flown,
424 to 437 m, 0.07 m left; peak heat 308 to 517 kW/m², peak load 1.49 to 2.11 g, 10.2 kPa.) Every run lost had a model
whose lift over drag was off by more than a factor of 1.2: the entry's reach then fell short of where the
plan, made in orbit before anything could be learned, sent it, and the craft came down short. Flown
again, the five lost in 2027 had the model's lift over drag 1.22 to 1.33 times the craft's, four of them
on a pass 1,020 km off the plane; with the factor within 1.2, 73 of 73 landed, and beyond it 23 of 28.
(When first flown, in both wide pools: 118 of 118 within 1.2; beyond it, 15 of 16 where the runway lay
within 700 km of the plane and 18 of 30 where it lay 1,000 km off.) The plan now takes a pass only with
the reach left at lift over drag 20 % below the model's, which a model 25 to 33 % optimistic outruns.

Run it: `flight/orbit/build/test_return monte_carlo <first> <count> <pool> [density wave coefficients]`
prints a line for each run and the rate with a 95 % Wilson interval; shard a pool across processes by
`first`.

What is weak. The plan's reach (1,200 km off the plane) and its search are for round orbits and
moderately eccentric ones: an orbit raised to 1,475 km is planned, one to 2,650 km is not. A craft
dropped into the air beyond the entry's reach glides toward the runway and comes down short; there is
no landing elsewhere. In still air every dispersed landing ends almost the same, because the entry
delivers the same gate and the approach learns the coefficients. In wind it does not: pool 2030, with the
instruments' noise, the mass and thrust as known within 3 % and a wind up to a moderate day's, lands 93 of
100, 61 of 62 in winds under strength 1 and 32 of 38 above it. Its misses are the landing's own, none the
entry's: in crosswinds of 4 to 12 m/s the wheels touched 3.0 to 4.6 m off the line (the limit is 3 m), two
touched at 2.00 and 2.08 m/s (the limit is 2), and one, in a tailwind of 15 m/s, 1.8 km down the runway; its
landings spread 249 to 797 m past the threshold and 2.9 m either side of the line. A different runway or a failure would test the terminal area as these do
not. Seen from the chase view, the trail's near end can show as pale bands against a bright limb.

### The Sun and the Moon

The flight has a date: 12 November 2026 at 19:00:00 UTC unless the address says otherwise, as
`?date=2026-12-24T03:00Z` (UTC unless a zone is written; 1900 to 2100). That is one in the afternoon at
KDFW, the Sun 38° up in the south-south-west and still 32° up where the crew reaches the Ring; a thin
Moon, 11 % lit, stands 23° up in the south-south-east, 39° from the Sun. From there the sky moves with
the flight's clock, so the Moon goes its half a degree an hour among the stars and the Sun its degree a
day. A date the page cannot take stops it and says why.

The core (`core/sky.cpp`, `orbit_sky.h`) works the sky out from J. Meeus's *Astronomical Algorithms*:
the Sun to 0.01°, the Moon from the whole of the book's tables to about 10″, the Earth's sidereal time,
precession and nutation, and the Moon's attitude by Cassini's laws, which gives its librations. It gives
them as readouts of their own: where the Sun and the Moon are from the Earth's centre, how far, the Moon's
pole and the middle of its near side, its phase, and the axes of J2000.0 for the stars. The eye is not at
the Earth's centre: from the runway the Moon stands 0.83° lower than from there, and the page draws it
from wherever the eye is. Nothing in the flight depends on the date.

The page (`web/src/sky.js`):

- **The Moon**, a sphere of its true angular size along the true line to it (drawn 80,000 km out, inside
  the far pass, and scaled to match), turned as the core says, its near side to the Earth, lit by the Sun
  at its phase, with earthshine on its night side against a dark sky. Its face is painted by code
  (`moon-face.js`) from the IAU's Gazetteer of Planetary Nomenclature: 44 maria, lacus, sinus and paludes
  at its outlines (two drawn here, where it gives only a box and a circle), every named crater of 8 km
  and more on the near side (4,164) at its place and size, as a bowl and rim after Pike's measures of
  fresh lunar craters, worn by a seeded amount, and rays from Tycho, Copernicus, Kepler, Aristarchus and
  a dozen more. It is drawn before the Earth and its sky, which
  hide it below the horizon and behind the Earth and lay the day's blue over it: from the runway by day
  it is pale, as it is. **F** turns the view to it through a telescope, 1.4° across.
- **The Sun**: its disc is the sky pass's; above the air the page adds a glare (a core, a halo over a few
  degrees, four faint spikes and two lens ghosts), dimmed and reddened where its light grazes the air and
  gone as the Earth covers it.
- **The stars**, 8,615 of them to magnitude 6.5, from Wikidata, at their places for J2000.0 and turned by
  the core's sidereal time, precession and nutation: Orion is where Orion is. Sized and tinted by their
  magnitude and spectral class; seen by night and above the air.
- Two lines in the readouts: the date and time, UTC, and the Sun's and the Moon's height above the
  horizon with how much of the Moon is lit.

From the tests (`test/test_sky.cpp`, `web/test/sky.test.mjs`), against the book's worked examples and
against JPL's Horizons (DE441), which shares nothing with the book:

| | the core or the page | Horizons |
|---|---|---|
| the Sun from KDFW, 2026-11-12 19:00 UTC | az 194.453°, el 37.968° | 194.452°, 37.968° |
| the Moon from KDFW | az 151.806°, el 22.562°, 405,165 km from the Earth's centre | 151.804°, 22.563°, 405,192 km |
| the Moon seen from KDFW, as the page draws it | 11.478 % lit, phase angle 140.393°, 1779.9″ across, the eye over 0.77° E 6.18° N of its globe, its pole 1.03° east of north | 11.481 %, 140.393°, 1779.9″, 0.79° E 6.21° N, 1.04° |
| the full Moon of 2026-12-24 03:00 UTC | az 82.527°, el 43.545°, 99.88 % lit, 2034.5″ across | 82.522°, 43.543°, 99.88 %, 2034.5″ |
| an hour of flight | the Moon 0.4940° among the stars, the Sun 0.0419° | 0.4940°, 0.0420° |
| 2024-04-08 over KDFW, the eclipse | the centres 0.0114° apart at 18:43:21 UTC | 0.0110° at 18:42:32 |
| 2018 to 2034 | the Moon within 7″ and 41 km, the Sun within 21″ | |

What is drawn as the eye sees it rather than as a camera would: the Moon has an exposure of its own and,
on the low tier, no tone curve, as an eye adapted to it sees it, the full Moon's highlands at three
quarters of white (on medium and high the frame is kept in HDR and tone-mapped once, with AgX, and the
Moon goes through that curve too: its highlands read about 0.77 in sRGB there, against 0.88 on low); its
fall with phase is taken at the power 0.35, so a crescent is brighter than a camera would show it; and
earthshine is lifted 250 times from its true ten-thousandth of sunlight, and shown only against a dark
sky. What is not here: the planets; refraction, which lifts the Sun and the Moon half a degree at the
horizon; the Earth's shadow on the Moon in a lunar eclipse and the Moon's on the Earth in a solar one;
moonlight on the ground and in the night sky; the Moon's physical libration (0.04°). The plains' tones,
the craters' wear and the rays' directions are this project's; the maria's outlines and the craters'
places are the Gazetteer's.

`web/data/moon.js` is made by `node flight/orbit/web/tools/moon.mjs <MOON_nomenclature_center_pts.dbf> <pages>`,
and `web/data/stars.js` by `node flight/orbit/web/tools/stars.mjs <slice.csv> ...`; each tool says where its
inputs come from.

### Graphics, from a phone to a big card

The page draws at one of four tiers: **low** for phones and integrated graphics, **medium** for a recent
laptop or an older card, **high** for a desktop card, **ultra** for the fastest of them, where a picture may
cost what looks right. It places a device from what the device says of
itself (the renderer WebGL names, its largest texture, whether it can draw into a half-float target, the
screen, a finger for a pointer, the memory) and then holds its frame rate, drawing fewer pixels when
frames come slowly and stepping a tier down or up when fewer pixels are not enough or there is room
(below). `?q=low|medium|high|ultra` in the address chooses a tier, as do **9** and **GFX** (auto, low, medium,
high, ultra in turn; remembered). Changing tier rebuilds the Ring, the craft, the Earth's textures and the stars
in place, and the flight goes on. `web/src/quality.js` holds every tier's settings and the placing; its
tests hold each tier complete and no cost lower at a dearer tier.

**Measuring a machine.** F2 shows the frame meter: frames a second and the frame
time's mean, 95th percentile and worst over the last two seconds, and the GPU's own time for a frame where
the browser gives it (Chrome on most desktops; not Safari, nor Firefox by default); the tier and whether
it was chosen or found, the picture's size in pixels, the depth slices, and the draw calls and triangles
in a frame; and how the frame rate is held: the rate aimed at, the picture's share of the tier's size and
how many rungs down it is, and the Earth's size (`perf.js`). Everything here was measured in software
rendering, which says nothing of how fast a graphics card runs it; the meter is how to find out, tier by
tier (9 or GFX). `?res=fixed` keeps the picture at the tier's own size, to measure the tiers by.

**Holding the frame rate** (`web/src/adapt.js`). The page aims at 60 frames a second, 30 on a phone, and
on a fast machine does nothing at all: the picture stays at the tier's own size. When frames come slowly it
draws fewer pixels, down a ladder of rungs each with 0.8 of the pixels of the one above, to a quarter of
the tier's at the bottom, and up again when they come quickly; the flight never notices, since the core
steps by its fixed clock whatever the frame rate. Every half second or so of frames the law takes their
mean, the slowest eighth and any spike left out, so a frame that waits for a shader or a collection moves
nothing, and the first two seconds at a tier, while its shaders compile, count for nothing.

- **Slow**, more than 15 % over the target: down as many rungs as the pixels' share says will bring it
  under nine tenths of it, at most three at once. A step down that buys less than a quarter of what it
  should is undone, and the steps down wait 4 s, then 8, up to a minute: a browser that holds the page to
  30 frames a second to save a battery, or a slow processor, is not helped by a blurrier picture.
- **On target** for a second and a half: up a rung, on trial, judged on its first four frames. A display's
  refresh hides how much faster a frame could be drawn, so the only way to learn is to try; when a try
  fails, the page steps back and that rung waits twice as long before the next, to half a minute. Where the
  browser gives the GPU's own time, the page knows instead: it steps up at once where the rung above fits
  with room, tries it after the wait where it fits at all, never where it does not, and when it is slow
  while the GPU has room, it leaves the pixels alone.
- **The tiers**, while the page chooses them (auto): a tier down when the picture is three rungs down (half
  the pixels) and still slow for two seconds, since a tier lower at full size looks better than one higher
  at half of it, or, by the GPU's time, when fewer pixels do not help and the GPU is still busy; a tier up,
  on trial, after a minute at full size on target. A trial that has to come down two rungs within ten
  seconds goes back, and that tier is not tried again, nor one the page has stepped down from. A tier
  chosen by hand stays, and where the GPU's time shows room for the next, the page says so once.

The tests (`web/test/adapt.test.mjs`) drive the law with made-up devices whose frames take a time in
proportion to the pixels and show at the display's next refresh. A device that needs 30 ms a frame at full
size settles half a second after its first two seconds, at 0.72 of the tier's size (rung 3), and runs at
60 frames a second; its tries at rung 2 fail ever more rarely, 19 in ten minutes, and the frames they slow
are 0.7 % of the time; with the GPU's time, it never tries and never misses. Four times the load for a
minute, then none: down within half a second of the warm-up, and back at full size 30 s after the load
goes by trying, half a second by the GPU's time. A processor that takes 40 ms, or a 30-frame cap, keeps
the full picture 98 % of the time. A phone that needs 45 ms settles at rung 2 and holds 30 frames a
second 99 % of the time.

| | low | medium | high |
|---|---|---|---|
| the drawing buffer | at most 1.5 device pixels a CSS pixel and 1.3 M pixels; the canvas multisampled; fewer, down to a quarter, while frames come slowly | 2 and 2.4 M, into a 4× multisampled half-float target; the same | 2 and 6 M; the same |
| the picture | each material tone-maps itself | kept in HDR: what is brighter than white (the Sun, the lights, the plume, the glint) glows; tone-mapped once | the same, the glow at full size |
| reflections | none | the far scene in a 64-texel cube, every 45 frames, prefiltered | 128 texels, every 15 |
| the Sun's shadow | a soft spot under the craft on the ground | the same | a 2,048 map round the craft: on itself, on the field, on the hub |
| the Earth | land mask 2,048 texels round, night lights 2,048; 6 samples of air, 3 toward the Sun; 3 octaves of detail; worked out at half the picture's size each way and brought up to full | 4,096 and 4,096; 10 and 4; 5 octaves; the clouds' shadows, relief, ozone, the glint's facets; in full, and at half while the picture is drawn smaller | 8,192 and 4,096; 16 and 6; 6 octaves; the same |
| the Ring | 192 segments round; textures 512; no relief; the spokes a painted lattice; 120 ribs a wall; 2 rings of lights; the town painted | 384; 1,024; relief; trusses in 140 m bays; 240 ribs; 4 rings; the town's buildings standing | 512; 2,048; 70 m bays; 5 rings |
| the craft and its effects | 9 k triangles, plain paint; the exhaust in 5 samples a pixel, no mist over the wing | 26 k; panels, tiles and relief; 14 samples; mist, heat haze | 36 k; the smallest things too; 26 samples; the Sun's shadow from it |

What the tiers cost when they were made (12 November), measured with Chromium drawing in software
(SwiftShader) at 1,440 × 810, the GPU's own timer round each pass: the times compare the tiers and the
passes with each other, not with a graphics card, and other work on the machine made them noisy (each is
the lower of two runs of six frames). The sketch before that work drew one way only.

| | before | low | medium | high |
|---|---|---|---|---|
| draw calls: runway, orbit at 25 km, the hub at 300 m | 33, 32, 27 | 74, 99, 57 | 88, 114, 73 | 117, 126, 85 |
| triangles in orbit, the Ring at 25 km | 15 k | 25 k | 127 k | 209 k |
| textures | 61 MB | 26 MB | 66 MB | 200 MB |
| render targets | none | none (the canvas multisampled) | 65 MB | 89 MB |
| a frame: runway, orbit, hub | 1.3, 0.6, 0.4 s | 0.5, 1.0, 0.6 s | 2.2, 2.0, 1.8 s | 2.1, 2.1, 3.2 s |
| of which the Earth's pass, on the runway | 1.16 s | 0.39 s | 1.66 s | 1.50 s |

The Earth's full-screen pass is most of every frame; at low it costs a third of the old one on the
runway, where the sky fills the screen. A phone at low draws 585 × 996 pixels for an iPhone 13's screen
(0.6 M, where high may draw 6 M on a large one), 0.33, 0.38 and 0.12 s a frame in the same software,
with an eighth of high's texture memory and no off-screen target.

**What holding the frame rate bought** (21 November), measured the same way at 1,440 × 810 with the
picture at the tier's own size (`?res=fixed`): the page before that work against the page after it, each
the lower of two runs of five frames. A pass's time here is the wall time between one-pixel reads from a
framebuffer of the measuring script's own, which wait for the GPU process to finish all that came before:
Chrome's `gl.finish()` does not wait, and its GPU timer, in software, counts passes that overlap (they
added up to more than the frame). The flight's scenes ran one after another in one page load for each
tier, the walk in its own, the two pages side by side, while other work held the machine's load at 20
to 40 on four cores; the deck's 456 markings are in both (the deck's own part batches them).

| draw calls, before → after | low | medium | high |
|---|---|---|---|
| the runway | 84 → 47 | 98 → 59 | 127 → 65 |
| the climb, 110 s | 47 → 25 | 61 → 37 | 73 → 41 |
| orbit, the Ring 25 km ahead | 576 → 509 | 591 → 522 | 603 → 526 |
| the hub, 300 m off | 68 → 39 | 83 → 52 | 94 → 56 |
| over the deck | 198 → 159 | 214 → 173 | 214 → 173 |
| the walk, on the floor | 71 → 73 | 93 → 93 | 93 → 93 |

| the GPU's time a frame, s (of it the Earth's), before → after | low | medium | high |
|---|---|---|---|
| the runway | 3.99 (3.67) → 2.94 (1.97) | 5.95 (4.16) → 7.31 (4.75) | 7.77 (5.67) → 6.01 (4.12) |
| the climb, 110 s | 3.02 (2.92) → 1.23 (0.99) | 7.23 (5.87) → 6.12 (4.68) | 6.87 (4.82) → 4.76 (3.43) |
| orbit, the Ring 25 km ahead | 4.13 (3.50) → 2.45 (1.88) | 5.38 (2.89) → 5.88 (2.75) | 2.98 (1.14) → 3.03 (1.25) |
| the hub, 300 m off | 5.09 (3.53) → 3.22 (2.15) | 6.64 (3.37) → 5.66 (2.51) | 7.41 (2.77) → 5.63 (2.22) |
| over the deck | 8.26 (6.14) → 5.96 (2.82) | 10.09 (5.10) → 6.46 (3.06) | 4.71 (2.28) → 4.42 (2.15) |
| the walk, on the floor | 5.98 (0.84) → 3.28 (0.27) | 6.17 (0.86) → 4.53 (0.74) | 3.14 (0.50) → 1.85 (0.29) |

At low, where the Earth is now worked out from half the size, its pass fell by 39 to 68 % and the frame
by 26 to 59 %; the draw calls by 22 to 67 a frame in flight, while the walk, where the Earth is only the
sky's window, gains two (the half-size pass and the band). At medium and high the Earth is drawn exactly
as before, so its own pass is the gauge of the load, and the load moved it from 40 % less to 14 % more;
the frames moved with it (high's orbit, deck and walk are a second run, the two pages started together,
which put orbit within 2 % and the deck within 6 %; the walk, which nothing here touches at high, still
came out 41 % less). What changed there is the draw calls, 24 to 77 fewer a frame in flight: the
craft's 53 meshes are 14, the Ring's 67 are 22, and at high the shadow's casters 30 are 7. Software GL
hardly feels a draw call, at tens of microseconds; a laptop's or a phone's driver does. Triangles rose
by 7 k at the hub and over the deck: the hub's six hoops, merged with the towers round the Ring, are no
longer left out when out of sight, which a graphics card does not notice. Frames of each in turn in one
session, which the load cannot tell apart, give the Earth from half the size 0.51 to 0.57 of its full
time at low (the runway, orbit), 0.44 to 0.56 at medium and 0.42 at high: at medium and high, what the
frame rate's controller buys when it asks for it. A phone at low, 585 × 996 for an iPhone 13's screen:
the runway 1.09 s → 0.55 s a frame (the Earth 0.90 → 0.39), orbit 0.82 → 0.70 (0.57 → 0.41), the draw
calls 79 → 42 and 576 → 509.

The picture keeps AgX's roll-off, as the owner's booster-lander-simulator does, with a look a little
punchier than three.js's base (`web/src/pipeline.js`). The Earth's sky, ground and clouds take the
irradiance three.js's own Sun gives the craft and the Ring: before, the ground was lit about six times
brighter than the craft, so the Earth from orbit read pale and the sky from the runway near white. Now a
white cloud and the craft's white paint are alike and the sea is dark blue, as in photographs from orbit.

**The Ring** (`web/src/ring.js`, from the plain numbers of `web/src/ring-plan.js`) keeps RING's shape and
adds what makes it read as built and as big: a panelled hull and end walls with relief, 240 ribs on each
wall and stringers on the hull, three bands of windows on each end wall, a triangular girder standing on
each rim, a yoke across the band where each spoke lands, spokes as square trusses with a lift tube and its
cars, running to the roof, and a lift tower on down to the floor; the roof's glass on frames that are
filtered to the pixel, so at 25 km they grey the glass rather than shimmer; under it the town, its canal,
quays and squares, its streets and buildings, their windows lit out of the Sun, with the rims' shadow
worked out rather than mapped; at the hub radiators between the spokes and a mast of solar arrays held
still against the spin, turned to the Sun; and thousands of small lights (red rims on the port side, green
on the far side, as the sketch always had them) that sell the size from 25 km. The port's face is left as
it was, for docking's markings. **The flight deck**, to the deck's numbers (`RING.deck` where core.js has
it, else the same in `ring-plan.js`): a sector 1,500 m of floor long at 30°, between spokes 0 and 1, open to
space, dark plated, its edges lined and lit and its centreline left for the pads; a bulkhead 20 m thick
at each end, from the floor past the roof's edge and wall to wall, with its hangar door and lights.

**The craft** and everything the flight does to it have a section of their own, below.

**Fewer draw calls.** The Ring's and the craft's parts that stand still and share a material are merged,
a mesh to each material and parent, each part's place baked into its copy of the geometry
(`web/src/merge.js`; its test holds the merged meshes to the very triangles they drew before). The lift
cars and the solar mast's wings are each one mesh drawn many times, placed each frame. The Ring went from
67 meshes to 22, the craft from 53 to 14 (and since to two, below), and the meshes casting the Sun's shadow at high from 30 to 7.
(The flight deck's 456 markings are batched by the deck's own part.)

**The Earth** (`web/src/earth.js`) adds ozone's absorption, a twilight on the ground past the terminator,
the sea's reflection of the sky and the Sun's glint by its waves' slopes (Cox and Munk), broken into
facets close up; a cloud layer 3 km up, swirled, that throws its shadow and is greyer on its side away from
the Sun; a made-up relief in the great ranges; fields near enough to see; the country round KDFW the field's
own olive grass; the airglow's green line at the night limb; and on the night side the towns' lights, from
Natural Earth's populated places (`web/tools/places.mjs` makes `web/data/places.js`). The day stays clear
over Texas, so the reference's cloud deck to climb through is not here.

**The Earth at half the size.** Its full-screen pass is most of every frame, and most of what it works
out (the air along each ray and toward the Sun, the ground's noise, the clouds) changes slowly across the
picture. At low it is worked out at half the picture's size each way, a quarter of the pixels, into a
target of its own, and two draws bring it to full size. Where the half-size samples cannot follow, a band
round the limb and a square round the Sun's disc are worked out in full: from above the air, the band of
sky up to the air's top; the far ground's haze, where the ground's distance changes by more than 15 %
across a sample; and two samples either side of the limb whatever. They are drawn as geometry, a strip
between two cones round the direction of the Earth's centre, so only their pixels, 1.5 to 6 % of them,
pay for the full shading. Everywhere else a composite takes the four samples round each pixel bilinearly,
all of them on its side of the limb, and works out for each pixel exactly which side that is and how far
its ground is, so the limb, the horizon and the depth are as sharp as ever; the airglow's thin line is
added at full size. The composite holds none of the full shading: software GL, and some GPUs, run both
sides of a branch, and the first try, which branched to it, cost every pixel the whole price, 2.3 times
the full pass. Against the Earth worked out in full, in the same frame (`web/test/earth-half.test.mjs`):
the mean difference is 0.01 to 0.5 levels in 255, and under 0.6 % of the pixels differ by more than 8, at
the softened edges of the fields close below and of a coast seen at a grazing angle. In software at
1,440 × 810, frames of each in turn in one session, the Earth from half the size took 0.51 of its full
time from the runway at low and 0.57 in orbit, 0.44 and 0.56 at medium, and 0.42 at high in orbit; the
composite's own share is largest at low, where it tone-maps the picture as well. At medium and high
the Earth is worked out in full, as before, unless the frame rate's controller has had to draw fewer
pixels, when it is worked out at half too: on a slow machine the sky softens before the Ring does.

**The page**: on a touch screen the six buttons used most sit between the stick and the throttle, under
the thumbs, and **MORE** opens the rest; on a desktop the buttons stand in three groups. The panels are
dark glass with shadowed text, legible over a bright sky.

**Depth**: the near pass runs from half a metre to 360 km, and at 25 km a 24-bit depth buffer cannot tell
apart surfaces less than about 75 m from each other. Where the Ring and the near things lie at depths of
their own, each is drawn in a slice of its own (`web/src/slices.js`).

### The open Ring, as a place

In the open world (`?world=open` in the address; `orbit_ring_air.h`) the Ring has no roof and no bulkheads, and what is
inside the band is another land altogether: a valley with no ends, 31.4 km round and 940 m between its walls, under open
sky. The roofed world draws as it always did.

**The plan** (`web/src/ring-land.js`) is plain numbers, so that the picture, the map, the walk and the sound can ask one
thing what is at a place: `placeAt(s, c)`, s metres round the floor from spoke 0 as the walk counts them, c along the axis,
gives its kind (water, wood, town, path, field, house, ...), its name, the ground's height and what stands there. The design:

- **One water goes the whole way round**: a canal through the towns, a river through the fields, a chain of lakes, a culvert
  under the flight deck. It cannot run downhill for ever, so at each spoke's foot the pumps lift it again, and what they lift
  past the floor falls down the rim walls' terraces, 16 m, landing 0.9 m antispinward of its lip because the floor has
  turned on under it.
- **Six countries**, one between each two spokes, so that the wheel can be read from the hub like a dial: the Landing, the
  Lakes, the Fields, the Round Town, the Woods, the Gardens. Each has its colour in a band of tile along the walls.
- **The town by the deck is a theatre.** Its streets are arcs about the basin at the deck's antispinward edge. On a floor that
  rises as it goes away, every row of houses sees over the one before, and the show is the landing.
- **On the deck's other side, under the approach, is open water**, the Long Water, with two rows of buoys along the way in and
  nothing tall: everything within 60 m of the path's line stands at least 30 m below a 3° glide path.
- **The Round Town** stands overhead from the deck, ten kilometres up and beside the hub, a wheel of streets about a round
  basin, by night a wheel of lights.
- **The rim walls** are a street elevation 380 m high: three planted terraces on arcades in the open air; over them an arcade of
  gardens to a lit cornice 50 m up, which marks the top of the air; above it, where there is none, three galleries of glass
  between piers, and a ribbed parapet with the lamps along its top. Along the deck they stand back 30 m and hold its hangars.
- Nothing outside the deck stands more than 25 m over the floor, since the air is ordinary only to 30 m; the open ground is as
  flat as the core's floor (within 0.76 m), so that a craft down on a meadow stands on it, and the hills, to 8.5 m, are under
  the woods.
- For those who look twice (`web/src/ring-games.js`): **the turn clock** by the deck, a sundial for a place whose day is 142 s. A
  sundial's style lies along its world's axis, so that its shadow keeps time on every date, and the Ring's axis lies level across
  the band: so it is a level bar 21 m up, and its shadow walks along the floor over lines five seconds apart, 21 m × tan(ωt) from
  the noon line. Beside the way in, a walk laid out as the involute of a circle, the path that anything let go takes over a floor
  that turns under it. A hedge maze, a round garden in beds, pitches, courts and two running tracks.

**The light** (`web/src/ring-light.js`; the Sun's part in plain numbers in `web/src/ring-sun.js`). The Sun stands where it is, and
the Ring turns under it once in 142 s, so its light comes in over one wall's top and sweeps along the band, and the shadows of
that wall, of the yokes and of the spokes go round with it. They are worked out for each pixel, not mapped, soft by the Sun's
width at their distance; and so are the shadows of trees, houses and hills, by a short walk toward the Sun over a map of
heights. For most of a turn the light is the Ring's own: cool lamps along the walls' tops, warm ones by the ways and in the
windows, which go out in the Sun and come on again behind the shadow, so that a wave of lights runs round the wheel after it.
Besides: the Earth's light, by how much of the face toward the Ring is lit; the wall across giving back what falls on it; and the
lakes, which mirror the far side of the wheel, the walls and the Earth going by.

**The air** is the core's own (`airTable`, `web/src/ring-air.js`: a table filled from `oc_ring_air` once, and no formula for it in
any shader): a haze lit where the Sun is on it, with a faint sheet where the skin thins out, so that the layer's top can be seen
from inside it. How much light it scatters is chosen, that of a hazy morning.

**What moves** (`web/src/ring-moves.js`): launches on the lakes and the canals, trams along the walls' feet, sheep, birds over the
water. Where each is comes from the flight's clock and a seed, so a flight flown again meets the same boats. The craft's own
shadow runs over the land under it.

**How it is drawn.** The plan is painted once into three maps round the whole band (`web/src/ring-land-paint.js`): colour and
lamplight; metres to the shore and to a way's edge, the height of what stands there and of the ground; the slope, the rows, the
woods. Distances stay sharp between two samples 4 m apart where a painted edge would smear. The land is one shader over patches
drawn fine near the eye and coarse far off, three draws in all; the trees near by, of some 143,000 planted, are two triangles each,
painted by code from six heights of the eye and lit leaf by leaf (`web/src/ring-trees.js`); the houses are one shape drawn many times.

| | low | medium | high | ultra |
|---|---|---|---|---|
| the land's maps, round by across | 4,096 × 128 | 8,192 × 256 | 8,192 × 512 | the same |
| trees drawn at once, and how far off | 1,100, 620 m | 7,000, 1.3 km | 16,000, 1.9 km | 30,000, 2.6 km |
| houses, and how far off | 160, 900 m | 620, 2 km | all, 5 km | the same |
| steps toward the Sun for the shadows on the land | 1 | 5 | 9 | 9 |
| samples of the air on each line of sight | 2, at the corners of the land's pieces | 4 | 7, each with its own shadow | the same |

What it costs, against the roofed Ring from the same seven places (2026-12-23, 1,280 × 720, the page of febed09 and this one run
in turn, twice each, the lower kept; a frame's time from the pipeline's start to a one-pixel read that waits for it, in
SwiftShader, so the times compare the two with each other and say nothing of a graphics card):

| draws; triangles, thousands; ms | low, before → now | medium | high |
|---|---|---|---|
| 25 km out | 44 → 44; 37 → 39; 135 → 116 | 57 → 55; 135 → 114; 444 → 444 | 57 → 55; 196 → 187; 643 → 590 |
| beside the hub, down a spoke | 31 → 31; 34 → 36; 103 → 94 | 43 → 42; 131 → 111; 218 → 200 | 44 → 66; 193 → 206; 285 → 249 |
| 900 m over the band, along it | 20 → 26; 26 → 24; 162 → 152 | 33 → 42; 123 → 114; 613 → 513 | 33 → 48; 185 → 221; 735 → 702 |
| the way in at 200 m | 29 → 36; 33 → 34; 159 → 146 | 41 → 50; 130 → 144; 343 → 363 | 41 → 55; 192 → 256; 447 → 400 |
| the way in at 60 m | 27 → 32; 31 → 29; 183 → 146 | 40 → 48; 129 → 118; 417 → 277 | 40 → 53; 191 → 207; 544 → 325 |
| hovering over the pad | 27 → 31; 31 → 29; 172 → 156 | 40 → 47; 129 → 118; 450 → 280 | 40 → 53; 191 → 208; 565 → 365 |
| from the deck, up at the far side | 42 → 47; 36 → 40; 139 → 141 | 55 → 62; 134 → 129; 625 → 616 | 55 → 68; 195 → 217; 837 → 754 |

Over the seven places that is 10 % less time at low, 13 % at medium and 17 % at high: no glass roof is drawn over the whole band any
more, and the land is three draws. Making the open Ring when the page starts in it, or when the world is changed, takes about
three seconds of one processor at medium, the plan and its maps two of them.

**What is not here**: doors that open, people, the craft's lights on the land, rain. The core's floor runs to the band's edge,
500 m from the plane, and its walls stand there; the drawn walls stand at 470 m and their terraces from 434, all round but at
the deck, so a craft flown into them goes through the picture before it meets the core's wall. The walk at eye level is another
drawing (`web/src/walk-world.js`).
### The craft, and what the flight does to it

An original design: a slender double-delta lifting body, 34.3 m from the nose to the drive's mouths and 18 m across. A
chine runs from the nose into a strake swept 77°, which breaks at a crank into an outer wing swept 66°; over it a waisted
body with a spine, a glazed canopy standing proud of it with three people inside, a hump over each of the drive's two ducts
and two canted fins. White above, a greyer white on the wings, tiles below, carbon at the nose and along the edges. It was to
be about 28 m long; the core's hard points put its nose at 15.5 m and its ducts at −17.8 m, so 34 m it stays.

| file | what |
|---|---|
| `craft-mesh.js` | a small modelling kit in plain numbers: surfaces over a flat domain, cut along straight lines into panels, doors and windows that are real openings; turned shapes; bones |
| `craft-shape.js` | the design's numbers: the plan, the profiles, the fins, lights, ports, and where every moving part is for a state of the craft |
| `craft-parts.js` | the parts built from them, at three finenesses |
| `craft-skin.js`, `craft-marks.js` | one material for all of it, and the lettering and emblem, drawn by code |
| `craft-motion.js` | the actuators, by the flight's clock |
| `fx-math.js`, `fx-now.js` | the effects' sums, without a browser |
| `fx.js` and the other `fx-*.js` | the effects, drawn |

**One draw call.** Everything opaque is one mesh with forty bones, each corner carrying its zone (panels, tiles, carbon,
hot metal, rubber, a screen), its colour and its bone. The patterns are drawn in the shader from the craft's own metres, a
line as the share of a pixel it covers, so they are sharp close up and do not shimmer far off; painted edges are distances
kept at the corners and cut at nought. Light the flight throws on the craft is worked out in that material too: a light added
to the scene is paid for by every surface in it, and switching one on compiles every material again.

**What moves, and by what.** `orbit_craft.h` (`oc_craft_out`) reads out the shares of its control that the step's law used,
by one rule, the core's own limits: whatever can turn the craft about an axis works at the same share of its most. The
elevons, the rudders, the gimbal and the small thrusters follow it. The gear takes 2.8 s, its doors first; a leg on the
runway is pressed as far as the floor presses it, and its wheel turns as fast as it rolls. The ducts bend through five ball
joints from aft to straight down with the deck's swivel; jet-borne, the lift jet's doors and the roll posts' open. The probe
comes out above 90 km and is stowed in the air.

**The exhaust** is gas dynamics (`exhaust`): a chamber at 1.4 MPa at full thrust and a bell that suits the air at 8.5 km,
both chosen. Below that the air squeezes the stream narrower than the mouth; above, it swells; in a vacuum it turns 111°
from the axis at its edge, its bulk within a third of that.

| full thrust at | sea level | 8.5 km | 20 km | 40 km | orbit |
|---|---|---|---|---|---|
| the stream's Mach number | 2.35 | 2.99 | 4.03 | 6.00 | — |
| its radius, m (the mouth's is 1) | 0.69 | 1.01 | 1.95 | 6.10 | without end |
| from one shock diamond to the next, m | 3.8 | 7.4 | 19.8 | 94 | none |

On the open Ring it goes from the fan to the column in the last 50 m, by the pressure the core gives at the nozzle
(`ringAir.nozzlePressure`). It lights the craft, the runway and the deck, shakes the air behind it, and where it strikes a
floor in air it throws up dust; in a vacuum there is none.

**Water in the air.** The mist over a wing pulled hard is what the air can no longer hold: Magnus's formula for saturation,
the air drawn down at once by the suction there, and the latent heat that holds some of the water back. Ropes from about 6°
of attack at 20 kPa and 1.5 km; past the stall they burst (by thrust vectoring's own readout where it flies) into a torn wake.
A trail forms where Schmidt and Appleman's criterion says, from 7 to 14 km in this page's autumn air, and lasts longest from
8 to 11. The humidity by height is chosen.

**The entry.** The glow's strength is the core's heating, its colour the speed's; the nose, the edges and the tiles are followed
by their own radiation from the core's skin temperature, so they redden after the heating and fade by the fourth power: from
1,600 K, 1,270 K after 15 s, 940 K after a minute. They shine by Planck's law.

**The small thrusters.** Twenty ports. For each of the twelve things to ask of them (a push or a turn, either way) the mix
that gives that and nothing else is found once, no port ever pushing backwards; a port is a valve, open for its share of the
time.

**What it costs**, against the page before it, in software at 960 × 540, the two pages in turn on an otherwise idle machine,
the median of eight frames each, a one-pixel read to wait for the GPU process (good to about ±8 %):

| the frame's time over the old page's (draw calls before → after) | low | medium | high |
|---|---|---|---|
| the take-off roll | 1.01 (45 → 29) | 1.12 (57 → 42) | 1.25 (63 → 43) |
| the climb, 10 km | 1.07 (25 → 11) | 1.14 (37 → 25) | |
| orbit, the Ring ahead | 0.84 (61 → 47) | 0.95 (74 → 59) | 1.18 (78 → 61) |
| the entry's peak | 1.08 (32 → 16) | 0.93 (44 → 28) | 1.37 (48 → 29) |
| over the deck, hovering | 1.04 (63 → 34) | 1.14 (76 → 47) | 1.22 (76 → 48) |

(Low and medium are after the last trims; high was timed before the entry's samples were cut from 54 to 42 a ray and is
to be timed again.) The volumes are looked through along each pixel's ray, so they cost what they cover: each is drawn
only over a shape close round its own gas, and stops at the craft, whose depth is drawn once more on its own while one is
up (a draw call this table does not count).

**Bending light.** `ctx.pipeline.bend` is a scene of its own for whatever bends light: a mesh in it writes, with additive
blending, how far aside to look, x right and y up in shares of the picture's height (red and green), and the whole picture is
read through that as it goes to the screen. It is drawn by the frame's camera at a third of the picture's size, only while
something in it is visible, and not at low, where there is no picture to read back. The heat haze is in it (`fx-haze.js`).

**To look at it**: `web/tools/shoot.mjs` flies the built page to named moments and takes pictures (`--list` names them).

### The map and the sound

**The map** (`web/src/map.js`; its arithmetic in `web/src/map-math.js`) shows with **N** or MAP, drawn ten
times a second and only while shown; shift-N or its tabs change what it shows.

| view | shows |
|---|---|
| ORBIT | the orbit seen from above the Ring's plane, north up: the Earth with its coastlines, turned as it has turned; the Ring's round orbit; the craft's conic, dim where it runs under the ground, with its highest and lowest points and their heights; KDFW where the Earth has carried it |
| RING | the rendezvous in the frame that turns with the Ring's orbit, ahead to the right and up to the top: the Ring's band as it stands to that frame, the hold point off its hub, the craft and its path over the next revolution, the nearest it comes and when. Its scale steps from 1 to 5,000 km across. On the way to the Ring's deck, from it or on it: the wheel down its axis, turning with it, with the glide path ("The autoland on the page") |
| GROUND | the coastlines on an equirectangular map: the track flown, the next one and a half revolutions with the Earth turning under them, the Ring's track, KDFW |

Beside each view are the numbers a pilot flies by: the time to apoapsis, apoapsis and periapsis, the
inclination and the period, the Ring's range and closing rate, and how far round its orbit the Ring is
ahead. Close to, they add where the craft is from the Ring (ahead, above, aside), its velocity in the
turning frame, and the hold point's range.

The conic comes from the core's own state (`oc_eci`). The core's apoapsis, periapsis, inclination and time
to apoapsis come back out of it to within a metre, a millionth of a degree and half a second. What is to
come is Kepler's problem, two bodies only: no air, no thrust. Over a ten-minute coast it stays within 50 m
of the core's own flight. The Ring's velocity follows from its readouts: the relative velocity the core
gives in the Ring's turning frame is v − n (n̂ × r), which fixes the Ring's orbit normal n̂. On a desktop
the panel takes the largest space the page's other parts leave free. On a touch screen where that is too
small, it covers the readouts and the buttons, since it has its own numbers and a close button, and leaves
the stick and the throttle free.

**The sound** (`web/src/sound.js`, the instrument; `web/src/sound-mix.js`, what it plays as numbers) is
made as it plays by the browser's own Web Audio nodes: no sound file, sample or recording anywhere. A
browser lets a page sound only after the user acts, so it starts on the first key, click or tap; **Y** or
SOUND mutes and unmutes it, the wheel over SOUND sets the volume, and the page remembers both. It only
listens: it reads the readouts and writes nothing back.

The ear is aboard in the cockpit view and with the camera in the others, and what reaches it comes three
ways. Through the air: the drive's roar, its bright edge and its crackle (shocklets at random, up to 900 a
second, more and harder with the throttle), the wind over the skin, an entry's plasma; each as strong as
the air is dense, so the drive fades with height to nothing. Through the structure: the drive's rumble,
a drone and a metallic shear that never resolves, the small thrusters' hiss, the tyres and the runway's
joints (the nose wheel over each, the main wheels 13 m later), knocks; eight hull modes ring under the
load and ring down when the drive stops. This is all there is in a vacuum, felt more than heard. In the
cabin: fans and a 400 Hz hum.

| | what is heard |
|---|---|
| the air | wind rising with dynamic pressure; a rumble through Mach 1, and aboard a thump crossing it; buffet past 14° of α |
| an entry | the plasma's roar and crackle as loud as the stagnation heating (Sutton and Graves: as √ρ v³); aboard, a thump going subsonic |
| the gear | tyres and joints, the brakes, a thud and a chirp at touchdown as hard as the sink rate (back down within 2 s, a bounce: softer, no chirp), the legs' motor and lock |
| the drive | a thump and a knock as it lights and as it stops: lit from 1 % of thrust until under 0.3 %, so the approach's throttle, held near 5 %, lights it once |
| docking | read from `core.dock.docked` when the docking part gives it: a clunk, the latches, a hiss as the pressures meet; a bang on a hard contact, found from a jolt with nothing pushing |
| the flight deck | in vacuum, so all of it the structure's: below |
| inside the Ring | the band, the hub's lobby or a lift's car, each its own room: below |
| a crash | one heavy impact, then silence |
| the tour | a soft tone, two notes a fifth apart at −30 dBFS, as each part's caption first shows; no words spoken |

A camera outside hears only what the air carries to it: the drive, and the hull and the cabin as they sound
through the skin, late by the time the sound takes (a chase camera 70 m behind hears the drive 0.2 s late),
thinned as 1 / r, its high notes taken by the distance first, and from where the drive is, through a head
(HRTF). Past the speed of sound only a camera inside the drive's Mach cone hears it: in the crew's steep
climb the chase camera, trailing level behind, is outside it. The cone's surface passing the camera is
the boom: its strength, its hour and its shape are the sound barrier's part's ("The sound barrier", above), which
plays through this engine's hull, limiter and volume (`boom-sound.js`); the engine's own simpler one (`nwave`, a rule of
scale) sounds only where that part is not. Above the air nothing comes through the air at all. Time run faster is played 3 dB quieter at
each doubling and not at all from 50×, and the moments only near real time.

**The flight deck.** Over the deck the craft is in vacuum, the deck's roof being open, so a camera outside
hears nothing and the cockpit hears only what the structure carries; the deck's moments are found from its
readouts (`orbit_deck.h`), and the jets' work from the craft's own angular acceleration.

| | what is heard aboard |
|---|---|
| the hover | a loaded thrum, a mode of its own swelling and falling three or four times a second, as loud as the thrust through the swivel to the 0.8 power: over a pad the drive's thrust there is the craft's weight to 0.1 % |
| the swivel | the flow turned in its duct roaring as 1 − cos of the turn; the actuators' motor and grind while it turns, as fast as it turns (15°/s at most); a lock when it stops |
| the lift jet | a whine under the cockpit, 2.1 to 3.3 kHz, rising with its flow |
| the roll posts | their trim flow's hiss, and a puff from the side that fires when the law asks for roll: the share of what the posts and the thrusters can give together that the roll acceleration takes |
| the touchdown | the gear on the plating: the struts' thump and the oil in them, the plate's ring, as hard as the sink; no tyre's squeal, which is the air's |
| the take-off | the three struts topping out as the legs leave the deck |

**Inside the Ring** the air is the sea level's at 20 °C, turning with the Ring, so in its frame it is still
and sound crosses it at 343.2 m/s. The walk's own readouts drive it: where the walker is, the floor's plan
under the feet, the lifts, the ball. What happens near the ear comes in dry, late by its distance over the
speed of sound and thinned as 1 / d, from where it is (through a head), and into its room's answer, which
does not thin. Each room's answer is made from its size and surfaces: Eyring's reverberation time with the
air's absorption by ISO 9613-1 (20 °C, 50 %), octave by octave, and noise made in the frequency domain so
that each octave dies away at its own time; its level against a sound at a metre is the critical distance's,
√(A / 16π).

| room | volume | reverberation time, 125 Hz, 1 kHz, 4 kHz | critical distance | what else |
|---|---|---|---|---|
| the band, floor to roof, wall to wall, but for the deck's sector | 8.7 km³ | 109, 26, 5.3 s | 1,040 m | the roof's glass 298 m over the ear answers 1.74 s after any sound, with more energy than the band's whole diffuse answer, then the floor and the roof again at 3.49 s |
| the hub's lobby, a drum 300 m across and 80 m long | 5.7 million m³ | 18, 4.5, 3.3 s | 64 m | its far side, a concave mirror, sends a sound back focused, 1.75 s on |
| a lift's car, 10 m square, 3 m high, its ceiling lined | 300 m³ | 1.0, 0.44, 0.54 s | 1.5 m | boxy |

So a footstep is nearly dry in the band and roomy in a car. At its diffuse field's own level the band's answer
to a footstep is 56 dB under it, deep under the band's own hum: it is lifted 20 dB (`ROOMS.band.lift`), as
the Moon's earthshine is lifted, so that the band's size is heard at all; even so it stays the driest. A
room's answer is made the first time the ear is in it: a tenth of a second's work for the band.

| | what is heard |
|---|---|
| the band | its air, all its far sounds together; the air handling; the town's hum far off, swelling and falling |
| the canal | its water lapping in slow lumps and its bubbles, each ringing at Minnaert's frequency for its size (3.26 m/s over the radius) and rising; a line of sound, so 3 dB less each time the distance doubles, not a point's 6, heard from the nearest open water and muffled where a street or a plaza decks it over |
| footsteps | one a stride: the cadence 1.87 steps a second at a walk and 2.85 running at one g, and, the Froude number's similarity, as g to the 0.3 at a given speed, so in the lobby's 0.03 g a walk is a slow bound; as hard as the weight's and the speed's square roots; on what the plan says is under the foot: grass (soft, dark), paving (a sharp heel), tarmac, gravel (a crunch), a bridge's hollow deck, the lobby's grip floor, a car's steel |
| a jump | both feet and the body coming down, as hard as the fall: √(2 a h) |
| the ball | each bounce from where it is, as hard as the fastest it fell before it turned back |
| the lifts | the doors sliding and stopping, the brakes setting and letting go, from where they are; aboard a moving car its motor, the air in the tube and the rails' rumble rising with its speed |
| a draught | at an open lift door: a spoke's tube is a chimney 4.7 km tall, and the least difference of warmth between its air and the band's draws a wind through a door left open in it |
| the hub's lobby | near-silence: its vents, a low hum, no town |
| the hatch | its latches, the seal's breath, its weight swinging shut, going in and coming back aboard |

The mix is set so the drive at full power at sea level is the loudest thing: about −20 dBFS root mean square
at the default volume (70 %), its peaks under −8 dBFS; max q −22 to −25, an entry's hottest −26, full power
above the air −30 in the cockpit, the cabin alone −41, a crash's peak −8. Over the deck, the crew's hover
about −40 in the cockpit at its 45 % throttle (a firm touchdown's peak −9) and nothing outside; in the Ring,
the band −40 (a step on paving peaking at −24, on grass −27), by the canal −38, the lobby −50, a car at its
cruise −38; a boom at 70 m peaks at −8. Each voice's gain was measured by rendering it alone on an
`OfflineAudioContext` in Chromium, so that one asked for 1 comes out at 0.1 RMS, and the same renders check
that no throttle step or mute clicks, that a note swept across the hull's modes swells by 6 dB at most, and
that the crackle's pressure leans positive outside (the measured signature of a rocket's), softened through
the cabin's wall. `web/test/sound-render.test.mjs` renders the instrument so in headless Chromium when
Playwright is there: every cue sounds, peaks under 0 dBFS and makes no NaN; a camera outside the deck hears
exactly nothing.

Other parts play their moments through `ctx.sound`:

| call | does |
|---|---|
| `cue(name, params)` | plays a moment: `strike` {strength, hz}, `thump` {strength, from, to, seconds}, `contact` {speed m/s}, `latch` {n}, `capture`, `release`, `hiss` {seconds, strength}, `boom` {n}, `nwave` {strength, seconds}, `ignition`, `shutdown`, `gear` {down}, `touchdown` {strength, screech}, `pad` {strength, sink}, `liftoff`, `swivel` {strength}, `puff` {strength, side}, `crash`, `step` {surface, side, weight}, `land` {surface, strength}, `ball` {strength, distance, dir, surface}, `door` {open, distance, dir}, `brake` {aboard, distance, dir}, `hatch` {open}, `bubble` {radius, strength}, `chime`; each also takes `delay` (s). What is not a number in its range gets its default. An unknown name is refused and said once |
| `set(name, value)` | a standing condition: `heat` 0–1 (the entry's heating, in place of the one derived; NaN derives it again), `lift` 0–1 (a lift's motor, beside the walk's own), `walk` m/s and `surface` (footsteps at that speed, on that, in a frame another part draws where no walk runs: the walk's own come from its readouts) |
| `scene(name)` | where the ear is: `flight`, `ring` (the band), `hub`, `car`, or null to follow the walk's readouts, or the flight |
| `volume(v)`, `mute(on)`, `on`, `state`, `level()`, `engine` | the master, and what a test reads: whether it sounds, how loud, the instrument |

The flight's own moments (the drive lighting and stopping, the gear, a touchdown, the speed of sound,
docking and undocking, a crash, the cone passing an outside camera), the deck's and the walk's are found
from the readouts and need no call. While the walk draws the frame its readouts are the sound's, from the
sound's own frame (the walk calls the other parts' updates for the sky, and the sound leaves those to it).

What is weak. The rooms are statistical (Eyring's diffuse field), not traced: the band's nearer buildings,
its spokes and the deck's bulkheads give no early reflections of their own, and its low notes ring for a
minute or two where its answer is cut at 8 s. The materials stand for what the drawing shows. The walk's
sounds come from the walker's spoke's lift only, and a ball bounces only off floors (not the blocks'
walls).

### The tour

For whoever has no stick, or wants to see the whole of it first: TOUR (or 0) flies the loop by the crew's
own modes, as a person pressing the buttons would, with a caption for each part (and a soft tone as it
first shows) and the time warp and the view set for it:
1. The take-off from 17C at one to one, and the climb through the air. The Ring is opened here, while the
   craft is far from it.
2. The guidance above the air, and orbit.
3. Docking at the hub, seen from the Ring for the last of it.
4. A look round the hub's lobby, and a moment on the floor.
5. Back aboard and let go of the port, to the hold point; and from there the autoland ("The autoland on the
   page", below), told in plain words: why nothing weighs anything on the way out, why the pull grows, why the
   path climbs ahead, when the air comes. It is watched from behind the craft, for a third of the final from the
   cockpit, then from beside the pad by a long lens, and from behind again for the landing.
6. Off the deck again: straight up off the pad, out of the Ring, and on to the hold point.
7. The way home, skipping the wait for a pass, through entry, to a stop on 17C.

It takes 13.7 minutes. THE LANDING (Shift-0, `?tour=landing`) is the fifth part alone, from the hold point: 153 s. Should
the core refuse the autoland, the deck crew lands instead and the tour goes on. Any command but one that only changes what
is shown ends either and takes over from there.

The deck has a day of 71 s and a night of 71, the Ring's turn, and at 2,199 s of the tour's flight the Ring goes into the
Earth's shadow. So the tours choose when to ask: the short one waits at the hold point, the time twelve times faster and the
wheel seen turning, until the deck's noon is 205 s off; the whole one goes on at once where the touch will be by day as it
is. Flown, the touch comes 24 s after the deck's noon in the short tour, and 11 s before it, at 2,126 s, in the whole one.

`tour-plan.js` is the plan, pure and tested on made-up states; `tour.js` is the buttons, the caption and the commands.
`test/tour-core.test.mjs` flies both whole on the core in node, giving the commands and running the time as the page would.

### The autoland on the page

The autoland itself is the core's (`orbit_autoland.h`): the craft flies into the open Ring as an airliner flies an approach,
down a glide path of 3° that stands still in the wheel, from a fix 200 m over the floor and 3,435 m out to a hover over the
pad, and lands upright. Because the floor curves, the pad stands 16° *above* the craft's horizon at the fix, and the path
climbs ahead of it.

**What asks for it.** AUTOLAND, or Shift-C, in orbit within 50 km of the Ring, or on the way in by hand. It needs the open
Ring: with a roofed one and the craft 8 km off or more, it opens it first and says so (OPEN RING does that by itself), and
if the core then refuses, puts it back. Asked again on the way out into the wheel it goes to the next pad; on the final it
waves off. Every refusal of the core's is said in words, with the numbers where there are any (`refusedText`).

**The path in the sky** (`web/src/autoland-path.js`). A gate every 200 m, each one dot of deviation each way: 20 m wide and
10 m tall, for a craft 18 m across. The fix's gate is blue and the decision point's amber, both double. Two rails run along
their feet, and show the curve. A gate lights green as the craft goes through it, amber if it goes by outside, and is gone 40 m
behind. Over the pad, a mark at the hover point with a line down from it; on the deck, a ring round the pad and lights that
run to it twice a second from the decision point. It hangs on what turns with the Ring, and is the core's own path: over the
core's flight of the final and the conversion the two are within a centimetre at every look (`test/autoland-core.test.mjs`).

**The view.** Behind the craft and above it, its up the wheel's, so that the floor lies level and rises ahead, over the pad
and on round overhead. The view is aimed between the craft and the pad, at the middle of what the page's panels leave free,
and the lens widens on a screen that leaves little. As the craft slows, the eye swings 38° to its left, so that the pad is
seen past it and not behind it, and over the pad comes down to 5 m over the deck for the touch. It is worked out from where
the craft is and nothing else. V: the cockpit, where the eye follows the pad down as it sinks under the nose, by 24° at the
most; and from beside the pad, at a person's height, by a lens that keeps the craft one size until it is near. The drag and
the wheel turn and draw in the first and the last.

**The instrument** (`web/src/autoland-panel.js`; its readings and its place in `autoland-score.js`), at the foot of a
desktop's screen, over the thumbs' controls on a phone, beside them on a phone on its side:

| part | shows |
|---|---|
| the head | the phase, boxed for five seconds when it changes; the pad; the way to go and the time; the six phases as a line filling |
| the gate | the next gate and the craft from behind, at one scale: keep the one in the other. A dot is 5 m up and down and 10 m to a side, two dots its edges. Over the pad, the pad from above and the drift |
| the wheel | the Ring from its side, to scale: the arc of floor still to go, from the whole wheel by the hub to the pad and 74 m over it at the end; the path, the gates, the air as dense as it is, the craft as it is pitched, and its weight as an arrow |
| the numbers | the speed with its schedule's bug; the pull, 0.38 g at the fix to 1.00; the air, nothing and how far below it begins, then the count up through the last 50 m, with its pressure |
| the foot | the sink, the height, the propellant used and how much is spare over the 1,500 kg reserve |

While it is up, the page's readouts draw in to their first line, and the marks for the hub and the orbit's velocity go.

**By hand.** Space takes the craft on the approach, on the deck's hold, with the throttle where it asks for the sink the
craft has; Space again gives it back. The instrument stays, and two marks come up in the view: the way the craft is going
over the wheel, and the way the autoland's guidance would go (a magenta ring). Put the one in the other, through the gates.
W goes faster and let go it slows, by itself, at 2 m/s²; = and − set the sink; A and D go across.

**The score**, once down, for a person or the crew: 60 for the path, judged every ten metres of the way as the worst of
its height, its side and its speed in dots; 40 for the touch (sink 14, distance from the centre 12, drift 8, level 6), nearly
all of each inside what the deck calls good. It is the same at 8 frames a second as at 144. It shows the two traces, the gates,
and in a line what cost the most and what to do about it. Of a path a person took over part of the way down, only their
part is judged.

**On the map** (N), while the craft is on the deck's business the Ring's view is the wheel, seen down its axis and turning
with it: the pads and the path stand still, the craft's track winds in to them, and beside it is the arc still to go
(`web/src/map-ring.js`).

What it costs: 4 draws, 678 triangles and 101 points a frame, and 1.2 ms of the page's own code at the median on the machine it
was built on, at 1280 × 720.

### The flight director

The crews fly by guidance: a pitch schedule through the air and the Shuttle's powered explicit guidance
above it on the way up; on the way home the entry's predictor-corrector, the terminal area and the
approach. The flight director lets a person fly the same paths by hand, on keys or a stick: while the
pilot has the controls, the crew's guidance for the phase the craft is in runs in the shadow and says what
it would command, without commanding it, and the page draws it as an airliner's director does.

**In the core** (`core/fd.cpp`, `orbit_fd.h`). Before each step's law, the crew's own functions, `crew()`
for the climb to orbit and `returnCrew()` for the flight home, run on a copy of the state that carries the
guidance's memory: its phase, its pitch and bank targets, its insertion plan, the flight home's whole
state. What the law aimed at is the director's attitude (`ratesToward`'s target, or the air law's pitch and
bank); the throttle and the gear are what it set. Nothing but the director's own memory is written, and
that memory is in the state and the hash, so a run replays. Its readouts are the last of `oc_out`'s:
`OC_FD_VALID`, `OC_FD_PHASE` (the crew's phases, then the flight home's), the pitch, heading and bank it asks
for, as the craft's own are reckoned (above the air the heading is where it points the nose; in the air its
laws turn by the bank, and the heading is the craft's), the throttle, the gear, and on the way home its bank
about the air's velocity and its angle of attack. `oc_fd(0)` switches it off.

Whose guidance. Beside the crew to orbit the same shadow runs, and its command is the crew's own; the
flight home's command is read after the crew's law (its predictor flies the rest of the entry every two
seconds, too dear to run twice). Taking the controls from either crew, the shadow carries on from the
crew's memory as it stands. Taking them from anyone else, or switching the director on, it starts as the
crew would if handed the craft: the crew to orbit from where the craft is (`oc_auto`'s pick), or the
flight home if one is under way (its crew has flown and it has not ended). A craft that goes back past the
crew's phase, down into the air again or back onto the runway, is taken up where the crew would, with a
margin so that a craft flown along a boundary does not flicker between two phases. Near the Ring, docked,
on the port or deck holds, and while the approach, docking or the deck landing fly, the director says
nothing: the docking reticle and the deck's display are drawn there.

**On the page** (`web/src/fd-view.js`; the numbers in `fd-hud.js`).

- **The primary flight display**, at the foot of the screen: the attitude ball, a magenta pitch bar and
  bank bar to fly the yellow aircraft symbol onto (nose up when the pitch bar is above it, bank toward the
  bank bar), the bank scale with the director's bank as a magenta index beside the craft's white pointer,
  the throttle with the hand's setting in cyan and the director's in a magenta caret, and the gear when it
  should move. Above the air, where the stick turns the craft at rates, the upright bar is dashed and is the
  heading's: yaw toward it (Q E), roll to the bank index (A D).
- **In the view**, chase or cockpit, beside the velocity vector the HUD draws: a magenta ring with wings
  where the director wants the nose, banked as it asks, and a white W where the nose is. Fly the W onto the
  ring. In the cockpit it is a head-up display's cue; in the chase view it is off the top of the screen
  while the climb is steep, and the display below is the cue.
- **The entry**: the director's bank about the air and its angle of attack are written under the ball
  and in the readouts (`FD ENTRY bank R 50° about the air, α 40.0°`), and its bank index sits on the
  scale where the attitude that gives them is banked.
- **The ILS to 17C**, when the craft is on an approach (off the ground, short of the threshold, within 90°
  of the course and below 8 km): the localizer under the ball, the glide slope at its right, a diamond
  each, green inside half a dot. From the runway's geometry in `flight/web`'s data, as the A320's
  runway (`docs/provenance.md`, 1f): the localizer's course is the centreline, 180.3° true, its antenna
  1,000 ft past the far end, full scale (two dots) 350 ft either side at the threshold, received within
  18 NM and 35° of the course; the glide slope is the PAPI's 3° through 50 ft over the threshold, a dot
  0.12 of its angle, received within 10 NM and 8°, judged at the wheels (the centre of mass's height less
  3 m). The crew's own approach puts its wheels 15 m over the threshold on 3°: the same path.
- **The path to follow**, in the world on the same approach: magenta gates 120 m wide and 60 m tall down
  the glide slope and the localizer's course, a kilometre apart from 18 km to 1 km out, each where the
  craft's centre of mass is on the path, the Earth's curve under the start point's plane allowed for (25 m
  at 18 km). Fly through them.
- **8** cycles it: shown while you fly (the default, remembered), shown while the crew flies too (its bars
  then sit on the craft, as an autopilot's do), and off, when the core stops computing it. It leaves the
  tour running.

From the tests (`test/test_fd.cpp`, `web/test/fd.test.mjs`; these numbers are the tests' own and are not yet
certified in `evidence/`):

| | |
|---|---|
| beside the crew, to orbit | the director's command is the crew's, bit for bit, at every one of 37,629 steps: the phase, the targets, the plan, the attitude its law aims at, the throttle, the gear. A pitch target spoiled by 0.01° is told apart for 374 steps |
| taken over | at 10, 25, 35.5, 60, 150, 300 and 760 s of the climb, and in the fall to the air, the entry, the terminal area and on final coming home, the director's first command is the crew's next, bit for bit; 250,029 steps of the crew flying home read out as the director's |
| on or off | the same controls give the same flight, the state's hash less the director's own and the place and velocity bit for bit, at every mark: a pilot's climb (240), the crew's flight to orbit (753), the flight home with a pilot in the entry for a minute (501). A throttle of 0.999 for a second is told apart |
| a person flying by the cues alone, 0.3 s late, the stick proportional to each cue's error (full at 10° of pitch, 60° of bank in the air), the throttle toward its cue at the keys' rate or slammed | off the ground at 40.3 s; the cue to shut at 749.4 s, shut at 750.5 s; ten seconds later **504.1 × 500.0 km**, inclined 32.86°, 4,376 kg left. The crew, measured the same way (the engine's tail and all): 501.2 × 500.0 km, 32.84°, 4,388 kg. Max q 35.8 kPa, 2.17 g. The cues flown within 3.0° in pitch and 2.3° in bank where they move smoothly (0.24° and 0.06° on the mean) |
| the same person, the throttle full until its cue says shut | 572.0 × 499.1 km: the cue's taper is what puts the orbit at the Ring's height |
| the flight home, the crew's from the insertion orbit until the person takes it, who also leads the cue by 0.4 s and brakes once down | taken waiting for the pass (the burn by hand too), falling to the air, or on final: **down 310 to 311 m past the threshold, 0.10 m off the centreline**, sinking 3.8 to 3.9 m/s at 106 m/s, stopped 2.25 km down the runway 0.2 m off; heat 387 to 438 kW/m², 1.63 to 1.96 g, 9.5 kPa at most. The crew's own: 432 m, 0.07 m, 0.74 m/s |
| the same, without the lead, taken falling to the air | down 305 m past, 0.10 m off, but 4.87 m/s and 2.70 g: past the load's 2.5 g limit |
| the crew's own final into 17C | the localizer within 0.008 dot from 12 km to 1 km out; the glide slope met 8.7 km out (within 0.8 dot before it, rolling out of the unpowered turn onto the final) and held within 0.047 dot to 1 km |

The check on the person is 10 km at either end of the orbit, 0.3° of inclination, 5° of each cue where it
moves smoothly; where a cue steps (a new phase, the turn's bank, the insertion's first pitch) the 5 s after
are left out. Coming home it is the flight home's own judge of a landing (the first 900 m, 3 m of the
centreline, stopped on the runway, inside the limits), with the sink under 5 m/s.

What is weak. Where the climb's pitch schedule hands over to the insertion guidance, at 38 km, the pitch cue
steps 15° up while the hand-flying law is still the air's, down to 200 Pa, in air too thin for its roll: a
person who grabs the bank, full stick at 30° of bank error, flies a roll oscillation there that rolls the
craft past 90° before the rate law takes over; the test's person, at 60°, does not. The director's
throttle and pitch are the crew's, not smoothed for a hand. Coming home they are an attitude, and the
air law holds an attitude by pitch and bank: in the entry's bank reversals, at 70° of bank, its pitch
target turns the nose mostly in yaw, and the angle of attack the guidance wants is hard to hold by it; a
person who does not lead the cue passes 2.5 g. The entry asks for up to 85° of bank about the air, and the
air law stops its bank at 75°. The flare is 2 s long, from 12 m: a hand 0.3 s late lands at about 4 m/s
where the crew lands at 0.74. The director follows the crew to orbit unless a flight home is under way, so
a hand-flown circuit back to 17C from a take-off gets the climb's cues; the ILS is there for it. The
localizer's antenna and coverage are a textbook ILS's, not KDFW's published one.

### Thrust vectoring

The owner's idea: a key at the keyboard's top left that brings a heavy, polite spaceplane to life. `` ` `` (or TV)
switches it, for whoever flies by hand with the drive lit. The stick then asks for the craft's own turning and nothing
holds the nose back: it goes where the stick says, past the stall, on the drive, while the craft slides on the way it was
going. Off, nothing of it touches any flight.

To try it, from the runway: Space for the controls, B for the brakes, Z for the throttle, `` ` `` (it waits until the
wheels are ten metres up), and S at 95 m/s. Then:

- **Pull.** Hold S. The nose goes up past the vertical while the craft slides on, belly to the wind, and the speed falls
  away; W puts it back. Hold S through it all and it is a somersault every six and a half seconds.
- **Look back.** Under about 130 m/s hold E or Q: the nose goes right round the horizon, the wings level, while the craft
  carries on. Let go when it looks where you came from and the drive takes you back there.
- **Stand.** Nose up, and the throttle to the green mark (STAND, on the instrument): the craft comes to a stand on its
  thrust and keeps its height. Q and E turn it on the spot; W and S lean the nose down to 28° over the horizon while it
  goes on standing. Throttle up to leave.
- **Or watch first.** F4, or SHOW, has a crew fly all of it over the field; a hand on any flying key takes the craft from
  them in the middle of whatever it is doing.
- **Go home.** `` ` `` again at any moment, whatever the craft is doing: it brings itself back to level flight and hands
  it over.

**Past the stall** (`liftDrag`, `airForce`, `airMoment`, `surfaceGrip` in `core/orbit_core.cpp`). The air does not know
the mode is there, so this holds in every flight. A slender wing's lift past ten degrees or so is its vortices', and they
burst: the burst comes up from the wake, crosses the trailing edge at 34° of attack and is at the apex by 51°, read off
Wentz and Kohlman's measured wings for this craft's edge, swept some 73°. Ahead of the burst the wing keeps the lift it
had, in proportion to the square of how far back the burst stands, for the flow is conical; behind it the wing is a
stalled plate, square to which the air pushes with 1.15 of its pressure broadside, and with a fifth more just past the
burst, from what is left of the swirl. So the lift is at its most, 1.70, at 34°, and is 0.67 by 60°. The push stands further aft
the more broadside the craft is, so the air always turns the nose back to the wind: there is no attack at which the craft
locks. The fins are in the body's shadow; the roll damping all but goes while the burst crosses the wing; the surfaces keep
a fifth of their power in roll and three tenths in pitch, the rudders a tenth. Flying backward, or sideways past 45°, the wing
lifts again at small angles, with the same slope and no vortices.

Decided openly:

- Below 34° the arithmetic is what it was, to the bit, and with no wind blowing no existing flight goes past it below
  Mach 1.5: every one is unchanged. In a wind a craft standing on the runway, starting to roll or rolling out, does meet
  the air from the side or from behind, and there the new air is another: the crew's three climbs through severe winds reach the same
  orbits to the digits printed, their highest dynamic pressure 1 to 32 Pa different in some 36,000.
- One existing flight does go past 34° below Mach 5: the flight home's entry, 32 to 40° between Mach 4.25 and 5. It keeps
  the old air. The burst fades out from Mach 1 to 1.5, by choice: a burst has been seen at Mach 2, but where the flow square
  to the wing's edge is itself supersonic, as on the entry, the rolled-up vortex that bursts does not form, and the entry's
  guidance and its tests were built on the air they have.

**The drive on its gimbals** (`core/tv.cpp`). In the normal law the gimbal is a torque of 0.35 rad/s². In this mode it is
what it is: two bells 16.3 m behind the centre of mass and 1.35 m to each side, each turning 20° any way at 80°/s, as
hardware that has flown does, and pushing where they point. At full thrust that is 1.57 rad/s² in pitch, 1.41 in yaw and,
the bells set apart, 0.82 in roll; and to lift the nose they push the tail down, so the craft sinks a little before it
climbs. The bells, the surfaces and the small thrusters share each moment by what each can give. The deck's swivel, up to
60°, carries what the wings cannot while the craft is slow and sinking.

**The law.** 60 °/s in pitch and yaw, 180 in roll, and no faster than the craft can stop within 15° (30 in roll). A key is
all or nothing, so it comes on over a tenth of a second, and a tap turns the nose 3°, to where it was asked for exactly;
let go at full rate, the nose stops 16 to 20° on. Hands off, the craft keeps the attitude it was left in. Two limits are
left. The wing bears 9 g: from 250 m/s the stick held back pulls over 7 for four seconds, 8.9 at most, and as the speed goes the nose runs
on past the stall by itself. And the sideslip stops where the roll can still be held against the fins, which under some
130 m/s, at full thrust, is nowhere. Slow and the right way up, the yaw turns the craft about the vertical and not its own
axis, or a nose held high would come round below the horizon.

**Letting go.** Under 0.2 of the throttle, on the ground, with no propellant, to the deck's hold or to a crew, the mode lets
go by itself and says why; it takes up again from 0.25. If the craft is past the stall then, or too slow for its wings, it
first brings it back, whoever is to have it next: with the drive lit, level at full thrust, the swivel carrying the weight
while the speed builds; without, the nose to the wind, and out of the dive when the wings bite. A crew called in the middle
of a somersault waits for that.

**In space** there is nothing but the drive and the small thrusters. With the drive lit the mode turns the craft on its
bells, 90° in 2.4 s where the thrusters take 6.7, and hands off keeps the nose where the hold points it.

**On the page** (`web/src/tv-view.js`, `tv-hud.js`). While the mode flies, the chase camera looks along the way the craft
goes, not behind its nose. The instrument at the foot of the screen shows the craft against that way (from the side, or
from above when it slips), over the arc where its wing flies (green), where the vortices are bursting (amber) and where it
does not fly (red); its bells and its plume; the attack and the load; the speed, with its last twelve seconds; and on the
throttle's scale the band where the craft stands. Standing, the dial is the horizon's. An arrow at the screen's edge points
the way the craft goes when that is off it, as from the cockpit past the stall it nearly always is. Falling with seven
seconds to the ground or fewer, it counts them, in red.

**The display** (`core/show.cpp`, `orbit_show.h`; `web/src/tv-show.js`, `tv-figures.js`). F4, or SHOW: a crew flies nine
figures over 17C, one after another, and the crew that flies home lands the craft on it. Straight up off the runway; to a
stand, and once round on the spot; the cobra; the somersault; over the top and back; right round on the level; two rolls;
the tail slide; the flat spin. It flies them on the stick a person has, all the way or not at all, by what it sees of the
nose, the ground and the way the craft goes, so whatever it does a person can; and whoever takes the controls, with Space or
a hand on the stick, has the same law under it. Between figures it brings the craft to where the next begins, along one line
over the field and back, turning at its ends over the top where there is height to gain and underneath where there is height
to lose. Begun at rest on the runway the craft is loaded light for it, 14 t of propellant; begun in the air it is flown with
what it has, at the height it is at. Each figure has its name, a sentence and its own numbers as they come, and is watched
from beside the runway with a long lens or from behind the craft; V takes the view. Too high, too fast, across the runway or
too dry, it is refused and says why; asked again it starts from the runway.

**The coach** (`web/src/tv-coach.js`). When a person has flown something past the stall and is flying again, the page says what
it was, by what the thing is and with what it cost: "A 97° cobra, held for 2.4 s: 125 to 72 m/s". It knows nine things (the
cobra, somersaults, right round, back the way you came, the tail slide, the flat spin, rolls, a stand, and merely past the
stall) from the readouts alone, and says nothing of ordinary flight.

From the tests (`test/test_tv.cpp`, 22; `web/test/tv.test.mjs`, 8), the figures flown by a script that looks where the nose
points and holds a key or does not, 45 t, 1 to 4 km up:

| | thrust vectoring | the normal law, the same stick |
|---|---|---|
| from 100 m/s, the nose pulled up | past 85° of attack in 1.9 s, 97 at most, over 85 for 2.1 s; the speed to 57 m/s and back; no height lost | 21° at most |
| the nose turned back the way it came | 3.0 s, 284 m | its best of 60 ways: 10.6 s, 774 m |
| the path turned back | inside 464 m | its best of 60 ways: 770 m |
| the yaw held at 100 m/s | right round in 7.5 s, the wings and the nose within 8° of level, 63 m lower | 15° round in 9 s |
| ten seconds on the thrust, hands off | the height within a centimetre, 0.6 m astray, the nose over 88° up | a kilometre of height |
| a flat spin | in, two turns at 88° of attack, and out: the turn stopped 0.7 s after the stick is let go and the throttle opened, flying again after 13.5 s, 180 m lower | never past the stall |

| | |
|---|---|
| the way back, from 80 upsets (any attitude, tumbling, to 160 m/s any way, light and heavy; and light, fast and going steeply up) | all of them. With the drive lit it cost 834 m of height at most, under 319 for nine in ten, none for half; with the throttle shut 1,743, 1,449 and 681 |
| left climbing straight up at 110 m/s, the throttle on the mark | standing after 17 s and 916 m |
| Space in the middle of a somersault | the crew has the craft 6 s later and reaches a 500 by 500 km orbit |
| what the bells say against what the craft does, a minute of stick in orbit | the moment to 120 N m in 3.9 million, the push to 1 mm/s² |
| the display (`test/test_show.cpp`, 6; `web/test/show.test.mjs`, 5) | nine figures in 243 s, never more than 2.6 km from the middle of the field nor, the take-off past, under 520 m; 8.5 g on the wing at most; then down on 17C at 0.7 m/s. Each held to its name: 101° of attack in the cobra, 357° over the tail, the wings within 2° of level right round, the tail slide from a stand at 172° of attack |
| the display begun in the air, light to heavy and any way; through three winds; taken over | 9 of 9; 3 of 3; at 30 moments, the stick answering at once and the craft brought back from every one |
| the coach (`web/test/coach.test.mjs`, 2) | six figures flown on the page's core and each named, once, at 50 frames a second and at 10 |

What it does not do is bring the path round sooner. The craft has to stop on its thrust and start again: 12.4 s to be going
back at 50 m/s, against 9.9 for the normal law's best of 728 ways, which never slowed down.

It is a sketch's idea of the thing: no real craft's aerodynamics are in it, and it is kinder than a real one. Its vortices
burst at once and the same on both sides; a real wing's lag the nose, and a real nose at 50° pulls to one side by itself
(`INVARIANTS.md`, GV1 to GV9).

### Rigour

`INVARIANTS.md` writes down what the core promises, in the owner's manner from Subsim: each rule with
why it holds and what enforces it. The rules cover conservation in a vacuum, thin air as the only loss
in orbit, work and energy on the ascent, the propellant's bookkeeping, one frame seen three ways, replay
bit for bit, readouts that are finite and derived from the state, the Ring's one set of numbers, a
receipt for every number, and a flight director that is the crew's guidance and changes nothing (O15,
held by `test/test_fd.cpp`). `test/test_invariants.cpp` holds the rest as physics, with tolerances derived from
RK4's order and the steps' rounding, and shows each check able to fail (`ctest -R invariants`).
Three defects it found are fixed and their tests run with the rest: the hash missed fields, non-finite
controls were taken, and an escape path's periapsis was wrong. `INVARIANTS.md` keeps what was found. `evidence/` keeps the receipts. Every constant and
every number stated here is certified by Abacus, the owner's tool of certified arithmetic, or cited
where it cannot be; `evidence/INDEX.md` says what each receipt backs and lists the mismatches found.

## What is not

The Ring's people, anything furnished. Terrain: the globe is smooth and the field flat. Weather but the
wind: no cloud, rain or shear of a front, and the wind does not change the air's density or temperature. The
Ring's orbit decaying, the Earth's oblateness. Propellant for the small thrusters. VR, failures.

## What is coming

On the owner's list, none of it built yet:

- **A joystick and a throttle.** The page reads game pads now (the triggers are the throttle). A HOTAS
  shows up as a pad with more axes: the throttle's lever as the throttle's position, not its rate; the
  stick's twist or the pedals as yaw; a button for thrust vectoring; a page to bind them. The
  keyboard keeps = and − for the throttle (not Shift or Ctrl: Ctrl with W, a flying key, closes the tab).
- **The open Ring's air and the autoland into it**, specified for the Unreal version
  (`handoff/RING_AIR_SPEC.md`); its §8 builds it core first, and can show it in this page behind a flag
  before Unreal does.

## Handoff to Unreal

`handoff/README.md` starts a kit for building this sketch in Unreal Engine 5.8 from cold on another machine: what it settles against the canon, the port part by part, the first slice, the licence (settled: MIT), the open Ring's air and the autoland into it, specified (`handoff/RING_AIR_SPEC.md`), and the zip to carry.

## Build and test

The core and its tests, natively:

```
cmake -S flight/orbit -B flight/orbit/build
cmake --build flight/orbit/build
ctest --test-dir flight/orbit/build --output-on-failure
```

The same as WebAssembly, with Emscripten 6.0.12 (`docs/provenance.md`, 2b), and its tests under node:

```
emcmake cmake -S flight/orbit -B flight/orbit/build-wasm
cmake --build flight/orbit/build-wasm
ctest --test-dir flight/orbit/build-wasm --output-on-failure
```

That build also makes `orbit_core_plain.js`, the core as plain JavaScript, which the page runs and says
so where a host will not run WebAssembly. Emscripten marks that mode (`-sWASM=0`) as deprecated.

The page, which uses `flight/web`'s three.js and esbuild (`npm ci` in `flight/web` first), and its tests:

```
node flight/orbit/web/tools/build.mjs --core flight/orbit/build-wasm/orbit_core.js --core-js flight/orbit/build-wasm/orbit_core_plain.js
node --test flight/orbit/web/test/*.test.mjs
```

`build-web/index.html` is the whole page in one file, about 2 MB; `build-web/page.html` is the same
without the document's skeleton, for a host that wraps a page in its own.

Each part's tests are `test/test_<part>.cpp`, and ctest runs each test by the name it declares in a line
reading `// TEST: <name>` (`ctest -R dock` runs docking's). `flight/orbit/build/orbit_run 10 900` prints
the crew's flight every 10 s for 900 s. `flight/orbit/build/orbit_fingerprint` prints the state's hash and
every readout block's digest at 3,756 marks along twelve flights: built at two commits and diffed, it shows
whether a change moved anything (`INVARIANTS.md`, O16).
`web/data/land.js` is made by `node flight/orbit/web/tools/land.mjs <ne_50m_land.geojson> <ne_50m_lakes.geojson>`.

The core is deterministic: the same inputs give the same state, and the tests check it by a hash of the
state. Native and WebAssembly runs agree to the digits printed above, not bit for bit.

The flight manual, a PDF (`guide/`): `node flight/orbit/guide/build-guide.mjs` flies the core for its numbers,
reads the instruments off the built page, takes its photographs through the page's own windows in Chrome, Chromium
or Edge, draws the rest from the craft's and the Ring's geometry, and prints
`guide/out/Runway-to-Ring-manual.pdf`, 12 by 8 inches, for a screen or a printer. The first run takes a quarter of
an hour in software GL, for the photographs; after that only what has changed is made again, and a change of words is
seconds (`--keep`). `--list` names the pages and the photographs, `--plates name,name` retakes some, `--gpu` uses the
graphics card. A page with a word out of place, a reference to nowhere or a number the repository does not hold is not
printed. `guide/out/` is not committed, and neither are the typefaces: `npm ci` in `guide/`, which the first run does,
fetches them at pinned versions (`docs/provenance.md`, 1h, "The guide"). `node --test
flight/orbit/guide/build-guide.test.mjs` holds the manual's numbers to the core and this file, its keys to
`web/src/input.js`, and its drawings to the geometry they are drawn from.
