# Lane sonic-boom: the working notes

**Read this first after any break, then `git log --oneline origin/orbit-sketch..HEAD` and `git status`.** It is
the lane's own memory: the brief, what binds, the physics worked out, the decisions taken, what stands and what
is next. It is brought up to date with each commit. It is not part of the product: the integrating session may
drop it at the last merge.

## 1. State of play

See section 9 (the log and the exact next step). It is the section that changes with every commit.

## 2. The brief, as given (it stays in force)

One lane of a parallel push on Runway to Ring, a browser spaceplane: it takes off from runway 17C at DFW, climbs
to orbit, docks at a 5 km ring station spun for gravity, lands upright on the Ring's flight deck, and flies home.
The owner asked for many sessions at the highest effort at once, "as far and fast and hard as you can", and has
authorised commits and pushes to this repository's branches. An integrating session,
`session_01E4nrb6dFnatXPkspSD5nCm`, merges the lanes. Decide, don't ask. Aim for work that raises the hair on the
owner's neck, not for a minimum. The owner's message of 2026-12-23: resume at the highest quality, and keep these
notes durable and up to date.

**The lane: sonic-boom, branch `lane/sonic-boom`.** The owner's words: "I want a visceral sonic boom, at least the
first mach 1 barrier it must have the sound, the shake, the sound waves, the visceral effects of a sonic boom that
surrounds all of that, and physically accurate too! the speed of sound and mach 1 depends on altitude,
temperature, etc." The lane owns the whole event, from the physics to the goosebumps: breaking the sound barrier
must be one of the moments people remember, and somebody who knows the subject must find nothing to laugh at.

1. **The physics, in the core**: a part of its own, `core/boom.cpp` with `orbit_boom.h` (the slot is wired by the
   contracts commit). It only observes: it pushes on nothing, so no flight changes by a bit. From the true airspeed
   through the wind and the temperature where the craft is (340 m/s at 15 C, 295 m/s at 11 km; Mach 1 itself
   moves): Mach, the Mach cone's angle, each crossing up and down with where and when; the transonic buffet, from
   the first shocks on the wings at about Mach 0.85 to the smoothness beyond 1.1, scaled by dynamic pressure, so
   violent low down and gentle high up; the near field's pressure jump at the bow and tail shocks. And the boom
   itself: rays traced from the craft's path down through the layered atmosphere and its wind (they bend), the
   cut-off Mach number below which nothing reaches the ground, the carpet's edge, the time the shocks take to a
   listener anywhere, the N-wave's overpressure and length by a published method (Carlson, NASA TP-1122, 1978, a US
   government work; checked against its worked examples or other published cases), the focus where a craft speeds
   up or turns.
