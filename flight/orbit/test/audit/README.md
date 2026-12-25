# The audit's own programs

Written by the lane that wrote none of the physics it checks (`handoff/AUDIT.md` has the reckoning). They are not in the
build: each is one file, made by hand against a core that is built already. From `flight/orbit`:

```
g++ -O2 -std=c++17 -Icore -Itest/audit/guard test/audit/guard/land1.cpp build/liborbit_core.a -o land1
```

`guard/` and `ring/` need a core with the guard in it (`core/guard.cpp`, `core/ring_guard.cpp`).

| program | what it shows |
|---|---|
| `guard/land1 4 75 8 0 1 400` | a hand-flown landing, flared to 0.6 m/s down on its wheels, taken by the guard 4.8 m up and flown away with for as long as there is propellant (at 72a19cc; it lands from 0d81212 on) |
| `guard/landscan 1 60 1 1` | the same for sixty ordinary landings: how many get down (`landscan 1 60 0`: with the guard off) |
| `guard/highscan 172500 240000 22500 1` | from the start point at the edge of space, up and then straight down with the throttle open: the guard first looks at 45 km, and it is too late (at 72a19cc; saved from 0d81212 on) |
| `guard/crewkey 1 1 100 0` | a crew called while the craft is thrown about low (wrecks at 236a55d, none from 72a19cc on) |
| `ring/thrown 100000 64 200` | hands that throw the craft about over the Ring until the tank runs low, the guard on: 3 of these 64 ended dry and wrecked at 0d81212, none from 0548ff9 on (about five minutes) |
