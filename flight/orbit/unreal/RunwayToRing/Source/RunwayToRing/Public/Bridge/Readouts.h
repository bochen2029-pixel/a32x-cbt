// Readouts.h - everything the core says of itself after a step, copied out by value.
//
// The core keeps its readouts in blocks of doubles that are good until its next call (orbit_core.h and the parts'
// headers beside it). A Snapshot is a copy of them all, so the thread that flies hands the game a thing the game
// can keep, and nothing of the core's is ever read from another thread. The blocks are as long as the headers say
// (OC_COUNT, OC_DOCK_COUNT, ...): a readout added to a part of the core is in the Snapshot when the plugin is
// compiled next, and read by its own name: s.deck[OC_DECK_HEIGHT]. MIT.
#pragma once

#include "Api.h"
#include "Maths.h"

#include "orbit_autoland.h"
#include "orbit_boom.h"
#include "orbit_core.h"
#include "orbit_craft.h"
#include "orbit_deck.h"
#include "orbit_dock.h"
#include "orbit_fd.h"
#include "orbit_guard.h"
#include "orbit_return.h"
#include "orbit_rig.h"
#include "orbit_ring_air.h"
#include "orbit_scene.h"
#include "orbit_sea.h"
#include "orbit_show.h"
#include "orbit_skyline.h"
#include "orbit_sky.h"
#include "orbit_tv.h"
#include "orbit_walk.h"
#include "orbit_wind.h"

#include <string>
#include <type_traits>

namespace rtr {

constexpr int TOWERS_MOST = 160;   // of the downtowns' (orbit_skyline.h): there are fewer

struct Snapshot {
    long long step = 0;     // steps since this flight began
    unsigned flight = 0;    // which flight it is of, counted up at every start: nothing is drawn between two flights
    int walking = 0;        // 1 while a person is walking the Ring and the walk's steps go with the flight's

    double out[OC_COUNT] = {};
    double dock[OC_DOCK_COUNT] = {};
    double deck[OC_DECK_COUNT] = {};
    double ret[OC_RET_COUNT] = {};
    double sky[OC_SKY_COUNT] = {};
    double wind[OC_WIND_COUNT] = {};
    double rig[OC_RIG_COUNT] = {};   // the craft against the platform's landing deck (orbit_rig.h); its boxes are oc_rig_boxes_out's
    double sea[OC_SEA_COUNT] = {};   // the Gulf's water where the craft is (orbit_sea.h); its waves are oc_sea_waves_out's, the same all day
    double ringAir[OC_RA_COUNT] = {};
    double autoland[OC_AL_COUNT] = {};
    double tv[OC_TV_COUNT] = {};
    double show[OC_SHOW_COUNT] = {};
    int towers = 0;         // the boxes of the downtowns within sight of the start point, which are solid
    double tower[TOWERS_MOST][OC_TOWER_FIELDS] = {};
    double guard[OC_GUARD_COUNT] = {};
    double boom[OC_BOOM_COUNT] = {};
    double ears[OC_BOOM_EARS * OC_BOOM_EAR_COUNT] = {};   // the sonic boom's listeners, one after another (orbit_boom.h)
    double parts[OC_CRAFT_COUNT] = {};                    // what the craft's own surfaces and thrusters are doing (orbit_craft.h)
    double walk[OC_WALK_COUNT] = {};
    int walkRefusal = 0;           // OC_WALK_NO_*: what stands in the way of stepping out of the craft onto the deck now
    double r[3] = {}, v[3] = {};   // the place and velocity among the stars, m and m/s

    // the ones the View asks for most, in the site's axes: east, north, up at the start point, metres
    Vec3 craft() const { return {out[OC_SITE_E], out[OC_SITE_N], out[OC_SITE_U]}; }
    Quat turn() const { return {out[OC_QW], out[OC_QX], out[OC_QY], out[OC_QZ]}; }   // body to site
    Vec3 ring() const { return {out[OC_RING_E], out[OC_RING_N], out[OC_RING_U]}; }
    Vec3 ringAxis() const { return {out[OC_RING_AX_E], out[OC_RING_AX_N], out[OC_RING_AX_U]}; }
    Vec3 ringRef() const { return {out[OC_RING_REF_E], out[OC_RING_REF_N], out[OC_RING_REF_U]}; }
    Vec3 sun() const { return {out[OC_SUN_E], out[OC_SUN_N], out[OC_SUN_U]}; }
    Vec3 relative() const { return {out[OC_VREL_E], out[OC_VREL_N], out[OC_VREL_U]}; }   // to the Ring, m/s
};
static_assert(std::is_trivially_copyable<Snapshot>::value, "a Snapshot crosses between threads as bytes");

// A readout that is a whole number (a phase, a mode, a flag), as one.
inline int whole(double readout) { return (int)std::lround(readout); }

// The core's readouts as they stand. On the core's own thread, between its calls.
RTR_API void read(Snapshot* s);

// Whether the core linked in has blocks as long as the headers this was compiled with say. A library built from
// other headers would be read out of step; it is refused, with the block's name, before anything flies.
RTR_API bool blocksAgree(std::string* why);

}   // namespace rtr
