# Where the parallel push stands

For the integrating session, and for anyone who picks this up cold: read this first, then act. It says what is being
built, by which session on which branch, how the pieces come together, the rules, and what is still open. It is kept
up to date at each milestone; the newest state is under **Now**. When the push is over this file goes.

## Now

*2026-12-24, 23:46 UTC.*

**If you are the integrating session and your memory has just been summarised, do this first, in this order:** (1) read this whole file, the
design and the briefs in `handoff/` (THE_GAME first; BOOM, DEEP_AIR, FREE_HANDS, MOUNTAINS, OCEAN) and `.lane/BRIEF.md`, and the owner's own words since the push began: `python3 -I
.lane/integration/words.py 2026-12-23T20` (they are for the session's eyes, not for the repository); check that every wish of theirs is under **What the owner
asked for**; (2) `cd /home/user/a32x-cbt && git status -sb && git log --oneline -8`; (3) `ReadNotifications` until none remain; (4) `git fetch origin` and
look at the lanes' heads, newest first (`git for-each-ref --sort=-committerdate refs/remotes/origin | head -16`); (5) go on at **Next**.
If anything here and the summary differ, git decides.
The work is on the local branch `integration/wip`, which is pushed at every commit; `orbit-sketch`, the pull request's branch, is moved up to it only when both
suites are green (`git push origin integration/wip:orbit-sketch`, then `git branch -f orbit-sketch origin/orbit-sketch`).

**The owner is here** (on a laptop, without their graphics PC; they cannot see into this machine: pictures and films go into the chat). Today they
asked for four things, numbers 11 to 14 below. Each has a brief in `handoff/`, and lanes at work on it since 19:50:

| what | brief | who |
|---|---|---|
| a boom that booms, every time, nose and tail | `handoff/BOOM.md` | sonic-boom leads; sound, craft-fx |
| the Ring's air deep, and a landing solved as it is flown | `handoff/DEEP_AIR.md` | ring-air (its function is pushed: c1041a3), autoland, autoland-display, sound, ring-scenery, craft-fx |
| hands like a fighter's, and still no crash | `handoff/FREE_HANDS.md` | thrust-vectoring; the guard is looked after here |
| pictures | | this session |

**Released at 21:33** (`orbit-sketch` 89c49e1; the page is version 1798148026-1c53; its zip is made): solid towers and the guard over them, the sunrise title, playtest's and the audit's mends. Native 440 of 440, page files 94 of 96 (the two known). 984 attack flights, one
wreck (`attack land 90035`, thrust vectoring on a landing; free hands' mends close it). Before it, at 20:25, the guard's landings (bd0f5b3).

**The guest's package, second edition, was sent at 22:51** (`Spaceplane-for-Unreal-2.zip`, 68 MB, in the scratchpad; its folder is `pack/Spaceplane for Unreal 2`), with a reply to paste. It answers what the agent there asked for at 22:27: (1) the airport as files of its own
(`unreal/tools/airport.mjs`); (2) the boom as 18 WAV files, 12 tables and `timeline.json` (`unreal/tools/boom-export.mjs`, on branch `wip/boom-export` until sonic-boom hands over, for it reads that lane's new modules), with a film; (3) the craft with its paint (unreal's `tools/craft/make.mjs`
at 0b483af: 204 s here). And the newest core: the one in the first package was wrecked falling from 300 km at full power, and could miss a sharp ridge. That agent built `core/` with Visual Studio's compiler with no line changed, flies ten thousand dives over real terrain, and will send a list of what its compiler
forces. What is not to be counted against the guard, as told to it: a tank that is or runs empty (under 15 s of thrust it plans a glide), and hopeless at the first step; apart: wheels down (sea and slopes count as a place to land), and what the core was never told of.
What that project is stays out of this repository.

**In hand: aefe9f3, the release candidate** (`integration/wip`; branch `next` in the main checkout `/home/user/a32x-cbt`, the same in the worktree `<scratchpad>/sky`, where it is built). On top of the release: free hands whole, **the Range**, **the Gulf with the great wave and the platform**, playtest's lists, look's last handover (people), crews no
longer held at the hub, the towers of the downtowns drawn from outside (they were inside out), a wreck that lies where it struck; the flight director out of the way of a stunt; START AT's cards for the Range and the Gulf (keys `-`, `=`), Shift-T or WAVE for the great wave, and which way it comes from.
**The guard, tonight** (all in `core/guard.cpp`): it sees a wave that comes to a craft hanging still (`comesUp`); its look ahead takes shorter steps over 400 m/s (`STEP_SWIFT`: in steps of 0.3 s it saw two g too many, and of 766 dives at 900 to 2,600 m/s nine struck; now none of 723), keeps more clear over 900 m/s (`KEEP_SWIFT`), goes broadside only for falls from space
(`FROM_SPACE`: low down that way's promise is noise), and between walls has one more way out, wings level first (`LEVEL_FIRST`, playtest's find: rolls in a street were taken 63 times in 132, now 41, of which some 23 must be). Test `held_forward_at_mach_five`; tools `city.cpp roll`, `mach5.cpp`.
**Its gate:** page files on 7fa5414, all 101, halves run by audit and playtest: green but for `earth-half`, `ring-far` and what has been mended since; ctest of aefe9f3 runs here since 23:45 (`next-round/ctest3.log`). Known red there until unreal's commit comes: `unreal.words`, `unreal.readouts` (the plugin alone). To do then: the page files the last changes touch (front, front-page, scenes, sea,
guard, hands, hud, return, contracts, input, play), and release.

**Three rules paid for today.** (1) Merge the commit a lane has reported, never its branch's head: it goes on working there. (2) Before a push to `integration/wip`: build whole (`round2.sh <orbit> <folder> 2 build`), then **start the page and look**: `probe.cjs "q=low" x.png`, and each new place (`&scene=range`, `&scene=gulf`), with
`look-page.html` copied from `build-web/index.html`. `why.cjs <page> [query]` prints what it says while it fails. Three times today everybody pulled a head that did not build or did not start. (3) Nothing heavy beside a round.

**Waiting to be merged, in this order:** look's kit of people (6814d4f fit to merge; its last touches and pictures due); unreal (words and readouts, then the package that makes itself); the game lane's first handover (nerve, four jobs, the log: played by playtest, who wants another go at the street; sound df8576c has nerve by ear and goes with it); sonic-boom (its gate runs; a film of it, climb and low pass, is with the owner);
ring-air's deep air (30ad2ab, handed over) with autoland's live way (79c4bd8, 36 of 37 tests green), autoland-display a2a2562 and craft-fx 1e195ab; the mountains' second coat (2c7548d); ocean's third (657fbae: spray, the white walls at Mach 1; marks for the wave and the platform; a shore, for north Louisiana is under water); speed (7bc851c).
**Small things to do:** with a dry tank and the wheels up the guard glides the craft down perfectly, onto its belly: it could lower the wheels; the guard's step near a host's steep ground is up to 60 ms (mountains is to bound it); HEIGHT over the ground in the Range.

- To do before it is released: the README's numbers of the guard; attacks over the Range and the Gulf (a host's hills: 9 flights, none lost, a step 1.8 ms on the mean and 59 at the most: mountains is to bound it); the page is 7.7 MB (the land sits in both cores).

**Next**

1. Finish and release what is in hand (above); then the game lane's first handover (nerve, four jobs: due), the new boom, the deep air with its live autoland.
2. **The boom's first film was sent to the owner at 20:27** (sonic-boom goes on with my list: streaks, torn cloud, the ring over the clouds, the camera's kick, then the other views). **Two pictures of the deep air's landing at 20:38**
   (autoland-display a2a2562 on ring-air 53df024, taken with `web/tools/rehearse.mjs out.png 27` and `64`; the solver's numbers in them are staged and the owner has been told). It waits for the autoland's readouts.
   **The game** (`handoff/THE_GAME.md`): lanes 21 mountains, 22 game, 23 ocean were begun at 20:50; first handovers due 22:20 to 22:50. The game lane builds on the other two and on thrust-vectoring's hover.
   As lanes report: judge by film and picture, merge, run the round, update the page, send pictures. A merge order for the deep air: ring-air,
   autoland, autoland-display, sound, ring-scenery, craft-fx. For the boom: sonic-boom with sound and craft-fx's part; its film is to
   lie at `.lane/boom/film.mp4` on its branch, for the owner (see it and hear it first).
3. The guard with the new hands (thrust-vectoring's) has to be attacked again, every kind, before it goes to the owner.
4. Also at work: playtest, speed, audit, look (first reports due from 20:25). Not merged yet: ring-scenery bb902f0 and its six files, autoland-display
   6aee47f (a wind on the page), autoland 05cb3c8 (departure, carrier's approach), unreal 2b98491 (fit to merge).
5. The manual, once look has settled the picture and the deep air is in: its text on the air, the guard, the hands and the boom changes too.
6. At the very end: README, the pull request's words, the lanes' notes out, `orbit-standalone`, the `runway-to-ring` repository.

**State of the tests** on what is released (bd0f5b3): native ctest 413 of 413; page files 91 of 93. Known red, both the look of the phones' tier only:
`earth-half.test.mjs` (the Earth from half size), `ring-far.test.mjs` (the Ring's night at low 3 parts of 255 warmer than its green, not the 6 it
promises).

**Known and open:** on a take-off flown by hand the drawn bells go 2.2 m into the runway half a second after lift-off, 0.5 m on the crew's (thrust-vectoring has the first;
the second is fixed to the bit, so only the drawing or the camera can help); nothing has run on a real graphics card or through Direct3D; the readouts' panel covers the craft in a small window (`]` clears
the view; with playtest); a craft lifted off the pad by hand reads "ON THE APPROACH", and the guard says "off the Ring's floor" of a wall too (both with
autoland-display); the flight director takes 1.5 s in one step when a person takes over from the crew home near the Ring (`attack ring 1000 1001 1 crews`, at 76 s); slow landings by hand are still taken for a moment, for up to 4 s in a wind (GK12, audit); the first Mach 1 on Windows waits for the Ring's shaders to compile (with speed); the roofed Ring's deck not looked at since the merge; WebAssembly's own ctest not run on the last merges.

**Tools of this session**, kept in `.lane/integration/` (their paths point at the scratchpad `/tmp/claude-0/s/508311917994/scratchpad`; on another machine set
them anew at their tops):

- merging: `m.sh` defines `m <lane> "<words>"`, which merges for good; `mm.sh` defines `mm` (starts one and shows its conflicts) and `mc` (finishes it);
  `inv.py <lane>` settles INVARIANTS.md; `res.py <file> AB,BA,A,B` keeps both sides of conflicts in the order given; `trial.sh "<lanes>"` tries
  merges in a throwaway worktree;
- testing: `round.sh` builds everything and runs both suites (`ctest.log`, `logs-main/`, `pages-main.txt` in the scratchpad); `pages.sh`;
- attacking the guard: `attack.cpp` (`g++ -O2 -std=c++17 -I<orbit>/core attack.cpp <orbit>/build/liborbit_core.a -o attack`), run as
  `BUDGET=48 ./attack <kind> <from> <to> [step] [all|trace|crews] [trace every n]`; kinds held, player, nocrew, worst, worstgear, dives, fast, entry, takeoff,
  land, ring, ringoff; four at once, a minute each, different numbers; `handback.cpp`; the audit's landings with `run.sh`;
- pictures: copy `build-web/index.html` to `look-page.html`, then `tosend.cjs <title|climb|mach|vector|ring|glide|deck|foot|town>`, two at once at most,
  `NODE_PATH=$(npm root -g)`; `film.cjs <page> <at> <until> <folder> [w h tier]` films a passage; look at every picture before it is sent; to JPEG, then
  SendUserFile with display `render`;
- the zip: a folder "Runway to Ring" with `Runway to Ring.html` (the page), `LICENSE.txt`, `READ ME.txt` (from `zip-readme.txt`, its version line changed), tried
  offline by `ziptest.cjs`.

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

11. (2026-12-24) Pictures and screenshots into the chat, as the work goes: they cannot look into this machine.
12. (2026-12-24) **The Ring's air deep and thickening all the way down, "magic", almost vacuum at the top and full at the floor, and an
   autoland that solves the way down in real time through it.** `handoff/DEEP_AIR.md` has the idea, the decisions and who does what.
13. (2026-12-24) **Real sonic booms, every time Mach 1 is passed upward: a nose boom and a tail boom like the Space Shuttle's, that are
   heard and that look as if something went off.** `handoff/BOOM.md` has what is wanted.

14. (2026-12-24) **Hands like a fighter's, not an airliner's: no limit on roll, pitch or yaw, stunts and stalls allowed, and still no way
   to crash**, by a recovery at the last moment with go-around power. The guard is that already; the hand's law is not (80 degrees of
   pitch, 75 of bank, 12 a second). `handoff/FREE_HANDS.md`.

15. (2026-12-23 and again 12-24, three times) **Not into the ground, nor into mountains, nor any terrain.** The core's Earth is smooth: there is no mountain to hit, the relief
   is painted. But things that stand are drawn and are ghosts to the core and to the guard: the towers of three downtowns (`towers()` in
   `web/src/earth-lights.js`: 136 boxes, to 250 m), sheds, houses and trees to 13 m (`earth-standing.js`). They are to be solid, and the guard to keep the craft
   off them, over or between: the integrating session does it, in a new `core/skyline.cpp` and `judge()` of `core/guard.cpp`. Real mountains or a canyon to
   fly low through would be a new thing; the owner has been asked whether they want it.

16. (2026-12-24, not in a hurry) **The craft packed as a zip for another Unreal project of theirs**, to feed to the agent that works there: the shape (they like it very
   much), the core, the ideas, the plugin, so that it can be flown there in first and third person with everything it has. Unreal Engine 5.8, exactly. `handoff/CRAFT_PACKAGE.md`; the unreal lane.
   **The sonic boom whole in it: logic, look and sound** (asked for by name).
   That project is private: it is not named or described here.

17. (2026-12-24, 20:40) **Mountains: yes.** `handoff/MOUNTAINS.md`.
18. (2026-12-24, 20:42) **A free hand: make the best game of it that you can; mountains, rivers, oceans, tidal waves, anything; be creative, go all out.** `handoff/THE_GAME.md` is what that comes to, `handoff/OCEAN.md` the sea and the wave. (Not Unreal here: they
   have the browser version's zip and take it to their Unreal project themselves; the package made for that, `CRAFT_PACKAGE.md`, is still to come, and they have been told that it is another thing than the zip they have.)

19. (2026-12-24, 22:17) Keep going; the updated page when it is ready, and more screenshots.
20. (2026-12-24, 22:27 and 22:36) For the guest's project: the airport, the boom and the paint as files, and one complete reply to paste (sent 22:51).

Still open from November: a public repository of its own, `runway-to-ring`. The owner said yes. Only the owner can create it,
in a form that the `offer_new_repository` tool shows them; then push `orbit-standalone:main` to it.

## Lanes

Each has its own cloud machine and pushes only to its own branch, `lane/<name>`. Sessions open at `https://claude.ai/code/<session>`; talk to
them with the `send_message` tool. A session that has stopped wakes when it gets a message. The rules they share are in `.lane/BRIEF.md`.

