# Lane note: walk (a working note; the integrating session may delete it at the merge)

Read this first after a break, then `git log --oneline -15`, `git status`, `git fetch origin`. It says what the lane
is, what is decided, what is done, how to look, and what is next.

## The task, in short

Branch `lane/walk`, everything in `flight/orbit`. One lane of a parallel push on Runway to Ring; the integrating
session is `session_01E4nrb6dFnatXPkspSD5nCm` (report to it with claude-code-remote `send_message`, under 300 words:
branch and head, what works with measured numbers, what does not, files touched outside the lane, what is next; at
the first handover, at later milestones, at once if blocked). Nobody watches: decide, do not ask. Aim for work the
owner will be delighted to walk through.

The open Ring (`handoff/RING_AIR_SPEC.md`, `?world=open`, `ctx.core.ringAir.open`): land on the deck, shut down, open
the hatch, climb down, and stand in the open air of a wheel ten kilometres across with the craft ticking behind you.

1. **Step out.** Landed on a pad in the open world, the drive off: Enter, and you are down the ladder beside the
   craft (drawn where it stands, solid, its lights on, its engine cooling). In the roofed world the deck is a vacuum
   and the page says so. Round the craft, off the deck, through a gate, into the land; back, board, fly on from
   exactly where the flight was. The flight goes on underneath as the walk's rules have it. Replay stays true.
2. **The air to walk in.** Pressure at the head by `oc_ring_air`; thin air above 30 m if you climb a mast (it warns;
   gentle rules). The ball with drag as RA7 has it: from 20 m without drag 2.03 s, 1.20 m antispinward, to 1 cm; with
   drag, the turning frame's equations integrated finely agree with the core. Coriolis to play with.
3. **The near world.** What you walk through is the place the ring-scenery lane draws from afar (`ring-land.js`,
   `ring-land-paint.js`, `ring-light.js`), with the detail an eye needs from two metres: ground with a surface, plants
   with leaves, moving water, doors, benches, railings, lamps, the deck's seams, wind in the trees. Low must run on a
   phone; measure draws and triangles before and after.
4. **Look up.** The far side ten kilometres overhead, the Sun round every 142 s, a spoke's shadow coming down the land,
   the Earth and the stars past the walls.
5. **Something to find.** A maintenance terminal in a corner of the hangar by the deck (`web/src/terminal.js`): an old
   screen running a reversible particle wind tunnel, the HPP lattice gas, round the craft's outline. Space scatters and
   runs, R reverses; it gathers itself back into the letters SP1 to the last bit. Tape under it: "Let it run a while.
   Then try R." A million steps there and back give the same bits; particles are conserved. A comment says what it is:
   a lattice gas's caricature of a wind tunnel, not one.

Stretch: people or machines at work on the deck; a swim; a bicycle along the floor's curve, lighter antispinward; a
lift up a spoke to the hub on foot.

Mine: `core/walk.cpp`, `core/orbit_walk.h`, `test/test_walk.cpp`, `web/src/walk-*.js`, `web/src/terminal*.js`,
`web/test/walk*.test.mjs`, `terminal*.test.mjs`. Touch others' files small, and list them.
Rules: deterministic, 0.02 s steps, no clock, no unseeded random; all the walk's state in walk.cpp and in its hash; with
the open world off everything as before (`build/orbit_run 10 760` ends 7b2cae00); a test with each change, each shown
able to fail; nothing ported, no third-party asset, a new source gets a row in `docs/provenance.md` 1h; MIT only; one
page file, `file://`, fetches nothing; failure visible; original design (nothing recognisable from a film or game); no
personal names, addresses or AI model names in files; commit early, push every time, no pull request, no screenshots.
Gate, on the head merged with origin/orbit-sketch: ctest native and WebAssembly; every page test, one file at a time
(`cd flight/orbit/web; for f in test/*.test.mjs; do node --test --test-timeout=900000 "$f"; done`); README section;
INVARIANTS rows, gaps included; screenshots judged cold by a fresh subagent and fixed.

## Decided

- **One land.** The core is told the open land it is walked on by the page, tile by tile, from the ring-scenery lane's
  plan: ground heights, how far into the water a walker may go, and the solid things. The deck's own things (the
  hangar, the mast, the ends' walls and gates) are the core's, numbers in `orbit_walk.h`.
- **The walk's world is the flight's** (`oc_world`), taken when a walk starts. In the roofed world every number, box and
  hash of the walk is as it was: `test_walk`'s output at 8acf1c7 is the baseline (hashes adc6faec, bce1f619).
- The deck's fittings: the hangar s 2040 to 2100, c 90 to 142, 12 m tall, its mouth spinward; the mast at s 2024,
  c 176, 48 m; the ends' blast walls 2.2 m with 8 m gates at c 0, -300, +300.
- Asked of other lanes (messages of 21:31 UTC): ring-scenery, a hole round the walker (`uNear`), the land's look as a
  callable GLSL function, trees that do not move with the tier; craft-fx, a hatch and ladder, the nozzles' cooling glow
  (`craft.heat`), a parked craft's lights.

## Where it stands

- 21:40 UTC: read everything; toolchain and builds done; the core next.
