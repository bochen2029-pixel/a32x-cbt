// rig.h — rig.cpp's part for the rest of the core: the platform (orbit_rig.h).
#pragma once

#include "internal.h"

namespace oc {

struct RigBox { double along, aside, long_, wide, low, top; int kind; };
int rigBoxes(const RigBox** boxes);            // all there are, whole or broken
bool rigGone(double t);                        // whether the great wave has been over it
bool rigNear(V3 place, double within, double t);   // whether the landing deck is there, and may lie within so many m of a place
bool rigDeck(V3 place, double t);              // whether a place, Earth-fixed, lies over the landing deck, and no more than a leg's travel under its top

}   // namespace oc
