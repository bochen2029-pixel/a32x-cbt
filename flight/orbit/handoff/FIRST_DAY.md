# The first day: from the zip to the craft climbing out of DFW

Exact steps on Windows 11 with Unreal Engine 5.8 and Visual Studio, what to expect at each, what to do when
one fails, and what to look at next. At the end of it you have an Unreal project on your disk in which you
press Play and the crew flies the spaceplane from KDFW 17C to orbit and to the Ring, and you can take the
controls at any point.

**What this has and has not been through.** The plugin (`orbit/unreal/RunwayToRing`) has never been compiled
with Unreal: there was no engine where it was written. What could be done without one was. Its engine-free
half is compiled and tested with the flight core. Its engine side is compiled against small stand-ins for the
engine's headers, and flown in them. The two scripts below were run against a folder that stands for an
engine. The steps on Windows itself are from Epic's pages for 5.8 and from what the scripts do, not from
having been taken. So expect the first build to find something, and see "When a step fails".
`orbit/unreal/README.md` lists every check and what it cannot show.

The pictures here are not screenshots of Unreal. They are what the plugin tells an engine to draw, drawn by a
small program of this kit (`orbit/unreal/tools/preview.cpp`) with Unreal's axes and lens. The places, the
shapes and the way up are what you should see; the light and the sky will be Unreal's, and better.

## 1. What has to be on the machine

| what | which | how to tell |
|---|---|---|
| Unreal Engine | 5.8, from the Epic Games Launcher | the launcher's Library shows 5.8 with a Launch button |
| Visual Studio | 2026 (18.0 or later), or 2022 from 17.14 on. Epic recommends 2026 for general development | step 2's `-Check` prints it |
| its workloads | in the Visual Studio Installer: *Desktop development with C++*, *.NET desktop development*, *.NET Multi-platform App UI development*, *Game development with C++* | the installer shows them ticked |
| Node.js | only for step 7, the page's own shapes | `node --version` |

Before the first build, one thing that has stopped others: version 0.0.22 of the **Fab** plugin is reported to
break every C++ build on launcher engines with a `FabToolset` RulesError (`SOURCES.md`, S18). If you have it,
uninstall it in the launcher (Library, Fab) until it is fixed.

## 2. The project

1. Unzip `orbit-handoff-<commit>.zip` to a **short** path: `C:\Flight`. Unreal's build makes paths well over a
   hundred letters longer than the project's own, and Windows stops many tools at 260.
2. Open PowerShell (the one Windows has will do) and look before anything is changed:

   ```powershell
   cd C:\Flight\orbit-handoff-<commit>\orbit\unreal\tools
   powershell -ExecutionPolicy Bypass -File .\Install-Plugin.ps1 -New C:\Flight\RingFlight -Check
   ```

   **Expect** the engine's folder and its version, a line for each Visual Studio with C++, and *Nothing was
   changed*. A line that begins with *warning* or *STOPPED* says what to put right.
