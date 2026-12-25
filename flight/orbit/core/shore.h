// shore.h — shore.cpp's part for the rest of the core: the island on the Gulf's shore (orbit_shore.h).
#pragma once

#include "internal.h"
#include "rig.h"

namespace oc {

const double SHORE_MOST = 12;                  // m: none of its ground is higher
double shoreSurf(double along, double aside, double t);   // m: the surf at a place on the Gulf's level, m along and aside, and a time (sea.cpp adds it to the sea)
const double SURF_FROM = 58500;                // m along: there is none this side of it
double shoreCoast(double aside);               // m along: where the mainland begins
double shoreLand(V3 place);                    // m over the core's sphere: its ground under a place, Earth-fixed; a thousand under where there is none of it
bool shoreNear(V3 place, double within);       // whether any of it may lie within so many m of a place
bool shoreMain(V3 place);                      // whether a place in the sea's reach is no sea at all, but the land behind the bay, or another of the Gulf's coasts
bool shoreGone(double t);                      // whether the great wave has been over it
int shoreBoxes(const RigBox** boxes);          // what stands on it, along from its own middle
bool shoreStays(const RigBox& b);              // whether that stands when the wave has gone over
void shoreWays(V3* along, V3* aside, V3* up);  // its own ways at its middle, Earth-fixed

}   // namespace oc
