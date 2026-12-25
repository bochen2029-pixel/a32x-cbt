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
nothing. It opens on a title with three ways in: **watch it flown** (0: the tour), **take the controls**
(Space: the line at the top left then says what to do next, a step at a time, until you are flying), or
**start somewhere else** (`\`, START AT: twelve places, the runway, the Ring, the mountains and the sea). Add
`?scene=hover` to the address to begin at one of them ("Start points", below), `?at=775` for any number of
seconds into the crew's flight, or `?bare` to go without the title.

Left alone, the crew holds the brakes for 20 s, then flies the whole ascent: 12½ minutes to orbit. Time
can be run faster (`.` or TIME +), or **TO ORBIT** skips ahead. Take the controls whenever you like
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
| Enter | | docked: go aboard the Ring and walk (WALK); on a pad of the open Ring, the drive off: down the ladder and out |
| R | | the crew flies home to KDFW 17C (RETURN); again, skip the wait for a pass |
| C | | in orbit near the Ring: the crew lands on the Ring's flight deck |
| Shift-C | | the autoland (AUTOLAND): down into the open Ring, by a way it solves as it flies; it opens the Ring if the craft is far enough; again on the way in, another pad; again on the final, wave off |
| 7 | | on the deck: the crew takes off, out of the Ring to the hold point (TAKE OFF) |
| Shift-T | | over the Gulf: the great wave is let go, two minutes from the platform (WAVE); again: gone |
| O | Start | skip ahead to orbit |
| , . | bumpers | time slower, faster (up to 100×) |
| V | B | view: chase, cockpit, from the Ring (on the autoland's approach: from beside the pad), from the ground (someone by the runway, or under the path where the boom will come down), and by the Ring and in it from the craft's own wing |
| Shift-V | | after a landing by the glide path: the landing again, by five cameras (REPLAY, on the score) |
| F | | the Moon through a telescope, and back |
| 8 | | the flight director: shown while you fly, while the crew flies too, off |
| 9 | | graphics: auto, low, medium, high, ultra (also GFX) |
| drag, wheel | | look round the craft, zoom |
| \\ | | START AT: twelve places to begin; then its key, a click, or the arrows and Enter; C there: the challenges |
| [ | | the last landing or docking again, from outside (REPLAY) |
| ] | | the view alone: every panel put away, and the gates drawn in the air (CLEAR VIEW); again, Esc or a click on the view brings them back |
| / | | STICKS: every stick, throttle, pedal and game pad connected, moving as you move it, and what does what |
| H, Backspace | | help, which stops the flight while it is read; start again, at the start point last chosen |
| N | | the map: the orbit, the Ring close to, the ground track; shift-N the next of them |
| Y | | sound off, on (it starts on the first key or tap) |
| 0 | | the tour: the whole loop flown by the crew, with words; any key or button takes over |
| Shift-0 | | the landing (THE LANDING): the approach into the open Ring and the landing alone, flown and told, two and a half minutes; `?tour=landing` in the address starts it, `?tour` the whole one |
| F2 | | the frame meter: the frame rate and time, the tier, the picture's size and the draws in a frame; `?perf` shows it at the start |

On a touch screen: a stick under the left thumb, a throttle under the right, and between them the buttons that
matter now; MORE opens the rest. The gamepad column is where the page starts; STICKS changes it.

In the air the stick moves pitch and bank targets that the flight law holds, turning in balance, much as
a fly-by-wire airliner's law does. Above the air (dynamic pressure under 400 Pa) it commands rates
and holds the attitude it is left at, or points where 1–4 say.

## What it does, by the numbers

From the tests (`test/test_orbit.cpp`), the crew's flight:

| | |
|---|---|
| brakes off, rotate, off the ground, 40 m up | 20 s, 34 s at 95 m/s, 39 s at 128 m/s, 43 s |
| turn to the launch azimuth, 090 | from 300 m, banked 30° |
| highest dynamic pressure | 36.6 kPa, at Mach 0.8 and 2 km, the throttle eased |
| highest load | 2.09 g, at the end of the burn |
| above the air (q̄ under 1 kPa) | 38.6 km, 192 s |
| engine off, in orbit | 753 s: 500.4 × 499.7 km, inclined 32.84°; 501.2 × 500.0 km once the thrust has died away, 0.3 m/s later |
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
| the air | the 1976 standard atmosphere to 86 km; above it, exponentials through the standard's densities at 86, 120, 200 and 500 km, to 4 % there; between them up to twice too dense (1.2 times at 100 km, 2.0 at 150, 1.6 at 300), where the air is too thin for a flight to tell | the standard's, to 86 km; ours above |
| the wind | none unless set (`oc_wind`, "The wind" below): a field of height, place and time from a seed, the mean wind of MIL-F-8785C's log law near the ground up to a jet stream 10 to 12 km up, and von Kármán's gusts at that specification's intensities and lengths near the ground, its lengths above (the intensity there is the sketch's) | MIL-F-8785C; von Kármán; Kraichnan's random Fourier modes |
| the craft | 60 t, half of it propellant; a delta lifting body, 150 m², 18 m span; Polhamus's lift for a slender delta, blending to Newtonian impact from Mach 1.5 to 5; past 34° of attack at low speed the vortices burst and it is a stalled plate ("Thrust vectoring", below); static and damping derivatives; three gear legs | ours; Polhamus's method; Wentz and Kohlman's burst |
| the drive | 1.2 × the take-off weight, 706 kN, at 2,000 s of specific impulse: **the one fiction**. At 450 s, the best of chemical rockets, half the craft's mass in propellant would buy 3 km/s, a third of what orbit takes. Thrust follows the throttle with a 0.4 s lag | ours |
| control | a rate loop by dynamic inversion, inside what the surfaces (by dynamic pressure), the small thrusters and the drive's gimbal can give; for a pilot who asks for it, thrust vectoring; and unless they switch it off, a guard that will not let them hit the ground | ours |
| the crew | take-off, climb, a pitch schedule through the air, then a cut-down version of the Shuttle's powered explicit guidance: the sine of the thrust's elevation linear in time, solved each step so that the burn ends at the Ring's height with no climb left and a round orbit's speed | ours, after the Shuttle's method |
| the Ring | 5 km in radius, a 1 km band, spinning at 0.0443 rad/s for 1 g at the floor; a roof 300 m above it, six spokes, a hub with its port 350 m out along the axis. In a round 500 km orbit in the crew's plane, 25 km ahead of where the crew arrives: the core flies the crew once at reset to find that place. Its axis is fixed among the stars, as a spinning wheel's is | ours |
| the Sun, the Moon and the stars | where they really are on 12 November 2026, from the hour the start point has (sunrise at KDFW on the runway; "The hours", below), or on another date; they move with the flight's clock. The Moon's face painted from the real maria and craters; 8,615 real stars ("The Sun and the Moon", below) | Meeus's methods; the IAU's Gazetteer; Wikidata |
| the globe | drawn per pixel: each ray meets the sphere exactly, so it is as round from the runway as from orbit; the real coastlines, heights, land cover and greenness, painted by code for the time of year; an air of its own with the light scattered more than once; a day's weather from a seed, with heaps of cloud to climb through over Texas; north Texas on real lakes, rivers, highways and towns; by night the towns and the roads between them, aurora, airglow and lightning ("The Earth", under Graphics) | Natural Earth; NOAA's ETOPO 2022; NASA's MODIS; the rest ours |
| KDFW | `flight/web`'s drawing of the field, unchanged | `docs/provenance.md`, 1f |

The readouts give the relative velocity to the Ring in the frame that turns with its orbit, so a craft
keeping station in the same orbit reads zero. The Ring's own frame does not turn that way, so a craft
holding off its hub reads about 0.7 m/s there.

## The parts, and what is coming

The core is one program in parts, each with its own header, readouts and tests: `core/orbit_core.cpp`
(the flight, the crew to orbit, the approach), `return.cpp` (the flight home), `dock.cpp` (docking and
contact with the Ring), `deck.cpp` (the flight deck, and the craft as a jet), `fd.cpp` (the flight
director), `wind.cpp` (the wind), `ring_air.cpp` (the open Ring's air), `ring_wind.cpp` (a wind over its floor),
`autoland.cpp` (the autoland), `tv.cpp` (thrust vectoring), `show.cpp` (its display), `guard.cpp` (the guard against flying into the ground), `craft.cpp` (what the craft's drawing asks), `boom.cpp` (the sound barrier), `sea.cpp` (the Gulf's water), `walk.cpp` (a person inside the
Ring), `scene.cpp` (the start points), `skyline.cpp` and `range.cpp` (what stands on the Earth); `internal.h` is what they share. The
page is the same: `web/src/main.js` flies and draws, and each further part is a module of its own
(`web/src/features.js` lists them and says what each may do). The Ring's shape is one set of numbers,
in `orbit_core.h`, that the core and the drawing both use.

### Start points

A landing need not wait for a climb. `oc_scene(n)` (`orbit_scene.h`, `core/scene.cpp`) starts the flight again and
leaves the craft somewhere worth flying from; the page's START AT shows a card for each, and `?scene=` in the
address takes its name. Choosing one is instant: the core takes 0.1 ms for most, 4 ms for the deck (its legs left to
settle), 20 ms for the edge of space and 60 for the orbit, which it flies to. The flight waits while the menu is
open, and starting again (Backspace, RESTART) comes back to the place last chosen.

A host with an Earth of its own (the Unreal package's guest) begins where it likes: `oc_begin(latitude, longitude, heading, height,
speed, propellant)`, in the same file, sets the craft flying level there, or, with no speed, on its wheels on the host's ground,
and leaves out what is this Earth's own, the towers, the trees and the Ring, until the next `oc_reset`.

| `?scene=` | where | who flies | to try first |
|---|---|---|---|
| `runway` | on 17C, as every flight starts | the crew | Space takes it; O skips to orbit |
| `aerobatics` | over Dallas, 3,000 m up, 17 km from the field and flying at it, 200 m/s, 15 t in the tank: thrust 1.6 times the weight | you | loops and rolls; R, or Space: the crew lands it |
| `edge` | 100 km up, climbing at 733 m/s, the drive at full power, 299 s into the crew's climb | the crew | Space, then the director's cues to orbit |
| `orbit` | the crew's own orbit 40 s after its engine stops, the Ring 25.0 km ahead | the crew | P docks, C lands on the deck |
| `port` | 300 m off the hub's port, lined up and turning with it | you, in the hold on the port | I and K |
| `approach` | in the open Ring at the autoland's fix, 200 m up on the glide path to pad 2 and 80 m/s down it, the gear down, 3.95 t in the tank | the autoland, which lands it 87 s on | nothing: watch it down; Space takes it, on the display's cues |
| `hover` | 20 m over pad 2, still, on the swivelled drive | you, in the deck hold, the lever in its middle | = and −; W S A D; C lands it |
| `deck` | on pad 2, the drive idle, the brakes on | you, in the deck hold | 7 takes off |
| `entry` | 115.4 km up at 7,542 m/s, 11,015 km from the runway, 13 s before the air begins to glow | the crew | time faster; Space |
| `final` | 14.9 km from 17C and in line, level at 752 m, the gear down, 900 m short of the glide path's start | you | the magenta gates; R: the crew lands it |
| `range` | in the mouth of the Range's broad valley, 200 m over its river, flying in at 200 m/s, half a tank; mid-morning there | you | up the valley, and through |
| `glide` | 12 km from 17C and in line, 2,700 m up at 122 m/s, the gear up and nothing in the tank | you | a challenge's (below), with no card of its own: it glides 5.7 m for each it sinks |
| `gulf` | 50 m over the Gulf at 200 m/s, 8 km from the platform and flying at it, the Sun 10° up behind it | you | down to ten metres; under its decks; Shift-T sends the great wave ("The Gulf", below) |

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
| hands off for ten seconds | over Dallas +0.02 m and +0.003 m/s, within 0.0007 of one g; on final +0.05 m, 0.02 m off the line; off the port 5 cm of drift, which is the orbit's; over the pad 0.3 mm; gliding, −0.09 m/s, 5.76 m along for each down where 5.74 was set |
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

### Challenges

Five things to fly by hand against a mark, each on a start point: CHALLENGES, or `C` in the START AT menu, or
`?challenge=<name>` in the address. A judge (`challenges.js`) reads the flight and changes nothing in it, says how it goes,
and when it is over what it was worth, part by part, out of 1,000: gold from 900, silver from 700, bronze from 450. The best
of each is kept in the browser. Starting again is another go; a crew given the craft ends it. The marks were chosen, then
tried by made-up pilots who read what is on the screen and move what a hand moves (`challenges.test.mjs`):

| `?challenge=` | what to do | what counts | a made-up pilot's |
|---|---|---|---|
| `dock` | from 300 m off, touch the port in its middle at 0.1 m/s | the touch 400, the middle 300, the time 300 (all of it within 240 s) | 991: 0.09 m/s, 2 cm off, 4:06 |
| `path` | take the approach from the autoland at the fix and fly the glide path's gates down to the pad, on the display's cues | the path 600, the touch 400, as the display judges any approach (by place, not time) | 965: 17 gates of 17, at most 0.8 of a dot off, 0.27 m/s |
| `pad` | from over pad 2, the length of the deck to pad 3, and down in its middle | the middle 400, the sink 200, the drift 100, the time 300 (within 60 s) | 961: on its middle, 0.30 m/s, 1:16; 958 in the roofed Ring |
| `glide` | 17C with the tank dry: down 300 to 600 m past the threshold, and stop on the runway | where 400, how softly 300, the line 200, the stop 100 | 972: 461 m, 0.5 m/s, turning from side to side to be rid of the height |
| `slalom` | seven rings, 140 m across, from over Dallas to the runway's numbers | the rings 500, the time from the first 500 (all of it within 58 s) | all seven: 786 at 170 m/s, 880 at 200, 946 at 225, 999 at 250 and 2.3 g |

### The last landing again

After a landing on 17C, a landing on the deck or a docking, REPLAY (or `[`) shows it from outside, three shots of each: from
the grass by the runway with a long lens, riding by the main wheels at a quarter of the speed, and following it down; from
beside the pad, under the wing, and round it from above; from the hub's face, over the cockpit onto the probe, and against the
Earth. `replay.js` keeps a tape of everything the core reads out, up to thirty times a second for the last 1,500 marks (50 s
at one to one), and cuts the touch from it. While a replay runs the core takes not a step: it hands the page the tape's
readouts in place of its own, so the page draws, and sounds, as it did. Between marks the deck's landing is given back within
10 mm of where it was (`replay.test.mjs`, at every step). Any key goes back, and the flight is as it stood, to the bit: its
state, the hands, the time and the view. A touch gone through at a high warp, or skipped over, has no replay: the tape did
not see it.

### The page's front

A person who has never seen this should know within ten seconds what it is, and have three good things to press. The
title is there before the core has loaded: the name, two sentences (33 words; 42 with the names of the three ways),
the three ways each with its key, and what happens if none is taken. Behind it is the first shot ("The first shot", under
Graphics). A way chosen while the page still loads is taken once
it has. Any key that does something puts the title away as it does it, and so does the crew when it lets the
brakes go.

**Taking the controls teaches the take-off.** From the title the craft stands off its brakes, and the hint under the
status line, said aloud as it changes, is the next thing to do and no more: hold the = key for power; at 95 m/s hold S; G; then
fly it, or give it back. Flown by a made-up person who does only what the line says, and 0.3, 0.7 or 1.5 s behind it
(`front.test.mjs`): off the ground 13.5 to 15.9 s from the start, through 3,000 m within 56 s, and the crew, handed it
after a minute, goes on to orbit.

**The buttons** stand in five named panels: go; the crew flies; the craft; view and time; this page. Each shows the key
that does the same. Of the crew's jobs only those are shown that would be taken from where the craft is, by the rules
that answer the key (`front.js`, `offers`), and the one being done is lit: on the runway CREW and TO ORBIT; in orbit by
the Ring APPROACH, DOCK, LAND DECK and RETURN; docked DOCK (let go), RETURN and WALK. Tried at eleven places by asking the
core for each: none shown was refused. A new part's button goes to the panel `GROUPS` names for its command, wherever
its part put it. On a phone six lie between the stick and the throttle: CREW, VIEW, TIME + and MORE always in the same
places, and two that go with the flight (BRAKES and TO ORBIT standing on the runway, DOCK and LAND DECK by the Ring).

**The help** is seven pages of keys side by side, by what a pilot looks for at one time, whole on a 1280 × 720 screen; the
flight waits while it is read, and a key pressed there does what it says. Every key that gives a command is on it, and
every button on the phone's, which a test holds.

Each promise was shown able to fail: the rules broken 30 ways, the built page 18. One of the page's went unnoticed, the title
showing while a page loads whose address says where to begin; its test looks from the first moment now.

### Sticks, throttles, pedals and game pads

Plugged in, a flight stick, a throttle and pedals fly at once. A browser lists each as a "gamepad": a row of axes and
buttons with no word of which is which. So `web/src/pads.js` guesses, from the name, from how many axes there are, and
then from how they behave in the hand: a lever stays where it is left, a twist springs back. The page says what it took
each for, and **STICKS** (or `/`) shows it: every axis and button moving on the screen as it moves, a small craft doing
what the hands ask, and beside each what it does. The flight waits, and nothing moved there reaches it.

- **Bind by moving.** SET IT UP BY MOVING IT asks for one thing after another ("Push the stick to the right, and let go") and takes
  whatever moved, the way it moved; each can be bound alone or chosen from a list. TUNE draws an axis's curve with where
  it stands on it while its dead zone, curve, detent and way round are changed, and LEARN ITS ENDS takes the ends from a
  full sweep.
- **The lever is a place**, not a rate: the throttle is where it stands, shut through the first 5 % of its travel. It takes
  the throttle once it has moved 3 % from where it stood, and gives it up to a key, the screen or a crew; then the readouts
  say where it stands until it is moved again.
- **Nothing fights.** What springs back (keys, stick, pedals, the screen's stick) adds up to no more than full. The hat
  glances and the eye comes back. The toes brake as hard as they press, and let the parking brake go with them. The deck's
  hold, thrust vectoring and the walk take the stick as the air does.
- **Pulled out** in the middle of a turn, a device lets go of the craft, and the page says so; back, it is as it was.
- **It shakes**, where a game pad has motors: a knock for the wheels, the port and the sound barrier, as hard as each was,
  and a hum for the roll, the air breaking up over the wing past 16° of attack, and the drive against the brakes
  (`rumble.js`; how strong each is was chosen, and nobody here has felt it). SHAKES on the page of sticks turns it off.
- **Kept** by device in the browser, or carried as text where a page may keep nothing (AS TEXT). In a frame that
  refuses the page its game controllers, STICKS says that instead.

An ordinary game pad flies as the table above says. Nobody here has any of these devices: all of it was tried on made-up
ones, in the two layouts browsers are written to give (`pads.test.mjs`, 22; `input.test.mjs`, 13; `pads-page.test.mjs`, four
flights in a browser), and broken 29 ways, none unnoticed. Real ones will differ; that is what STICKS is for.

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

Every number here is chosen to make a landing that can be flown from a keyboard and shows the physics.
None of them describes a real aircraft, ship or station.

### The open Ring, and its air

There are two Rings, one at a time. The **roofed** one is the default: a glazed roof over the band, and the
flight deck an open sector of it in vacuum, behind bulkheads. The **open** one has no roof and no bulkheads:
the band lies open to space all the way round, and its air lies on its floor and thins away over it
(`handoff/RING_AIR_SPEC.md` is the design). `?world=open` on the page's address asks for it, and `oc_world` in
the core; it is refused while the craft is docked, on the deck or within 8 km, where the walls would move under
it, and kept until it is asked otherwise. Roofed, nothing here touches any flight.

**What stands** (`dock.cpp`, `orbit_core.h`). The rim walls, the hull, the spokes, the hub and its fittings as
before, and where each spoke ends a yoke, a beam 40 m deep and 70 m along the arc from wall to wall, its underside
300 m over the floor, where the roof was. Under 300 m the band is clear all the way round. Off the flight deck the rim
walls are 30 m thick, with three terraces of 8 m at their feet, as they are drawn, and the land between them, 434 m each
way, is as solid and as landable as the deck: the same gear, the same tyres, the same touchdown limits, the same crash on
anything else. The deck's crew lands on the pads as it does roofed, and refuses what it refuses there; the pilot's hold
(6) works anywhere over the floor, sinks at up to 8 m/s until there is only the height left to brake in, and eases to a
touchdown; onto a yoke, a terrace or a wall's top, to a stop 15 m over it. The crew's take-off (7), which roofed knows
only the deck, lifts the craft from wherever it stands and whichever way it lies: straight up, turning the nose its own
way only once it is over the terraces, from beside a yoke when it is under one, and out of the spokes' plane at once where
a spoke stands close antispinward, which is the way a craft goes as it sheds the floor's speed.

**The air** (`ring_air.cpp`, `orbit_ring_air.h`). One function of the height over the floor: sea level's on it, thinner all the
way up, by e in 75 m, and nothing, exactly, from 300 m, the yokes' undersides. **This is chosen, not physical, so that a landing has
something to fly through**: the Ring's spin would hold its air hardly thinner at 300 m than on the floor, and a field shades it, with
a hundred times the spin's pull and more. It touches nothing else, and all else about that air is true of air. It turns with the Ring.
Whatever feels it asks that function (`ring-air.test.mjs` finds no second copy of it in the core, the page or the tools).

| over the floor | 0 | 10 m | 20 m | 50 m | 60 m | 100 m | 150 m | 200 m | 250 m | 300 m |
|---|---|---|---|---|---|---|---|---|---|---|
| density, of sea level's | 1 | 0.875 | 0.766 | 0.513 | 0.448 | 0.257 | 0.119 | 0.045 | 0.010 | 0 |

**What it does to the craft.** In that air the craft's airspeed, Mach number, dynamic pressure, attack and
sideslip are that air's, and so are the lift, the drag and the damping, by the same coefficients as over the Earth
(`orbit_core.cpp`, `airPush`). A craft at rest over the floor feels nothing, though among the stars it goes at
221 m/s; one at rest among the stars has a wind of 208 to 221 m/s on it, by its height: Mach 0.61 to 0.65. Over 300 m the air data are the Earth's
last trace again, as anywhere in orbit, so the airspeed read out steps there from some 7,100 m/s to the
craft's speed over the floor.

Near the floor the jets **suck the craft down**, as a hovering jet's do: 4 % of the thrust that goes down, times
the air's density over sea level's, times the square of 2 m over the nozzle's height (less that at 30 m, where it
begins), never over 5 %. That is the shape measured for a jet blowing down through a plate; the constants are chosen,
and gentle: a flat plate of the craft's shape would lose twenty times as much (`INVARIANTS.md`, G24).

**Where its jet strikes the floor** is read out for the picture and the sound (`OC_RA_JET_*`): the place, how wide the
jet has grown, how hard it presses, how fast it sweeps out and how far that lifts dust. It presses with its whole
thrust, however wide it is. Through vacuum it fans out at 0.4 m a metre; in the air it is a free turbulent jet, 0.095,
as measured; and the thickening air closes the one into the other, so that the craft comes down on a column that
tightens under it all the way:

| the hover, the centre of mass over the floor | 200 m | 60 m | 40 m | 20 m | 3 m, the legs down |
|---|---|---|---|---|---|
| from its middle to where it presses half as hard | 59 m | 11 m | 6.3 m | 2.5 m | 1.2 m |
| the pressure at its middle | 20 Pa | 0.6 kPa | 1.8 kPa | 12 kPa | 53 kPa |
| how fast it comes at the floor, and sweeps out | 6 m/s | 31 m/s | 55 m/s | 140 m/s | 294 m/s |
| dust lifted out to (a wash over 10 m/s) | none | 35 m | 43 m | 50 m | 53 m |

**A wind** blows over the floor when one is set, and none does by default (`oc_ring_wind(seed, strength)`,
`ring_wind.cpp`; nothing on the page sets it yet). The seed picks the day, the strength scales it: at 1 a breeze along the
band, one way round or the other, some 3 m/s 10 m up and less near the ground, wandering between the walls in bends of
one to six kilometres that drift and change over tens of minutes, with gusts of half a metre a second in eddies from
300 m down to 12 m; at 3, the most, three times that. It is a flow the band could have: as much comes to any place as
leaves it, none goes through the floor or a wall, and it meets itself after once round. It freshens with the height, to 4.7 m/s
at 200 m on the mean, and moves the air in the Ring's frame, and so whatever that air pushes; over the air nothing feels it. `oc_ring_wind_at` gives it anywhere on
the floor, for dust, smoke and flags. The craft measures it, as its airspeed against its speed over the floor, and its
crews and the hold reckon with it.

**Flying in it.** The deck's crews and the pilot's hold know the air's law and take what it gives, or takes, off the
force they ask of the drive (`deck_internal.h`, `lessAir`), led by the drive's 0.4 s lag; and what they learn of
their drive in flight they learn less it. That matters: unaware of the air the crew touches down at 0.69 m/s, a firm
landing. The hold flies the craft jet-borne whichever way the stick is held, and keeps its height first and its speed
after: tail first or askew the air presses the craft down, and wants its nose about, so there is a speed the hold does not
pass, and the speed it keeps while the stick is held never runs on ahead of the craft's. The air law does not take the
craft from it when the dynamic pressure rises; asked for (1), that law flies the craft on its wings by the floor's own
horizon, which turns under it as it goes round, and turns it by the pull there.

And the wings do carry it. Against the spin the craft weighs less, (ωr − u)²/r: at 100 m/s, 0.3 g. At a fixed
nose-up attitude and a little thrust it finds a height and keeps about it, since higher the air is too thin to hold it
and lower it is carried up. Give it more, and it goes faster, weighs less for it, and climbs, slowly, out of its air: at 150 m/s
it weighs a tenth of a g.

**As an aeroplane.** So the floor is a runway, 31 km long and closed on itself. In the plain hold (1) the craft stands and
rolls on it as it does on 17C: the pedals turn the nose wheel, the brakes hold by the weight there is, and the hand-flying
law keeps it level with a floor that turns. It can leave the Ring as it leaves Dallas: nose against the spin, which is the
way a craft gets lighter, the throttle half open, the nose up at 80 m/s, off after half a kilometre; once round under the
yokes in five minutes with a third of its weight on the wings; and down again on its wheels. A touchdown on the open floor
is judged as a runway's is: by the drift across the wheels' way, not along it, and, rolling in, by the bank and not by the
nose's height; 3 m/s across trips a tyre however fast it rolls. The brakes are weak while the craft weighs little: from
81 m/s it takes a kilometre and a half to stop, out past the deck's end. With the spin it is the other way about: at
80 m/s the craft weighs 1.85 g.

From the tests (`test/test_ring_air.cpp`; `invariants.open_ring_ledger`, `invariants.open_ring_finite`):

| | |
|---|---|
| what stands, against a model of it written apart | the same at 2,000,000 points in and round the band, for spheres of 0.15 and 5 m |
| driven at the floor, or at a wall, at 50 m/s to 7 km/s, 288 ways | wrecked at its face, to 1.5 m, and said to be: 140 m a step or not |
| let down by hand at eleven places round the floor, under yokes and by the terraces | down at 0.31 m/s, and 0.2 mm in a minute after |
| let down from 900 m over the floor, the throttle shut | on it in 128 s, sinking at 8 m/s at most and at 0.31 at the touch, 1.8 t left of 3.7 |
| the crew, from the hold point and back | on the pad in 119 s for 702 kg, 0.297 m/s, 0.91 m from its centre; off it and at the hold point in 119 s for 750 kg |
| the crew's take-off from 15 places round the floor, most of them the hard ones: under a yoke, beside a terrace, a spoke close antispinward | nothing touched; 1,067 kg on the mean, 1,445 at most; from off a pad refused with less than 1,300 kg, and more under a yoke |
| and from right beside a terrace, whichever way it stands | 0.4 m nearer to it on the way up, at most, than it stood |
| at rest over the floor, at 2,000 places in the layer, turned any way | 2 × 10⁻¹¹ m/s through the air, and no push at all |
| twelve seconds' glide from 110 m/s | the energy in the turning frame falls by the drag's work to 4 parts in 10⁷: the lift, 0.37 g of it, does none, as it must on air that turns with the Ring |
| the work and the energy, from over the air down to the deck, and ten seconds on the wings | the ledger closes to 10⁻⁵ J/kg of 3 × 10⁵, and to 2 × 10⁻⁶ of 5 × 10⁴; blind to the Ring's air it misses by 17,000 and 14,000 |
| hung still among the stars in the layer | its turn is damped toward the air's, 0.039 rad/s² 20 m up |
| the suck-down | 3.88 % of the thrust with the legs on the floor, 0.93 % with the nozzle at 4 m, nothing from 30 m up or in vacuum |
| the jet's strike, from 290 m up to the legs down and leaning any way | where the drive points, to 10 µm; it presses the floor with the thrust to 10⁻⁹ of it, by the lean's cosine |
| the crew's landing, 200 draws of the deck's own disturbances, and the suck-down up to a quarter off what the crew reckons | 197 land inside every tolerance and one crashes; roofed, on the same draws, 198 and the same one (`INVARIANTS.md`, G25); 0.317 m/s on the mean against 0.312 |
| the hold along the floor to 80 m/s, 3.0 kPa | its 20 m kept to 13 mm; let go, the craft brakes nose high, on its wings, off its height by 2.2 m at most, and comes back to it |
| the hold whichever way the stick is held, the nose with the spin, against it and across, in still air and in the strongest wind: 48 ways | never more than 1.6 m off its height in still air, 1.9 in that wind; to 98 m/s nose first, 78 tail first, 66 sideways; let go, stopped in 63 s at most |
| on the wings from 100 m/s against the spin, 50 s | 21 to 32 m up, its pitch held over a floor whose level turned 72°; it feels 0.321 g against a pull of 0.323 |
| banked 15° and 30° there | the path bends at the pull times the bank's tangent to 8 %; the sideslip under 0.12° |
| the wind, 60 days of it at 12,000 places | as much air comes as goes to 3 × 10⁻⁷ /s, among gradients of 0.04 /s; through a wall or the floor, 2 × 10⁻¹⁴ m/s |
| 200 days of it at strength 1 | 1.9 m/s on the mean at a person's head, 2.9 at 10 m, 3.5 at 30 m; gusts of 0.45, 0.52 and 0.45 m/s along, across and up; never over 7.9; 106 of the 200 spinward |
| the crew's landing in 24 winds, at strengths 1 and 3, to 20 m/s | all inside every tolerance: 0.30 m/s, 0.95 m off the centre, drift under 0.01 m/s |
| the hold, hands off for a minute 20 m up in six winds of strength 3 | within 3 mm of its place (1.8 m if it knew nothing of the wind) |
| no wind set, or one of strength 0 | the same flight, bit for bit |
| off the hold at 80 and 95 m/s, 15 to 40 m up, no hand on it for a minute | the nose goes to where the wing carries it: never under 14.6 m, and climbing slowly, to 114 m at the most |
| once round, by the pilot's controls alone | off the floor after 519 m at 101 m/s; the lap at 27.99 to 28.01 m up and 0.1 m off the centre line at most, feeling 0.2969 g against a pull of 0.2969, on 2.6 % of the drive; down at 81 m/s, sinking 0.36 m/s, and stopped in 1,534 m on the line; six minutes, 450 kg |
| parked in the plain hold for five minutes, in still air and in a wind of strength 3 | moved 0.2 mm, and 1.5 mm |
| rolling at 6 to 7 m/s, the pedals over | it turns as its wheel base says, to 7 % |
| a run down through the air in a wind, and eighty seconds by hand in the hold, on the wheels and on the wings: in pieces, and taken up again on the way | the same, hash for hash |
| docking and leaving, in either world | the same flight, bit for bit |

How deep the air is and how it thins is chosen, and is a fiction; what the air then does is not, but for one thing.

**What really holds it.** Not the spin. That gives the air the weight it would have on the Earth, 824 Pa for all that lies over a
square metre; the other 100,501 of the floor's 101,325 Pa the field presses down with, ten tonnes on each. Let go, the air would
fill the wheel, three quarters as thick at the hub as on the floor, and
leave over the walls (a ring whose spin alone keeps its air, open to space, is some two hundred times this one's size: Appendix B of
`handoff/RING_AIR_SPEC.md`). And a field that holds the air and touches nothing else would throw out everything else. Whatever
comes into the air has to push its own volume of it aside at that pressure: 38 MJ for the craft's 380 m³, all that it has at 48 m/s;
on the floor, where the pressure falls by 1.4 kPa a metre, it would be pushed up with 1.5 g, and a football would float away. Nothing
here is: the field is taken to bear up what stands in the air's place as it held the air (`INVARIANTS.md`, G90).

**By hand on the page** (`web/src/ring-fly.js`, `web/test/ring-fly.test.mjs`). Inside the band the eye sits behind the nose, by the floor's up
and not the Earth's, and the mark of the way the craft goes is its way over the floor. The readouts give the height, the speed over the
floor and the attitude to it; the status line says which way it is being flown: in the deck's hold, on the wings, on the wheels. In the
hold the throttle keys are the climb and the sink, and let go they spring to the middle, which keeps the height; leaving it, the lever is
set to what the drive gives then. Off the hold (1) at 80 m/s against the spin and faster, the craft goes over from its jets to its wing by
itself; slower than that it falls, and the guard has it.

### The autoland into the open Ring

With the Ring open ("The open Ring, and its air", above: no roof, and air that lies on the floor, 50 m deep) there is a way in along
the band, and the autoland flies it: Shift-C, or AUTOLAND, from orbit, from the hub's port, from anywhere inside the
wheel, or from part way down. The craft comes down a glide path nose first and wings level, as an airliner comes down
to a runway, the floor curving up ahead of it; over the deck, as its speed goes, it comes onto its drive like a jump
jet, stops over the pad, and sets itself down. (`core/autoland.cpp`, `orbit_autoland.h`; the design is
`handoff/RING_AIR_SPEC.md`, section 4, whose 4.9 says what the craft changed in it.)

| | | out from the pad | over the floor | speed | what the craft weighs |
|---|---|---|---|---|---|
| the fix, where the path begins | 125 s | 3,435 m | 200 m | 80.0 m/s | 0.37 g |
| the decision point: go on, or wave off | 165 s | 763 m | 60 m | 47.5 m/s | 0.61 g |
| the hover | 194 s | 0 | 20 m | 0 | 0.99 g |
| on the pad | 212 s | 0 | | 0.25 m/s down | 1 g |

**The path.** In the floor's own coordinates, metres of arc out from the pad and metres up from the floor, it is a
straight line down at 3°, as an airliner's is over flat ground. But the floor curves, and turns once in 142 s, and the
path with it: among the stars the craft is in one long turn about the Ring's axis, 1.6° a second at the fix. It is
flown against the spin. A craft at rest among the stars goes that way over the floor already, at 221.5 m/s, and the way
it weighs least: a third of a g at the fix, growing to one as it slows.

**The slowing.** The drive swivels no further than straight down, so whatever slows the craft leans its thrust back, and
the craft must sit nose up by as much. Slowed at a constant rate, light as it is at the fix, it would have to rear up by
31° there and by 11° at the decision point. So it is the lean that is held, not the slowing: 13° back from the vertical
all the way down, the cabin still at 15° nose up, the push always through the seats. The slowing then grows by itself as
the weight comes on, from 0.6 m/s² at the fix to 2.1, and in the last 8 s the lean and the nose come off together to a
level stop. At the fix the curve of the floor puts the pad 16° above level, and the nose points within 2° of it.

**On the path** the crew flies by a clock on that schedule. What the craft is off it by when a phase begins is carried in
the reference and eased away, its speed, its pull and that pull's change all bounded, so that no phase begins with a
step; the feedback is the deck hover's, gain for gain, so that there is nothing to hand over when the craft stops. What
the air gives it below 50 m the crew takes off what it asks of the drive (the ring's air is known to it).

**Onto the path** it flies a plan of least propellant, solved in the core as the deck crew's are ("The flight deck",
above), but one made for passengers. Its end is the path's beginning, the push and all: from rest among the
stars to 133 m/s, which is the 213 the wheel goes round at 200 m over the floor less the path's 80. The push is a force that runs straight from node to node, not in steps, so that it can be held to 9 m/s², to a
change of 1 m/s³ (0.6 in the last 18 s), and to a turn of 4° a second, because the cabin turns with it. From the hold
point: out, still looking at the hub, pushed away from it through the seats; 75 s of coast, weightless, while the wheel
goes round and the craft turns over once, slowly; and belly first into one push of 31 s, at most 0.92 g, which swings up
from along the floor to away from it as the nose comes down out of the sky onto the deck ahead. That a push may turn only
so fast is a cone about its own way, known only once there is a plan: so ten lengths are tried with the turn free, four
more about the best, and that one made again three times about its own ways, a plan a step, 0.34 s in all; then again
every 8 s in the coast, and every 3 near its end.

**No way is flown that has not been looked at whole.** A plan knows of the spokes' plane, which it keeps 85 m off, and of
the yokes at the spokes' ends, which it keeps 70 m inside; of the hub, the radiators and the solar mast it knows nothing.
So its whole path is run through the core's own contact first and must have 30 m clear all the way. If it has not, the
crew goes round by the hold point, that way looked at in the same manner, to its end and at the speed the craft has now; and
if that is not clear either, nothing is flown: the autoland is refused, or the craft given back within a second, and told why.

**Called in the middle of something**, over the deck or on the way in, it first stops the craft and then flies it. The laws
above are a passenger's: they let a craft's turn and its pull go as gently as they would change them, and called with the stick
held over they let it roll on until it was past saving. So a craft that is turning, tilted, sliding or being pushed more than
that law can take is brought level and to its place's own speed as the deck crew's hover is flown, by where it is and how it
goes and nothing else, as hard as the drive and the jets it feeds can; and when it sits still the passengers' law goes on from
there. The same happens to one that something throws off its path in flight. And it is taken only if that ends well: before the
craft is touched its whole flight is flown ahead, on a copy, by the core's own steps, until it stands on the pad, and if that is
not a landing, clear of the Ring's walls and with the reserve left, the call is refused. That takes a tenth of a second or two.
With the guard on ("The guard", below) it is the guard that brings such a craft to order, and the look ahead comes when it has.

**Off the path** by 15 m up or down, 20 m to a side or 10 m/s (5, 10 and 5 at the decision point), it waves off, and so
it does when asked (`oc_autoland_waveoff`). There is no runway to fly past: the wave-off is the same approach 40 m higher,
to a hover at 60 m, over the air, and down to the pad from there.

**Refused**: with the roof on; if it would land with under 1,500 kg, what it takes to lift off and fly home; and for all
the reasons the deck's crew has. A refusal changes nothing, to the last bit. The pad is the nearest, or the one asked for
(`oc_autoland_pad`), which can be changed in the coast until 12 s before the push.

**By hand.** Taken over anywhere on the way in, in the deck hold (6), the craft is flown by the same path, but by place
alone, with no clock to chase: the velocity wanted where the craft is, in the readouts and in the flight director, whose
shadow flies the capture on until the fix. In the open Ring the hold lets the craft down faster the higher it is, or the
path could not be kept with it. Shift-C hands it back, from wherever on the path that is.

**As onto a carrier** (`oc_autoland_manner`): the same path, the same rules and the same look at every way first, but
tighter and faster, for a crew strapped in. The thrust leans back 22° and the cabin sits at 24°, so it can come to the fix
at 99 m/s and slow at up to 3.7 m/s²; it is pushed at up to 13 m/s² on the way there, with changes of up to 2.5 m/s³; and it
goes down as soon as it is over the pad. In the air's skin the wing, at 27° to the wind, carries most of it, and the drive
runs down to a fourteenth of its thrust. 151 s from the hold point and 1,036 kg, against 213 s and 1,364 kg.

**The way out** (`oc_autoland_depart`) matches the way in: it is the same path seen in a mirror and run backward. The frame's
equations are the same in that mirror, so the same schedule serves with its clock running the other way: straight up off the
deck, and out along the curve against the spin, away from the pad and up at 3°, to 200 m and 80 m/s after 79 s, the craft
growing lighter all the way. Only the cabin is not the way in's: nose up 6°, the drive leaning by its swivel alone, which
comes aft as the speed does, so that a passenger is pushed from behind, as in any take-off. From the path's end a plan as
gentle as the capture's takes it on: one more push, up to nine tenths of a g, along and away from the floor; 55 s of coast,
weightless, turning to face the hub; and a stop at the approach's hold point, whose crew then holds it. R flies home from
there. It lifts from wherever over the deck the craft stands or hovers, and turns it about first if it faces the wrong way,
as the deck's crew leaves it; and is refused if it would come to the hold point with under 500 kg.

From the tests (`test/test_autoland.cpp`; the numbers are the tests' own, and not certified in `evidence/`):

| | |
|---|---|
| from the hold point, to each of the three pads | 211 to 214 s, 1,364 to 1,367 kg; the touch at 0.25 m/s, 0.00 m off the centre, 0.04° off level. The specification's estimate was 200 s and 1.28 t; the deck crew's own way in, out of comfort's reach, takes 119 s and 711 kg |
| what a passenger feels, all the way down | at most 1.06 g; the push within 3.4° of straight through the seats; no change of it faster than 1.02 m/s³ (a lift's is 1 to 2), and between the fix and the hover 0.59; the cabin turning at 5.5° a second at most; the wings within 0.2° of level from the fix to the hover |
| on the path | nominally 2 cm off it at most from the fix to the decision point; the fix itself met to 2 cm and 0.01 m/s |
| clear of the Ring | nothing but the floor nearer than 79 m to any part of the craft; under the yoke spinward of the deck by 120 to 162 m |
| the air | none, exactly, until 49.96 m; the drive at 0.46 of its thrust at most in the conversion |
| from orbit, 25 km off; let go from the port; from inside the wheel; from a hover over the deck | 942 s; 272 s; 203 to 282 s; 40 to 60 s |
| from forty places all over the wheel | 30 taken, and all 30 land, as gently as from the hold point (1.02 m/s³, 5.5° a second); 10 refused, a spoke too near |
| from beside the hub, among its radiators and arrays, 93 places | 61 flown, nothing nearer than 34 m to the craft's middle; 32 refused or given back. With the ways not looked at, 39 of 235 such starts struck something |
| taken up part way down, off the path by up to 60 m and 12 m/s | on it by the decision point; or, with no time for that, by a hover at 60 m; all eight land, at most 1.11 m/s³ |
| called in the middle of something: on the way in after one and three seconds of the stick; over the pad with the stick held over, turning at up to 32° a second; going 9 to 24 m/s any way; hovering, turned round | 134 calls: 125 taken, and all 125 land; 9 refused, with nothing changed. Before the craft was steadied first, 36 calls of 39 made while it banked over the pad ended in a wreck |
| called with the craft on its side, 30 and 60 m over the pad, after 2 to 4 s of the stick | 18 calls: 3 taken and landed with the guard off, the rest refused; all 18 landed with it on |
| thrown while it flies, at 5 and 8 m/s, half the times set turning at 20° a second as well | 48 of 48 land, 36 m up and 24 m aside at the most |
| from outside the wheel, going toward it at 10 to 55 m/s, and falling toward the floor inside it | 31 places and speeds: 10 refused, and none of the 21 others strikes anything |
| shoved off the path eleven ways, and called off twice | waved off each time for the right reason, never under 20 m, a hover at 59 to 62 m, and landed |
| the time and the propellant it says are left | right to 1.5 s and 1.4 % from the plan until 20 s before the touch, and to 12 % in those (30 kg); waved off, or taken high over the deck or aside of the pad, to 7.8 s and 17 % |
| by hand, on the cues, taken over at five places from the fix to 10 s from the hover | landed on the pad each time, at 0.27 m/s, at most 0.58 m off the path |
| with as little propellant as it will take from the hold point, 2,846 kg | lands with 1,530; from a place among the spokes whose plan costs 34 m/s more than it first reckoned, 2,903 and 1,516; and joined over the deck or part way down, 1,500 to 1,502 |
| as onto a carrier, to each pad | 151 s, 1,036 kg; at the fix to 6 cm, on the path to 7 cm; the touch at 0.29 m/s; at most 1.30 g, 2.5 m/s³, 11.9° a second. With the pools' errors and a wind of any strength, 40 of 40 land, the hardest at 0.44 m/s, but not smoothly: jolts of up to 8.2 m/s³ |
| the way out, from each pad | at the hold point in 191 s for 1,250 kg, 4 cm off it, still; at most 1.10 g, 1.06 m/s³, 4.4° a second; never sinking; 72 to 99 m clear |
| the way out from where the deck's crew leaves the craft, facing the other way | 215 s, 1,636 kg: 370 kg of it to turn about over the pad, at 8° a second |
| the way out with everything wrong, as in the pools, and a wind of any strength | 40 of 40 reach the hold point, 0.7 m off it at the worst; 1,233 kg on the mean |

**The Monte Carlo** is drawn as the deck crew's is (the drive and the mass each 2 % wrong, the swivel late, the
navigation 0.3 m and 0.05 m/s wrong an axis; up to 50 m and 0.5 m/s off the hold point on each axis), and besides at any
moment of the Ring's turn, to any pad, with 300 kg of propellant more or less.

| pool | landed | propellant, mean and most | time, mean and most | the worst touch |
|---|---|---|---|---|
| development, draws 1 to 100 | 100 of 100 | 1,372 and 1,483 kg | 215 and 240 s | 0.38 m/s, 1.10 m off the pad's centre |
| held out, draws 40,001 to 40,100, not looked at while it was tuned | 100 of 100 | 1,361 and 1,461 kg | 219 and 254 s | 0.42 m/s, 0.99 m off |

None waved off, and no plan failed. 100 of 100 says that 96.3 % or more land, at 95 % confidence.

**What is weak.** The capture holds only as its plans do. None has failed in the pools, but a craft thrown far off its plan
in the coast chooses again from where it is, and if no way is clear from there the pilot has it, moving. A way is looked at
as it is planned, so a craft off its plan is that much nearer to things than was asked (`INVARIANTS.md`, G51). The small
thrusters take no propellant, as everywhere in the sketch, and from far out in the wheel the plans lean on them for a
minute or two. Nothing else flies in the Ring, so nothing but a person calls a wave-off for a pad that is not clear. By
hand the way in is as wide as the deck hold makes it: let go of the stick, it stops. What it cannot steady in the height there
is it refuses, and then the craft is still the pilot's: on its side at 30 m, that is no help. And flying the landing ahead is
one long step of the core's, in which the picture stands still.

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
for each pixel, with the lattice's soft shadow: on the 12th of November it stands 21.0° out of the ring's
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

Not in the walk under the roof: people, furnishing, doors into the blocks (they are solid), water to swim in (the
parapets keep the walker out), the flight deck itself (a vacuum: the page says so), shadows of the blocks, the spokes and the hub on the floor, the
way from the port to the hatch, the Earth's tide across the ring (1.3 thousandths of a g at the most). The town
the walk is laid out on is its own (`walk.cpp`'s plan); the Ring drawn from outside paints another
(`ring-plan.js`), and the two do not match. The Earth's light is in:
where the Earth stands above the floor's level, the band takes a soft blue light from its sunlit part.

### Out of the craft, in the open Ring

With `?world=open` the Ring has no roof and its floor has air to breathe, the deck's too. Landed on a pad, the drive off,
**Enter** lets the pilot out: down the ladder on the craft's left to the plates beside it, the hatch open over them and
the bells still glowing as they cool. Everything the walk does under the roof it does here; besides, the craft can be
walked round and under, the deck has a hangar, a mast and gates to the land, and the ball is thrown in air. **E** at the
ladder's foot goes back aboard. `?world=open&walk=craft` starts there.

The flight goes on underneath, on the same steps, and does not know: after two minutes on the pad its state is the same to
the last bit with somebody out as with nobody (`the_flight_goes_on`), and the pilot's hands, the throttle's among them,
are put back as they were left. Where it will not let anybody out the page says why: the drive is lit; the crew is still
bringing the craft to rest; this Ring's deck, under its roof, is in a vacuum.

| | |
|---|---|
| the craft | solid: its three legs, its belly 2 m over the deck (a jump under it stops at 0.200 m), its wings, fins, bells and ladder, where the flight's own readouts have it |
| the hangar | 60 by 52 m and 12 m to its eaves, its mouth 44 m wide, antispinward of the pads; a bench, racking, crates, a travelling crane; an old screen left on in the back corner |
| the mast | 48 m, its ladder climbed at 0.8 m/s, gratings at 20 m (25.0 s up, 0.9964 g there) and at 40 m. Going up, Coriolis pushes 0.07 m/s² to one side |
| the deck's ends | a wall 2.2 m tall with three gates 8 m wide in it: the middle one opens on the quay of the basin there, the others on the land's footpaths, 101 m to each side at the antispinward end, 73 and 81 m at the spinward |
| the lifts | the walk's own (above), 334 s from the hub to the land: past the Earth beside the spoke, by the yoke's end, down between the lit walls in an open lattice to the street by the river on each spoke's line, where the ground is level for 40 m round. So the way from the hub to the land, or back, is open on foot |
| the air at the head | `oc_ring_air`'s, the same the craft flies in: 101.30 kPa on the deck, 70 kPa with the feet 34.2 m up the mast, 23.7 kPa on the higher grating, 6.3 kPa at 44 m |
| thin air | under 70 kPa the breath goes, the cube of what is missing: a good while at 60 kPa, 22 s on the higher grating. The page says so and the picture closes in; short of breath the hands go no higher, and with none left they bring the walker down. Nobody is hurt |
| a ball let go 20 m up | with no air, 2.025 s and 1.198 m antispinward (the specification's RA7: 2.03 s and 1.20 m, to a centimetre); in the air and the breeze, 2.201 s, 0.917 m antispinward and 0.135 m across |
| a ball thrown at 12 m/s, 34° up | in the air, 12.30 m in 1.42 s spinward and 12.79 m in 1.62 s antispinward |
| the breeze | 1.10 m/s spinward on the mean and 2.26 at most, never changing by more than 0.28 m/s in a second: a sum of slow waves carried round the ring, worked out from the place and the step, with no random number |

Each fall is worked out again in the frame that does not turn, where there is no centrifugal pull and no Coriolis and only
the air pushes, in steps of a fiftieth of the core's: the two part by 5.4 × 10⁻⁸ m at the most over six throws of up to 4.4 s
(`ball_in_the_air`). Hold **G** to wind a throw up, to 24 m/s; the ball's way is drawn in orange as it flies, and beside
it, broken and blue, the way the same throw would have gone on the Earth, in the same air and breeze over a floor that is
flat and still. The page says how far apart they come down. Thrown along the ring, either way, it falls antispinward of
the Earth's; thrown across it, spinward, since it keeps the floor's speed while it is up on a smaller circle.

The land past the gates is told to the core by the page, a tile of 32 by 31 m at a time, two tiles ahead of the feet, from
the plan the near world is drawn from (`walk-land.js`): the ground's height and the water's edge each metre, and up to 96
solid things, boxes turned any way, posts and arched bridges. Feet go up and down its hills (within 0.1 cm of a hill 3 m
high, at a run), stop at its walls, take a step of half a metre and a kerb in their stride, cross its bridges and wade its
shallows to 0.95 m, slower as it deepens. A tile holds what its place holds, whenever it was told, so the same walk is the
same walk to the last bit whichever way its land was come to; land not told yet is a fence.

**The screen in the hangar** runs a wind tunnel of particles round the craft's outline, and runs it backwards. Lean in with
E: Space scatters the letters it starts from and runs, R turns every particle round. It is Hardy, Pomeau and de Pazzis's
lattice gas of 1973: 17,320 particles on 288 by 176 cells, at most one going each of the four ways in each, all moving a
cell a step; two that meet head on, alone, go off at right angles, and one that meets the craft goes back the way it came.
Every step can be undone, so however long it has run, run back it gathers itself into the letters again. A million steps
out and a million back give the same bits, and the count never changes (`terminal.test.mjs`; about 10 µs a step). It is a
lattice gas's caricature of a wind tunnel and not one: on a square lattice momentum is conserved along every row and
column by itself, the pressure depends on the direction, and there is no Reynolds number to speak of.

On the page the craft stands in the ring's frame as the flight has it, under a Sun that reaches it only when it reaches the
deck there (`walk-open.js`). Its hatch is cut to the skin of the hull as `craft-shape.js` has it (`walk-hatch.js`), its
cabin seen through it from wherever one stands, and its light falls on the plates at the ladder's foot; its drive's mouths
are still red from the landing and go dark in a minute or two. The hangar, the mast and the gates are built from the core's own boxes: a test asks 3,106
places on the sides of what stops a walker for something drawn there, and every drawn corner between a step's height and a
head's for something solid within a body's half-width (`walk-open.test.mjs`). They are 19,736 triangles in one material and
four draws. The hall's light
is worked out from its shape: the Sun by whether the way to it leaves through the mouth, the day by how much of the mouth is
seen, the rows of lamps, the one over the bench, and all of them again in the floor's polish. The shadows the craft and the
hangar throw on the plates are worked out from their outlines on the plates themselves, so they are there at every tier.
The deck's paint, laid for the air as flat pieces that dip 5 cm under the plates at their ends, is laid again on the
floor's curve for the feet, and its lamps, balls of light from above, are the fittings they are.

| a 1280 × 720 frame, draws and triangles | low | medium | high |
|---|---|---|---|
| by the craft | 81, 90 thousand | 95, 290 thousand | 117, 435 thousand |
| in the hangar | 76, 90 thousand | 90, 290 thousand | 112, 435 thousand |
| before the screen | 69, 88 thousand | 85, 286 thousand | 107, 431 thousand |

Most of that is the Ring seen from inside; the hangar, the mast, the gates and their light are four draws and 18 thousand
triangles of it, and in SwiftShader, software and so relative only, 12 % of the frame from inside the hangar at low, nothing
that shows at medium and 16 % at high.

What is round the walker on the land, the ground, the water, the houses, the trees and the people, is the near world's
(`walk-world.js`, `ground-*.js`), which also says what of it is solid (`ground-solid.js`).

Not in it yet: nobody works on the deck; the water is waded, not swum; the hangar, the mast and the walls stop a walker and
a ball but not a craft (INVARIANTS.md).

### The Range

Nine hundred kilometres north-west of 17C, where the map has high country, stands a range of mountains sixty kilometres across, made up for flying
through (`core/orbit_range.h`, `core/range.cpp`; `web/src/range*.js`; `?scene=range`). A loop runs through it, the **Way**, 57.7 km round: up a broad
valley along its river, through a gorge three hundred metres wide with walls six hundred high and four bends of nine hundred metres in it, over a
lake, up past a glacier's trough to a pass at 2,320 m between two peaks, and down a long valley to where it began. The highest of them is 3,494 m.

- **It is solid, and one function has it.** The ground is a net of triangles four metres apart, and the wheels, the wreck, the guard and the page all
  ask the same one; near the eye the page draws those very triangles, so what is seen is what is hit. A wing, the nose or a fin in a wall is a wreck,
  not only the belly on the ground (`hitsHill`, `core/skyline.cpp`), and the guard keeps all of them out.
- **Where it comes from.** Nobody's height map: `tools/range_make.cpp` raises the land and wears it down by its own rivers, a minute's work on
  one machine, with the plan's valleys (`core/range_plan.h`) held at their heights, and then cuts the walls. What comes of it is packed into 600 KB
  (`core/range_pack.h`): exact to 2.5 m where one flies, to 15 m where one only looks, and the valleys' floors and the lake laid exactly over it. It is unpacked
  when somebody first comes near, in a tenth of a second, the same to the last bit natively and as WebAssembly.
- **On the page** one square of 32 by 32 is set down some 130 times, larger the further off, 300,000 triangles in two draws at medium, in the globe's own
  light and air. The far ground, from four kilometres on, is drawn before the near things with depths of its own (`under`, `features.js`).

From the tests (`test/test_range.cpp`, 10; `web/test/range.test.mjs`, 5; `web/test/range-page.test.mjs`, 3):

| | |
|---|---|
| flown by a hand that can | the whole Way at 150 and at 165 m/s, 130 m over the water: never nearer the ground than 57 m nor further than 51 m from its line in the gorge; the guard, on, never had the craft |
| flown at the mountains, straight and level, at 80 to 420 m/s | without the guard 21 of 24 end in them; with it none of 40, 7.0 m clear at the least |
| a child at the keys among them | without it 20 of 20; with it none of 40, 6.0 m clear at the least, held a fifth of the time |
| what a step costs there | 0.09 ms on the mean with the guard on, 0.17 with a child at the keys |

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
  for what the craft's own motion does to it, so that a focus comes out where a craft speeds up, turns, climbs
  steeply, or flies level a hair over the cut-off; there the third derivative holds it (the caustic's cube-root law).
  High up the exhaust swells to a body bigger than the craft, from about 14 km at full drive, and makes the stronger
  boom, scaled from his Apollo sample.
- **Listeners** ("ears"). For each the core follows when the sound leaving the craft now will arrive. While that
  hour goes forward the craft is slower toward them than its own sound; where it stands still a shock comes. So
  nothing is heard until the cone sweeps over, and a craft speeding up is heard twice: the cone's N-wave, and the
  wave that left earlier and folded at its focus. One stands beside 17C from the start; `oc_boom_ear` puts two
  more anywhere.

**What a player gets.** The first time in a flight, everything. Time comes down to one to one before Mach 0.90,
however fast it ran, and is given back eight seconds after (TIME + in between lets it go). The buffet shakes the
eye and the instruments in five low modes of the hull. The chase camera draws level, close by the shoulder; the
Mach number counts up in the corner, 0.994, 0.995; the instruments step back. The air over the wings, cooled by
its own speed, gives up its water: drops grow on the haze as they cross the wing, so the cloud begins as nothing at the
shoulder, thickens, and ends flat at the shock, dense and white at 300 m, a veil at 7 km, a ghost at 10, with a
corona's colours toward the Sun. At Mach 1 come two blows on the hull, and the words: the height and the
temperature, and then the speed of sound there. Four shocks stand up on the craft, on its nose, its canopy, its
wing and its bells, and grow outward: seen as lines, and only where the eye looks along them, as schlieren
pictures have them. The camera eases out to 50 m, and then, as a chase plane must, stays under the speed of sound: the
craft goes across the picture and out of it, and one after another the shocks go over the eye, each a line that
stands clearest as it strikes. Then it catches up. (A hand on the view, or the cockpit, keeps its own eye; a system
that asks for less motion gets an eighth of the shake and no such flight of the camera.) From the cockpit it goes
strangely quiet: the drive's roar cannot catch the craft up. Later crossings are true and brief. Low down the shocks
strike the ground in a line that races along under the craft and shakes a skin of dust loose.

**From the ground** (V). Someone 1.7 m tall: beside 17C while the craft is near it; to the side of a low pass, by half as
much again as it is high; or where the shocks leaving now will come down. Their lens keeps the horizon in the
picture for as long as it can. The craft crosses in silence while the count runs down to the core's hour, its shocks
raking down the sky and closing on them; then two cracks at once, the picture jolts, the grit jumps off the
field and a skin of dust stands up behind the shock; and only after it comes the drive, from where the craft was
when that sound left it.

From the tests and runs (`test/test_boom.cpp`, 30 tests; `web/test/boom*.test.mjs`; native, no wind unless said):

| | |
|---|---|
| the crew's climb | up through Mach 1 at 98.88 s, 7,455 m, −33 °C, 310.4 m/s, 27.0 kPa, the nose 51° up; the buffet 0.095 g rms at its worst, at 92 s |
| what the ground hears of it | nothing for 100 s more: it climbs so steeply that its shocks go up and forward. The first ray down leaves at 199.5 s, Mach 2.10, 41.8 km up, and lands 136 km from the runway at 553 s; those after it land nearer, back to 126.5 km, where the two families of rays meet: 90 Pa there, 2.9 times a steady craft's. Nobody hears anything nearer than that; 3 km farther they hear it twice |
| a pilot at 300 m over Dallas | through Mach 1 38 s after letting the brakes go, the buffet 0.21 g; 2.3 kPa on the ground in the focus just past it, 1.8 at Mach 1.1 (38 lb/ft²; the strongest ever measured is 144, an F-4 at 95 ft), 0.146 s from bow to tail |
| the flight home | down through Mach 1 23.2 km up, 78 km from the field. In still air no boom reaches the runway: the last ray grazes the ground 25 km short of it; under its path, at Mach 2.5 to 1.5 and 30 km up, 36 to 39 Pa and 0.4 s. On six of seven days of light to severe wind a faint one does, 0.2 to 5.0 Pa, from the north-west, 7 to 8½ minutes before the touchdown |
| still, uniform air | Whitham's closed form for the age, the pressure and the length, to 2 × 10⁻¹⁵, from Mach 1.02 to 4 and 300 m to 15 km |
| air that moves as a whole, 15 to 110 m/s | the same wave to 2 × 10⁻¹⁵ |
| the ray tubes against TP-1122's charts, 10 to 40 km | the pressure's factor within 4.5 %, the duration's within 2.6 %, the distance's within 2.5 %. His program's atmosphere was the 1962 standard; no number of his is in ours |
| TP-1122's worked examples | 75.5 Pa and 0.170 s against his 74 and 0.17; a bomber 30 km off its track 38.6 Pa and 0.194 s by his recipe and 32.1 and 0.190 straight through the tubes, against 36.1 and 0.19 (that ray grazes: his presumption that a ray to the side spreads as a level flight's of the same slope is 10 % out there); the Apollo launch vehicle 187.2 Pa and 3.93 s by his recipe and 196.7 and 3.92 through the tubes, against 184 and 3.90 (and the flight itself, by his own remark, had half that length) |
| rays in two layers and in a gradient | the closed forms, to 10⁻¹⁰ and 6 × 10⁻⁷; the cut-off along a wind and across it, to 10⁻⁴ and 1.5 × 10⁻³ |
| d(arriving) / d(leaving) and how it changes, 48 rays climbing, diving and turning through a wind | the hours' own differences, to 10⁻⁴ and 0.002 % |
| a listener's hour against the ray equations integrated by Runge and Kutta | 0.1 ms off in still air, 0.6 ms through a wind, after 45 to 49 s on the way |
| what the readouts say of the ground against a listener put there, 8 places, 4 windy | 0.1 ms, 0.2 % of the pressure, 0.1 % of the length |
| a fold, held | flying level at 10 km, 246 Pa on the ground at 10⁻⁵, 10⁻⁶ and 10⁻⁷ of Mach over the cut-off, the cube-root law's 245 or 246; climbing at 37.14° at 40 km and Mach 2, 83 for 83. A craft speeding up at 5 m/s² at Mach 1.3: at a² M β² / A, 20.7 km along the ray, 3.0 times as strong (flights: "on the order of two to five", NASA SP-2014-622) |
| the front the page draws, over a listener under a low pass | 1 ms and 4 % from the core's own boom |
| the first crossing in the page, time set to 50× | held at 1× throughout; the nose's shock over the camera 2.62 s after Mach 1, the canopy's, the wing's and the bells' 0.15, 0.37 and 0.55 s later, 0.93 kPa the first and the last |
| the cloud, 12 m of it, half as thick in the mean as at the shock | hides 98 % at 300 m, 32 % at 7,455 m, 9 % at 10 km; its drops 2.8, 0.8 and 0.4 µm in radius when the shock ends them |
| the boom rendered | nothing above −60 dBFS before the shock, with the craft gone over; two shocks 131.0 ms apart for a wave of 131; −4.6 dBFS at its peak for 2.3 kPa, −14.7 for 34 Pa; aboard, 12 dB quieter in the seconds after Mach 1 than before the buffet |
| what it costs | watching, 2 to 5 µs of a step of the core in the air; the readouts, once a call, 33 µs in still air and 104 in a wind while the boom comes down, under 2 while it does not; in the page's frame outside the event, 0.13 ms |

**What is stronger than life.** A shock bends light by a hundred-thousandth of a radian, a hundredth of a pixel:
the sheets are drawn bending it 400 times as much, and the dark and the bright line of each, which a shadowgraph has and
an eye seldom does, are drawn by eye. The canopy's and the wing's shocks are shares of the bow's, chosen. The
shake is what a hull this size might do, made large enough to see. The low note under each crack stands for the
infrasound no loudspeaker gives. Aboard a real craft Mach 1 is hardly felt at all; the two blows are the page's.

**What it does not do.** Only the direct rays: none that go up, turn in the stratosphere or the thermosphere and come
down as a second, far, faint boom; no sound creeping into the shadow past the carpet's edge, which is silent here;
the gusts carry no ray, only the mean wind does. A focus is held by a cube-root law with one chosen length, not
solved. The craft has no measured aerodynamics: its area is the drawing's, its boom a sketch's.

### The Gulf

Off Texas's coast, 517 km south-south-east of 17C, the sea moves, and is solid (`core/sea.cpp`, `orbit_sea.h`; `?scene=gulf`). Everywhere else
the sea is a colour and a glint, as it was.

The surface is a sum of fourteen deep-water waves, a function of the place and the flight's time and of nothing else: a swell of some eleven
seconds from the south-east, 134 to 214 m from crest to crest, and on it the waves a fresh wind has raised, down to 31 m. Each goes at the speed water gives its
length, the long ones faster, so the pattern never comes round; and their crests are sharpened, and their troughs flattened, by what Stokes's second order adds. The lengths,
ways and heights are chosen; the speeds are water's. They stand full for 300 km round the platform's place and die away toward the shore and out to 450 km.

**A craft that goes into it is a wreck,** on its wheels or off them, for water bears no wheels; half a metre of a wing may cut a crest. **The guard keeps the craft off it.** It cannot
go by each wave, with one every second under a craft at speed, so it takes the sea for a level 2.5 m up and keeps its three metres over that: more than the highest crest there can
be. Ten metres over it at two hundred metres a second, on purpose, nobody minds.

**What is drawn is what is solid.** The page takes the waves' numbers from the core and lifts a fan of rings by them, laid out afresh under the eye each frame and out past the horizon (`web/src/sea-water.js`).
What it draws within reach of the craft stands no more than a hand's breadth over what would wreck it. Shorter waves are paint: they tilt the mirror and lift nothing. The water mirrors the sky's own
table, takes the Sun off the facets that face it, and stands in the globe's own air; a wave too small or too far off for a pixel to tell is not left out but counted, as roughness, so that
far off, and from high up, it goes over into the globe's sea and no edge shows.

**The platform** (`core/rig.cpp`, `orbit_rig.h`; `web/src/rig-*.js`) stands where the Gulf's own level has its middle, 28.79° N, 94.53° W: six legs in a hundred and fifty metres of water, decks with
machinery between them, a derrick to 93 m, a crane, a flare, and on its seaward side a landing deck fifty-six metres square, forty over the sea. It is made of boxes, as the towers of the downtowns are, and
solid as they are; the page builds it by code round the same boxes, and the shadows it casts, on itself and on the water, are theirs. The craft stands on the landing deck as it does on the ground. There are
twenty-one metres of air under the decks, and a hand that can flies through between the legs at a hundred metres a second. PATIENCE is painted on it.

**The great wave** is let go by a call: `oc_wave(180)`, and its crest is at the platform in three minutes. It is a single hill of water a hundred and ten metres high and some twenty kilometres from side to
side. In the deep it is the solitary wave of a hundred and fifty metres of water, its shape and its pace the third-order solution's: 49.85 m/s, half its height 164 m either side of the
crest, nowhere steeper than 24°. So nothing about it hurries: over the deck's height it takes the last five seconds, and the minutes before are the line on the horizon that is a little too thick. The water it
passes is lifted and carried on some three hundred metres, by the wave's own volume over the depth, and the other waves ride on that water, drawn together up its face and let out again down its back. The sea draws down
sixteen metres before it, twenty-one seconds ahead, and shows the braces between the legs; **that is chosen**, for the wonder of it: a tsunami may come trough first, a solitary wave does not. Off the shore the ground
rises: it steepens, stands 124 m high 7.7 km from the beach, breaks, and is on the beach 22 minutes after the platform, 25 m of white water. That run in is chosen too, after what such waves are seen to do on such a slope.
Where it has been over the platform there are six legs and a bent deck, and nothing to land on.

It is solid, and the guard sees it coming, for it looks where the water will be when the craft is there. Fly at it, along it or away from it, or all but hang before it with the hands off: the craft is taken over it. It stands
before the Sun, and its shadow comes up the platform's legs first; the light comes through its top, green where it is thin.

From the tests (`test/test_sea.cpp`, 17; `test/test_rig.cpp`, 8; `web/test/sea.test.mjs`, 9), shown able to fail by breaking the code one way at a time (35 ways; four went unnoticed at first, and their tests ask more now):

| | |
|---|---|
| the surface, 400,000 places and times | from −3.33 to 4.04 m, never over the 4.97 all its crests could make; 3.5 m from trough to crest as the highest third is reckoned; never steeper than 0.25, nor rising faster than 3.0 m/s |
| a child at the keys over it, the wheels thrown up and down too | without the guard 28 of 30 flights end in it; with it none of 160, 107 minutes, 3.68 m from the water at the least |
| the stick held forward for two minutes, wheels up and down; let down onto it as onto a runway | none of 16 wet, 4.71 m; none of 12, taken in each, 2.62 m |
| level ten to twelve metres over it, 130 to 280 m/s | never met the guard; 4.95 m from a crest at the least |
| the page's height against the core's | the same to a millionth of a metre; the shader's to 2 cm |
| what is drawn over what is solid, near the craft | 7.8 cm at the most at low, 2.3 at medium, 0.9 at high |
| the same place and time | the same height natively and as WebAssembly to a thousandth of a millimetre |
| the wave's crest, over ten minutes and ten more | 49.85 m/s, where the third order has 49.85; its back off the profile by under 0.2 % of its height |
| asked for in 300 s | at the platform at 299.7 s, 111 m high; over thirty metres 5.2 s before that |
| flown at it, through it from behind, along it, before it and slower than it, all but still before it, by hands that do not know it is there | with the guard none of 120 wet, 6.1 m from the water at the least; without, 32 of 60 end in it or in the sea |
| a child at the keys before it and over it | none of 80 with the guard, 5.3 m; all of 40 without |
| the platform | each of its 21 boxes a wreck to fly into; 12 of 12 through under the decks; flown at, thrown about near it, slowly on the drive: none of 120 lost with the guard, 5.2 m from a box at the least |
| left standing on the landing deck when the wave comes | lost 5.5 s before the crest is there |

**What it costs.** Over it the core's step takes what it takes over land, with the guard or without (13 and 15 µs on the mean, thrown about, on this machine). The page's part has not been measured on a real graphics card.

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

The flight has a date: 12 November 2026, at an hour each start point has for its light, unless the address gives another
for them all, as `?date=2026-12-24T03:00Z` (UTC unless a zone is written; 1900 to 2100). The core's own is 19:00:00 UTC, one in
the afternoon at KDFW, the Sun 38° up in the south-south-west; a thin Moon, 11 % lit, stands 23° up in the
south-south-east, 39° from the Sun. From there the sky moves with the flight's clock, so the Moon goes its half a degree
an hour among the stars and the Sun its degree a day. A date the page cannot take stops it and says why.

**The hours** (`web/src/hours.js`). The date is an input and nothing in the flight hangs on it, and one hour cannot light
everything: the Ring's axis lies along the crew's track, so the hour they leave Dallas at is also how the Sun stands to the
wheel. Worked out from the core for nineteen hours of that day:

| the flight's clock at nought | the Sun on the runway | where the crew meets the Ring | the Ring goes into the Earth's shadow at |
|---|---|---|---|
| 13:06 UTC | 1° up, just risen | 19° up, 28° from the Ring's axis: the wall's shade never leaves the pads, the wall across is lit whole | 3,675 s |
| 15:00 | 22° | 36° up, 55°: a pad in the Sun 41 s of each turn's 142 | 3,315 s |
| 19:00 | 38° | 32° up, 69°: 51 s | 2,215 s |
| 22:45 | 7°, an hour before it sets | under the horizon | 1,015 s, before the crew could dock |

So the runway begins at sunrise, 13:05 UTC, and with it the crew's whole flight, both tours' first, the edge of space and the
orbit, which are that climb stopped; at the hub, on the glide path and on the deck it is 19:00, for the Sun on the plating; the
entry begins at 17:28, with the Sun about to come up ahead; and the ways home to Dallas at 20:12, in the last hour or so of its
afternoon. `?at=` and `?walk` are for looking at one thing and keep the core's hour.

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
- **The planets** an eye can see (`web/src/sky-planets.js`), by JPL's elements for approximate positions: within
  5′ of Horizons on the flight's date, and within a quarter of a magnitude. That morning Mars and Jupiter stand a
  degree and a half apart and Venus rises before the Sun at magnitude −4.6.
- **The Milky Way** (`web/src/sky-milky.js`), painted by code in the galaxy's own coordinates: brightest toward
  Sagittarius, split by its dark rift, with the Magellanic Clouds and Andromeda in their places.
- **The air bends the Sun's light** (`sky-model.js`, `bending`): 0.59° at the horizon from the ground, twice that for a
  ray that grazes the Earth and climbs out again. So the Sun shows a little before it is up, and from orbit it comes
  up squashed flat against the air and rounds itself in a few seconds. The glare round it is six fine rays and a
  glow, drawn in a square about it and not over the whole screen.
- **Moonlight**: once the Sun is so far down that nothing in sight has any of its light, the Moon lights the clouds,
  the land and the sea in its place, by its phase; a full one at a twentieth of the Sun's light, which is a choice, for
  an eye used to the dark.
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
sky. What is not here: the air's bending of the Moon's light and the stars'; the Earth's shadow on the Moon in a
lunar eclipse and the Moon's on the Earth in a solar one; the Moon's physical libration (0.04°). The plains' tones,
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
| the Sun's shadow | drawn under the craft on the ground, from its plan | the same, and a 1,024 map for the craft's own shadow on itself | a 2,048 map round the craft: on itself, on the field, on the hub |
| the Earth | coast 2,048 texels round, land 1,024, weather 512, noise blocks 32 a side, the country's five maps 768; the sky's table 48 × 80, 16 steps a ray; 3 bands of detail; 180,000 lamps; the low cloud flat; worked out at half the picture's size each way and brought up to full | 4,096, 2,048, 1,024, 64, 1,024; 64 × 128, 24 steps; 5 bands; 540,000 lamps; the clouds' shadows and dark sides, the glint's facets; heaps of cloud with a body, 40 steps at half size; in full, and at half while the picture is drawn smaller | 8,192, 2,048, 1,024, 64, 1,536; 96 × 192, 32 steps; 6 bands; 820,000; 64 steps; the same |
| the Ring | 192 segments round; textures 512; no relief; the spokes a painted lattice; 120 ribs a wall; 2 rings of lights; the town painted | 384; 1,024; relief; trusses in 140 m bays; 240 ribs; 4 rings; the town's buildings standing | 512; 2,048; 70 m bays; 5 rings |
| the craft and its effects | 9 k triangles, plain paint; the exhaust in 5 samples a pixel, no mist over the wing | 28 k; panels, tiles and relief; 14 samples; mist, heat haze | 39 k; the smallest things too; 26 samples; the Sun's shadow from it |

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
it was, for docking's markings. The flight deck and what stands round it have a section of their own, below.

**The craft** and everything the flight does to it have a section of their own, below.

**Fewer draw calls.** The Ring's and the craft's parts that stand still and share a material are merged,
a mesh to each material and parent, each part's place baked into its copy of the geometry
(`web/src/merge.js`; its test holds the merged meshes to the very triangles they drew before). The lift
cars and the solar mast's wings are each one mesh drawn many times, placed each frame. The Ring went from
67 meshes to 22, the craft from 53 to 14 (and since to two, below), and the meshes casting the Sun's shadow at high from 30 to 7.
(The flight deck's 456 markings are batched by the deck's own part.)

**The Earth** is one full-screen pass (`web/src/earth.js`) that looks things up rather than working them out, and the
lamps, the aurora and the lightning drawn over it. From the runway to orbit and back it is one picture: there is no
place where one Earth gives way to another.

- **The air** (`earth-air.js`, `earth-sky.js`): Rayleigh's and the haze's scattering, ozone, and the light scattered
  more than once, after Bruneton and Neyret (2008) and Hillaire (2020). The fixed parts are three small tables made
  on the processor in 0.2 s; each frame the graphics card fills one more, of the air's light for every direction from
  the eye, and a pixel reads that three times where it used to take 24 to 96 samples of the air. What comes out by
  itself: the sky's blue going to black by 30 km (under a twentieth of the ground's, looking 60° up), the blue band and
  the orange one at an orbital sunrise, the blue overhead after sunset that ozone makes, and the Earth's shadow in the
  east at dusk with the pink belt over it. The three colours are taken at 612, 549 and 464 nm, a display's own: at the
  usual 680, 550 and 440 ozone hardly touches the red, and the twilight came out purple. From straight above, clean
  air over a black sea sends back 0.028, 0.044 and 0.090 of the sunlight at 50°.
- **The exposure** is the globe's own, set each frame from a dozen or so rays round the way the eye looks and three
  more over the horizon toward the Sun, where dawn's band is: between 1 and 2 by day (a third more low down than
  from above the clouds, for the ground's sake), more as the light goes, to 900. Nothing is remembered, so the same
  place looks the same. The natural light then gets a print's contrast and a little more colour, and looking down from
  above the air a photographer's filter takes 45 % of its veil; these are choices, by eye. Lamps are not exposed.
- **The land** (`earth-map.js`, `earth-ground.js`): heights and shoals from NOAA's ETOPO 2022, and the land's cover, its
  greenness in its best month and the tone of its bare ground from NASA's MODIS, 399 KB of small numbers packed by
  `tools/earth.mjs` with a coder of this project's (`earth-pack.js`). The colours are painted from them in the page for
  the flight's day of the year: leaves, dry grass, stubble and snow come and go with the season and the height
  (`?date=2026-07-01` and `?date=2027-01-15` are different Earths), and the polar seas freeze. Finer than the maps,
  each pixel cuts through two repeating blocks of noise at up to six scales, so a cell half wooded is woods and
  clearings, mountains catch the Sun on one side, and snow lies on the ridges.
- **The weather** (`earth-weather.js`, `earth-cloud.js`): a made-up day from a seed, laid out as the Earth's is: storms
  where the trade winds meet, sheets over the cold seas off California, Chile and Namibia, clear deserts, two dozen
  lows with their fronts wound into them, tropical cyclones in their season with an eye. Two layers, 2 and 9.5 km up,
  that slide over each other, shade each other and the ground, and are lit through the air at their own height. Its
  day is fair over Texas, as a launch waits for.
- **Clouds to climb through** (`earth-cumulus.js`): below 50 km the low cloud has a body, heaps from 1,250 m to as much as
  2,650 m that stand exactly where the flat cloud is seen from orbit, lit by the Sun through what stands in its way:
  out to 60 km for an eye among them and ever farther for one above, 270 km from 30 km up. They are walked through at
  half the picture's size with 16 staggered starts, smoothed over exactly the block that holds one of each. There is none within 9 km of the field, since what is drawn after the globe, the runway, cannot go behind
  a cloud; past 15 km from the field its flat drawing gives way to the globe's own painting of it. Inside a heap the
  craft goes into the same white (`near.fog`).
- **North Texas** (`earth-country.js`): out to 300 km, Natural Earth's lakes, rivers, highways and towns (47 KB,
  `tools/country.mjs`), and between them, from a seed, sections with their roads and fields, creeks and their woods, stock
  ponds, the belts of timber and black prairie from west to east, and in the towns arterials a mile apart with streets,
  houses and big roofs between. Five square maps, 640 km across to 5 km, follow the eye and are drawn again by the
  graphics card as it moves; the finer two also say how high what is on them stands, and are lit by that, so that sheds,
  woods and houses throw their shadows as the Sun goes round. It is good to the kilometre those lines are, and claims no
  more.
- **What stands up** (`earth-standing.js`): sheds along the highways, houses along the suburbs' streets, trees, and copses
  by the airfield's fence clear of every runway's line. Each is set on the very roof or canopy the map paints, for both
  work its place out from the same whole numbers (over 90 % of the houses and 95 % of the sheds, on the graphics card); as
  the eye climbs past 900 m the houses sink into the painting. Medium and high; low has the sheds and some trees.
- **The night** (`earth-lights.js`, `earth-night.js`): each of 7,332 towns a cluster of lamps strewn along the roads that
  leave it, and strings of them along the roads between; round the start, street lamps along the very arterials drawn
  by day, porches, car parks and moving traffic; three downtowns of made-up towers with lit windows. The aurora hangs in
  curtains round both magnetic poles, green over 100 km with red above; lightning runs in the night's storms; the
  airglow is a green line 95 km up under a faint red haze.

What lies under a point, for whatever must meet it: `earth.below(lat, lon)` (`earth-below.js`), sea, land or ice, the
cloud over it and its top, 4 µs a call, the same shapes as are drawn (held to the picture by `earth-page.test.mjs`).

**What it costs** is still to be timed on the whole page as it is now (`tools/time-earth.mjs` times the far scene
alone, in software). Two things about software drawing shaped the shader: it works out both sides of an `if` at every
pixel, but a loop that no pixel of a group enters costs nothing, so every block that may not be wanted is a loop of one
turn; and nothing is worked out for ground under solid cloud. How fast
a graphics card runs it is for the frame meter (F2) to say.

**The Earth at half the size.** At low the pass is worked out at half the picture's size each way, a quarter of the
pixels, into a target of its own, and two draws bring it to full size. Where the half-size samples cannot follow, a
band round the limb and a square round the Sun's disc are worked out in full: from above the air, the band of
sky up to the air's top; the far ground's haze, where the ground's distance changes by more than 15 %
across a sample; and two samples either side of the limb whatever. They are drawn as geometry, a strip
between two cones round the direction of the Earth's centre, so only their pixels, 2.4 to 5.6 % of them,
pay for the full shading. Everywhere else a composite takes the four samples round each pixel bilinearly,
all of them on its side of the limb, and works out for each pixel exactly which side that is and how far
its ground is, so the limb, the horizon and the depth are as sharp as ever; the airglow's thin line is
added at full size. Against the Earth worked out in full, in the same frame (`web/test/earth-half.test.mjs`), it is
the same picture, softer: averaged over blocks of 4 × 4 pixels the two differ by about one level in 255 in the mean;
pixel by pixel by one to three in the mean, and by more than eight at 2.5 % of the pixels on the runway and 9 % on the climb, where the edges of small clouds are finer than its samples. At medium and high the Earth is worked out in full unless the frame rate's controller has had to
draw fewer pixels, when it is worked out at half too: on a slow machine the sky softens before the Ring does.

**The page**: on a touch screen the six buttons used most sit between the stick and the throttle, under
the thumbs, and **MORE** opens the rest; on a desktop the buttons stand in three groups. The panels are
dark glass with shadowed text, legible over a bright sky.

**Depth**: the near pass runs from half a metre to 360 km, and at 25 km a 24-bit depth buffer cannot tell
apart surfaces less than about 75 m from each other. Where the Ring and the near things lie at depths of
their own, each is drawn in a slice of its own (`web/src/slices.js`).

### The first shot, and the crew's

**The first shot** (`web/src/opening.js`): somebody with a long lens in the grass north-west of the threshold, at sunrise. The
Sun, then Dallas, then the craft, from left to right, its nose toward the runway it is about to take. The framing is worked out
from the angles, so it holds at any size of window; a narrow one, with no room for the three side by side, has the Sun behind
the craft. While the brakes are on the eye drifts three and a half degrees round it, at under half a metre a second; as it rolls the eye
turns after it for six seconds and then comes up behind it in four and a half, or in 1.8 for whoever takes the controls or drags the view.
For a browser that asks for less motion it keeps still, and cuts.

**The crew's shots** (`web/src/crew-shots.js`). Square on behind the craft is what one flies by, and a dull place to watch from. So
while a crew flies, up or home, and nobody has touched the view, the chase camera goes with the flight: low by the wing on the
runway, toward the Sun; round behind as the craft turns east into the light; off its shoulder as the horizon falls away and
bends; and in orbit nearly behind it again, so far to one side that the Ring, dead ahead, stands beside it. It is a function of the readouts, so the same
moment has the same picture, and never goes round faster than 7½° a second of the crew's own climb.

**The field round the start** (`web/src/airfield-view.js`, its layout in `airfield-plan.js`), over flight/web's drawing of KDFW: the
overrun the craft waits on, 122 m of it, with its chevrons, and the approach's lights let into it; grass that stands up before a
low eye, blades lit through when the Sun is behind them; boards with the thousands of feet left; concrete that is damp in the
morning and gives back the sky at a glance and, dark, the craft; and the ground mist of a cold clear dawn, hung on rings round
the eye so that the craft stands in it and not behind it, thickest at sunrise and gone by the time the Sun is 11° up. The tier says how much (`field` in `quality.js`); low has the overrun and the boards.

**One light.** Near things in the air, the craft and the field, are lit from the globe's own tables: the Sun reddened and dimmed by
the air it came through, the sky, what the ground gives back, at the exposure the globe is seen by. They had a Sun of the page's own,
which at sunrise was white and up to twice too strong. The glow round what is brighter than white keeps its colour: held to its most one
colour at a time, a low Sun's red and green came out alike and it glowed green over the grass.

**Quiet.** While a crew flies and no hand has been on anything for six seconds, the buttons, the numbers and the marks step back from
the picture (`front-view.js`, `quiet`), and with them the gates and the rails drawn down the approach and the glide path, which are for
whoever flies by them. The line that says what the craft is doing stays. A move of the mouse or any key brings all of it back where it was; on
a touch screen the buttons stay, for a thumb would press what it cannot see.

**High cloud** seen from under it or beside it (`earth-cloud.js`, `highAt`) has its fibres, combed out along the wind and thinning away at their
ends. Without them the sky over the runway had one smooth white pebble in it.

**What it costs**, 960 × 540 in software (SwiftShader, four cores: it compares, it does not say how fast a card is), the median of 25 frames at low and of
7 at medium, against the page as it was before all this and at the same hour: at low 114 → 100 ms standing on the runway, 138 → 136 on
the roll, 118 → 118 a minute up; at medium 433 → 584, 458 → 552 and 540 → 586, which is the field's grass and mist. The hour itself is not free: with the Sun low the
globe's shader has the towns' lamps to work out as well, in the old page as in this, and against the old one at one in the afternoon low is 98 → 100, 118 → 142 and 95 → 120.

**To judge it by**: `tools/film.mjs` puts thirty frames of the whole journey on one sheet, each as somebody who touches nothing sees it,
with how its brightness is spread, and before beside after; `tools/reel.mjs` shows the page as it moves, on a clock of its own, so
that a slow machine shows the camera everybody else will see.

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
- **The rim walls** are cliffs with a town on them. At the foot are three planted terraces on arcades, in the open air, and over
  them an arcade of gardens to a lit cornice 50 m up, which marks the top of the air. Above it, where there is none, the wall is
  a giant order: 360 arches round the wheel, 87 m from pier to pier, a degree to each, so that the wall is a dial the whole
  valley can read; every pier has its number on it, and here and there an arch is glazed from pier to pier over a garden of
  trees five floors deep. Before them stand the town's sealed blocks (`web/src/ring-wall-plan.js`: which stands where, how far
  out and how high, as plain numbers): a skyline, tall over the towns below and low along the woods and the farms, a tower at each
  spoke that takes the lifts up to its yoke, and no stretch of either wall like another.
- **The flight deck** (`web/src/ring-deck.js`) is laid out for an eye coming in over the water at 60 m: a threshold of bars, a lane
  120 m wide, arrows, a target 120 m across round each pad with its number beside it as tall as a house, curved ways to the
  hangars, and at its two ends gate towers as high as the wall, where the walls step back 30 m. On the aprons before the hangars
  (`web/src/ring-yard-plan.js`) stand craft of the page's own kind, pods, tanks, masts of lamps, screens against the jets, and
  tugs that go up and down their lane; the doors, some of them open, throw their light out over the plates at night.
- **From outside** (`web/src/ring-hull.js`) the wheel can be read as well: round each edge runs the colour of the reach inside,
  every tenth degree is numbered 50 m tall, belts of solar cells go the whole way round, since every part of the hull passes
  under the Sun once a turn, and a gallery of windows runs along the keel.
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
width at their distance; so are the shadows each block on the wall throws on the next, each arch on what is in it, each house
and each tree that stands by itself on the ground; and the woods' and the hills', by a short walk toward the Sun over a map of
heights. In the shade it is a cooler day and not a night: a lit wall gives back what falls on it to the wall across and to the
land between, by the share of the view it fills, and so does the land. By night the light is the Ring's own: cool lamps along
the walls' tops, warm ones by the ways, and some of the windows of each house and each block. They go by the hour, not by the
shade, so that an evening of them goes round the wheel after the Sun. Besides: the Earth's light, by how much of the face toward
the Ring is lit; and the water, which mirrors the far side of the wheel, the walls with their windows, and the Earth going by.

**The air** is the core's own (`airTable`, `web/src/ring-air.js`: a table filled from `oc_ring_air` once, and no formula for it in
any shader): a haze lit where the Sun is on it, with a faint sheet where the skin thins out, so that the layer's top can be seen
from inside it. How much light it scatters is chosen, that of a hazy morning.

**Mist** (`web/src/ring-mist.js`) gathers on the water in the last of the night, lies in banks a few metres deep, takes the first
of the Sun and is gone by the middle of the morning, some forty seconds in all: a belt of it goes round the wheel ahead of every
dawn. It is a picture only; the core knows nothing of it.

**What moves** (`web/src/ring-moves.js`): launches on the lakes and the canals, trams along the walls' feet, sheep, birds over the
water, tugs on the deck. Where each is comes from the flight's clock and a seed, so a flight flown again meets the same boats. The
craft's own shadow runs over the land, the water and the deck under it.

**How it is drawn.** The plan is painted once into three maps round the whole band (`web/src/ring-land-paint.js`): colour and
lamplight; metres to the shore and to a way's edge, the height of what stands there and of the ground; the slope, the rows, the
woods. Distances stay sharp between two samples 4 m apart where a painted edge would smear. The land is one shader over patches
drawn fine near the eye and coarse far off, three draws in all; the trees near by, of some 140,000 planted at medium, are two
triangles each, painted by code from six heights of the eye and lit leaf by leaf (`web/src/ring-trees.js`); the houses are one
shape drawn many times, a long one painted as a row of fronts by the rule the houses near a walker are built by
(`web/src/ring-fronts.js`). The walls' blocks are solids, and what is on them, and on the hull and the deck, is worked out in
the shader as the share of a pixel each line and window fills, so that it greys with distance and does not crawl; what is in the
arches is found by the way the eye looks into them. The land takes a second or two to make and is kept when the tier changes.

| | low | medium | high | ultra |
|---|---|---|---|---|
| the land's maps, round by across | 4,096 × 128 | 8,192 × 256 | 8,192 × 512 | the same |
| trees drawn at once, and how far off | 1,100, 620 m | 7,000, 1.3 km | 16,000, 1.9 km | 30,000, 2.6 km |
| houses, and how far off | 220, 1.2 km | 760, 3 km | all, 6 km | the same |
| trees and houses with shadows of their own | 300 and those to 400 m | 1,600 and to 1.3 km | 4,000 and to 2.5 km | 8,000 and to 2.5 km |
| steps toward the Sun for the shadows on the land | 1 | 5 | 9 | 9 |
| samples of the air on each line of sight | 2, at the corners of the land's, the walls' and the deck's pieces | 4 | 7 | 7 |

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

**What is not here**: doors that open, people, the craft's lights on the land, rain. The walls and their terraces stop a craft
where they are drawn (`test_audit`, `walls_are_solid_where_drawn`); what stands on the land does not. The walk at eye level is
another drawing (`web/src/walk-world.js`).

### The flight deck, as a place

Until 23 December 2026 the deck was a dark floor with a broken white line, a disc for a pad and two walls. Now it is a
place where people work: plating that has been driven on and burnt and hosed down, three made pads, light that comes from
lamps, hangars, trucks, a crew. It is drawn in both worlds from one plan (`web/src/ring-deck*.js`), and ring.js makes it
with one call. Everything on it is worked out from the core's readouts, the flight's own clock and seeds. Nothing here
changes a flight: the core's hash stands (7b2cae00).

**The plan** (`ring-deck-plan.js`, plain numbers). A place is (s, c, h): metres along the deck from its middle, spinward,
the side a landing comes from; across it; over it. Down the middle runs a bare way 60 m wide. To each pad four bowed masts,
23.6 m tall, lean in over it from outside the way; to either side a low curved fence of slats keeps the blast off the
people and trucks that wait behind it; past that a road runs the length of the deck under warm lamps on posts, and past the
road are three sheds, tanks, and stands where ten other craft are parked; twelve of the craft's own sisters stand before the hangars, and tugs
go along there with what they haul. The way begins, at the deck's spinward end, with a threshold of bars. The signal house, long and all glass, stands over
the road by the middle pad on four legs, with a signal to each pad: amber or green for yours, red for the others. From each pad a lit
glass walkway on trestles goes to the arrivals hall in the port side's wall. In the first 50 m of both side walls are hangars,
their mouths 78 m wide and 31 tall, some shut, some half open, most lit to the back. 509 things stand on it in all.
The walk's own hangar and mast (`core/orbit_walk.h`) are where its core has them; while someone is on foot the walk draws those itself, and
the rest of the deck, its crew and its lamps go on about them.

**What may stand where.** `mayStand(s, c)` says: nothing in the way or within 34 m of a pad's middle, nothing over 3.5 m
within 48 m of the way's middle, nothing over 24.5 m anywhere (the walk's mast, the core's own, is 48 m, 260 m from the
nearest pad). A craft flown down the 3° path to the hover and down onto a pad passes everything by 23.9 m, the nearest a
fence, at the touch; 15 m to one side of its line, by 10.8 m.

**Its light.** Every pool of light lies under its lamp. The 193 lamps that burn all night are worked out once, from the plan,
into a map of the whole deck (`ring-deck-light.js`): what each gives level plating by the square of its distance, the shadows
of what stands in its way, the hangars' mouths as lit rectangles, and how much sky each place sees. A pad's four floods are a map of
their own, used four times over and mirrored, because they come up when a craft is on its way to that pad and are banked to a
quarter when none is, because the masts shake in the blast and their pools with them, and because the craft throws a shadow
from each. The four together light a pad evenly to its rim and are gone soon past the fences, a cold bright stage in a warm town;
over its middle they give 1.48 on the scale on which this drawing's Sun gives a white wall 1.8, a brightness chosen for the eye, not a lamp's. The deck's
lamps come up as the Sun goes down over it, with all the open Ring's, and burn while the Earth is between it and the Sun. Set flush in
the plating are 730 more: your pad's rim beats, its inner ring a third of a beat later, so that the light draws inward; a run of white light goes up
the middle to it every 2.4 s; blue lines mark the way. The Sun, once round in 142 s, throws the long shadows of
the masts and the trucks from a map drawn from its side each frame, by day and only then.

**The plating** (`ring-deck-floor.js`) is one mesh and one shader: strakes 4 m wide, plates 12 m long, each laid a little out
of level; welds, joints, lashing points; rubs where wheels go, soot thrown out from the pads in rays; paint, chipped. Every line and
numeral is a distance in metres filtered to the pixel, so it is as sharp from two metres as from two hundred. In the open Ring it is
hosed down, so there is water on it, which mirrors the floods, the hangars and the windows of the walls; a vacuum holds none. At high and ultra it mirrors
what stands about too (`ring-deck-mirror.js`): the craft, the fences, the masts, the signals and the crew are drawn once more from where the eye's image
lies under the deck, and since a rough wet surface sends a low look up and down far more than aside, lamps stand in it as streaks. The pads are rings of ceramic
plate about two gratings, 17.6 m each side of the middle, where the drive's jets strike whichever way the craft comes in.

**A landing on it.** The drive's light races out over the plates; the masts sway; spray runs out low from under the jets, where
there is air for it; the grating they struck glows, and steams, and is dark again in a minute and a half. The craft is lit by the four floods it stands
under, with their highlights, and the Sun reaches it only where it gets in over the walls. Eight seconds after the drive stops the pad's crew of nine go in, each to a
place of their own about the craft, with a power cart, a tanker and a bus, which steer round their corners and draw up where they hide nothing of the craft from the autoland's eye; all are there within 61 s, and clear within 32 when the drive is lit
again. They are the promenade's people (`folk-shape.js`) in bright coats, helmets, goggles and gloves, and by day their shadows are fine enough to be theirs when the eye is on
foot among them. The rest of the deck's day goes on: 92 people and 22 trucks, which wait before the taxi way of a pad with a craft on its way.

**The roofed Ring's deck** is the same place in a vacuum: no water, no spray, no haze in the lamps. Its side walls go on up to the rim as bays of
lit floors between tall fins, and at each end the bulkhead, 300 m tall and a kilometre wide, is made as a great window: ribs that rise from the deck and part near
the top, glass between them, and behind the glass the lamps of the town.

**The tiers.** Low paints the plating once into a texture for the view from the air, works the slow light out at the mesh's corners, and leaves out the
Sun's shadow map and the shafts of light; medium has both, with a map of 1,024 samples; high 2,048, the light's map at 0.73 m, and the mirror at half the picture's size; ultra 4,096, and the mirror at three quarters.

**What it costs**, against the plainer open deck it replaced on 24 December, all else in the page the same: the open Ring by night, the craft 200 m up
on its way in, and at rest near by. Drawn in software at 960 by 540 (`tools/deck_shots.mjs --time`, the mean of five frames, one run), so only one number against another
means anything; no graphics card has timed it.

| tier | 200 m up: draws, thousands of triangles, ms | at rest |
|---|---|---|
| low | 43 → 53; 63 → 91; 179 → 231 | 45 → 55; 64 → 97; 199 → 231 |
| medium | 66 → 77; 217 → 311; 752 → 881 | 68 → 79; 214 → 318; 529 → 723 |
| high | 71 → 82; 340 → 494; 1,260 → 1,385 | 74 → 103; 332 → 733; 696 → 1,145 |
| ultra | 70 → 81; 394 → 548; 1,598 → 2,112 | 74 → 103; 372 → 772; 995 → 1,480 |

At rest at high and ultra 21 of the draws are the mirror's. Low was meant to be at most a tenth slower than the deck before it, and is 16 to 29 % slower.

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
| `craft-panel.js` | the cockpit's displays |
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

**Light.** The Sun's and the sky's light on the craft goes through the same exposure and scale that the Earth's does
(`earth.js`, its print), so white paint and white cloud in one Sun are as bright as each other; the reflected Earth, printed
already, is taken back first. What the drive and the entry throw on it comes after. An entry's fire closes the exposure down,
to 0.42 of the day's at its peak: a camera set for cloud would show it as a pale veil.

**The cockpit.** The pilot's eye is in the seat (`EYE`), under a lined canopy, and sees the outside by the windows and no
other way: 6,000 rays from it, none astray. Three displays, painted ten times a second from the readouts (`craft-panel.js`,
`readings`): the drive, its swivel and the tank; the flight, with the crew's cue; the orbit round the Earth, or the field from
above. The stick and the throttle move with whoever flies.

**The field under the wheels.** The airfield is drawn flat and the ground is round: 2 km down the runway it lies 0.31 m under
the drawing's level, which swallowed tyres and shadow. `main.js` lowers the field to meet the ground where the craft is.

**What it costs.** In software at 960 × 540, two pages in turn on an otherwise idle machine, the median of eight frames
each, a one-pixel read to wait for the GPU process (good to about ±8 %). The first version against the page before it; then
this one, the cockpit, the light and the new fire in it, against the first in the main line's page of the same day (a2eb90a):

| the frame's time, as a multiple | low, first | low, this | medium, first | medium, this | high, first |
|---|---|---|---|---|---|
| the take-off roll | 1.01 | 0.87 | 1.12 | 1.09 | 1.25 |
| the climb, 10 km | 1.07 | 0.98 | 1.14 | 1.12 | |
| orbit | 0.84 | 1.05 | 0.95 | 1.04 | 1.18 |
| the entry's peak | 1.08 | 0.51 | 0.93 | 0.82 | 1.37 |
| over the deck, hovering | 1.04 | | 1.14 | | 1.22 |

The columns do not simply multiply: the main line's page had the first version before its last trims, so what this one cost
is a little less than its column says at low and at the entry. High has not been timed again. Draw calls fell by a fifth to a
half (the roll at medium 57 to 42, the climb at low 25 to 11). The volumes are looked through along each pixel's ray, so they
cost what they cover: each is drawn only over a shape close round its own gas, and stops at the craft, whose depth is drawn
once more on its own while one is up (a draw call this table does not count).

**The camera** (`fx-camera.js`) has a little weight in the chase view: a surge of two g leaves it a metre or two behind,
and it gathers itself up again while the push goes on. The ride shakes it as it would the seat, a third as much from behind:
the wheels on the concrete, a wing flown past its stall, an entry at its fiercest, a touchdown by how fast it sank; the sound
barrier's own shake is `boom-view.js`'s, and a browser that asks for less motion gets less. A new view, the flyby (V, after
the view from the ground), lets the craft come up, go by some 25 to 50 m off and draw away, again and again, from
either side, through a lens that keeps it about half the picture.

**Edges.** An edge against something brighter than the screen can show is a stair even when it is multisampled, for the
samples are averaged before the picture is tone-mapped. At medium and up a last pass goes over such edges and nothing else
(`pipeline.js`, `SMOOTH`): a thin line or a letter is left to the bit.

**Bending light.** `ctx.pipeline.bend` is a scene of its own for whatever bends light: a mesh in it writes, with additive
blending, how far aside to look, x right and y up in shares of the picture's height (red and green), and the whole picture is
read through that as it goes to the screen. It is drawn by the frame's camera at a third of the picture's size, only while
something in it is visible, and not at low, where there is no picture to read back. The heat haze is in it (`fx-haze.js`).

**To look at it**: `web/tools/shoot.mjs` flies the built page to named moments and takes pictures (`--list` names them).

### The open Ring on foot

The open Ring's land is drawn from the air by `ring-open.js`; step out onto it (`?walk=floor&world=open`, or land on the
deck and get out) and everything within a couple of hundred metres is drawn again at a person's scale, from the same
plan, in the same light, so that a tree is the same tree as one walks up to it and a roof the same colour. Past that the
land from the air goes on, up the valley and overhead. The parts are modules of their own, each `web/src/ground-*.js`, put together by `ground-near.js`:

- **Light** (`ground-light.js`). The Sun gets into the band as `ring-light.js` has it, over a wall's top and past the
  yokes, and goes over in about fifty seconds of each turn. Near things throw their shadows by maps of the Sun's own view,
  one within another (2 at medium, 3 at high, 4 at ultra), the nearest drawn again every frame because the Sun moves
  two and a half degrees a second. What the Sun does not reach is lit by the walls' lamps, the Earth, the lit paving's
  bounce and, by night, the far side's day ten kilometres up. Exposure follows what the eye stands in a third of the way
  (chosen), quicker into the light than out of it. By night the lamps' light falls in pools, worked out as a point's at the
  lamp's own height, on the paving, the walls, the undersides of the trees and whoever walks by.
- **Materials** (`ground-paint.js`). Sixteen surfaces (cut stone, render, setts, flags, gravel, turf, soil, boards, barrel
  tiles, slate, bark, metal, leaves, rubble, brick, moss), each a small program the GPU runs once when a walk starts, into
  two texture arrays with mipmaps: colour with height, slope with roughness and hollows. No image, and nothing that
  shimmers at two hundred metres.
- **Ground** (`ground-land.js`). The land's heights and the metres to the water every 2 m, from the plan; the ways drawn
  into a map that holds how far along and across its way each place is, so that a paving's joints and a path's edge come
  from exact numbers and stay sharp at the feet; and a map of what stands over the ground, which darkens it under crowns
  and at the feet of walls, thins the grass and holds the lamps' light.
- **Trees** (`ground-tree-shape.js`, `ground-trees.js`). Each kind grown from a seed: a trunk that parts toward the clumps of
  leaves its picture from the air has, every limb as thick as what it carries needs (da Vinci's rule), 3,000 to 5,100
  triangles near (a shrub 1,300) and 240 to 1,030 further off, its leaves lit through, moving in the breeze. Vines, flowers, hanging green and
  reeds are clumps of the same leaves. **Grass** (`ground-grass.js`) is blades: the GPU works out from a tuft's number alone
  where the nearest place is that has it, so a field of them goes with the walker and each blade stays where it was, as
  long as what the plan grows there and in its colour: lawns, meadows with flowers in them, standing wheat.
- **Houses** (`ground-house.js`). A long house of the plan becomes a row of fronts, each its own wash and its own door, by
  the same bays the land from the air has: arcades to walk under, shops with awnings and signs without words, windows set
  deep with rooms behind the glass, shutters, balconies with green over the rail, dormers, vents, and on every flat roof a
  garden. About 16,700 triangles and 5 ms each, built one a frame, ahead of need. Some have a sundial on
  the gable, and the Sun, round again in 142 s, goes round it while one watches. The manner is this project's own.
- **The walls' feet** (`ground-terrace.js`, `ground-walls.js`). The three terraces and the great arcade over them, bay for bay
  where the land from the air has them, with depth: front doors, workshops, fountains, trellises and potteries in the
  arches, a pierced parapet with green falling over it, paths, beds, hedges and pergolas on the levels, galleries hung with
  gardens in the great arches; and a window on the stars at the end of a round passage every hundred metres, or filling a
  great arch's back, a wheel of bronze with the sky going by behind it. Where water is let down the wall (`ground-falls.js`)
  every parcel of it keeps its look from the lip to the pool, so its streaks draw out as it quickens, and it leans as the
  turning frame has it.
- **The lifts' feet** (`ground-station.js`). A ring of twelve columns and a tiled roof round each tube, with the wheel laid in
  its floor; its posts and benches are solid from the same numbers.
- **The street** (`ground-street.js`). The quays' walls with their coping, posts and steps, bridges with their arch stones, jetties,
  benches, boats tied up, and lamps: a hoop with a globe at its hub, which is the wheel again.
- **Water** (`ground-water.js`). Ripples of the breeze, clear to the bed at the edge. It mirrors the far side of the wheel,
  the walls and the Earth, worked out ray by ray, and the bank from a picture of it turned over about the water. The
  water is part of a cylinder, not a plane, so each thing is turned over about the water straight below it, which keeps
  its foot at its reflection's foot all along a canal.
- **People** (`folk-shape.js`, `ground-folk.js`, `ground-life.js`). One shape for everybody, on the flight deck too: a body lofted from
  outlines, each limb one skin over its joint, a brow, a nose and a mouth, and on them a face painted by the shader; clothes that hang in
  folds; a shirt, a dress, a jacket, for some a pack and for some a bun; skin, hair and cloth by a number of each one's own. Whoever is near
  is drawn whole, 2,476 to 2,890 triangles, within 11 m at medium, 20 at high and 34 at ultra; the rest are of 942 to 1,484. They walk the
  ways at their own pace, some two by two, and the foot that bears stays where it was put down; they stand in twos and threes and talk; they sit on
  the benches; birds wheel over the water; boats go up and down it. Who is where follows from the plan, seeds and the flight's
  clock, so the same moment has the same people in it. The walker has a shadow too.
- **What is solid** (`ground-solid.js`) is told to the walk's core from the same decisions the meshes are built from: 27,217
  things round the wheel, at most 54 to a tile of 32 m by 31 (the core holds 96).

What it costs, 1,280 × 720 in software (SwiftShader, four cores; it compares, it does not say how fast a card is), the median
of five frames, `tools/walk_shots.mjs --time`: draws / thousands of triangles, every pass counted / ms a frame.

| place | | low | medium | high | ultra |
|---|---|---|---|---|---|
| promenade, day | before | 73 / 71 / 170 | 93 / 92 / 213 | 93 / 92 / 254 | |
| | now | 72 / 136 / 247 | 138 / 477 / 797 | 166 / 1,384 / 2,034 | 189 / 4,534 / 3,565 |
| promenade, night | before | 73 / 71 / 191 | 93 / 92 / 300 | 93 / 92 / 371 | |
| | now | 72 / 136 / 266 | 134 / 476 / 849 | 164 / 1,370 / 1,586 | 189 / 4,534 / 2,179 |
| a street | before | 33 / 48 / 75 | 47 / 48 / 130 | 47 / 48 / 166 | |
| | now | 75 / 147 / 236 | 123 / 493 / 650 | 165 / 1,725 / 1,938 | 183 / 5,031 / 3,187 |
| straight up | before | 135 / 119 / 213 | 147 / 119 / 536 | 169 / 157 / 696 | |
| | now | 114 / 147 / 240 | 173 / 519 / 863 | 189 / 1,493 / 1,174 | 189 / 4,545 / 1,677 |

*Before* is the walk in the open world as it was on the morning of 2026-12-23. The land seen from the air has grown richer
since as well, and is in every column. Software spends its time on corners and texture reads that a card has parts for, so
the triangles are the better guide to a card, and the milliseconds to a machine without one.

`node flight/orbit/tools/walk_shots.mjs` photographs the walk from any place at any hour of the Ring's turn, in either world,
at any tier.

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

**The sound** is made as it plays by the browser's own Web Audio nodes: no sound file, sample or recording
anywhere. A browser lets a page sound only after the user acts, so it starts on the first key, click or tap;
**Y** or SOUND mutes and unmutes it, the wheel over SOUND sets the volume, and the page remembers both. It only
listens: it reads the readouts and writes nothing back.

| file (`web/src/`) | what it is |
|---|---|
| `sound.js` | the page's part: what it listens to each frame, where the ear is, the moments, the button |
| `sound-mix.js` | what is heard, as numbers: a level, a note or a side for every voice, from the readouts |
| `sound-engine.js` | the instrument those numbers play |
| `sound-beds.js` | the noises it is heard in: each a loop of 5 to 11 s worked out once, with the spectrum it should have and a slow life of its own, closing on itself without a seam |
| `sound-ring.js`, `sound-land.js`, `sound-life.js` | the open Ring's air, its land about a listener, and what lives and moves there |
| `sound-rooms.js`, `sound-walk.js` | the Ring's rooms, as acoustics; a person walking in them |
| `sound-alerts.js` | what the craft tells its pilot |
| `sound-bus.js` | how another part of the page plays in the sound |

The ear is aboard in the cockpit view and with the camera in the others, and what reaches it comes three
ways. Through the air: the drive's roar, its torn edge and its crackle (shocklets at random, 900 a second as
played at full power, their pressure leaning positive as a rocket's does), the wind over the skin, an entry's
fire. Through the structure: the drive's rumble, a drone and a metallic shear that never resolves, its pumps,
the small thrusters' hiss, the tyres and the runway's joints (the nose wheel over each, the main wheels 13 m
later), knocks; eight hull modes ring under the load and ring down when the drive stops. This is all there is in
a vacuum, felt more than heard. In the cabin: fans, a 400 Hz hum, a panel that rattles once everything shakes.

A jet's noise is made by the air round it: its power goes as that air's density (Lighthill), and the pressure a
given power has at an ear goes as the density's square root there. So the pressure goes as √(σ at the plume × σ at
the ear), in one air the density itself, and it fades with height to nothing: exactly nothing from about 120 km,
where a molecule flies further between two knocks than a sound's wave is long. The plume fans out as the air thins,
and its noise is as low as it is wide: the roar deepens on the climb as it goes.

| | what is heard |
|---|---|
| the air | wind rising with dynamic pressure, its hiss at the windows; a rumble through Mach 1; buffet past 14° of α, or as the vortices burst |
| an entry | the fire's roar and spit as loud as the stagnation heating (Sutton and Graves: as √ρ v³) |
| thrust vectoring | the gimbal's actuators, as fast as it swings; the plume's note falling as it is bent; outside, the drive louder and duller by turns as its plume swings across the camera (a jet is loudest 30 to 60 degrees off its axis and 15 dB down ahead of the nozzle); the buffet beating slower as the speed bleeds off; the airframe groaning as its load changes |
| the gear | tyres and joints, the brakes, a thud and a chirp at touchdown as hard as the sink rate (back down within 2 s, a bounce: softer, no chirp), the legs' motor and lock |
| the drive | a thump and a knock as it lights and as it stops, the last as hard as it still burnt half a second before, so that a drive that tails off goes out softly: lit from 1 % of thrust until under 0.3 %, so the approach's throttle, held near 5 %, lights it once. Then its pumps run down, and its bells tick as they cool, twice a second at first and sparser for minutes (Newton's cooling, 75 s to 1/e) |
| docking | a clunk, four latches, the winch that draws the craft in, a hiss as the pressures meet, the last heavy knock as it is home; and from then on the wheel's own turning, through the port. A bang on a hard contact, found from a jolt with nothing pushing |
| the roofed Ring's deck | in vacuum, so all of it the structure's: below |
| the open Ring's | in vacuum until the last fifty metres, and then in air: below |
| inside the Ring | the band, the hub's lobby or a lift's car, each its own room: below |
| a crash | one heavy impact, then silence |
| the tour | a soft tone, two notes a fifth apart at −30 dBFS, as each part's caption first shows; no words spoken |

A camera outside hears only what the air carries to it: the drive, and the hull and the cabin as they sound
through the skin, late by the time the sound takes (a chase camera 70 m behind hears the drive 0.2 s late),
thinned as 1 / r, its high notes taken by the distance first, and from where the drive is, through a head
(HRTF); and the lowest of it once more off the ground, a few milliseconds later, so that notes come and go as the
craft leaves the runway. Past the speed of sound only a camera inside the drive's Mach cone hears it, and in the
crew's steep climb the chase camera, trailing level behind, is outside it. What it still hears is its own rush: it
goes through the air as fast as the craft does, and that thins to nothing by itself. Mach 1, and the cone going over a
listener, are the sound barrier's own part's ("The sound barrier", above), which plays through this engine's hull,
limiter and volume (`boom-sound.js`); the engine's own simpler ones, a thump aboard and an N-wave (`nwave`, a rule of
scale), sound only where that part is not. Time run faster is played 3 dB quieter at each doubling and not at all from 50×, and the moments only
near real time.

**The open Ring's air** (`handoff/RING_AIR_SPEC.md`, 3.4 and 5.2). How thick the air is anywhere is the core's to
say (`ctx.core.ringAir`, `airAt`), never the sound's.

| height of the plume | σ there | the roar on the deck | its note, of what it is at the floor |
|---|---|---|---|
| over 50 m | 0 | nothing, exactly | |
| 48 m | 0.020 | −17 dB | 0.21 |
| 45 m | 0.085 | −10.7 dB | 0.38 |
| 40 m | 0.348 | −4.6 dB | 0.67 |
| 35 m | 0.768 | −1.1 dB | 0.90 |
| 30 m and under | 1.00 | 0 dB | 1.00 |

So the approach is silent outside, with only the structure's voices in the cockpit; at 50 m the plume meets the
air and the roar comes up from under hearing, climbing as the air closes round the plume, all but the last
decibel of it in the 7 s the autoland takes over the skin's first 15 m. (The chase view looks down on the deck from
25 m over the craft, out of the air until the craft is nearly down: its ear goes no higher than the craft.) Two things
send it back. The deck's plating does, late by the way down and up, and more so the higher the craft is: the notes that
this takes out sweep upward as it settles. And so does the top of the air: a sound cannot go on where there is nothing to
carry it, and a surface that cannot hold a pressure returns a wave upside down. The band has no roof, and its sky
answers, a better mirror than any roof: it takes 0.2 dB of a note at 1 kHz each time, 0.8 at 2 kHz and 4 at 4 kHz, worked
out from the core's own air as it thins. Under thirty metres the plume tears the air along the deck too.

A band as long as the wheel is round is no room that a sound fills. What comes back to the craft is a list
(`sheetImages`): the sky and the plating between them, again and again, each 0.3 s after the last; and the rim walls,
470 m to either side, 2.8 s late, and once more at 5.5. So when the drive stops its roar is still coming back from half a
kilometre off for three seconds, ten decibels down, and out of the end of that, over the few seconds ears take after
something loud, comes the place: the breeze, water let down the walls' terraces, leaves, the town at the deck's
edge, the craft ticking as it cools, the wheel turning under it.

What lies about the listener is asked of the land's own plan (`web/src/ring-land.js`), four times a second, at 80
places out to 1.6 km. The air is a sheet fifty metres deep between the land and a mirror, so past its own depth a
sound goes round the band and not up, and falls as a line's does, 3 dB each time the distance doubles: two
thirds of what is heard of a town's murmur comes from over a hundred metres off, and on the bare middle of the flight
deck, 750 m from anything, the country is still there. Leaves are heard only near by, for the air takes their high
notes. What moves there is the drawing's own (`web/src/ring-moves.js`), asked by the same clock, so that where one is seen it is
heard: the trams along the walls' feet, a sixteenth higher as they come and lower as they go (21 m/s); the launches on the water;
sheep; the flocks over the lakes, calling. In the trees sing birds too small to be drawn, one here and there, always the same one
in the same tree with the same song (`sound-life.js`). The Ring turns in 142 s and in that time the Sun goes once round
anyone's sky: so there is a dawn every two minutes and twenty-two seconds, and most of them sing it up; and a night, 71 s
long, of crickets.

A bell stands at each spoke's foot and is struck once a turn, as the Sun comes over it, so that they are struck
one after another round the wheel, 23.6 s apart; a bell is heard late by its way, 7.7 s from the pads for the two nearest, 23 for the
next two (the far side's are thirteen kilometres off, and not heard), and swims, because it comes by the sky as well, up to
four times up and down.

**The roofed Ring's flight deck.** Over it the craft is in vacuum, the deck's roof being open, so a camera outside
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
| the roofed band, floor to roof, wall to wall, but for the deck's sector | 8.7 km³ | 109, 26, 5.3 s | 1,040 m | the roof's glass 298 m over the ear answers 1.74 s after any sound, with more energy than the band's whole diffuse answer, then the floor and the roof again at 3.49 s |
| the hub's lobby, a drum 300 m across and 80 m long | 5.7 million m³ | 18, 4.5, 3.3 s | 64 m | its far side, a concave mirror, sends a sound back focused, 1.75 s on |
| a lift's car, 10 m square, 3 m high, its ceiling lined | 300 m³ | 1.0, 0.44, 0.54 s | 1.5 m | boxy |

The open band is none of these: there a sound comes back by the images above, the sky's 0.29 s after it, 40 dB under
what it was at a metre, upside down and whole, for the top of the air is smooth; what has met the land comes drawn out, by as
much as the land is uneven.

So a footstep is nearly dry in the bands and roomy in a car. At its diffuse field's own level the roofed band's answer
to a footstep is 56 dB under it, deep under the band's own hum: it is lifted 20 dB (`ROOMS.band.lift`), and the
open band's 8, as the Moon's earthshine is lifted, so that their size is heard at all; even so they stay the
driest. The answers are a tenth of a second's work or two each: like the beds they are made between frames, and asked for
while the Ring is still 300 km off, or the rooms' while the craft is at the port or on the deck.

| | what is heard |
|---|---|
| the roofed band | its air and the town's murmur, all its far sounds together; the air handling; and there as in the lobby and the lifts, the wheel's own turning |
| the canal | its water, lapping in slow lumps, and its bubbles, each ringing at Minnaert's frequency for its size (3.26 m/s over the radius) and rising; a line of sound, so 3 dB less each time the distance doubles, not a point's 6, heard from the nearest open water and muffled where a street or a plaza decks it over |
| the open band | its leaves, its water, its towns, its falls, what lives there, the wheel, the bells: above. All of it as thick as the air at the walker's head |
| out of the air | up the mast by the flight deck there is a rung every 0.3 m, and the place thins away below; and then, as the breath goes (`orbit_walk.h`), one's own breath, 17 to 42 a minute, and one's own heart, 76 to 154, and nothing else |
| footsteps | one a stride: the cadence 1.87 steps a second at a walk and 2.85 running at one g, and, the Froude number's similarity, as g to the 0.3 at a given speed, so in the lobby's 0.03 g a walk is a slow bound; as hard as the weight's and the speed's square roots; on what the plan says is under the foot, in the open world the land's: grass (soft, dark), paving (a sharp heel), tarmac, gravel (a crunch), a bridge's or a jetty's hollow deck and the flight deck's plates, the lobby's grip floor, a car's steel; and in the shallows a splash, as heavy as the water is deep |
| a jump | both feet and the body coming down, as hard as the fall: √(2 a h) |
| the ball | each bounce from where it is, as hard as the fastest it fell before it turned back |
| the lifts | the doors sliding and stopping, the brakes setting and letting go, from where they are; aboard a moving car its motor, the air in the tube and the rails' rumble rising with its speed |
| a draught | at an open lift door: a spoke's tube is a chimney 4.7 km tall, and the least difference of warmth between its air and the band's draws a wind through a door left open in it |
| the hub's lobby | near-silence: its vents, the wheel, no town |
| the hatch | its latches, the seal's breath, its weight swinging shut, going in and coming back aboard |

**What the craft tells its pilot**, by a voice without words (a buzz shaped by two resonances, as a mouth shapes
one), over everything else and only while a person flies:

| | when | the tune |
|---|---|---|
| wheels up | under 170 m and sinking at an aeroplane's speed, or over the Ring's deck under 45 m, the gear not down | two short notes and a long high one |
| the wing past its angle | over 22° of α in air thick enough to stall in, not in an entry, and not with thrust vectoring on, which is for that | a growl |
| the glide path lost | the path to the Ring's pad flown by hand (`orbit_autoland.h`), or 17C's ILS while the flight director's display shows it; once held within 0.8 of a dot, off it by 1.6; not in the last 25 m, or 60 | too low, twice up; too high, twice down |
| propellant | at 1,500 kg, enough to take off from the deck and fly home, and at 500 | two soft notes falling; three |

Each waits until its reason has held (0.4 to 1.5 s), says itself once, and again only if nothing is done, each time after
twice as long, three times at most. No two within 1.4 s; the one that kills soonest speaks first.

**How loud.** A voice asked for 1 leaves the instrument at −16 LUFS ahead of the volume, whatever the voice is, by its
ordinary way to the ear: the gain that makes it so was measured by rendering each alone, and
`web/test/sound-render.test.mjs` holds every one within a decibel of it. (LUFS are ITU-R BS.1770's, worked out in
`web/test/loudness.mjs` and equal to ffmpeg's `ebur128` within 0.1 on the first three moments measured.) The loudest three
seconds of each moment, at the volume the page starts with (70 %), held within 1.5 by
`web/test/sound-moments.test.mjs`:

| moment | cockpit | chase | | moment | cockpit | chase |
|---|---|---|---|---|---|---|
| the take-off | −20 | −16.5 | | an entry at its hottest | −21.5 | nothing: outside its cone |
| the climb at Mach 0.8 | −21.5 | | | the landing roll on 17C | −22.5 | −21 |
| full power above the air | −25.5 | nothing | | down to the open Ring's deck; from beside the pad | −24 | −19.5; −18 |
| coasting in orbit | −42 | nothing | | on that deck, the drive stopped | −37 | −37 |
| docking | −29 | nothing | | the roofed band; its lobby | −36; −41.5 | |
| the roofed Ring's deck | −26 | nothing | | a street in the open Ring's town | −33 | |

The same tests hold that no moment's true peak passes −3 dBFS (the take-off's is −7), that moving the ear from
the cockpit to outside and back, muting and stepping the throttle leave no click, that a camera in vacuum is given
samples that are exactly zero, that two renders of a flight are the same to the sample, and that a phone's instrument is
as loud as a desktop's within half a decibel. `node web/tools/listen.mjs takeoff@chase` writes any moment as a WAV file.

**What it costs.** A voice is joined to its loops only while it sounds, so silence is free. Processing time in
milliseconds for each second of sound, on one core of the machine this was measured on (Chromium, an
`OfflineAudioContext`), and what it was before the beds; a phone (the low tier) is given rooms whose answers are half as
long and a simpler ceiling, and is slower than this machine by its own measure:

| scene | before | now | now, as a phone has it |
|---|---|---|---|
| parked on the runway, aboard | 64 | 26 | 22 |
| the take-off, aboard | 72 | 46 | 41 |
| the take-off, the chase view | 71 | 52 | 44 |
| coasting in orbit | 61 | 25 | 20 |
| an entry | 69 | 34 | 34 |
| the hover over the roofed deck | 71 | 45 | 42 |
| the hover over the open deck, aboard; the chase view | – | 175; 184 | 114; 120 |
| landed there, the drive stopped | – | 148 | 63 |
| the roofed band; its lobby; a lift | 227; 212; 110 | 157; 141; 55 | 78; 55; 52 |
| walking the open band | – | 262 | 101 |

(Each the best of four six-second renders, the old instrument and the new by turns.) The beds are worked out from when the
page is there, about 4 ms of work in a turn, so that by the first key they are ready: for the flight's ten, half a second
in all the first time, the longest turn 25 ms (node, the same machine). Giving a finished answer to the browser's convolver
takes it 36 ms, once. Played on a real clock, docking and landing hold up no frame for more than 33 ms, and each knock is
on time.

Other parts play their moments through `ctx.sound`:

| call | does |
|---|---|
| `cue(name, params)` | plays a moment: `strike` {strength, hz}, `thump` {strength, from, to, seconds}, `contact` {speed m/s}, `latch` {n}, `capture`, `seated`, `release`, `hiss` {seconds, strength}, `boom` {n}, `nwave` {strength, seconds}, `ignition`, `shutdown`, `gear` {down}, `touchdown` {strength, screech}, `pad` {strength, sink}, `liftoff`, `swivel` {strength}, `puff` {strength, side}, `crash`, `tick` {strength, distance, dir}, `creak` {strength}, `step` {surface, side, weight}, `land` {surface, strength}, `ball` {strength, distance, dir, surface}, `door` {open, distance, dir}, `brake` {aboard, distance, dir}, `hatch` {open}, `bubble` {radius, strength}, `breathe` {draw, strength, seconds}, `heart` {strength}, `sing`, `cry`, `bleat` {whose 0–1, distance, pan}, `bell` {ratio, distance, pan, strength}, `speak` {what: `gear`, `attack`, `path low`, `path high`, `prop`, `prop last`}, `chime`; each also takes `delay` (s). What is not a number in its range gets its default. An unknown name is refused and said once |
| `join(voice)` | a voice of the caller's own on a bus of its own: five ways to the ear (the hull's modes, the structure, the cabin, the craft's skin, the ear itself), a place through a head, a level, and `duck()`, which has everything the mix keeps sounding step back while it plays. `sound-bus.js` has the agreement |
| `set(name, value)` | a standing condition: `heat` 0–1 (the entry's heating, in place of the one derived; NaN derives it again), `path` (the glide path's needle, dots, + above it, for an approach the sound does not know of; NaN: none), `lift` 0–1 (a lift's motor, beside the walk's own), `walk` m/s and `surface` (footsteps at that speed, on that, in a frame another part draws where no walk runs: the walk's own come from its readouts) |
| `scene(name)` | where the ear is: `flight`, `ring` (the band), `hub`, `car`, or null to follow the walk's readouts, or the flight |
| `volume(v)`, `mute(on)`, `on`, `state`, `level()`, `making`, `engine` | the master, and what a test reads: whether it sounds, how loud, what is still being made, the instrument |

The flight's own moments (the drive lighting and stopping, the gear, a touchdown, docking and undocking, a crash, the
bells ticking), the deck's and the walk's are found from the readouts and need no call. While the walk draws the
frame its readouts are the sound's, from the sound's own frame (the walk calls the other parts' updates for the sky,
and the sound leaves those to it).

A fault in the sound is said in the status line and does not stop the flight; after the third the sound is off.

What is weak. The rooms are statistical (Eyring's diffuse field), not traced: the band's nearer buildings,
its spokes and the deck's bulkheads give no early reflections of their own, and its low notes ring for a
minute or two where its answer is cut at 8 s. The materials stand for what the drawing shows. The open band's
answer is made for an ear in its middle, wherever the ear is, and the craft's for one ten metres up. The top of the air is
taken for a flat mirror at fifty metres; the skin under it, twenty metres deep, would turn the longest waves back lower.
Far sounds are given louder than they would be, the more so the fainter they are (`FAR`), and the walls' answer to the
drive two and a half times what it is, since a loudspeaker has not an ear's range. The walk's sounds come from the
walker's spoke's lift only, and a ball bounces only off floors (not the blocks' walls). Nobody has yet listened with instruments to a real craft of this kind: the drive is a fiction, and its
levels and notes are chosen where they are not worked out. The sound was made by measurement and by looking, not by ear.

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
   way down climbs ahead, how the wings take the craft and let go of it, how its road is solved. It is watched from
   behind the craft, for a third of the final from its wing, then from beside the pad by a long lens, and from behind
   again for the landing.
6. Off the deck again: straight up off the pad, out of the Ring, and on to the hold point.
7. The way home, skipping the wait for a pass, through entry, to a stop on 17C.

It takes 11.5 minutes. THE LANDING (Shift-0, `?tour=landing`) is the fifth part alone, from the hold point: 130 s. Should
the core refuse the autoland, the deck crew lands instead and the tour goes on. Any command but one that only changes what
is shown ends either and takes over from there.

The deck has a day of 71 s and a night of 71, the Ring's turn. So the tours choose when to ask: the short one waits at the hold
point, the time twelve times faster and the wheel seen turning, until the deck's noon is 187 s off; the whole one goes on at
once where the touch will be by day as it is. The craft then glides in by night, and the day comes up on the deck as the wings
let go of it. Flown, the touch comes 12 s after the deck's noon in the short tour, and 22 s before it, at 2,255 s, in the whole
one; the way down takes 168 to 210 s, by how the wheel stands as it is asked for.

`tour-plan.js` is the plan, pure and tested on made-up states; `tour.js` is the buttons, the caption and the commands.
`test/tour-core.test.mjs` flies both whole on the core in node, giving the commands and running the time as the page would.

### The autoland on the page

The autoland itself is the core's (`orbit_autoland.h`): into the open Ring as an airliner flies an approach, from a fix 200 m over
the floor and 3,435 m out, down through air that is next to nothing there (0.045 of the floor's) and all of it at the floor, to the
legs on the pad, by a way it solves as it goes. Because the floor curves, the pad stands 16° *above* the craft's horizon at the
fix, and the way down climbs ahead of it. A person who flies it has a glide path of 3° in place of that, which stands still in the
wheel and ends in a hover 20 m over the pad. So the page has two things to show, and never both: **for the autoland the way it has
solved, for a person the path and its gates.**

**What asks for it.** AUTOLAND, or Shift-C, in orbit within 50 km of the Ring, or on the way in by hand. It needs the open
Ring: with a roofed one and the craft 8 km off or more, it opens it first and says so (OPEN RING does that by itself), and
if the core then refuses, puts it back. Asked again on the way out into the wheel it goes to the next pad; on the final it
waves off. Every refusal of the core's is said in words, with the numbers where there are any (`refusedText`).

**Its road** (`web/src/autoland-way.js`, `autoland-solved.js`). Five times a second the core solves the rest of the way again, from
where the craft is and in the wind it has, and says where that leads (`oc_autoland_way`: 32 places evenly in time, the last the
touch). In the world it is a road 11 m wide, under the craft and before it, clear but for its edges and a rung at every second still
to come: far apart while it is fast, closing up as it slows, and at the end straight down onto the pad. As a new one is taken up a light
runs down it, and those before it fade in 2.2 s, so that one sees it change its mind. On the pad is a mark where it is to come
down, as wide as the core vouches for (2.5 m), and by the pad's name the time and the speed of that touch. While the craft still
falls out from the hub the road begins at the fix. Handed the craft somewhere it had no way from, it steadies it and looks for a
first, for up to 4 s, and says so.

It is a promise that can be held to the flight, and `test/autoland-core.test.mjs` does, over every way the core takes up from the fix
to the touch: where a way has the craft some seconds on, against where it then is, up and to the side:

| | a second on, at the most | five seconds on, the middling | five seconds on, at the most |
|---|---|---|---|
| still air, from the hub | 0.2 m | 0.03 m | 0.2 m |
| from the fix in a breeze, 4.3 m/s met on the way | 0.2 m | 0.11 m | 2.7 m |
| fresh, 8.6 m/s | 0.2 m | 0.17 m | 2.8 m |
| strong, 12.9 m/s | 0.2 m | 0.27 m | 3.2 m |

**The instrument** (`web/src/autoland-panel.js`; its readings and its place in `autoland-score.js`) is there for one question: what
is holding the craft up now? It stands at the foot of a desktop's screen, over the thumbs' controls on a phone, beside them on a
phone on its side:

| part | shows |
|---|---|
| the head | what the craft is doing in plain words, boxed for five seconds when it changes; the way to go and the time; under them the five phases by a pilot's names, a line each that fills |
| the air | a scale from space, black, to the floor's one atmosphere, as bright at each height as the air there is dense, and the craft's mark sliding down it with the figure |
| the way | the Ring from its side, with its scale: the arc of floor still to go, from the whole wheel by the hub to the pad at the end; the air as dense as it is; the craft as it is pitched, and its weight as an arrow; the way solved, those given up fading, and where it comes down. For a person, the path and its gates |
| held up by | who has the craft, from the fix to now, by the clock: the wings from the top, the drive from the foot, the small thrusters between; what is to come is blank. Under it the same in words ("the wings, alone"), and who slows it. For a person, the next gate and the craft from behind at one scale, a dot 5 m up and down and 10 m to a side, and which way to go; over the pad, the pad from above and the drift |
| the numbers | the speed, for a person with a mark where the path's schedule has it; the weight, 0.30 g at the fix to 1.00; the air, in hundredths of the floor's, and its pressure |
| the foot | the touch as it is foreseen, in what time, how far off the middle and how fast, and how often the way has been solved; the height, from the wheels, as everywhere on the page; the sink; the wind; the propellant used, and what will be left in the tank once down, amber under the 1,500 kg it takes to leave |

A colour means one thing: pale green-blue what the autoland has solved, pink a person's path and what the guidance wants, blue what
is measured, violet the weight, amber only what is not as it should be; and of who holds the craft up, the wings pale, the drive blue,
the small thrusters grey. The three forces are the core's own of the step just flown: over any second of the way down they come to
the craft's weight there and what it speeds up by, to within 0.15 m/s². While the instrument is up, the page's readouts draw in to
their first line, the marks for the hub and the orbit's velocity go, and the buttons fold away behind a word, MENU, until the mouse
is over it.

**The views.** Behind the craft and above it, its up the wheel's, so that the floor lies level and rises ahead, over the pad and on
round overhead. The view is aimed between the craft and the pad, at the middle of what the page's panels leave free, and the lens
widens on a screen that leaves little. As the bridge over the band comes the lens opens by a quarter and the eye drops a little, so
that the beam goes by overhead; over the lake it draws in and leans out to one side, where the wings and the plume are seen; as the
craft slows it goes round to 36°, so that the pad is seen past it and not behind it; and for the touch it is 52 m off and 3.6 m over the
deck. All of that is worked out from where the craft is and nothing else. Once it is down the eye comes in to 33 m over ten seconds and
out toward the craft's flank, and then goes slowly back round it for forty, by the flight's clock: on the one side of the pad that the
deck's trucks leave open (`crew-shots.js`, `landedLook`). A hand on the view, and it stays where it has got to. V: the cockpit, where the
eye follows the pad down as it sinks under the nose, by 24° at the most; from the deck past the pad, at a person's height, by a lens
that keeps the craft one size while it is far and then widens to have it and the pad in one picture; and from its own wing, riding on
it, by the Ring and in it. The drag and the wheel turn and draw in the first and the third.

**Once down** the instrument has, for the autoland, what it foresaw at the fix against what came: the time, the sink, how far off the
middle; how often it solved the way; what it used; and who held the craft up all the way, in one picture and a sentence. It goes after
40 s, and leaves the craft on its pad to look at. A person's approach is scored: 60 for the path, judged every ten metres of the way as
the worst of its height, its side and its speed in dots; 40 for the touch (sink 14, distance from the centre 12, drift 8, level 6),
nearly all of each inside what the deck calls good. It is the same at 8 frames a second as at 144. It shows the two traces, the gates,
and in a line what cost the most and what to do about it. What a person is handed is not held against them: the autoland comes by the
fix 14 m/s faster than the path's schedule and further on runs under the path, and that is let off, less and less of it, over the way
it takes to mend.

**A wind.** A breeze blows over the open floor unless another is asked for: WIND, beside OPEN RING, goes through calm, a breeze, fresh and
strong (`?wind=0` to `3`, or the name): the core's own (`oc_ring_wind`, at strengths 0 to 3), one seed, so the same wind every
time. In a calm the autoland solves its way once and has hardly a reason to change its mind; in a breeze one can watch it do so. (The
core by itself has none until it is asked.) The instrument has it at its foot, how fast and which way it blows by the craft's own nose:
over the pad until the craft is in the air itself, and then where it is.

**By hand.** Space takes the craft on the approach, on the deck's hold, with the throttle where it asks for the sink the
craft has; Space again gives it back. The road goes, and the path comes up in its place (`web/src/autoland-path.js`): a gate every
200 m, each one dot of deviation each way, 20 m wide and 10 m tall, for a craft 18 m across; the fix's blue and the decision
point's amber, both double; two rails along their feet, which show the curve; a mark at the hover point with a line down from it. A gate
lights green as the craft goes through it, amber if it goes by outside, and is gone 40 m behind. Two marks come up in the view: a blue
ring, the way the craft is going over the wheel, and a pink one, the way the guidance would go. Put the blue in the pink, through the
gates. W goes faster and let go it slows, by itself, at 2 m/s²; = and − set the sink; A and D go across.

**The landing again.** REPLAY, on the card, or Shift-V, plays the last approach as a film of 60 s (`web/src/autoland-film.js`,
its tape and its cameras in `autoland-replay.js`): from under the bridge as the craft passes below, from the wing, beside its way
as it comes by (at a gate, for a person who flew through it), from the deck past the pad, and low before the nose for the touch,
slower than it was. While the approach is flown the page keeps every readout it has, up to seventeen times a second, and every way
solved; the film writes them back over the core's, so that all that is drawn and heard from them is again, the road with it, and the core
stands still, its hash the same before and after. Read back at any moment the craft is within 0.2 cm of where it was over the
floor (over the 68 s from the fix; 12 cm from a tape with two rows a second, as a slow page's), since its place is taken between two
rows in the wheel's own turning frame. V goes on to the next camera; any other key, or a tap, goes back, and does nothing else. Where
the system asks for less motion only the two cameras that stand still are cut.

**On the map** (N), while the craft is on the deck's business the Ring's view is the wheel, seen down its axis and turning
with it: the pads and the way in stand still, the craft's track winds in to them, the autoland's own way lies before it, and beside it is
the arc still to go (`web/src/map-ring.js`).

**Flown** on the core itself (`test/autoland-core.test.mjs`), from the hold point in still air: 197 s and 670 kg, down at 0.25 m/s,
8 cm from the pad's centre. At the fix it foresaw the touch in 63.7 s; it came in 64.2. The wings had more than half of the craft from
3.31 km out to 169 m, and all but a tenth of it for 36 s. In every wind above it touches at 0.25 m/s, 15 cm off at the most. By hand, a scripted person who has
the fix, the two marks to look at five times a second and only the keys lands at 0.27 m/s, 0.5 m from the centre, through all 16 gates
from there, and scores 93; in the fresh wind, 0.6 m off, 97.

Pictures of any moment of it, on the core's own flight: `node web/tools/approach.mjs shots/a 10 27 46 t11` (seconds from the fix, or after
the touch), with `--wind`, `--hand`, `--view` and `--phone`. And a film of it, a picture at a time by the page's own clock: `--film 30 0 90`.

What it costs: for the autoland 7 draws, 644 triangles and 101 points a frame at the most, for a person 3, 578 and 101; and of the
page's own code 1.2 ms a frame at the median and 2.3 at the 95th of a hundred, a new road five times a second among them, on the
machine it was built on, at 1280 × 720.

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

But for one way: into the open Ring. Taking the controls from the autoland on its capture, the shadow flies the
capture on, its plan made again from wherever the person has the craft, until the fix; and from there, or for a craft
flown onto the path by hand from anywhere, it is the path by place: the attitude, the throttle and the gear that would
bring the craft onto the glide path and down it from where it is, to the hover and the pad (OC_FD_PH_AL_CAPTURE, FINAL,
CONVERT and DESCEND).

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

### Free hands

On the page a person's hands are a fighter's from the first second in the air, with no key to press. The stick asks for the
craft's own turning, as fast as its surfaces and nine g on its wing allow, and no angle is out of reach: loops, rolls, a knife
edge, on its back. Let go, and it stops turning and keeps what it has.

To try it: START AT, 2. The throttle can be left where it is.

- **Hold S.** A loop: right over the top and round, 1,230 m high, in 21 s.
- **Hold D or A.** Rolls, one every two seconds. Let go on its back, or on its side, and there it stays.
- **Off the runway** the stick can be hauled back as hard as one likes: the nose comes up no faster than the tail has room for.
- **D for a moment, then S.** A turn as hard as the bank and the pull make it. From its back, S is the other half of a loop,
  downward: twelve hundred metres of it.
- **Q and E** are a rudder.
- **X, and hold S.** The stall. The picture begins to shake, the wing lets go, the load falls away, and the thrust-vectoring
  instrument comes up by itself to show it. Let go: the nose falls and it flies again. With the throttle open the drive's bells
  carry on where the wing stops: S held at 70 m/s takes the nose right over the tail.
- **Shift-F, or FREE**, for calm hands: the stick then moves a pitch and a bank that are held, within 80 and 75 degrees, as it
  did before. `?hands=calm` starts the page so, and the browser remembers. A phone starts calm, until FREE is pressed.

Nothing keeps the pilot from any of it but the guard, at the last moment before the ground.

**The law** (`fly` and `freely` in `core/tv.cpp`; `oc_hands`, off when the core starts). It is thrust vectoring's own, at any
throttle, and past the stall the two are one. On the wing it has five things that the mode does not:

- *The load comes on evenly.* The nose is asked round 14 degrees a second faster than its way can turn at the most load, and no
  more, so a tap at 320 m/s is a nudge of 1.6 degrees and 2 g, not a jolt.
- *The stick grows heavy at 16 degrees of attack*, where this wing gives the most for what it costs, and stays about there for as
  long as the wing has three g to give at its best. That is what makes a held stick a loop. Tried with the stop at 31 degrees,
  the most the wing gives, the same key burnt off all the speed on the way up and the craft fell over the top.
- *The drive keeps the speed a pull began with*, up to all it has, as long as the lever is open at all. Nobody has to think of the
  throttle to fly a loop. Let go, the lever is all there is; shut, the drive is shut, and a pull is paid for in speed.
- *A bank is a turn.* Hands off, it goes round in balance as the bank and the speed have it, up to a bank of sixty degrees, and a
  slip goes away. Past seventy-five or so that fades, or there would be no knife edge.
- *The pedals ask for a slip*, 12 degrees of it, and not for a turn on the spot; under 150 m/s they come to be the mode's again.

These are chosen, by flying, and not measured from any aircraft. Below an attack of 34 degrees the air is the old air (V1).

**Where it stays calm.** On the runway; with the wheels down under 800 m and 160 m/s, so a first take-off and a first landing are
the flights they were, to the bit; at the Ring, and in space. Wheels up, and the stick is free.

**The eye** (`Chase` in `web/src/hands-hud.js`). It flies behind the craft along the way it goes, up, down and over the top, so the
craft lies still in the picture and the world turns round it. From upside down it rights itself once the craft is the right way up
or has stopped pulling. Nothing in the picture jumps: 1.5 degrees from one frame to the next is the most in a loop.

Measured by the tests (`test/test_free.cpp`, 24; `web/test/hands.test.mjs`, 8):

| flown | what came of it |
| --- | --- |
| S held from trimmed level flight at 200 m/s, the lever not touched | round in 21.0 s, 1,231 m up, never slower than 134 m/s, 5.7 g and 27° of attack at the most; out 317 m higher at 150 m/s |
| D held | three times round in 6.2 s, 32 m lower |
| let go on its back, on its side, straight up, half over the top, nose down | still within half a second; the nose where it was four seconds later, within 5° |
| let go banked 19, 35 and 54° | 8, 16 and 31° round in eight seconds, where the bank and the speed say 8, 16 and 32; no slip |
| S held from 130 m/s, the drive shut | through the stall after 7.3 s, 0.3 g left; let go, flying again after 7.9 s and 328 m |
| S held for eight seconds at 70 m/s | the nose 325° round with the drive open, 38 with it shut |
| any keys at all, 60 flights from 60 to 480 m/s | 8.9 g from below at the most, 4.5 from above |
| a hand-flown landing, free and calm; a take-off as far as wheels up, free and the page's calm | the same, to the bit |
| hauled off the runway at 32 to 60 t, from 40 to 120 m/s, 24 times | the bells never under 0.15 m over it; the core's own hands put them up to 2.2 m into it. The full craft leaves two seconds later, at 125 m/s, for its tail allows it six degrees of nose |

**With the guard.** The hands can do more now in a tenth of a second than its looks were measured for, so they were measured
again: in 1,099 places near the ground, fast, slow, supersonic and landing, with all 54 ways of holding the keys, they used up at
the most half of what the guard allows for between two looks, and no look came too late. `the_looks_come_in_time` keeps 231 of
those. A split S begun at 250, 400 or 700 m, which needs 1,250, becomes a pull-out that clears the ground by 12 to 21 m; the
craft is given back within four seconds, and the hands are as free as before.

ATTACKTABLE

### Thrust vectoring

The owner's idea: a key at the keyboard's top left that brings a heavy, polite spaceplane to life. `` ` `` (or TV)
switches it, for whoever flies by hand with the drive lit. The stick then asks for the craft's own turning and nothing
holds the nose back: it goes where the stick says, past the stall, on the drive, while the craft slides on the way it was
going. Off, nothing of it touches any flight.

To try it, from the runway: Space for the controls, B for the brakes, Z for the throttle, `` ` `` (it waits until the
wheels are ten metres up), and S at 95 m/s. Then:

- **Pull.** Hold S. The nose goes up past the vertical while the craft slides on, belly to the wind, and the speed falls
  away; W puts it back. Hold S through it all and it is a somersault every six and a half seconds.
- **Look back.** Under about 150 m/s hold E or Q: the nose goes right round the horizon, the wings level, while the craft
  carries on. Let go when it looks where you came from and the drive takes you back there.
- **Stand.** Nose up, and the throttle to the green mark (STAND, on the instrument): the craft comes to a stand on its
  thrust and keeps its height for as long as there is propellant. Q and E turn it on the spot; W and S lean the nose, as
  low as 30° over the horizon. Throttle up to leave, or hold W on past that.
- **Or watch first.** F4, or SHOW, has a crew fly all of it over the field; a hand on any flying key takes the craft from
  them in the middle of whatever it is doing.
- **Go home.** `` ` `` again at any moment, whatever the craft is doing: it brings itself back to level flight and hands
  it over. Or R: the crew that flies home waits for that, and lands it.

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
- Faster than sound there is still a most that a stream can push. An audit found the wing pushing with 3.4 of the dynamic pressure at
  Mach 1.5 and 75°, where the pressure behind the shock on the whole face and nothing at the back come to 2.17. So past the stall it is
  a plate there too: nine tenths of that pressure by the square of the sine, and not half of that nothing, 1.65 broadside. That is
  chosen, to agree with the four fifths that the audit has measured plates at. It comes in from 34° of attack up to Mach 4 and from 45°
  above Mach 4.5, for the flight home holds 40 from Mach 4.75 up; and not at all under half a pascal, 120 km up, where the orbits hang on the
  old air's last digits. The surfaces keep their grip there.
- The wing the core flies has 150 m² on 18 m of span; the one the page draws, by `craft-shape.js`, 283 m². The flights, the guidance and
  their tests were built on the first, and it stays.

**The drive on its gimbals** (`core/tv.cpp`). In the normal law the gimbal is a torque of 0.35 rad/s². In this mode it is
what it is: two bells 16.3 m behind the centre of mass and 1.35 m to each side, each turning 20° off its axis, whichever
way, at 80°/s, as hardware that has flown does, and pushing where they point. At full thrust that is 1.57 rad/s² in pitch, 1.41 in yaw and,
the bells set apart, 0.82 in roll; and to lift the nose they push the tail down, so the craft sinks a little before it
climbs. The bells, the surfaces and the small thrusters share each moment by what each can give, and a quarter of the bells'
travel is kept for the roll. The deck's swivel, up to
60°, carries what the wings cannot while the craft is slow and sinking.

**The law.** 60 °/s in pitch and yaw, 180 in roll, and no faster than the craft can stop within 15° (30 in roll). A key is
all or nothing, so it comes on over a tenth of a second, and a tap turns the nose 3°, to where it was asked for exactly;
let go at full rate, the nose stops 16 to 20° on. Hands off, the craft keeps the attitude it was left in. By itself, slow and
the right way up, the yaw turns the craft about the vertical and not its own axis, or a nose held high would come round below
the horizon.

Three things hold the stick back, and only ever take away. The wing bears 9 g: from 250 m/s the stick held back pulls over 7
for four seconds and more, 8.4 at most, and as the speed goes the nose runs on past the stall by itself. The sideslip stops
where the roll can still be held against the fins, which under some 120 m/s, at full thrust, is nowhere. And two fast rates at
once make a third of themselves, the craft being long and narrow, so at a low throttle, with little to answer that with, both
are slower.

**Letting go.** Under 0.2 of the throttle, on the ground, with no propellant, to the deck's hold or to a crew, the mode lets
go by itself and says why; it takes up again from 0.25. If the craft is past the stall then, too slow for its
wings, or climbing more steeply than the throttle can keep up, it first brings it back, whoever is to have it next: with the
drive lit, level at full thrust, the swivel carrying the weight while the speed builds; without, the nose to the wind, and out
of the dive when the wings bite. Where the air is too thin to carry it at any speed it will soon have, over some 25 km, it
comes down first. What it hands over is a pitch that the throttle can hold: the normal law keeps the one it is given, and at an
idle the craft cannot glide with its nose higher than 2° under the horizon. A crew called in the middle of a somersault waits
for all of that, and takes the craft up from there.

**In space** there is nothing but the drive and the small thrusters. With the drive lit the mode turns the craft on its
bells, 90° in 2.4 s where the thrusters take 6.7, and hands off keeps the nose where the hold points it.

**On the page** (`web/src/tv-view.js`, `tv-hud.js`). While the mode flies, the chase camera looks along the way the craft
goes, not behind its nose. The instrument at the foot of the screen shows the craft against that way (from the side, or
from above when it slips), over the arc where its wing flies (green), where the vortices are bursting (amber) and where it
does not fly (red); its bells and its plume; the attack and the load; the speed, with its last twelve seconds; and on the
throttle's scale the band where the craft stands. Standing, the dial is the horizon's. An arrow at the screen's edge points
the way the craft goes when that is off it, as from the cockpit past the stall it nearly always is. Falling with seven
seconds to the ground or fewer, it counts them, in red. A phone's stick is pitch and bank and nothing else, so on a touch
screen the mode brings a strip to yaw with (`tv-yaw.js`).

**The display** (`core/show.cpp`, `orbit_show.h`; `web/src/tv-show.js`, `tv-figures.js`). F4, or SHOW: a crew flies nine
figures over 17C, one after another, and the crew that flies home lands the craft on it. Straight up off the runway; to a
stand, and once round on the spot; the cobra; the somersault; over the top and back; right round on the level; two rolls;
the tail slide; the flat spin. It flies them on the stick a person has, all the way or not at all, by what it sees of the
nose, the ground and the way the craft goes, so whatever it does a person can; and whoever takes the controls, with Space or
a hand on the stick, has the same law under it. Between figures it brings the craft to where the next begins, along one line
over the field and back, turning at its ends over the top where there is height to gain and underneath where there is height
to lose. Begun at rest on the runway the craft is loaded light for it, 14 t of propellant; begun in the air it is flown with
what it has, at the height it is at, back over the field first from up to 15 km away. Each figure has its name, a sentence and its own numbers as they come, and is watched
from beside the runway with a long lens or from behind the craft; V takes the view. Too high, too fast, across the runway or
too dry, it is refused and says why; asked again it starts from the runway.

**The coach** (`web/src/tv-coach.js`). When a person has flown something past the stall and is flying again, the page says what
it was, by what the thing is and with what it cost: "A 97° cobra, held for 2.4 s: 125 to 72 m/s". It knows nine things (the
cobra, somersaults, right round, back the way you came, the tail slide, the flat spin, rolls, a stand, and merely past the
stall) from the readouts alone, and says nothing of ordinary flight, of the way back, or in space.

From the tests (`test/test_tv.cpp`, 26; `web/test/tv.test.mjs`, 11), the figures flown by a script that looks where the nose
points and holds a key or does not, 45 t, 1 to 4 km up:

| | thrust vectoring | the normal law, the same stick |
|---|---|---|
| from 100 m/s, the nose pulled up | past 85° of attack in 1.9 s, 97 at most, over 85 for 2.1 s; the speed to 57 m/s and back; no height lost | 21° at most |
| the nose turned back the way it came | 3.0 s, 284 m | its best of 60 ways: 10.6 s, 774 m |
| the path turned back | inside 463 m | its best of 60 ways: 770 m |
| the yaw held at 100 m/s | right round in 7.7 s, the wings within 2° of level and the nose within 8, 68 m lower | 15° round in 9 s |
| ten seconds on the thrust, hands off | the height within a centimetre, 0.6 m astray, the nose over 88° up | a kilometre of height |
| a flat spin | in, two turns at 88° of attack, and out: the turn stopped 0.7 s after the stick is let go and the throttle opened, flying again after 8.0 s, 142 m lower | never past the stall |

| | |
|---|---|
| the way back, from 80 upsets (any attitude, tumbling, to 160 m/s any way, light and heavy; and light, fast and going steeply up) | all of them, and hands off for a minute more all still flying. With the drive lit it cost 741 m of height at most, under 322 for nine in ten, none for half, in 18 s at most; with the throttle shut 1,788, 1,486 and 721, in 33 |
| the way back from 12, 19, 32 and 55 km, the throttle open, part open and shut, 96 upsets | all of them, likewise; 49, 65, 86 and 117 s at most |
| the wing's load: any keys held, 220 to 320 m/s; held back or forward, Mach 1.6 to 3.5; 200 flights of keys at random, 200 to 400 m/s | 9.4 g at most; 9.2; 9.4 |
| two keys held, 768 flights, a quarter of the throttle and up, any mass, 1 to 15 km | the third axis past 12 °/s in 11 of them, 19 at most |
| let go after 1 to 6 s, 1,152 flights of the same | the nose more than 25° on in 26; at full throttle 25 at most. At a quarter, heavy and flying backward, the air has it, by 76° at the worst |
| 240 ways into the stand by hand, turned aside and banked | 135 stand, none on and off as it settles, and a minute on none moves at 0.03 m/s; the rest fly on |
| left standing | ten minutes and 16 t of propellant, the height within a centimetre |
| left climbing straight up at 110 m/s, the throttle on the mark | standing after 17 s and 916 m |
| Space in the middle of a somersault | the crew has the craft 6 s later and reaches a 500 by 500 km orbit |
| R in the middle of 16 figures, 3.5 to 9 km up | landed on 17C, all 16 |
| what the bells say against what the craft does, a minute of stick in orbit | the moment to 90 N m in 3.9 million, the push to 1 mm/s²; neither bell over 20.0° off its axis nor faster than 80.0 °/s |
| the display (`test/test_show.cpp`, 6; `web/test/show.test.mjs`, 5) | nine figures in 248 s, never more than 2.8 km from the middle of the field nor, the take-off past, under 360 m; 8.0 g on the wing at most; then down on 17C at 0.7 m/s. Each held to its name: 101° of attack in the cobra, 358° over the tail, the wings within 9° of level right round, the tail slide from a stand at 172° of attack |
| the display begun in the air, light to heavy and any way; through six winds; taken over | 9 of 9, within 3.5 km; 6 of 6, within 4.5; 8 of 8 called from 6 and 13 km away, no figure begun over 2.5 km from the middle; at 30 moments, the stick answering at once and the craft brought back from every one |
| the coach (`web/test/coach.test.mjs`, 3) | ten things flown on the page's core and each named, once, at 50 frames a second and at 10 |

What it does not do is bring the path round sooner. The craft has to stop on its thrust and start again: 12.4 s to be going
back at 50 m/s, against 9.9 for the normal law's best of 728 ways, which never slowed down.

It is a sketch's idea of the thing: no real craft's aerodynamics are in it, and it is kinder than a real one. Its vortices
burst at once and the same on both sides; a real wing's lag the nose, and a real nose at 50° pulls to one side by itself
(`INVARIANTS.md`, GV1 to GV10).

### The guard

The owner's idea, from a fighter game of their childhood whose fly-by-wire would not let you fly into the ground. Here it is
on for whoever flies: throw the craft about over Dallas at 60 m, upside down, in thrust vectoring, with the throttle shut, and
it will not hit the ground. It waits until the last moment at which a recovery still clears it, then takes the craft, turns
the lift upright and pulls with all there is, and gives it back as soon as the path is safe. Hold the nose down on purpose for
ten minutes and the craft skims the ground like a skipped stone. Fly well and it is never met.

Shift-G or GUARD switches it, `?guard=off` starts the page without it, and the browser remembers. Off, the ground is real.
As the seconds run out in which you could still pull out yourself, two arcs close on each other on the ground's side of the
mark of the way you go; when they meet it has the craft, and they hold it, arrowheads running the way it is being taken.

**What it is** (`core/guard.cpp`, `core/orbit_guard.h`). A control law: nothing learned, nothing remembered but a few numbers in
the state. It knows one recovery and asks one question each step: if the pilot's step is taken, and the recovery is flown
from where that leads, does every part of the craft stay clear of the ground? If so, the step stands. If not, the recovery's
step is flown instead, and that is a step along a path already found clear. So a safe state is always followed by a safe one,
whatever the hands do, and the guard never has to guess what they will do next. The header gives the argument in full, and
what it rests on. Three things follow. It can wait until the last moment, because the last moment is what it works out. It
does not care how the craft is flown: the stick, the lever, thrust vectoring switched on and off in the middle of a figure are
all just the state they lead to. And it cannot promise to save a flight it was switched on in too late: then it flies the best
it has, and says that it may not be enough.

**The recovery.** With speed, the wing's: the lift rolled upright by the way round that has less to do, counting the roll the
craft already has, no faster than the craft can hold itself in, and up to 9 g, the drive's swivel helping. Slow, sideways or
tail first there are three to choose from, and it takes the best: the nose into the wind and then the pull, from two speeds,
or the thrust pointed straight up by the least turn there is. It turns the craft on the drive's gimballed bells, as thrust
vectoring does, whether that mode is on or not. It is looked at again ten times a second as it is flown.

**The look ahead** is a model of the craft of its own: six degrees of freedom, the force model's own expressions, the bells with
their travel and their rate, one evaluation a step and long steps where little changes: some fifteen of them to a look with the
craft thrown about. Against the core flying the same recovery, over 3,600 states thrown any way and tumbling, none came lower
than the look said by more than the clearance it keeps for its own errors: 3 m and 3 % of the height a recovery takes, 8 % for
a slow one, more in a wind. The furthest any fell short was 9.4 m.

**Landings are not crashes.** With the wheels down it lets the craft down onto any ground, and takes only a touch the gear would
not bear (over 6.5 m/s of sink; the gear breaks at 8), a wing or the tail about to scrape, or a dive: a dive on its wheels is
still a dive. A landing never flared, or 25° banked, it sets down itself. On its wheels the craft is the pilot's, but that it
cannot be stood on its nose, sat on its tail or skidded over a wing.

**What stands.** The Earth here is smooth, but not bare: from the air one sees the downtowns of Dallas, Fort Worth and Las Colinas, 136 towers to 231 m,
and round the field sheds, houses and trees to 13 m. The towers are solid (`core/skyline.cpp`): a craft flown into one is a wreck. With the guard on it cannot be. The
recovery climbs over what stands in its way, as steeply as that takes, and the look ahead follows its path past every wall and roof
near it, with the craft's own outline; so fly at a tower as hard as you like, and half a second before the wall the craft is hauled up over the roof. Fly
between them, down a street forty metres wide, and nobody minds: that is a stunt, not a crash. With the wheels up the craft is kept over the tops of the
trees and the houses as well, but on the field's own ground; those are not solid, and without the guard one flies through them.
For a host whose Earth has hills there is a door (`oc_ground_by`): it gives the ground's height at a place, and the wheels, the wreck and the
guard go by it. This page has none to give. Tried with a made-up range of 1,800 m peaks, the craft came through it as it does between towers.

**A crew called in trouble.** Space in a dive used to be a wreck as often as not, for a crew holds the attitude it is handed. With
the guard on, the crew waits while the craft is brought level, and is watched as the pilot was until the ground is out of its
reach. A crew that begins its own flight is left alone, to the bit.

Measured by the tests (`test/test_guard.cpp`, 24; `web/test/guard.test.mjs`, 7), the hands thrown from a seed: keys held for
seconds, a stick anywhere, the throttle shut, wide open, the stick held forward:

| | |
|---|---|
| the normal law, from 60, 200 and 1,500 m, some with the gear lever thrown too: 1,270 flights, 22 hours | none crashed, nothing touched; 0.94 m at the least, 2.99 with the wheels left up; taken 4 times a minute, flown 14 % of the time, 9.7 g at most |
| thrust vectoring kept on, or switched on and off in the middle of it, from 60 and 200 m: 1,000 flights, 17 hours | none crashed, nothing touched; 0.44 m at the least with the gear lever thrown, 2.51 without; taken 8 times a minute, flown 25 % of the time |
| all of it mixed, winds among it, from other seeds, flown once and apart from the tests: 1,548 flights, 48 of them ten minutes long | none crashed, nothing touched |
| crews called and taken back at random while the craft is thrown about: 1,294 calls in 300 flights | none crashed; without the guard, 69 of 100 flights did |
| 2,100 upsets, any attitude, tumbling, 40 to 900 m up | 1,647 saved; of the rest, 452 that nothing else tried saves either, 1 that another way would have |
| the promise itself, over 255,633 steps of the pilot's in both laws | a recovery from there always kept 2.77 m or more |
| the stick held forward for ten minutes, the throttle open, at 0.4, shut | 169, 92 and 113 skips; 5.0, 4.4 and 3.8 m clear at the least, 105 m up at the most |
| until the tank is dry: 40 flights of ten minutes | none crashed; 24 ran dry, and 17 of those stand on their wheels at the end; the hardest touch 6.5 m/s |
| winds of strength 1, 2 and 3, gusts and all | nothing touched; 5.5, 5.6 and 8.7 m at the least; 10.1, 10.6 and 10.7 g |
| landings that crash without it: 5 and 7° never flared, the nose pushed down at the last, 25° of bank | down at 1.7 to 2.8 m/s |
| rolling out with everything thrown about, 80 times | 55 go over without it, none with it |
| a good pilot, light and heavy, 33 flights: level at 30, 12 and 8 m and 200 m/s, dives at 20 and 45° pulled out 60 m up, banked 75° at 40 m, approaches flared, touches at 5.5 and 6 m/s, take-offs pulled hard | never met it, and flew to the bit as without it |
| flown at a tower, under its roof, at 60 to 460 m/s: 30 flights without the guard, 60 with it | 24 crashed; none, 3.80 m from a wall at the least, taken 0.6 s before it on the mean |
| a child at the keys among the towers, 24 without, 48 with | 23 crashed; none, 5.78 m from a wall at the least |
| slowly among them, in thrust vectoring, 30 | none crashed, 6.25 m |
| down the streets of Dallas between the towers, by a hand that can, 24 | never met it, 6.46 m from a wall at the least |
| through the made-up mountains, 16 without, 24 with | 15 crashed; none, 2.79 m over them at the least |
| given back | the turn changes by 69 °/s² at the most, the load by 1.0 g in the next tenth of a second |

**What it costs.** Nothing it can help far from the ground: it works out how long hands could take to use up the height that is
left, and looks again then. Level at 200 m it looks 1.7 times a second. Near the ground in thrust vectoring, where a hair can
decide which way round a recovery goes, it looks at every step: some 56 µs a step on this machine, 3 ms of work in a second of
flight, where the step alone takes 4 µs.

**What it does not do.** Gusts it cannot know, only leave room for. With no thrust left it glides the craft down to the softest
arrival there is, and says that it cannot save everything. What stands in the way it goes over, never round, so at a tower it takes
the craft a little sooner than a turn away would need (`INVARIANTS.md`, GK1 to GK11).

**Near the Ring** (`core/ring_guard.cpp`; the same switch, the same signs). Within 8 km of its centre, and from as far out as the craft
comes in from in forty seconds, it is the Ring it keeps the craft off, open or roofed: the floor, the rim walls and their terraces, the
yokes, the spokes that come round every 23.6 s, the hub, its radiators and its mast. The argument is the one above: a step of the
hands stands only if a way out remains from where it leads. What differs is the look: there is no model. The core flies the recovery
itself, on a copy of its state, with its own contacts to say whether it struck, so the path that was looked at is the path that is
flown, step for step. It knows eight ways and asks for the first that serves: to coast; over the floor, to stop and stand on the drive,
the craft level, or first with the drive's axis turned straight up from however it lies; on its wing, to stay there; on its wheels, to
brake; among the stars, to stop at a place nothing sweeps through, or to push out of the way; and to land while the tank still
allows it. Over the floor it leaves the craft hovering in the deck's hold, and the page sets the lever to its middle and says so; from the
wing it leaves it on the wing. A docking the latches take and a touchdown the legs bear are not crashes, and are let happen. A crew
that can fly from where a person calls it has the craft at once, to the bit: the core flies it ahead on a copy, for twenty seconds, or
the autoland all the way to the pad, and looks whether it strikes anything. One that cannot waits until the craft is brought to order,
and begins from there; and one that cannot even then gives the craft back.

Measured by the tests (`test/test_ring_guard.cpp`, 19), the hands thrown from a seed: keys held for moments, the lever and the gear
lever thrown, the holds and thrust vectoring switched, in the open band with a wind on some days:

| | without it | with it |
|---|---|---|
| aimed at a part of the Ring and pushed for a minute and a half, again and again: 40 pilots at the floor, the walls and the yokes, 40 at the spokes, the hub and its fittings | 79 wrecked | none |
| hands thrown about for 45 to 60 s: 390 flights in the band, off the deck, about the hub, inside the wheel, from afar at up to 1.5 km/s, and under the roof | 208 wrecked | none |
| the same, 2,200 more, flown once and apart from the tests, on the guard as it was before its reviewer's five ways past it were mended, in the fifty metres of air the Ring had then | | none |
| a child at the keys, two minutes each from the page's start points at the Ring, by a program that knows nothing of the guard: 300 flights; and 260 more in which it calls crews, too, and drops them | 125 of 150 | none |
| every crew a person can call at every start point there, just off the port, and an autoland given back on its way in: 33 calls | | each has the craft at once, and flies to the bit as without it |
| a good pilot: docking at 0.1 m/s, landing on a pad, a lap on the wings 23 m up, weaving, along the floor in the hold, nine times through the wheel between the spokes at 60 to 900 m/s | | never met it |
| the nose pushed down on the wings at 95 m/s, 20 m up | the lake | taken at the last, 5.4 m up at the lowest, given back after 3.5 s on the wing |
| the drive shut in a hover 25 m up | the floor | caught 3.6 m up, and left hovering |
| left hovering until dry: 30, 220 and 450 m up | | down on its wheels with 228 and 321 kg left; and from over the walls' tops out past the Ring |

It costs more than over the ground: a look flies up to twelve seconds ahead at some 5 µs a step, and near the floor every step of the
hands is looked at. By that child's flights, native, four at once on this machine: 0.4 ms a step on the mean, over 8 ms ten
times in a minute of flight, over 16 ms once in three or four minutes, 0.06 s at the most, and at a crew's call up to 0.12. In WebAssembly it is a third more.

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

The Ring's people, anything furnished. Terrain: the globe is smooth and the field flat; its mountains are light and
shade. Weather that is felt: the clouds are only seen, and do not move; no rain, no shear of a front, and the wind does
not change the air's density or temperature. The
Ring's orbit decaying, the Earth's oblateness. Propellant for the small thrusters. VR, failures.

## What is coming

On the owner's list, none of it built yet:

## Handoff to Unreal

`handoff/README.md` starts a kit for building this sketch in Unreal Engine 5.8 from cold on another machine: what it settles against the canon, the port part by part, the first slice, the licence (settled: MIT), the open Ring's air and the autoland into it, specified (`handoff/RING_AIR_SPEC.md`), and the zip to carry.

### The Unreal plugin

`unreal/` is the beginning of that game: a plugin that compiles this core inside Unreal and draws what it says, and a
project to fly it in. **It has not been compiled with Unreal**, which is not on the machine it was written on. The part
with no engine in it (`Bridge/`) is plain C++17, compiled and tested here with the core: whole steps under any frame
rate, the picture between two steps, a tape that flies again to the bit, the way from the core's metres and axes to
Unreal's centimetres and its own, the Ring's turning frame, time warp, a thread for the core. The thin part that calls
the engine (a subsystem, the craft, the Ring, the Earth, keys by Enhanced Input, a HUD, numbers for Niagara and
MetaSounds) is compiled here against stand-ins of our own and played in them, from the runway to the Ring.

`handoff/FIRST_DAY.md` has the steps on Windows, from the zip to the craft climbing out of DFW, with what to expect at
each and what to do when one fails. `unreal/README.md` says how it is made, what each check shows and cannot show, and
what was measured. `INVARIANTS.md` has its promises (U1 to U10) and its gaps (UG1 to UG9).

Its tests are `ctest -R unreal`; `-DORBIT_UNREAL=OFF` leaves them out. `node
flight/orbit/unreal/tools/export-shapes.mjs` writes this page's craft and Ring as glTF files for it.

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

To play a change before handing it over, on a machine that draws a frame a second: `tools/play.mjs` opens the built page and
holds its clock, so that a key held for a second is a second of flight (`web/test/play-tool.test.mjs`). It answers on a port,
or hands the keys, the mouse, a thumb and the pictures to a script; its head says how.

The core is deterministic: the same inputs give the same state, and the tests check it by a hash of the
state. Native and WebAssembly runs agree to the digits printed above, not bit for bit.

The guide, a PDF for whoever comes to the sketch cold (`guide/`): `node flight/orbit/guide/build-guide.mjs`
opens the built page in Chrome, Chromium or Edge over the DevTools protocol, takes its screenshots there
and prints `guide/guide.html` to `guide/out/Runway-to-Ring-guide.pdf`; a quarter to half an hour in
software GL. `--list` names the screenshots, `--only` retakes some, `--skip-shots` only prints. `guide/out/`
is not committed. `node --test flight/orbit/guide/build-guide.test.mjs` holds the guide's figures and the
tool's screenshots to each other.
