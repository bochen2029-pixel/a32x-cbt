# Runway to Ring, in Unreal Engine 5.8

The flight core of this sketch as an Unreal plugin, and a project to fly it in. **It has never been compiled
with Unreal.** It was written where there is no engine: from Epic's documentation for 5.8 where a page was found,
and from memory where none was. What could be checked without the engine is checked here, and the rest is for the
owner's PC: put the plugin in a project, compile it, see whether the craft flies. `../handoff/FIRST_DAY.md` is the
way there, step by step.

```
RunwayToRing/                 the plugin
  RunwayToRing.uplugin
  Source/RunwayToRing/
    RunwayToRing.Build.cs     one module: the core, the bridge, the engine side; says where the core is
    Public/Bridge, Private/Bridge   the bridge: C++17 with no engine in it. The thinking is here
    Private/Core/Core_*.cpp   two includes apiece: ../core's files, compiled from where they stand
    Public/Rtr*.h, Private/Rtr*.cpp   the engine side: it puts things where the bridge says
    Private/Tests             automation tests, for the engine to run
Project/                      a project with nothing in it but the plugin: RingFlight
tools/                        the PC's two scripts; the shapes' exporter; the preview; the wrappers' script
test/, mock/                  what checks all this here (mock/README.md: our own stand-ins for the engine)
```

There is one copy of the core in the repository, `../core`. `Install-Plugin.ps1` puts a copy into the project
it makes, beside a note that says where to edit it.

## How it goes

**The core owns the flight and Unreal draws it.** A world subsystem (`RtrSim.h`) claims the process's one core
and starts a thread for it. Each frame the player's controller reads the sticks and hands them on; the bridge's
desk (`Bridge/Desk.h`) turns them into what is asked of the core, takes the newest state there is, and works out
a `Picture`: every place and turn an engine has to set, in centimetres, in Unreal's axes, and every word on the
screen. The actors take it in one go, before the engine places its camera. Nothing in the engine is read back
into the flight.

**Two threads, everything by value, no lock held across a frame.** A step takes the core some 10 microseconds,
but not every one: a crew making a plan takes some tens of milliseconds in one step (below). On the game's thread
that would be frames missed; on its own it is a picture carried on. Requests go one way through a ring of 64,
frames come back through three slots swapped by one atomic exchange (`Bridge/Link.h`).

**Whole steps of 0.02 s under any frame rate.** A frame's time goes into a debt, whole steps come out of it,
and past a tenth of a second (or of what the time warp asks for) the debt is dropped, not run, and counted. The
picture is drawn between the last two steps. Where the next is late it runs on past the last for at most five
steps, and then stands (`Bridge/Clock.h`, `Moment.h`).

**A tape** is what was asked of the core, each with its step, and the core's hash every minute. It has nothing
of the frames in it, so the same build flies it again to the bit at any frame rate, or says where it parted
(`Bridge/Tape.h`).

**Doubles, and what stands still.** The core's metres become centimetres and its axes Unreal's in one place
(`Bridge/Frames.h`). By default (`rtr.Still 1`) the engine's origin is what is near: the field while the craft is
low, the Ring's centre within 200 km of it, the craft between. `UNREAL_PORT.md` had the field always, which is
still there (`rtr.Still 0`). The reason for the change is an expectation, not a measurement: at the Ring everything
goes past the field at 7 km/s, and an engine that keeps shadows and light by their place in its world would make
them anew in every frame.

**The open Ring's air** is a table filled at load from the core's own `oc_ring_air` (`Bridge/Air.h`); its formula
is typed nowhere here. The downtowns' towers, which are solid, are drawn from the core's own table. The new parts' readouts (the autoland's, the Ring's air's, the thrust vectoring's, the
sonic boom's) are in the snapshot whole, by the names their headers give them. The start points are taken by
number.

