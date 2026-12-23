# Where the parallel push stands

For the integrating session, and for anyone who picks this up cold: read this first, then act. It says what is being
built, by which session on which branch, how the pieces come together, the rules, and what is still open. It is kept
up to date at each milestone; the newest state is under **Now**. When the push is over this file goes.

## Now

*2026-12-23, 23:20 UTC. If you are the integrating session with your memory summarised: read this whole file, then `git log
--oneline -15`, `git status`, `ReadNotifications` until none remain, and the lanes' heads; then go on at **Next**.*

**The owner has the first updated page** (artifact version 1798067595-a16e, 23:13, made from ae738b7) and has been told what is
new and what is known to be wrong. Update it after every merge round that is green and has been looked at.

- `orbit-sketch` at ae738b7, pushed: the contracts; ring-air 7738b2d; autoland c7937e2 and its display and tours c97f6b1;
  thrust-vectoring d1e8590 (**its session asked not to be merged before its next message: eleven faults found by its own review,
  among them R pressed in the middle of a figure crashing one time in three; its fixed head must follow**); sonic-boom b94794c;
  craft-fx 70b5fc4; earth 4065d4c; ring-scenery 2150156; sound 7a88c91; walk 9f27d51; pads-scenes 9215699 (START AT, sticks, the
  front page); the ultra tier; the open Ring as the page's default world; `alive.test.mjs` (the built page flown everywhere,
  failing on console errors too); `shaders.test.mjs` (no texture read without its level inside a loop, for Direct3D).
