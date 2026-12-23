// autoland_internal.h — what the core's own parts and its tests may ask of the autoland (autoland.cpp) besides its
// interface (orbit_autoland.h): the schedule down the path, and the craft put on it at the fix. MIT.
#pragma once

#include "internal.h"

namespace oc {

// The schedule at tau seconds to go to the hover point: metres of the floor's arc still to go, the rate that falls at
// (m/s), how fast that rate falls (m/s2), and the delta-v from there to the hover point (m/s).
struct Schedule { double s, u, a, dv; };
Schedule autolandSchedule(double tau);
double autolandToGo(double s);   // the seconds to go where s metres of arc are left; 0 over the pad and past it
double autolandFixOut();         // m: the fix's distance from the pad, along the floor

// The craft on the path at the fix for a pad, flying it as the autoland would, which has it (OC_AUTO_AUTOLAND, FINAL):
// its place, velocity, attitude, swivel and thrust. What else the state holds, its propellant among it, is as it was.
// False, and nothing changed, where the autoland is refused: the Ring roofed, no such pad.
bool autolandAtFix(State& s, int pad);

}   // namespace oc
