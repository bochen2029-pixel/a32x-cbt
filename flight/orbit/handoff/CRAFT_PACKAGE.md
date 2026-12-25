# The craft, packed for another project

Asked for by the owner on 2026-12-24, not in a hurry. They have another project on their own PC, in Unreal Engine, with a whole Earth in it, on which an AI
agent works. They want one zip to feed to that agent, so that it can build this spaceplane there as a hidden extra: flown by hand in first or third person, with
all of it: the fly-by-wire, the not crashing, the thrust vectoring, the lot. It need not be this code line for line: what counts is what carries over, the ideas,
the logic, the mathematics, the physics, and **the shape**, which they like very much as it is now, the way one likes the clay model of a car.
In Unreal all of it is C++, and can be the faster for it. (Their project is their own: it is not named or described in this public repository.)

## What is in the zip

1. **`START_HERE.md`**, written to that agent: what this is, what is proven and how, what never has been (nothing here has been compiled by Unreal), and the way to
   do it in steps, each with a check that can fail. With what a guest in somebody's project has to mind: no game mode, level or settings of its own; one
   thing to spawn and one call to begin and to end; the camera, the input and the sky handed back as they were found; a project that ends at the
   first touch of a key must be told not to while the craft is flown.
2. **`Craft/`, the shape.** `spaceplane.glb`: the page's own craft with its moving parts as nodes with their names, pivots and axes (elevons, rudders, bells, swivel,
   legs, doors), at each of the page's levels of detail; its paint, which the page works out in a shader, baked to pictures (colour, normal, roughness with
   metal and shade, glow), large enough to stand beside. `spaceplane-clay.glb` and `.obj`: the bare form in one matt material, for its lines. Its
   measures as data: length, span, area, the hull's outline as convex pieces for collisions, wheels, bells, eye points for the cockpit and the chase. Pictures from
   all sides, painted and in clay.
3. **`Flight/`, the core**: C++17 with no engine in it, as it stands in `core/`, whole, with the Ring's parts asleep: one copy that proves itself by its hash is
   worth more than a smaller one that cannot. With the doors a guest needs: begin anywhere on the Earth at a place, a heading, a height and a speed; the
   ground's height asked of the host.
4. **`Unreal/`, the plugin cut down to the craft**: a pawn that can be dropped into any map, first and third person, keyboard, mouse and pad, the head-up display, the
   plume, the vapour, the sonic boom, the guard's signs; a console command that starts it. **For Unreal Engine 5.8, exactly** (the owner,
   2026-12-24): what 5.8's documentation says is what is written, with no second way for other versions.
5. **`Boom/`, the sonic boom, whole** (the owner asked for this by name, 2026-12-24): every time the craft passes Mach 1 upward there, it has to go off there as it does here,
   seen, heard and felt. So not only the core's part of it (when, by the air's temperature at that height; how strong; when an ear on the ground hears it), but:
   - **the event as a timetable**, from Mach 0.94 to the calm after it: what each part does when, as curves in a file that a program reads, the same that the page plays;
   - **the picture as parts Unreal has**: the vapour's collar and disc, the two shells with the world bent behind them, the flash, the blur outward and the split of
     colour as the shells pass the eye, the ring over the clouds, the cone that stays: for each its geometry, its material written out for Unreal (the shader's mathematics as
     HLSL for a custom node, the parameters it is driven by), and where it goes in the frame (translucent, distortion, post process); done in the plugin as far as C++ can
     make it without the editor, and the rest as steps a hand can follow;
   - **the shake and the camera**, as curves; for the cockpit and for the chase;
   - **the sound as files to play**: nose crack, tail crack, the weight under each, the long roll, the cockpit's two slams, the quiet after, the ground's double boom, rendered from the page's
     own synthesis at 48 kHz for several heights, as separate layers with the times and levels to mix them by, so that nothing of it depends on a browser; and how it is
     synthesised, for whoever would rather make it live;
   - a film of the page's own, with its sound, to hold it against.
6. **`Ideas/`**: each idea on a page or two in plain words with its formulas and its numbers, so that an agent could write its own from them: a fighter's hands (rates, no
   limits); the promise the guard keeps and why it holds (a step stands only if a way out remains from where it leads); the recovery; what the craft does past
   the stall; how the bells, the swivel and the small thrusters share a turn; the speed of sound by the air's temperature, and the boom; the plume by the
   pressure; frames, steps and the drawing between them.
7. **`Proof/`**: flights recorded from the core at fifty steps a second, hands and all: a climb, a loop, a stall and what follows, a dive the guard ends, a passage of Mach 1, a landing; and
   a small program that flies them again and says where it parted. For a port: how near is near enough, by quantity.
8. `LICENSE` (MIT) and what came from where.

## How

One script makes it from the tree as it stands (`flight/orbit/unreal/tools/`), so that it can be made again when the hands, the guard, the boom and the paint are finished; the
zip itself is not committed. A test unpacks it into an empty folder, builds `Flight/` with a compiler and nothing else, flies `Proof/`, and reads the shapes back.

The ground's height is a door the integrating session is making in the core now (`core/skyline.cpp`, `orbit_skyline.h`): `oc_ground_by(height, who)`, where the host's
function gives the metres over the core's sphere at a latitude and a longitude, in degrees; it is asked some tens of times a step, on the thread that steps the
core: a grid of heights kept round the craft serves it, a trace into the engine's world does not. The guard then keeps off hills as off the ground.

## Who

The unreal lane. A first zip from what is there now, then the last one when `FREE_HANDS.md` and `BOOM.md` are done and merged.