3. Make the project and build it:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\Install-Plugin.ps1 -New C:\Flight\RingFlight -Build
   ```

   **Expect** a line for the project and one for the plugin and the core, with how many files each has, then the
   build's own lines, and at the end *built*. Nobody has timed it. The log is in
   `C:\Flight\RingFlight\Saved\RunwayToRing-build.log`.

What it made is an ordinary project with nothing of the zip's left outside it: the plugin in
`Plugins\RunwayToRing`, and the flight core, copied, inside that. Keep `C:\Flight\RingFlight` under Git from
here; its `.gitignore` is written.

## 3. Fly

1. Double-click `C:\Flight\RingFlight\RingFlight.uproject`. If the editor asks to rebuild `RunwayToRing`, say
   Yes. The first start compiles shaders, for which Unreal takes its time.
   **Expect** an empty, black level. That is right: the plugin brings its own Earth, sky and Sun when Play
   begins. (If the editor opened on a landscape instead, make an empty one: *File, New Level, Empty Level*.)
2. Press **Play** (Alt-P), and click once in the view, so that the keys and the mouse are the flight's.

   ![On 17C, before the brakes go](first-day/runway.png)

   **Expect** the craft from behind, on the end of runway 17C, white lines round every shape, readouts top
   left and at the bottom *CREW · HOLD · brakes off in 19 s*. In the Output Log (*Window, Output Log*, and
   type `RunwayToRing` in its search box):

   ```
   LogRunwayToRing: The core is ours, on a thread of its own. The crew's first minute, flown by this build of it, ends with hash ........
   ```

   Write that number down. It is this build's own fingerprint: the same compiler and the same core give it
   every time.
3. Wait, or press `.` to run the clock faster. The core flies the same flight whatever the frame rate, so
   these are the numbers to see, in seconds from the start of Play at one to one:

   | s | what happens | height | speed |
   |---|---|---|---|
   | 20 | the brakes go; two pale cones behind the bells | on the runway | 0 |
   | 34 | *ROTATE*, 95 m/s: the nose comes up | on the runway | 95 m/s |
   | 43 | *CLIMB*: off, and soon the gear is gone | 41 m | 149 m/s |
   | 60 | climbing at 102 m/s, turning left, toward the east | 1.2 km | 237 m/s |
   | 120 | the sky darkens | 12.9 km | 339 m/s |
   | 300 | space, by the usual line | 100 km | 1,279 m/s |
   | 753 | *IN ORBIT · the Ring 25.0 km ahead*, 4,389 kg left | 500 km | 7,196 m/s |

   ![Climbing out, turning east](first-day/climb.png)

   **That is the first day's aim: the craft climbing out of DFW.** The rest is more of the same.
4. Press `O` to skip ahead to orbit, or `\` to go round the starting places: over Dallas, long final, the edge
   of space, in orbit, off the port, on the glide path into the open Ring, hovering, on a pad, coming home, and in line with
   17C with the tank dry.

   ![In orbit, the Ring 25 km ahead](first-day/orbit.png)

   Then `P` and the crew docks, `Enter` goes aboard to walk, `Shift-C` flies the autoland down a glide path into
   the open Ring, `Enter` on the pad goes down the ladder, `7` takes off again, `R` flies home. `Space` gives
   you the controls at any point and gives them back; near the ground a guard takes them for a moment, if you
   were about to fly into it (`Shift-G` switches it off). `V` changes the view, the mouse looks round, `9` puts the
   white lines away, `H` shows every key.

   For a show without leaving the field: `F4` on the runway. A crew flies the thrust vectoring's figures over it,
   told in words and seen by turns from the grass, and lands. A hand on the stick takes the craft out of any of them.

   ![At the hold point, 300 m off the hub's port, from the cockpit](first-day/port.png)
5. Press `F6`, and look in `C:\Flight\RingFlight\Saved\Tapes`: a text file, the flight as what was asked of
   it. `Shift-F6` flies it again, to the bit; it says so when it is over, or where it parted if it did not.

## 4. Ask the build for its proof

With Play stopped (a process has one core), from the same PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\Test-Plugin.ps1 -Project C:\Flight\RingFlight\RingFlight.uproject
```

