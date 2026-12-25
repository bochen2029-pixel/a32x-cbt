// tv_internal.h — thrust vectoring's law under another hand than the pilot's: what a crew that flies by it (show.cpp) and the
// guard (guard.cpp) may ask of tv.cpp, which has it all, with why. Not for the page: orbit_tv.h is the interface. MIT.
#pragma once

#include "internal.h"

namespace oc {
namespace tv {

// The bells: how far behind the centre of mass and to each side of it they stand, m; how far they turn any way, rad, and how
// fast, rad/s. The lift nozzle: how far ahead, m, and the bells' share of the swivelled thrust. tv.cpp has why.
const double BELL_AFT = 16.3, BELL_OUT = 1.35;
const double GIMBAL_MAX = OC_TV_GIMBAL_DEG * D2R, GIMBAL_RATE = OC_TV_GIMBAL_DPS * D2R;
const double CLEAR_M = 13.0;   // m of height before the mode takes up: the wheels ten metres off the runway
const double LIFT_AHEAD = 10.0, BELL_DOWN = LIFT_AHEAD / (LIFT_AHEAD + BELL_AFT);
const double TWIST_KEPT = 5 * D2R;   // of a bell's travel, for the roll

void fly(State& s, const Local& L, const Controls& h, double* throttle);   // a step of the pilot's law for this stick, the lever in throttle
void steer(State& s, const Local& L, V3 rates, double load);               // a step at these body rates, within this load, g, on the wing
void turn(State& s, const Local& L, V3 moment);                            // a step with this moment on the craft, N m, body axes, as near as all it has comes to it (guard.cpp)
bool bringBack(State& s, const Local& L, double* throttle);                // the way back to level flight: true while it flies
double wingsGive(const State& s, const Local& L, double alpha);            // m/s2 of lift at this attack
double hover(const State& s);                                              // the throttle whose thrust is the craft's weight

}   // namespace tv
}   // namespace oc
