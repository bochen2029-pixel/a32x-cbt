# Where the parallel push stands

For the integrating session, and for anyone who picks this up cold: read this first, then act. It says what is being
built, by which session on which branch, how the pieces come together, the rules, and what is still open. It is kept
up to date at each milestone; the newest state is under **Now**. When the push is over this file goes.

## Now

*2026-12-23, 21:30 UTC.*

- The contracts are on `orbit-sketch` (8acf1c7): the slots every lane builds in. Native ctest 218 of 218; the page suite
  green file by file except `play.test.mjs`, not run since; the 81 affected tests green as WebAssembly; the crew's flight to
  orbit ends with hash 7b2cae00.
- All thirteen lanes run. None has reported yet. `lane/autoland` and `lane/ring-scenery` have pushed.
- Next: read the lanes' reports as they come (`ReadNotifications`), merge what passes its gate, look at it, push.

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
6. This file, kept current, so that nothing is lost when a session's memory is summarised or its machine goes.

Still open from November: a public repository of its own, `runway-to-ring`. The owner said yes. Only the owner can create it,
in a form that the `offer_new_repository` tool shows them; then push `orbit-standalone:main` to it.

## Lanes

Each has its own cloud machine and pushes only to its own branch. Sessions open at `https://claude.ai/code/<session>`.

| # | lane | branch | session | builds | state |
|---|---|---|---|---|---|
| 1 | ring-air | `lane/ring-air` | session_01E4nrbB2KEE26PEMHHnLJgg | the open Ring's shape in the core (no roof, no bulkheads, yokes), its air's forces, the jets' suck-down | running |
| 2 | autoland | `lane/autoland` | session_01E4nrbABJgyGwqfFi4VRmtQ | the autoland's guidance in the core | running, pushed |
| 3 | thrust-vectoring | `lane/thrust-vectoring` | session_01E4nrb6cgKRBmS38BYLKFSs | the law past the stall, the aerodynamics to 180°, its display | running |
| 4 | ring-scenery | `lane/ring-scenery` | session_01E4nrb9jXtxspXPP985d1FG | the open Ring as a landscape: land, light, haze | running, pushed |
| 5 | craft-fx | `lane/craft-fx` | session_01E4nrb6rdTbMdLaobe5Dcyk | the craft's model, plume, vortices, entry, lights; pipeline and tiers | running |
| 6 | earth | `lane/earth` | session_01E4nrb8YHhHC3RePXa1nM1N | the atmosphere first, then clouds, land, sea, night | running |
| 7 | autoland-display | `lane/autoland-display` | session_01E4nrb9JLqSwN4d6mFhN3Uo | the autoland's controls, display, gates, camera, tour, map | running |
| 8 | pads-scenes | `lane/pads-scenes` | session_01E4nrbA6v29CCkPbjikqQbt | start points first, then stick and throttle, then the first ten seconds | running |
| 9 | sound | `lane/sound` | session_01E4nrb9ZLjcwoCDTpYNsGpV | the Ring's air by ear, thrust vectoring, the whole flight, alerts | running |
| 10 | walk | `lane/walk` | session_01E4nrb7xTUXuszxzTx8LkQH | stepping out on the deck, the near world, the terminal | running |
| 11 | unreal | `lane/unreal` | session_01E4nrbAnG99q7Nr5mTBbGnU | the Unreal plugin's first slice, its engine-free part tested | running |
| 12 | sonic-boom | `lane/sonic-boom` | session_01E4nrb97s3Tc5VtX94nDMrR | Mach 1: the physics, the sound, the shake, the waves | running |
| 13 | manual | `lane/manual` | session_01E4nrb6jMecBbKohFskD4im | the guide redesigned; its last plates wait for the merged build | running |

Who owns which file is in every lane's brief: ring-air has `core/ring_air.*`, `core/dock.cpp`, `deckBand()` and the gear's
contact in `core/deck.cpp`, the air in `localOf` and `deriv`; autoland `core/autoland.*`, the rest of `core/deck.cpp`,
`deck_plan.*`, `socp.*`, `fd.cpp`; thrust-vectoring `core/tv.*`, `liftDrag`, `airMoment`, `pilot()`, `web/src/tv-*.js`;
ring-scenery `web/src/ring*.js` but `ring-air.js`, `paint.js`; craft-fx `craft*.js`, `glow.js`, `fx*.js`, `pipeline.js`,
`quality.js`; earth `earth*.js`, `air.js`, `land.js`, `sky*.js`, `moon-face.js`, `web/data`; autoland-display `autoland-*.js`,
`ring-air.js`, `deck-view.js`, `deck-hud.js`, `tour*.js`, `map*.js`, `fd-*.js`; pads-scenes `core/scene.*`, `input.js`,
`pads*.js`, `scenes*.js`, `hud.js`, `index.html`; sound `sound*.js`, `score*.js`; walk `core/walk.cpp`, `walk-*.js`,
`terminal*.js`; sonic-boom `core/boom.*`, `boom*.js`; manual `guide/`; unreal `unreal/`, `handoff/` but `RING_AIR_SPEC.md`.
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
soon as they come; sonic-boom; craft-fx before what draws on its pipeline; earth and ring-scenery on their own; sound; walk
after ring-scenery; the manual last.

## Then

1. A second wave of fresh eyes on the merged build: an audit of the physics, a play-test of the whole loop, speed per tier
   against November's numbers, a look at every picture. Fix what they find.
2. Decide whether the open Ring is the page's default (the core's stays roofed, so its hashes stand).
3. Release: README, the pull request's text (https://github.com/bochen2029-pixel/a32x-cbt/pull/1, a draft: never merged
   without the owner's word), the hosted page (https://claude.ai/artifact/PB6pcca87oqNiikJSXQRbo, slug
   b3921353-b829-4240-ae83-b213319c961a, last published version 1795285200-35be: read the live version before publishing over
   it, and never while a key on the page answers "not built yet"), the manual's final plates and PDF,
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