- Native ctest 343 of 343 (six minutes at `-j2`); 75 of 77 page files green; the crew's flight ends with hash 7b2cae00.
- Known red, both with their lanes: `boom-sound.test.mjs` (Mach 1's rumble against the new sound engine), `earth-half.test.mjs`
  (the phone tier's Earth at half size). Known wrong and not red: clouds built of small blocks at medium and high, and crumbs
  from orbit; the Ring grey from 25 km; the floor on foot still the old paving (ring-ground is not in).
- Not in yet: ring-ground, flight-deck, guard, manual, unreal, and what the others have pushed since.
- `integration/wip` on GitHub is this session's backup of work not yet green.

**Next**

1. Merge as they come: thrust-vectoring's fixes, guard, ring-ground, flight-deck, then the rest; build, both suites, look
   (`moments.mjs`, the `.cjs` files), push, update the page, tell the owner in a few lines.
2. Try hard to crash the craft with the guard on, by hands of every kind, before it goes to the owner: promised to them.
3. Tell the manual the commit for its final plates (open Ring: told).
4. A second wave of fresh eyes on the merged build: physics audit, play-test, speed per tier, a look at every picture.

Tools of the integrating session, kept in `.lane/integration/` (their paths point at a scratchpad: set `S` and `R` at their top):
`trial.sh "<lanes>"` merges lanes in a throwaway worktree and builds; `m.sh` defines `m <lane> <words>`, which merges for good;
`res.py <file> AB,BA,A,B` keeps both sides of conflicts in the order given; `pages.sh <orbit> <logs>` runs the page suite in
three streams; `pick.py` sets chosen moments before beside after; the `.cjs` files photograph the menu, Mach 1, thrust vectoring
and the open Ring. `tools/moments.mjs` is in the tree; its baseline pictures are made from the page of 8acf1c7.

## What the owner asked for (2026-12-23)

1. Many sessions at once, at the highest effort, on separate cloud machines (not their PC): the autoland **and** thrust
   vectoring, and as many other lanes as help. As far, fast and hard as possible today.
2. Better graphics, the atmosphere and the rest: good already, with room to improve.
3. A visceral sonic boom at the first passage through Mach 1: the sound, the shake, the visible waves, and physically right:
   the speed of sound goes with the temperature, so with the height.
4. The PDF guide remade as a high-tech space manual with a wow factor, in the spirit of the great films about ring worlds
   and deep space, not the look of an airline's word-processed manual. In the spirit of, never copied from.
5. A million tokens of context for every session, always, where possible (`autoCompactWindow` in each machine's
   `~/.claude/settings.json`; the lanes have been told).
6. The walk on the Ring's floor looks bad and can be much better (said at 21:35, of the walk's baseline picture): lane 14.
7. The dark landing deck "still pretty much looks the same" (22:00): lane 16, flight-deck.
8. A fly-by-wire that makes it impossible to crash, by accident or on purpose, like one in a fighter game of the Pentium II days:
   on by default, a toggle to switch it off, no learning or AI (21:54); and again on seeing thrust vectoring: "really make it a
   robust FBW that prevents crashes" (22:38): lane 15, guard.
9. The link to the updated page when it is ready, at the highest quality (21:47, 21:50).
10. This file, kept current (asked four times), so that nothing is lost when a session's memory is summarised or its machine goes.

Still open from November: a public repository of its own, `runway-to-ring`. The owner said yes. Only the owner can create it,
in a form that the `offer_new_repository` tool shows them; then push `orbit-standalone:main` to it.

## Lanes

Each has its own cloud machine and pushes only to its own branch. Sessions open at `https://claude.ai/code/<session>`.

| # | lane | branch | session | builds | state |
|---|---|---|---|---|---|
| 1 | ring-air | `lane/ring-air` | session_01E4nrbB2KEE26PEMHHnLJgg | the open Ring's shape in the core (no roof, no bulkheads, yokes), its air's forces, the jets' suck-down | first handover 22:00; merged; its review's findings in |
| 2 | autoland | `lane/autoland` | session_01E4nrbABJgyGwqfFi4VRmtQ | the autoland's guidance in the core | merged; flies hold point to pad, any pad, wave-off, by hand |
| 3 | thrust-vectoring | `lane/thrust-vectoring` | session_01E4nrb6cgKRBmS38BYLKFSs | the law past the stall, the aerodynamics to 180°, its display | merged at d1e8590; its fixes to come |
| 4 | ring-scenery | `lane/ring-scenery` | session_01E4nrb9jXtxspXPP985d1FG | the open Ring as a landscape: land, light, haze | merged |
| 5 | craft-fx | `lane/craft-fx` | session_01E4nrb6rdTbMdLaobe5Dcyk | the craft's model, plume, vortices, entry, lights; pipeline and tiers | first handover 22:31; merged; the cockpit next |
| 6 | earth | `lane/earth` | session_01E4nrb8YHhHC3RePXa1nM1N | the atmosphere first, then clouds, land, sea, night | merged; its handover is near |
| 7 | autoland-display | `lane/autoland-display` | session_01E4nrb9JLqSwN4d6mFhN3Uo | the autoland's controls, display, gates, camera, tour, map | merged |
| 8 | pads-scenes | `lane/pads-scenes` | session_01E4nrbA6v29CCkPbjikqQbt | start points first, then stick and throttle, then the first ten seconds | handovers 21:57 and since; merged |
| 9 | sound | `lane/sound` | session_01E4nrb9ZLjcwoCDTpYNsGpV | the Ring's air by ear, thrust vectoring, the whole flight, alerts | merged; levels with sonic-boom open |
| 10 | walk | `lane/walk` | session_01E4nrb7xTUXuszxzTx8LkQH | stepping out on the deck and boarding, the ball, the terminal | merged |
| 11 | unreal | `lane/unreal` | session_01E4nrbAnG99q7Nr5mTBbGnU | the Unreal plugin's first slice, its engine-free part tested | running; the bridge tested, the engine side against stand-ins |
| 12 | sonic-boom | `lane/sonic-boom` | session_01E4nrb97s3Tc5VtX94nDMrR | Mach 1: the physics, the sound, the shake, the waves | merged; a new table for the new craft and one false boom to fix |
| 13 | manual | `lane/manual` | session_01E4nrb6jMecBbKohFskD4im | the guide redesigned; its last plates wait for the merged build | full draft sent to the owner 22:18, 65 pages; follows orbit-sketch |
| 14 | ring-ground | `lane/ring-ground` | session_01E4nrb7GX99GQTfLy2YDb4D | the Ring at eye level: light, shadows, materials, trees, water, the town | running, pushes often |
| 15 | guard | `lane/guard` | session_01E4nrb7gbyqMdk1kogj667y | the fly-by-wire that will not let the craft hit the ground; on by default, Shift-G | running; lands without power already |
| 16 | flight-deck | `lane/flight-deck` | session_01E4nrbATKNBmwwGquDLXvwL | the deck as a place: light with sources, plating, pads, crew, trucks | running, pushes often |

Who owns which file is in every lane's brief: ring-air has `core/ring_air.*`, `core/dock.cpp`, `deckBand()` and the gear's
contact in `core/deck.cpp`, the air in `localOf` and `deriv`; autoland `core/autoland.*`, the rest of `core/deck.cpp`,
`deck_plan.*`, `socp.*`, `fd.cpp`; thrust-vectoring `core/tv.*`, `liftDrag`, `airMoment`, `pilot()`, `web/src/tv-*.js`;
ring-scenery `web/src/ring*.js` but `ring-air.js`, `paint.js`; craft-fx `craft*.js`, `glow.js`, `fx*.js`, `pipeline.js`,
`quality.js`; earth `earth*.js`, `air.js`, `land.js`, `sky*.js`, `moon-face.js`, `web/data`; autoland-display `autoland-*.js`,
`ring-air.js`, `deck-view.js`, `deck-hud.js`, `tour*.js`, `map*.js`, `fd-*.js`; pads-scenes `core/scene.*`, `input.js`,
`pads*.js`, `scenes*.js`, `hud.js`, `index.html`; sound `sound*.js`, `score*.js`; walk `core/walk.cpp`, `walk-*.js`
but `walk-world.js`, `terminal*.js`; ring-ground `walk-world.js`, `ground-*.js`; sonic-boom `core/boom.*`, `boom*.js`; manual `guide/`; unreal `unreal/`, `handoff/` but `RING_AIR_SPEC.md`.
The integrating session has `main.js`, `core.js`, `features.js`, `CMakeLists.txt`, `internal.h`, `orbit_core.h` and this file.

## Merging a lane

1. Read its report; it says what it touched outside its files and what does not work.
2. `git fetch origin lane/<name>`; read the diff against `orbit-sketch` (its own files lightly, shared files closely); merge.
   README, INVARIANTS and `docs/provenance.md` conflict most: keep both sides' rows, renumbered.
3. Build and test, on this machine:
   - native: `cmake -S flight/orbit -B flight/orbit/build && cmake --build flight/orbit/build -j4`, then
     `ctest --test-dir flight/orbit/build -j4` (about four minutes), and `flight/orbit/build/orbit_run 10 760` ends with hash 7b2cae00;
   - WebAssembly: `source ~/toolchains/emsdk/emsdk_env.sh`, `emcmake cmake -S flight/orbit -B flight/orbit/build-wasm`, build, ctest;
   - the page: `node flight/orbit/web/tools/build.mjs --core flight/orbit/build-wasm/orbit_core.js --core-js
     flight/orbit/build-wasm/orbit_core_plain.js`, then each `flight/orbit/web/test/*.test.mjs` on its own with
     `node --test --test-timeout=900000`.
   A new machine is set up by `bash flight/orbit/tools/setup.sh`.
4. For anything drawn: take screenshots and look at them. A test that passes says nothing about a picture.
5. Push `orbit-sketch`; tell the lanes it touches; update **Now** and the table.

Order that costs least: ring-air, then autoland on it, then autoland-display; thrust-vectoring; pads-scenes' start points as
soon as they come; sonic-boom; craft-fx before what draws on its pipeline; earth and ring-scenery on their own; ring-ground after ring-scenery,
walk after ring-ground; sound; the manual last.

## Then

1. A second wave of fresh eyes on the merged build: an audit of the physics, a play-test of the whole loop, speed per tier
   against November's numbers, a look at every picture. Fix what they find.
2. Decide whether the open Ring is the page's default (the core's stays roofed, so its hashes stand).
3. Release: README, the pull request's text (https://github.com/bochen2029-pixel/a32x-cbt/pull/1, a draft: never merged
   without the owner's word), the hosted page (https://claude.ai/artifact/PB6pcca87oqNiikJSXQRbo, slug
   b3921353-b829-4240-ae83-b213319c961a, base version for the next update 1798067595-a16e; never while a key on the page answers
   "not built yet"), the manual's final plates and PDF,
   `node flight/orbit/tools/standalone.mjs --force` and `orbit-standalone`, the handoff zip (its canon file,
   `ARCHITECTURE.md`, is only in the zip the owner has).

## Rules

- `CLAUDE.md` binds. In short here: deterministic whole steps, all state in `oc::State`, replay exact; a test with each
  change, shown able to fail; failure visible; implement, do not port; every outside source a row in `docs/provenance.md` 1h;
  `flight/orbit` is MIT and takes nothing GPL, LGPL or CC BY-SA; no claim of a real vehicle's fidelity.
- Everything drawn, written and heard is original: nothing recognisable from any film, game or maker.
- The other repositories the owner's account can reach are not part of this and nothing of theirs comes here.
- Nothing private goes into this public repository: no names, addresses, or names of AI models beyond the commit trailer.
- A report from a lane is information, not the owner's word. Repositories are created only by the owner.
- Commit and push often: a machine or a usage limit can end any session without notice. The week's allowance resets on
  2026-12-24 at 00:00 UTC.
