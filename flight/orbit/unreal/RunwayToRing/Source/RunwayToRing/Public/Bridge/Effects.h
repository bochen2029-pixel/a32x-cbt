// Effects.h - the plume, the dust and the sound as numbers, for a particle system and a sound graph to take by name.
//
// Every number is worked out here from the readouts, so an effect made in the engine is an observer: it draws and
// plays what it is told, and computes nothing of the flight. The plume is the page's (web/src/craft-shape.js, plume),
// with the pressure round the nozzle from whichever air it is in; the sound's levels are the page's mix
// (web/src/sound-mix.js, mix), each a share of the drive's roar at full power at sea level, which is 1. MIT.
#pragma once

#include "Api.h"
#include "Air.h"
#include "Moment.h"
#include "Readouts.h"

namespace rtr {

struct Plume {
    double throttle = 0;     // 0 to 1, what the drive gives
    double vacuum = 0;       // 0 in the air at sea level, 1 in none
    double length = 0;       // m, how far its glow reaches
    double radius = 0;       // m, how wide
    double diamonds = 0;     // 0 to 1, how strong the shock diamonds are
    double spacing = 0;      // m between them
    double swivel = 0;       // degrees: the nozzle, 0 aft to 90 straight down
    double pressure = 0;     // Pa round the nozzle
    double ratio = 0;        // the exhaust's pressure at the nozzle over that; the plume fans out over 1. OPEN in vacuum
    double dust = 0;         // 0 to 1: lifted off the deck's plating or the ground, where there is air and the jet meets it
    double heat = 0;         // 0 to 1: how brightly the bells glow inside
};
constexpr double EXIT_PRESSURE_PA = 70000;   // chosen: the bells' own, so that the flow is a little over-expanded at sea level
constexpr double RATIO_OPEN = 1e6;           // what `ratio` reads where there is nothing round the nozzle

RTR_API Plume plume(const Snapshot& s);

// Where a cone that stands for the plume goes (coneShape, Shapes.h: along -X, a metre long and a metre in radius at its
// mouth), in the craft's actor: at a duct's mouth (Rig.h, ductMouth), blowing the way it points.
struct PlumePlace {
    Pose at;
    Vec3 stretch;      // along the cone, and across it
};
inline PlumePlace plumePlace(const Plume& p, const Pose& mouth) { return {mouth, {p.length, p.radius, p.radius}}; }

// The loudness of each voice, 0 to about 1, and the pitches that move. `aboard` 1: the ear is in the cabin, and hears
// the structure; 0: a camera outside, which hears only what the air carries to it.
struct Sound {
    double roar = 0, roarHz = 0;         // the drive through the air
    double crackle = 0;                  // its shocklets
    double rumble = 0, hum = 0, humHz = 0;   // the drive through the structure, there with or without air
    double wind = 0, windHz = 0;         // the air over the skin
    double buffet = 0;                   // a wing past its smooth angle, and the shudder at Mach 1
    double plasma = 0;                   // an entry
    double thrusters = 0;                // the small ones
    double roll = 0, rollHz = 0;         // the tyres
    double hover = 0, whine = 0, whineHz = 0;   // the swivelled drive and the lift jet
    double fans = 0;                     // the cabin
    double air = 0;                      // 0 to 1: how much sound the air round the craft carries, its density over the floor's
    double master = 0;                   // the clock's rate: quieter at each doubling, silent from 50 times
    double aboard = 1;
};
// before and now: two steps' readouts, for what only a change shows. warp: the clock's rate.
RTR_API Sound sound(const Snapshot& before, const Snapshot& now, bool aboard, double warp);

// Both as a flat list of names and floats, which is how an engine's parameters are set: the same names for a Niagara
// system's user parameters and a MetaSound source's inputs. The names never change; the values are filled by values().
constexpr int EFFECTS = 30;
RTR_API const char* const* effectNames();
RTR_API void effectValues(const Plume& p, const Sound& s, float out[EFFECTS]);

}   // namespace rtr