| # | lane | session | merged | now (2026-12-24, 19:58) |
|---|---|---|---|---|
| 1 | ring-air | session_01E4nrbB2KEE26PEMHHnLJgg | 4cc1b34 | **at work**: the deep air; the function is c1041a3, the rest of the core follows |
| 2 | autoland | session_01E4nrbABJgyGwqfFi4VRmtQ | b6d5657 | **at work**: the way down solved as it is flown lands in still air (185 s, 592 kg, 0.25 m/s); in the strongest wind some go wild still |
| 3 | thrust-vectoring | session_01E4nrb6cgKRBmS38BYLKFSs | 0e8878f | **at work**: free hands; then a hover anywhere on the Earth |
| 4 | ring-scenery | session_01E4nrb9jXtxspXPP985d1FG | 1bf6184 | **waits for the owner's yes, typed in that session**: its machine will not let it commit its six files (the low tier's speed-ups, the walls in eight pieces) on anybody else's word, and nobody works round that; after it, the air as it is seen. The owner has been told |
| 5 | craft-fx | session_01E4nrb6rdTbMdLaobe5Dcyk | cd51bde | **at work**: the vapour at Mach 1, the plume through the deep air |
| 6 | earth | session_01E4nrb8YHhHC3RePXa1nM1N | 60d4943 | stopped |
| 7 | autoland-display | session_01E4nrb9JLqSwN4d6mFhN3Uo | ac06cfe | **at work**: the landing seen being solved |
| 8 | pads-scenes | session_01E4nrbA6v29CCkPbjikqQbt | 5370ef2 | stopped |
| 9 | sound | session_01E4nrb9ZLjcwoCDTpYNsGpV | dcda1b7 | **at work**: room for the boom, the air arriving |
| 10 | walk | session_01E4nrb7xTUXuszxzTx8LkQH | 4d8f433 | stopped; the mast's words at its top have to change with the deep air |
| 11 | unreal | session_01E4nrbAnG99q7Nr5mTBbGnU | | **at work** since 20:15: the craft's package (`handoff/CRAFT_PACKAGE.md`); 2b98491 fit to merge (a new `core/*.cpp` needs `cmake -P flight/orbit/unreal/tools/wrap-core.cmake`; new readouts go into `Bridge/Readouts.h`) |
| 12 | sonic-boom | session_01E4nrb97s3Tc5VtX94nDMrR | 991d1aa | **at work**: the boom again |
| 13 | manual | session_01E4nrb6jMecBbKohFskD4im | | stopped; a02f996, the second edition half written |
| 14 | ring-ground | session_01E4nrb7GX99GQTfLy2YDb4D | 3233ad3 | stopped; asks whether to go on |
| 15 | guard | session_01E4nrb7gbyqMdk1kogj667y | 72a19cc | stopped, its memory nearly full: dear to wake; the integrating session keeps its files |
| 16 | flight-deck | session_01E4nrbATKNBmwwGquDLXvwL | 6ae4633 | stopped |
| 17 | playtest | session_01E4nrb9a5sW3DPM6uo1nvgR | 2af028e | done; plays the game lane's first four jobs when they come, then stops |
| 18 | speed | session_01E4nrb85Pw8JSTDqMZUnL9M | | **at work**: cost per tier and place against 8acf1c7, a laptop's medium above all |
| 19 | audit | session_01E4nrb7YgEcUTaWdtS8Mftp | 178a1c9 | done and stopped; left open: G91, G92 (the air past the stall over Mach 1, with thrust-vectoring), G93 (which wing is the craft's, 150 or 283 m2), three old numbers in the manual (`guide/guide.html` 312, 390, 417) |
| 20 | look | session_01E4nrbBAKBnMPZSn7q5yziA | 2346eac | **at work**: one kit of people for deck, town, mountains and sea; then it stops |
| 21 | mountains | session_01E4nrb6UUTLowTRLNwG9URK | 75aa94a | **at work** since 20:50: the Range, `handoff/MOUNTAINS.md` |
| 22 | game | session_01E4nrb8yDe111BcNmJphWvv | | **at work** since 20:50: nerve and the log of jobs, `handoff/THE_GAME.md`; it has `scenes*.js`, `front*.js`, `challenges*.js`, `core/scene.cpp` now |
| 23 | ocean | session_01E4nrb8M6kpxhESAZd2w3Un | c94880b | **at work** since 20:50: the sea, the platform, the great wave, then the storm, `handoff/OCEAN.md` |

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
   b3921353-b829-4240-ae83-b213319c961a, base version for the next update 1798148026-1c53; never while a key on the page answers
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
- Commit and push often: a machine or a usage limit can end any session without notice. The week's allowance was renewed on
  2026-12-24 at 00:00 UTC, is next about 2026-12-31, and has to last: bounded tasks, then stop.
- What the owner writes is told here in other words, never quoted.
