// range.h — range.cpp's part for the rest of the core: the mountains (orbit_range.h, handoff/MOUNTAINS.md). One function has their height, for the
// wheels, the wreck, the guard and the page alike.
#pragma once

#include "internal.h"

namespace oc {

bool rangeNear(V3 place, double within);    // whether any of their ground may lie within so many m of a place, Earth-fixed: asked at every step, and cheap
double rangeHeight(V3 place);               // m over the core's sphere there; nought outside them
double rangeMost();                         // m: their highest
double rangeHighest(V3 from, V3 to, double over);   // m: the highest their ground is on the straight way between two places a hundred metres or so apart, no crest left out; or, where it is nowhere over `over`, no more than that

struct RangeMap { double x, y; };
RangeMap rangeMap(V3 place);                // where a place, Earth-fixed, is on the Range's own map
V3 rangePlace(double x, double y);          // and the way there from the Earth's centre, Earth-fixed, unit
double rangeGround(double x, double y);     // m: the height there

}   // namespace oc
