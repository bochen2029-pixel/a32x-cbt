// skyline.h — skyline.cpp's part for the rest of the core: the towers (orbit_skyline.h) as a thing to be flown into.
#pragma once

#include "internal.h"

namespace oc {

// Axes that stay with the start point: east, north and up there, from the ground under it. The towers stand up along the last, as
// the page draws them: a quarter of a degree off their own plumb line, at the furthest.
V3 fromStart(V3 place);                     // of a place, Earth-fixed
V3 alongStart(V3 way);                      // of a way, Earth-fixed
V3 earthFixed(V3 x, double t);              // of a thing in the core's own axes, at a time

struct Posed { V3 at, x, y, z; };           // a craft in those axes: its centre of mass, and its nose, right wing and belly ways

// A town stands along ways of its own: a downtown along those above, the platform in the Gulf (orbit_rig.h) along the way to the shore. What follows is given and asked in them.
int townAbout(V3 place, double within, double t);   // the town whose towers may stand within so many m over the ground of a place, Earth-fixed, at a time; -1 none
V3 inTown(int town, V3 place);              // a place, Earth-fixed, in a town's own ways, z from the ground there; with none, in the start point's
V3 alongTown(int town, V3 way);
bool townHome(int town);                    // whether those are the start point's
double townTall(int town);                  // m: the top of its tallest, over the start point's level
double clearOfTowers(int town, const Posed& craft, double most);   // m from the nearest of the craft's outermost points to the nearest wall or roof, under nought inside; no more than `most`, and never more than it is
double overRoofs(int town, V3 at, V3 v, double within, double side, double over);   // how steep the way has to be, height over distance, to pass this much over whatever tower stands in it within so many m and no further off to the side than that; 0 with none
bool amongTowers(int town, V3 at, double within, double over);   // whether one stands this near on any side, higher than here less this much
bool hitsTower(const State& s);
bool hitsHill(const State& s);              // whether a wing, the nose, the back or the tail is in ground that is not flat
double clearOfHills(V3 place, double high, V3 x, V3 y, V3 z, double t, double bells, double most);   // m from the nearest of the craft's outermost points down to the ground under it, for its centre of mass over a place, so high over the sphere, and its nose, right wing and belly ways, Earth-fixed; the bells' mouths let so far lower than the rest; no more than `most`
double treetops(V3 at);                     // m: how high the houses and the trees may stand here

// groundHeight (internal.h) is the surface there is at a place and a time: the host's if it has given one (oc_ground_by), else the higher
// of the mountains (range.h) and the water (sea.h). Whoever asks for it asks these first, for where all is flat they cost nothing.
bool groundUneven(V3 place, double within);  // whether any of it may be other than flat within so many m of a place, Earth-fixed
double groundMost(V3 place, double within);  // m: the highest it may be there
double groundHighest(V3 from, V3 to, double t, double over);   // m: the highest it is on the way between two places a hundred metres or so apart, so that no crest stands between two looks at it; where that is not over `over`, any height that is not
// And as the guard has it, which cannot go by each wave: hills to be gone over one by one, or a level, which over the sea lies among its highest crests.
bool groundHilly(V3 place, double within, double t);
double groundLevel(V3 place, double within);
double groundKept(V3 place, double t);
bool groundWater(V3 place, double t);        // whether what lies under a place is a sea that moves, and no deck over it
void skylineReset(const Site& at);          // the towers, for a start point
void skylineNone();                         // and none, nor trees, mountains or sea, until the next: on a host's Earth (oc_begin)
bool skylineOwn();                          // whether it is this Earth's, or a host's

}   // namespace oc
