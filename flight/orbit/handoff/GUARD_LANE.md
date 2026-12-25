# Lane: guard — the working notes

For whoever carries this lane on: the session that started it after its context is compacted, or another on a fresh
machine. Read this first. It is brought up to date at every milestone and goes when the lane is merged for good.

## 1 · The brief, shortened

Branch `lane/guard`, from `orbit-sketch`. The owner remembers a fighter game of their childhood whose fly-by-wire "actively
prevented CFIT, or basically accidentally (or even purposefully) trying to crash into ground, mountains, etc", and wants that
here, "a toggle option so it is on by default but can be turned off". A control law, no learning. A player who cannot fly can
throw the craft about over Dallas at 200 m, thrust vectoring, upside down, and never die; a good pilot never notices it.

1. The law in the core: `core/guard.cpp`, `orbit_guard.h`, `guard_state.h`, `exports/guard.txt`, `test/test_guard.cpp`.
   Each step it knows the recovery it would fly and the least height that reaches, by a fast model checked against the core.
   It takes over at the last moment and hands back without a jerk. The argument for its promise is in the header, and tested.
2. The ground is one function of place, 0 today (`groundHeight`).
3. Landings are not crashes: gear down it lets the craft down, holds the touchdown to what the gear survives, flares, levels
   or goes round; silent on take-off and in the ground roll; tail and wing scrapes are its business.
4. Every trouble: the normal law, thrust vectoring past the stall (lane/thrust-vectoring, session_01E4nrb6cgKRBmS38BYLKFSs:
   one recovery, not two), spins, tail slides, inverted, 60 m/s with no lift, Mach 3 straight down from 30 km, wind and gusts,
   throttle cut, tank empty (best glide and flare, and it says it cannot save everything).
5. The Ring second: floor, walls, yokes, spokes, hub (`dockTouches`); deck hold and crews left alone; landing and docking happen.
6. The switch: off in the core until asked; the page asks at the start. Shift-G, a button, `?guard=off`, remembered. Off, it says
   once that the ground is real now. Never touches a crew's flight.
7. What is seen: GUARD on, off, flying in the readouts; a sign on the scene when it has the craft and which way it goes; two marks
   that close as the margin runs out. `web/src/guard-hud.js` (pure, tested), `guard-view.js`, in `features.js` after the deck and
   before the flight director. The sound lane (session_01E4nrb9ZLjcwoCDTpYNsGpV) makes the tones: tell it the readouts.

Tests that matter: thousands of seeded upsets and random hands; no contact from any state the best recovery saves; least
clearance and most g; the nuisance rate (level at 30 m and 200 m/s, a loop bottoming at 60 m, a low knife edge, an approach and
flare, a hard landing: none touched); ten minutes of stick forward; off, nothing changes by a bit; with a crew, likewise; stopped
and resumed inside a recovery; every field in the hash. Stretch: a floor the player sets, a score of saves, stall and overspeed.

Gate: ctest native and WebAssembly, every page test one file at a time, README section, INVARIANTS rows, screenshots looked at,
a fresh subagent attacking it. Report under 300 words to session_01E4nrb6dFnatXPkspSD5nCm. Rules: deterministic, `orbit_run 10 760`
ends 7b2cae00, a test with each change shown able to fail, nothing third-party, no names of people, films, games or AI models.
Cost: a step's whole cost within a fifth more than before. No pull request. Push after every commit, only to this branch.

## 2 · Decisions

- **The promise is an induction, not a threshold.** A state is safe if the recovery flown from it stays clear. The pilot's step is
  taken only if it leads to a safe state; else the recovery's step is, which does. Near the edge the pilot's step is flown on a
  copy by the core itself (`guardPilot`), so nothing is guessed.
- **The recovery** was found by search over random upsets on the model (a second a search), then flown in the core. What paid:
  pulling from 110 degrees of bank on, not after the roll; the drive's swivel into the pull (11 % less height at middling speeds);
  shutting the drive over 1.2 times the corner speed; when slow, wings level, nose 24 degrees up and the swivel straight up. What
  did not: pushing while inverted. All of it is flat near its best, so the numbers are not delicate.
- **The model** is six degrees of freedom over flat ground with a table for the air, one force evaluation a step at the middle,
  steps sized by how fast the craft turns. Within about 2 % of the height lost, 98 times in 100. Its long steps are written
  exactly (`follow`, `gone`): without that it read 5 % low in supersonic dives.
- **Looks are rationed** by a measured bound on how fast hands can use up clearance (`usedUp`). Two mistakes to keep out: a sleep
  longer than the bound was measured for (0.6 s), and comparing the next height with itself instead of with the present one.

## 3 · Where it stands

- 2026-12-23: the normal law, gear up, works: 3,200 random flights of 60 to 90 s from 60, 200 and 1,500 m, no contact, 9.7 g at
  most. Empty tank, landings, thrust vectoring, wind, the page, the Ring: not yet.

## 4 · Next

1. Landings with the gear down; the empty tank. 2. `test_guard.cpp`. 3. Cost. 4. README, INVARIANTS, first report.
5. Thrust vectoring's cases (their functions asked for: `tvTurn`, `tvReach`). 6. The page. 7. The Ring. 8. The stretch list.