**The craft's moving parts** are worked out here as well (`Bridge/Rig.h`): forty-three of them, the page's bones, from the
core's readouts by the page's own rules. The elevons and rudders take the share of the control that each step used, the
ducts swivel, the legs swing and are pressed in by the floor, the stick and the lever follow the hands. The page's craft,
exported, has a node for each by name, and the pawn a component for each.

**The guard** (`orbit_guard.h`), which does not let a pilot fly into the ground, is asked for as each flight begins, as the
page asks: the core by itself starts without it. `Shift-G` switches it. Its sign, two hands that close about the mark of
the craft's way as the seconds run out, is worked out in the bridge and drawn by the head-up display.

## What is checked, and what each check cannot show

`ctest --test-dir ../build -R unreal`, from the sketch's own build. What needs node, PowerShell or the .NET SDK is
left out, and said, where there is none.

| check | shows | does not show |
|---|---|---|
| `unreal.frames` | places, turns and the Ring's frame go to Unreal's axes and back; against the core's own reckoning on its deck | that the engine's axes are those its page gives (an automation test asks it) |
| `unreal.clock`, `unreal.desk` | the steps do not depend on the frames; nothing jumps between two; a late core is carried over; the keys, the views, the start points | how it feels |
| `unreal.tape` | the crew's flight ends with the core's hash at any frame rate; a flight by hand, the crews at the Ring and the walk fly again to the bit; a changed bit is found | that two compilers give the same: they need not (O12) |
| `unreal.link` | nothing lost, nothing twice; the game waits no longer than it says. Its tests were also run once under ThreadSanitizer and AddressSanitizer, by hand, without a report | Unreal's threads |
| `unreal.effects`, `unreal.shapes` | the numbers for particles and sound; the shapes stand where the core has weight on, docks and lands, and are wound one way | |
| `unreal.words` | the page's lines, letter for letter, over 15,426 moments of eleven flights, but for the three hints that mean to differ and the vectoring's key; the captions; the lists behind what is said in passing (refusals, phases, figures); 20,000 numbers written as JavaScript writes them | the lines that are the plugin's own: the path's numbers, the Ring's air's, the director's |
| `unreal.rig` | the craft's forty-three moving parts are where the page has them, to the last bits, over 4,360 moments that use every one | |
| `unreal.readouts` | no block of the core's readouts is missing from the snapshot, and the proof's hash is the one `INVARIANTS.md` gives | |
| `unreal.proof` | the proof an engine's build is asked for holds here | |
| `unreal.engine` | the whole module compiled as C++20 with no exceptions and no run-time types, against `mock/`, and played: runway to Ring, tapes, a second world, no thread; the first picture lit | **that Unreal takes it.** A stand-in is what its author believed of the engine |
| `unreal.headers` | the classes' marks, by rules from Epic's pages and a few conventions | the real header tool |
| `unreal.build_rules` | the C# rules compile against stand-in types and find the core in each place it may be | the real build tool |
| `unreal.install_scripts` | the PC's scripts, by PowerShell 7.7 on Linux, against a folder that stands for an engine | Windows, and its PowerShell 5.1 |
| `unreal.wrappers` | every file of the core has its two includes | |
| `unreal.export` | the page's craft and Ring, exported, stand on the core's numbers | what Unreal's importer makes of them (`axes.glb` is for that) |
| `unreal.open_ring` | the open Ring's land, exported: the ground at the plan's height at every corner, the water where the plan has it, every house, the walls, deck and yokes on the core's numbers, every face out; the maps and lists beside it | how it looks in the engine |

**Read against the documentation.** On 2026-12-23 the engine side was read, class by class, against Epic's 5.8 pages by
a reviewer who had not written it. Nothing was found that would surely not compile, and nothing that would crash. Three
things would have spoiled the first picture, and are put right: every triangle showed the engine its back; the ground
lay under the surface of the sky's own planet, where no sunlight comes; and the sky's light was taken from the middle
of the Earth. `unreal.engine.the_first_picture_is_lit` holds all three as far as a stand-in can. One line would probably
have stopped Microsoft's compiler.

