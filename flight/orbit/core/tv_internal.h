// tv_internal.h — thrust vectoring's law under another hand than the pilot's: what a crew that flies by it (show.cpp) may
// ask of tv.cpp, which has it all, with why. Not for the page: orbit_tv.h is the interface. MIT.
#pragma once

#include "internal.h"

namespace oc {
namespace tv {

void fly(State& s, const Local& L, const Controls& h, double* throttle);   // a step of the pilot's law for this stick, the lever in throttle
void steer(State& s, const Local& L, V3 rates, double load);               // a step at these body rates, within this load, g, on the wing
bool bringBack(State& s, const Local& L, double* throttle);                // the way back to level flight: true while it flies
double wingsGive(const State& s, const Local& L, double alpha);            // m/s2 of lift at this attack
double hover(const State& s);                                              // the throttle whose thrust is the craft's weight

}   // namespace tv
}   // namespace oc