**Expect** *PROVED: the crew flies to orbit in this build*, three lines that begin with *good* (the orbit, to
the README's digits; the same hash twice; its tape flown again), three automation tests passed, and *All
well*. It also prints the hash of the whole flight. On the machine the README's numbers come from that is
`7b2cae00`. **Yours will most likely be another**, and that is no fault: sines, logarithms and powers come from each
compiler's own library, and they can differ in the last bit (`orbit/INVARIANTS.md`, O12). What must not happen is
that two runs of one build differ.

To compare with the core alone, built by the same Visual Studio (CMake is in its C++ workload):

```powershell
cmake -S C:\Flight\orbit-handoff-<commit>\orbit -B C:\Flight\core-build -DORBIT_UNREAL=OFF
cmake --build C:\Flight\core-build --config Release
C:\Flight\core-build\Release\orbit_run.exe 10 760
```

Its last line has a hash too. If it is the plugin's, the engine's build of the core is the core, bit for bit.

## 5. When a step fails

Take the **first** error, not the last. If Claude Code is with you, give it that line, the file it names and
`orbit/unreal/README.md`: the engine side is some 2,000 lines, and each file names the pages it was written
from.

| what you see | what it is | what to do |
|---|---|---|
| *STOPPED: ... long path* | the project's path is too long | a shorter one: `C:\Flight\RingFlight` |
| *the engine was not found* | installed in a place of your own | add `-Engine "D:\Epic\UE_5.8"`: the folder that holds `Engine` |
| `FabToolset`, `RulesError` before anything compiles | the Fab plugin (section 1) | uninstall Fab in the launcher |
| *NETSDK1209*, or a complaint about .NET 10 | Visual Studio 2022 with a newer .NET than it takes | Visual Studio 2026 |
| *the flight core was not found* | the plugin was copied by hand, without its core | run `Install-Plugin.ps1`, which copies both |
| *the core has x.cpp, and Private/Core has nothing that brings it in* | the core has gained a part | `cmake -P orbit/unreal/tools/wrap-core.cmake`, then the script again |
| *The flight core needs precise floating point* | the module's `FPSemantics` line did not take | in `RunwayToRing.Build.cs`: `PCHUsage` must be `NoPCHs` beside it |
| `error C2039`, `C2664`, `C2660` in a file called `Rtr*.cpp` | a name or a call that 5.8 has otherwise than its page | open the page named at the top of the file's header, and make the call as it has it. Nothing of the flight is in these files: they set what the bridge has worked out |
| the same in `Private/Tests/RtrTests.cpp` alone | the engine's test macros | `RTR_ENGINE_TESTS=0` in `RunwayToRing.Build.cs`, and come back to it |
| `UnrealHeaderTool` names a header | a mark or a type it does not take | the line it names; `node orbit/unreal/mock/uht.mjs` knows the rules this plugin was held to |
| *targets must be updated*, *BuildSettingsVersion* | the engine wants its own newest settings | `Project/Source/*.Target.cs` say *Latest*; put what the message names |
| Play, and the middle of the screen says why there is no flight | the core is in use: two players, or a second Play window | one player: *Play* menu, *Number of Players* 1 |
| Play, and no readouts, no craft | the level has another game mode | *Window, World Settings*: *GameMode Override*, `RtrGameMode` |
| Play, and no key does anything | the view has not the keyboard, or the input classes are others | click in the view; the log says *No keys* if it is the classes: compare `Config\DefaultInput.ini` |
| the craft looks **hollow**: its far side seen through its near side | the engine draws the other side of a triangle than its page says | in the console (`~`): `rtr.Flip 1`, then Play again. Tell whoever keeps the plugin: it is one line |
| the ground is black, or black in the distance | it lies under the surface of the sky's own planet, which gets no sunlight | in `RtrEarth.cpp`, `BottomRadius`: some kilometres less |
| what the Sun does not reach is quite black | the sky's light sees no sky | `RtrEarth.cpp`, *Sky*: it is to stand at the eye, and be made again as that moves |
| everything black but the lines | the light or the exposure | the white lines show where things are. `ShowFlag.Lighting 0` in the console shows the shapes without light; then look at the Sun in `RtrEarth.cpp` and the exposure in `RtrCraft.cpp` |
| the whole picture white | the exposure's limits were not taken | the same place in `RtrCraft.cpp` |
| the view shakes or lags behind the craft | the order things happen in a frame | `rtr.Still 0` and `1` in turn, and say which is better |
| *the core is ... steps behind* at the bottom, for more than a moment | its thread gets no turn: a plan takes it a tenth of a second, and no more | `rtr.Thread 0` before Play, to compare |
| a tape *parts from the flight* | another build of the core wrote it | expected, after a change to the core or the compiler |

## 6. The console

`~` opens it while playing. `rtr.Scene 4` starts in orbit (0 to 9), `rtr.Time 20` runs the clock at twenty
times, `rtr.Press Dock` does what a key does, `rtr.Tape <file>` flies a tape. `rtr.Still`, `rtr.Thread`,
`rtr.Flip` and `rtr.Mouse` each explain themselves when typed with a `?`.

## 7. The page's own craft and Ring

The plugin's plain shapes are made from the core's numbers, so that things are where the core has them. The
page's are better to look at. They are exported from the page's code. This wants Node.js and, once,
`npm ci` in the web client's folder, which the zip does not carry: take it from the repository.

```powershell
cd <the repository>\flight\web ; npm ci
cd <the repository>\flight\orbit\unreal\tools
node export-shapes.mjs --out C:\Flight\RingFlight\Plugins\RunwayToRing\Shapes
```

**Expect** five `.glb` files (the craft, the Ring, its mast, its arrays, and the open Ring with its land), and at the
next Play the page's craft and Ring in place of the plain ones; the log
names each file. The craft comes in its forty-three moving parts, and they move: the gear folds away behind its doors, the
elevons and rudders work, the ducts swivel down for the hover. Glass is left out, since the day-one material cannot be
seen through. No import is needed: the plugin reads the files itself.

![Climbing out, with the page's craft](first-day/climb-page-shapes.png)

![Hovering over pad 2, with the page's craft and Ring](first-day/hover-page-shapes.png)

If the packer of your zip had made them, they are in it already, and the plugin has them from the start.

## 8. What to look at next, in this order, and why

Each is worth a day of its own. The order is by how much more it gives than it costs, and each stands on the
one before.

**1. Real meshes, with Nanite.** Everything else needs them: what the plugin draws on the first day is a
Procedural Mesh, which Epic calls experimental and which gets neither Nanite nor Lumen's cards. Export with
the paint in (`export-shapes.mjs --painted --tier ultra --out <a folder>`), import `axes.glb` first (arrows of
1, 2 and 3 m along the file's x, y and z: which way each points in the editor is what the importer does to
everything, and Epic's pages do not say), then the rest, with *Build Nanite* ticked. Make a Blueprint of
`ARtrCraft` and of `ARtrRing`, put the meshes on them, untick *Made By Code*, and name the Blueprints in one of
`ARtrGameMode`. The craft's forty-three meshes go on its forty-three *Parts*, which are named after the same bones and go on being
moved. Cut the Ring's floor and hull into sectors: a single mesh ten kilometres across has a poor
distance field and is never out of view.

**2. Light in real units.** The Sun here is 10 lux, so that the plain plume shows. Once the plume is a real
material, give the Sun 120,000 lux and the exposure a range to match (Epic's Celestial Vault uses −7 to 14
EV100). That is when noon on the runway, the black of space and the lit windows of the Ring at night come
into one scale, and when the picture stops looking like a test. Two traps the plugin has already stepped
round: with a Sky Atmosphere, sunlight on things is worked out for the planet's top unless the light has *Per
Pixel Atmosphere Transmittance* (it has); and two console variables keep the sky from changing method, with a
jump, on the way up (`Config\DefaultEngine.ini`).

**3. Lumen, on the hardware's own ray tracing.** A 4090 has it to spare. In software Lumen sees 200 m, 800 at
most, which inside a ring ten kilometres across is nothing. With hardware ray tracing and
`r.LumenScene.FarField=1` it goes to 10 km, one Ring. Two cautions from Epic's page. Fast motion makes its
scene fall behind, so keep `rtr.Still 1`, which holds the Ring, not the runway, still in the engine's world
once you are near it. And the Ring turns: its floor passes at 221 m/s, and a mesh that moves is lit anew. If
that shows, light the Ring's inside as something that stands still, and turn the sky and the Earth round it.

**4. Shadows.** Virtual Shadow Maps reach about 40 km and cache what does not move. Anything that moves throws
its pages away, and the whole Ring moves. Measure before tuning: `stat gpu`, on the deck, with the Ring's
shadows on and off.

**5. The Earth.** What is here is a sphere of one colour. Two ways on. *Cesium for Unreal* with imagery of
your own on disk, set to a sphere of 6,371 km so that the drawn ground is the flown one (`UNREAL_PORT.md`,
section 5). Or your own: a material on the plugin's ground mesh that samples Blue Marble by latitude and
longitude, which is less to depend on and enough from orbit. For the clouds, a Volumetric Cloud with
`r.VolumetricRenderTarget.Mode 0`, which Epic's page asks for when flying through them and out to space; its
*Tracing Start Max Distance* must be past the horizon, some 2,570 km from orbit, and its slider stops at 500.

**6. The Ring's land, by PCG.** Its surfaces are flat, over X and Y, and will not wrap round a floor that
curves up on both sides. The no-code way is a *Mesh Sampler* on the floor's mesh. The better one is a node of
your own in C++ that places points by arc and width (`rtr::fromFloor` and `rtr::upAt` in `Bridge/Frames.h` are
that arithmetic, tested) and turns each one's up toward the axis. Put its component on `ARtrRing`'s wheel, so
that what grows there turns with it.

**7. The plume and the sound.** Thirty numbers with names go to a Niagara system and a sound each frame
(`Bridge/Effects.h`): `PlumeThrottle`, `PlumeLength`, `PlumeDiamonds`, `SoundRoar`, `SoundWind`. Give the
craft's *Effects* component a system with User parameters of those names and a MetaSound source with inputs
of them. The effects are then told what to do and work nothing out, which is what keeps a flight the same
flight. `web/src/sound-mix.js` is the page's own mix, to start from.

**8. The town's lights.** *MegaLights*, ready for production in 5.8 by Epic's word: thousands of shadowed
lights at a cost that hardly grows, with hardware ray tracing. Its limit is how many overlap in one pixel, so
short ranges and narrow cones.

What to leave until later: World Partition (there is one place, and it moves), physics (the core has it),
and a second renderer for VR.

## 9. How to work on it

- The flight is the core's (`orbit/core`), and Unreal draws it. A change to how it flies is a change to the
  core, tested there; then `Install-Plugin.ps1` again, which takes the new core in and keeps the old plugin in
  `Saved`.
- A change to what is drawn starts from the Picture (`Bridge/Desk.h`): everything an engine needs each frame,
  in centimetres, in Unreal's axes. An actor of your own takes it with one line:

  ```cpp
  URtrSim::Of(this)->OnPicture().AddUObject(this, &AMyActor::Draw);   // void Draw(const rtr::Picture& Picture);
  ```

- Work in the engine's text files goes back to this repository's `orbit/unreal`, where a compiler and its
  tests can hold it without an engine: `ctest -R unreal`.