What no page was found for rests on memory, so it is the first place to look when something does not compile:
`SetActorLocationAndRotation`, `GetWorldSettings`, `MarkRenderStateDirty`, `FindComponentByClass`, `TActorIterator`,
`GetDefault`, `FPaths::FileExists`, `FDateTime::Now`, a delegate's `AddUObject` and `CreateStatic`, the default arguments
that are left out, the C++ names of `EInputActionValueType`, `STATGROUP_Tickables`, `WITH_DEV_AUTOMATION_TESTS`; and three
names of the engine's own assets: the basic shapes' material and its colour called *Color*, the *Mono* typeface,
`/Engine/Maps/Entry`.

Whether these can fail was tried on 2026-12-23, once and by hand: the plugin's code, its build rules, its scripts and
its exporter were broken in 83 places, one at a time, in a copy. Eight got by. Each of those has a test now, and all
83 are caught. That says nothing about the places nobody thought to break.

`tools/preview.cpp` draws the Picture without an engine, for a person to look at: whether the craft is in the
picture, the right way up, and not in a mirror.

## Measured

On four cores of a 2.1 GHz Xeon, g++ 13.3 at `-O3`. The tests print most of these when they are run.

| what | |
|---|---|
| a step of the core, mean | 8 µs (the crew to orbit), 64 and 84 (the deck's crews), 11 (the flight home's first hour) |
| its slowest single step | 22 ms (the take-off from the deck), 51 ms (the flight home) |
| a new flight | 64 ms |
| the longest of 50 waits by the game, while the core took 220 ms over one request | 2.0 ms |
| a place, to Unreal and back, at 7,000 km | 1.6 nm |
| the Ring's frame against the core's own deck readouts | 4 nm |
| the picture's movement between two steps, against the craft's speed, at 30 to 240 frames a second | within 0.02 % |
| parked on the deck, against the drawn floor, while both go 29 km | 0.5 mm |
| the page's craft on 17C, its legs pressed in, its wheels against the drawn ground | 4 mm |
| the craft's farthest from the engine's origin on the way to orbit, `rtr.Still 1` | 315 km |
| the open Ring's air table against the core, at worst | a ten-thousandth of the floor's density |
| a flight of 24,001 steps by hand | a tape of 2.3 MB; the same hash flown again in frames of 1, 7, 5,000 or any number of steps |

Nothing has been timed in Unreal.

## Chosen, not measured

The Sun at 10 lux and the exposure's limits (1 to 5 EV100), for a plume drawn in plain colours. The mouse at
0.05 rad to one unit of the engine's axis. A camera 90° across. The core's thread's stack, 512 KB, for the 57
it was seen to use. `F6` for the tape and `N` for the thrust vectoring, whose key on the page (`~`) opens the
engine's console.

## To change it

- **A new readout of the core** is in the `Snapshot` when it is compiled next: `last().now.deck[OC_DECK_HEIGHT]`.
  A new part of the core needs a block in `Bridge/Readouts.h`, and `cmake -P tools/wrap-core.cmake` for its files.
- **A new key** is a row in `Private/Bridge/Keys.cpp`, and its name in `RtrPlayerController.cpp`'s table: a test holds
  the two together.
- **A new thing to draw** takes the Picture: `Sim->OnPicture().AddUObject(this, &AMine::Draw)`.
- **The words** are the page's. Change them there and here, or `unreal.words` says so.
- Every file of the plugin is plain ASCII, its comments too, and each of the engine side's says that it has not been
  compiled with the engine. Take that line out of a file when it has been.

## Not here

The words and the view of a pilot who flies by hand inside the Ring away from its deck; the tour, the map, the sound itself (its numbers are), the stars, the runway's surroundings, clouds, terrain,
VR. The walk has its eye, its keys and its words, but the town it walks in is the shell of the Ring only.