2. **The sound, by code** (`web/src/boom-sound.js`, on sound.js's bus): the buffet's rumble growing in the hull; the
   double crack of bow and tail shocks as they pass the listener, with the N-wave's true shape, the sub-bass felt
   more than heard, the crackle, the rolling echo off the ground and the clouds; then what comes after: from
   inside, the strange quiet as the sound of the engines is left behind; and what each listener should hear where
   they are: the cockpit, the chase camera, a person on the ground, who hears nothing at all until the cone sweeps
   over them, seconds after the craft has gone by.
3. **The shake**: camera and instruments driven by the buffet and by the pressure jump, in the hull's own modes,
   hard at the moment itself; less for people who ask their system for reduced motion.
4. **What is seen**: the shock waves themselves, as the eye sees them in schlieren pictures and against the light: the
   bow and tail shocks as thin bent sheets on the true cone, sweeping back as the craft accelerates, refracting what
   is behind them (a screen-space distortion; the README says how many times stronger than life it is drawn); the
   vapour cone that flashes round the wings where the air is moist enough to condense in the expansion (a humidity
   profile of one's choosing for the air over Texas: dense and white low down, a ghost at 10 km); the ring of
   pressure racing over the ground, the sea or the cloud tops below when it is low, kicking up dust and spray; the
   light, the bloom.
5. **A view from the ground** (another place for the V key, or one of its own): a spectator by the runway or under the
   path, the craft crossing the sky in silence, and then the double boom, at the right moment. On the way home the
   craft passes back down through Mach 1 near the field: people at the runway hear it a minute or two before it
   lands.
6. **The first time in a flight** that the craft goes through Mach 1 gets everything: the words on the screen (Mach,
   height, temperature, the speed of sound there), the whole of the effect at normal time speed even if time was
   running fast. Later crossings are true but briefer. The crew's climb goes through at about 110 s and 10 km; a
   pilot who does it at 300 m over Dallas should be rewarded with something savage.

**Tests**: the published numbers of the method; the cut-off and the bending against a closed form in a two-layer
atmosphere; the arrival at a listener against a fine integration; the buffet nil where it should be; nothing in the
flight's hash; the sound rendered offline and measured (no clipping, the N-wave's spacing as computed); the shake
bounded.

**Neighbours**: craft-fx draws the craft, the plume and the condensation of hard turns, and owns `pipeline.js`; this
lane owns the vapour cone and everything of Mach 1, and the camera's shake. The sound lane owns `sound.js`: keep to
our own module and take a bus from it.

**Who owns what**: sonic-boom: `core/boom.*`, `web/src/boom*.js` | ring-air: `core/ring_air.*`, `core/dock.cpp`,
deckBand() and the gear's contact in `core/deck.cpp`, the air in orbit_core.cpp's localOf and deriv | autoland:
`core/autoland.*`, the rest of `core/deck.cpp`, `core/deck_plan.*`, `core/socp.*`, `core/fd.cpp` | thrust-vectoring:
`core/tv.*`, liftDrag, airMoment and pilot() in orbit_core.cpp, `web/src/tv-*.js` | walk: `core/walk.cpp`,
`web/src/walk-*.js`, `terminal.js` | pads-scenes: `core/scene.*`, `web/src/input.js`, `pads*.js`, `scenes*.js`,
`hud.js`, `web/index.html` | ring-scenery: `web/src/ring*.js`, `paint.js` | craft-fx: `web/src/craft*.js`, `glow.js`,
`fx*.js`, `pipeline.js`, `quality.js` | earth: `web/src/earth*.js`, `air.js`, `land.js`, `sky*.js`, `moon-face.js`,
`web/data` | autoland-display: `web/src/autoland-*.js`, `ring-air.js`, `deck-view.js`, `deck-hud.js`, `tour*.js`,
`map*.js` | sound: `web/src/sound*.js` | unreal: `flight/orbit/unreal/`, `handoff/UNREAL_PORT.md`, `FIRST_SLICE.md` |
the integrating session: `main.js`, `core.js`, `features.js`, `CMakeLists.txt`, `internal.h`, `orbit_core.h`. Where
another's file must be touched, keep it small and list it in the report.

**Rules that bind**
- The contracts commit ("contracts: ...") lands on `origin/orbit-sketch` and wires empty slots for every lane:
  headers, state, hooks, readouts, exports, tests, page modules in features.js, keys. Fetch and bring it in before the
  first change to a shared file. Its headers are the contract; if one must change, change it and say so.
- Deterministic: whole 0.02 s steps, no clock, no unseeded random number, all state in `oc::State`; stopped and
  resumed matches straight. `build/orbit_run 10 760` must still end with hash `7b2cae00`. What the page draws and
  plays comes from the readouts and seeds.
- A test with each change, each shown able to fail (break the code, see it fail, put it back). A test states physics
  or a promise. Say what is measured and what is chosen; never state a number not run.
- Implement, do not port. No third-party source, image, model, recorded sound or font: everything by code. A new
  outside source gets a row in `docs/provenance.md` 1h: what, its licence, what was taken. `flight/orbit` is MIT:
  nothing GPL, LGPL or CC BY-SA. No new runtime dependency. The page stays one HTML file that opens from file:// and
  fetches nothing.
- Failure is visible: a part that cannot start says so in the status line.
- Never claim a real vehicle's fidelity: the atmosphere and acoustics are real methods, the craft is a sketch's.
- In files the owner is "the owner" or "they"; no personal names, addresses or AI model names (the commit trailer is
  fine; cited authors are fine). Comments say why, in plain English, in the voice of the code around them.
- Other repositories are not part of this: do not read or copy from them.
- Speed: nothing at the low tier may get slower outside the seconds of the event itself; measure it.
- Git: commit early, push after every commit (`git push -u origin lane/sonic-boom`), "wip:" where unfinished. Push only
  to this branch. No screenshots or renders committed. **No pull request**: the integrating session has one. Bring in
  `origin/orbit-sketch` when it moves in a way that touches us, and before handing over.
- The house rules of the root `CLAUDE.md` bind as well.

**Handing over.** A solid first version within about two hours, then keep going. The gate, on the head merged with
`origin/orbit-sketch`: ctest native and WebAssembly all green; every page test green run one file at a time
(`cd flight/orbit/web; for f in test/*.test.mjs; do node --test --test-timeout=900000 "$f"; done`); a README section
(what it does, its numbers, how measured); INVARIANTS.md rows for its promises and its gaps. Screenshots in
Chromium with the installed Playwright (`NODE_PATH=$(npm root -g)`), window 1280 x 720 or less, up to a minute a
frame; `guide/build-guide.mjs` shows how to put the flight at a place; `window.orbitSketch` is the page's test
handle. Shoot the event frame by frame through its second and a half, from the chase view, the cockpit and the
ground, at 10 km and low over Dallas; open every shot; judge as a film editor would; fix; again, many times. The
sound cannot be listened to: render it offline and study waveform, spectrogram and loudness. Before calling it done,
a fresh subagent attacks the physics and another looks at the frames cold.

Report with the claude-code-remote send_message tool to `session_01E4nrb6dFnatXPkspSD5nCm`, under 300 words: branch
and head commit, what works with measured numbers, what does not, files touched outside our ownership, what is next.
At the first handover, at each later milestone worth merging, and at once if blocked.

## 3. The machine

- `bash flight/orbit/tools/setup.sh` sets it up (done once here). Later: `source ~/toolchains/emsdk/emsdk_env.sh`.
- Native: `cmake --build flight/orbit/build`, `ctest --test-dir flight/orbit/build --output-on-failure -j4`.
- WebAssembly: `cmake --build flight/orbit/build-wasm`, and its ctest.
- Page: `node flight/orbit/web/tools/build.mjs --core flight/orbit/build-wasm/orbit_core.js --core-js flight/orbit/build-wasm/orbit_core_plain.js`
  gives `build-web/index.html`.
- Software GL flags for Chromium: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader
  --ignore-gpu-blocklist`, page query `?res=fixed`.
- NASA TP-1122: https://ntrs.nasa.gov/api/citations/19780012135/downloads/19780012135.pdf (fetch to an empty scratch
  folder; it is a US government work; nothing of it is committed but numbers and formulae).

## 4. The physics, worked out

Frames: E, N on the ground, z up. a(z) sound, w(z) the mean wind, m = RE / (RE + z) the Earth's curve (heights over a
sphere; distances measured on the ground).

- **Rays.** Slowness s (horizontal, conserved, as seen on the ground; locally s m), u = 1 - s m . w, vertical slowness
  q = sqrt(u^2 / a^2 - |s m|^2). Slope sigma = (s m + w u / a^2) / q. X = int m sigma dz, T = int u / (a^2 q) dz,
  D = dX/ds = int m^2 [1 - w w' / a^2 + sigma sigma'] / q dz. A ray lives while |s| m (a + e.w) < 1.
- **Which rays a craft sends**: those square to its Mach cone: n . (V - w) = a, i.e. p . V = 1, with p = (s m, -q).
- **An ear**: T(craft, ear) by a two-point Newton solve on s with D. Arrival ta(te) = te + T; dta/dte = 1 - p . V. A
  shock wave comes where that is nought: a least ta is the N-wave, a greatest is the U-wave of a craft speeding up;
  where they meet is the focus. So an ear needs only its last sample, no history.
- **Second derivative** t'' = -d(p . V)/dte, from D ds/dt = -m_s (V_h + sigma_s V_z) and q's own derivatives, with the
  craft's acceleration in its local axes. Steady and level in still, uniform air: t'' = a beta^2 / R.
- **Strength.** Point-source spreading by Blokhintzev's invariant: R_eff^2 = (rho1 a1^3 / (rho a^3)) (cn a nz J a1 nz1)
  / (cn1^5 m1^2 m^2), J = det D. Amplitude p = P1 F(y) / (R_eff sqrt(t'')), P1 = p_a gamma M^2 sqrt(M a / 2). That is
  Whitham's p = p_a gamma M^2 F / sqrt(2 beta r) in uniform air.
- **Age.** Lambda = (gamma+1)/2 P1 int dt / (rho a cn R_eff sqrt(t'')), K = Lambda V cn1 / a1, which is Whitham's k sqrt(r).
  Bow shock by the equal-area rule: K F(y1)^2 / 2 = int_0^y1 F. Far off that is Carlson's equation (1).
- **Shape.** Ae = A + B, B = beta L cos(theta) / (2 q) x planform fraction. Carlson's fit Ae = k1 x + k2 x^2 gives
  F(y) = (k1 / sqrt(y) + 4 k2 sqrt(y)) / (2 pi). Figure 2's curve in closed form: parameter = 1.0747 sqrt(I sqrt(le) / Amax).
- **Length**: l near the craft, 2 K F far off: l + 2 adv + (2 y0 - l) y1 / y0, adv = K F(y1) - y1.
- **The exhaust** as a body behind the craft, scaled from TP-1122's sample 3: area 0.186 T / p, length 1.32 sqrt(area);
  the stronger of the two shapes counts.
- **At a caustic** the amplitude is held by the third derivative: 1/sqrt(t'') <= 1.285 T^(-1/6) |t'''|^(-1/3).

## 5. TP-1122's numbers for the tests

- Sample 1: M 1.99, h 14.48 km over ground at 0.76, l 32.7 m, KS 0.087, Kp 1.10, Kt 0.85 -> 74 Pa, 0.17 s.
- Sample 2: M 2.0, 18.6 km, theta 52 deg, KS 0.088, Me 1.182, Mc 1.153, Kd 1.32, dy 30.2 km, Kp 1.42, Kt 0.82 -> 36.1 Pa, 0.19 s.
- Sample 3: M 4.08, 36.1 km, gamma 31.6 deg, l 104.5 m, KS 0.68, Me 1.39, Kd 0.99, dx 37.2 km, Kp 1.40, Kt 0.73 -> 184 Pa, 3.90 s.
- Figure 2 (ratio: parameter): 0: .78, .1: .75, .26: .70, .4: .65, .5: .61, .61: .555 (least), .79: .60, .93: .65, 1: .675.
- Figure 7(a) cut-off Mach: 0 km 1.00, 11 to 20 km 1.153, 32 km 1.121. 7(b) Kd at 11 km: Me inf 1.075, 2 1.12, 1.5 1.175,
  1.3 1.26, 1.2 1.40; at 20 km 1.04, 1.07, 1.10, 1.14, 1.23. 7(c) Kd,c: 0 km 2.00, 11 km 2.16, 15 km 1.84, 20 km 1.63, 30 km 1.29.
- Figure 7(d) Kp (Me inf, 2, 1.5, 1.3, 1.2): 10 km 1.035, 1.045, 1.055, 1.07, 1.10; 20 km 1.14, 1.165, 1.195, 1.255, 1.385;
  30 km 1.24, 1.275, 1.31, 1.38, 1.50; 40 km 1.35, 1.38, 1.42, 1.475, 1.56.
- Figure 7(e) Kt (M 1.2, 1.5, inf): 10 km .955, .89, .865; 20 km .845, .81, .80; 30 km .765, .76, .755; 40 km .725, .72, .715.

## 6. Decisions

- The observer runs in `oc_step`'s loop, after `stepOnce(g)`, not inside it: the copies the core flies (placeRing's) are
  never watched, and a crashed or docked craft's booms still arrive. All it keeps is in `BoomState`; own hash
  `oc_boom_hash`; `oc_hash` untouched.
- Ear 0 stands beside the runway from the reset on; 1 and 2 are the page's to place (`oc_boom_ear`).
- Near by (the chase camera, the sheets, the ring on the ground) the page works from its own history of the craft in
  uniform air: the wave front is the envelope of the sound sent at each past moment, so the disc of Mach 1, its growth and
  its folding back into the cone come out by themselves.
- The spectator: beside the runway on the ground and on the way home; under the path in the climb (where the ray of a
  few seconds hence lands); ahead of a low pass.
- Sounds of a passing craft for a person on the ground are worked out from the craft at the moment the sound left it.
- Time is brought to 1x for the first crossing. Reduced motion lowers the shake. All noise is seeded.

## 7. Files

| file | what |
|---|---|
| `core/orbit_boom.h`, `core/boom_state.h`, `core/exports/boom.txt` | the contract (its first ten readouts are the contracts commit's), the state, the exports |
| `core/boom_ray.h`, `core/boom_ray.cpp` | rays, ray tubes, the shape (tables AREA and PLAN, from `craft-shape.js`), the shocks |
| `core/boom.cpp` | the observer: Mach 1, the buffet, the ears, the footprint |
| `test/test_boom.cpp` | 22 tests, each shown able to fail |
| `web/src/boom-hud.js` | the readouts' names, the ears' block |
| `web/src/boom-math.js` | the way flown, the fronts, the vapour, the craft as the cloud sees it (`sections`, `finPlates`), the shake, the words; no three.js, no browser |
| `web/src/boom-draw.js` | the fronts (refraction of a copy of the frame), the ripple, the vapour, the dust, the ground line |
| `web/src/boom-view.js` | the event: time held, the flank camera that lets go, the spectator, the shake, the words |
| `web/src/boom-tone.js`, `web/src/boom-sound.js` | the waves as numbers; the players |
| `web/test/boom.test.mjs`, `boom-sound.test.mjs`, `boom-page.test.mjs` | the sums; the sound rendered and measured (`BOOM_WAV=<folder>` keeps the wavs); the first crossing and the ground view in the real page |
| `web/tools/boom-shoot.mjs`, `boom-pilot.mjs` | the event shot frame by frame (`--only climb,low,cockpit,cabin,ground,runway,home`); a pilot for the low pass |

**A craft redrawn** (`craft-shape.js`) moves `AREA` and `PLAN` in `boom_ray.cpp`: `boom.test.mjs` fails and prints the first
station that is off; make the tables again as that test reckons them, then measure again what the README says.

**Touched outside our ownership (list them in the report)**: `core/wind.cpp` and `internal.h` (`windMean`, `boomHash`);
`test/test_invariants.cpp` (the digest folds `boomHash`); `web/src/main.js` and `features.js` (three hooks: `slow(ctx)`,
`pose(ctx, base, ...)`, `over(ctx)`; the shown time rate); `web/src/sound.js` (`this.limiter`, and its own boom only where
`ctx.boom` is not); the README's keys table and sound section.

## 8. What the flights do (measured, native, no wind unless said)

- The crew's climb goes up through Mach 1 at 98.9 s, 7,455 m, 239.8 K, 310.4 m/s, 27.0 kPa, nose 51 degrees up (not the
  110 s and 10 km of the brief). Buffet at its worst there 0.095 g rms at 92 s.
- It climbs so steeply that nothing comes down to the ground before 199.5 s (Mach 2.1, 41.8 km up). The first ray lands
  100 km on at 553 s; the nearest at 85 km, where the two families meet, 1.7 times as strong. As Apollo's (TP-1122's sample 3).
- The flight home goes down through Mach 1 at 6,902.8 s, 23.2 km up and 78 km from the field. In still air the last ray grazes
  the ground 24.6 km short of the field (left at Mach 1.05, 11 Pa): **the runway hears no boom**, which is not what the brief
  supposed. On five of six windy days (seeds 3, 5, 33 at strength 1, 7 at 2, 11 at 3; not 21 at 2) a faint one does: 0.2 to 5.1 Pa,
  0.30 s, from the north-west, 411 to 509 s before the touchdown. So the spectator of the way home stands under the path,
  where 36 to 39 Pa and 0.4 s come down (at Mach 1.5 to 2.5, 30 km up).

## 9. Log and next step

- 2026-12-23, 21:31: the core built. 21:50: the page draws the event. 22:05: the sound, rendered and measured.
- 22:19: README, INVARIANTS (O24, O25, G29 to G32; ring-air has O20 to O23 and G24 to G28 on its own branch), provenance.
  Each core test shown able to fail. ctest 271 of 271 native, 271 of 271 WebAssembly.
- 22:30: `origin/orbit-sketch` merged (a2eb90a: the new craft, the Earth from real heights, the open Ring). It had already merged
  this lane's bdd44b9. The core's area tables and the cloud's cut-outs made again for the new craft.
- **WebAssembly's targets** are `orbit_core_js` and `orbit_core_plainjs` (not the files' names): a page built on a stale module
  says "failed" in its status line.
- 22:55: first report sent to the integrating session, for fb22c81.
- **The cold review of the frames** (all taken up in the redrawing that follows): the fronts' rims read as gunsights and porcelain
  hoops, for a real front is seen only where the eye looks along it; the cloud was inside out (real ones build softly over the wing and
  end flat and sharp at the shock); the title sat on the action; the long lens cancelled the pass; the hanging camera ended dead
  astern; dust stood on the horizon like trees; the small print was a data readout. So now: four shocks (nose, canopy, wing, tail) as
  lines a pixel or two wide, only where edge on; drops that grow by diffusion (`condense`, `grown`, `mistTable`), cut by the craft's own
  depth (`fx-volume.js`); a chase plane's camera that falls behind at 140 m/s so that the craft crosses the picture; the count 0.994 and
  then the words in the lower corner, one line at a time, the instruments hushed; a spectator 1.6 heights to the side with a wide
  fixed lens and the horizon in it; grit and a skin of dust at their feet (`Struck`).
- **The review of the physics** (fresh, hostile; its programs in scratch `attack/`). Found right: the rays, the hours, the events, the
  strength in moving air, the shape. To fix, each with a test (tick when done):
  1. [x] The hold at a focus uses `h.spread` for the distance: the climb's one focus is 42 % weak (57 for 98 Pa). Take the third
     derivative by differencing t'' for the same place a moment later; test it in the standard air.
  2. [x] Folds of a steady flight (`steady` near 0) are not held at all: near the cut-off and in a steady climb the pressure runs away
     (966 Pa at 1e-6 Mach over), and GROUND_FOCUS reads 1e-5. The same third derivative as the only cap, but near by (by distance).
  3. [x] Going in or out of the open Ring's air counts as crossing Mach 1: `b.valid = 0` where `L.inRing` changes, or not `watched`.
  4. [x] In wind the carpet's edge runs to thousands of km (the ray that hovers): call a ray lost that lies flatter than 2 degrees over the ground.
  5. [x] The cut-off in a cross wind leaves the cross part out: hypot(1/(m lim) - along, across)/a; REACHES from the best ray, not the lowest.
  6. [x] The exhaust takes over while smaller than the craft: take the stronger bow shock at the age heard, and only the plume's area beyond the mouths.
  7. [x] The suite is blind to most of the strength's terms (12 of 13 changes pass): add the same wave in air moving as a whole, t'' against
     differences in the standard air, an angle of attack, the drive on, GROUND_* against a listener put there.
  8. [x] The age is 2.55 % low: the slice's tube is grown by half its height but the air asked at the cosine midpoint: split there.
  9. [x] README and the climb's test: "85 km, where the families meet" is wrong: they meet 126.6 km from the runway.
  10. [x] In a steep dive the carpet reads 0: take the largest offset, not the last.
  11. [x] One step's acceleration goes into t'': average it over about a second.
  12. [ ] README: Apollo through the tubes is 198.2 Pa (+7.7 %), not said; boom-tone.js's "3 ms" and "20 microseconds" are two different measures.
  And `shockOf` (boom-math.js) scales the lead by the time since Mach 1 (done), and the rings go at the mean speed of sound of their way (`lapse`).
  Found on the way: a ray within half a degree of grazing had its tube too narrow (the 1/q^3 spike at the ground); taken out of the quadrature in closed
  form (`Path.over`, `carry`). Scratch `work/mutate2.py` breaks the core 25 ways; all are caught.
- **Next**: the list above; the dust at the feet made visible; the tests of the redrawn page; every suite again; the second report.
