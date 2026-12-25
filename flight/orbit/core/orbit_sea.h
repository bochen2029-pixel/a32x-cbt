// orbit_sea.h — the Gulf: a sea that moves and is solid, off Texas's coast some 450 km south-south-east of 17C (handoff/OCEAN.md).
//
// The surface is a function of the place and of the flight's time, and of nothing else: no state but when the great wave was let go.
// What is solid is the swell and the longer of the wind's own waves, OC_SEA_WAVES of them, each a deep-water wave of its own length, going
// its own way at the speed its length gives it, and their crests sharpened as Stokes's second order has them. The page draws the same
// ones from the same numbers (oc_sea_waves_out), and lays the small ones, which are paint, on them. They are full for some 300 km round the
// platform, die away before the shore and out to 450 km, and everywhere else the sea lies still, as it always has here.
//
// THE GREAT WAVE. oc_wave lets one go: a single hill of water OC_GREAT_M high and some twenty kilometres from side to side, that comes in from the
// deep to the platform and goes on to the shore. In the deep it is the solitary wave of a hundred and fifty metres of water: its shape and its
// pace, 49.9 m/s, are the third-order solution's (Grimshaw 1971; Fenton 1972), and it goes on for as long as the ground lies level.
// Ahead of it the sea draws down by OC_GREAT_DRAW_M, which is chosen, for the wonder of it (a tsunami may come trough first; a solitary wave does not).
// Off the shore, where the ground rises, it steepens, breaks, and comes in over the beach as a wall of white water a quarter as high.
// The water it passes through is lifted and carried on some three hundred metres, and the other waves ride on it.
//
// A craft that goes into the water is a wreck, on its wheels or off them: water bears no wheels. The guard (orbit_guard.h) keeps a craft
// it watches off it, over the highest crests it may meet, not over each.
//
// The Gulf's own level: metres east and north of the platform on the plane that touches the Earth there, a place carried straight down
// onto it (so 100 km out it is a hundredth of a per cent short). Everything here is chosen, but the waves' speeds, which are water's. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_GULF_LAT 28.79          /* degrees: the platform, and the middle of the Gulf's own level */
#define OC_GULF_LON (-94.53)
#define OC_GULF_SHORE_DEG 320.0    /* from it, the way to the shore and the way the great wave goes: from north, clockwise */
#define OC_GULF_SHORE_M 60000.0    /* m: and how far off the beach is */
#define OC_GULF_DEPTH_M 150.0      /* m of water under the platform and out from it */

/* the waves that are solid, the longest first: OC_WAVE_FIELDS numbers each. A crest stands where
   EAST x + NORTH y - TURNS t + PHASE is a whole number of turns, x and y m on the Gulf's level, t the flight's time, s */
#define OC_SEA_WAVES 14
enum {
    OC_WAVE_EAST = 0,              /* rad/m */
    OC_WAVE_NORTH,
    OC_WAVE_TALL,                  /* m, from the still level to the crest */
    OC_WAVE_TURNS,                 /* rad/s */
    OC_WAVE_PHASE,                 /* rad */
    OC_WAVE_FIELDS
};
const double* oc_sea_waves_out(void);
int oc_sea_waves_out_len(void);

/* Let the great wave go, for its crest to be at the platform so many seconds from now, from OC_WAVE_SOON to OC_WAVE_LATE; it rises
   out of the sea over its first half minute, as far off as it then has to be. Nought takes it away. 1 if so; 0, and nothing changed,
   for a time it will not take. A new flight, and a start point, begin without it. */
int oc_wave(double seconds);
#define OC_WAVE_SOON 30.0          /* s */
#define OC_WAVE_LATE 3600.0
#define OC_GREAT_M 110.0           /* m: its height in the deep, its middle */
#define OC_GREAT_DRAW_M 16.0       /* m: how far the sea draws down before it */
#define OC_GREAT_FULL_M 4500.0     /* m from its middle to either side: as high as it is; */
#define OC_GREAT_GONE_M 11000.0    /* and nothing of it */
#define OC_GREAT_BOW_M 45000.0     /* m: its crest is bowed, the middle ahead, on a circle so wide */

/* indices into oc_sea_out() */
enum {
    OC_SEA_NEAR = 0,               /* 0 to 1: how much of the waves there is where the craft is; 0 where the sea lies still, or there is none */
    OC_SEA_HEIGHT,                 /* m: the water under the craft, over the core's sphere */
    OC_SEA_OVER,                   /* m: the craft's centre of mass over it */
    OC_SEA_X,                      /* m: the craft on the Gulf's level, east of the platform */
    OC_SEA_Y,                      /* and north */
    OC_SEA_MOST,                   /* m: no crest of these waves stands higher, the great one's while there is one included */
    OC_SEA_WAVE,                   /* 1 while the great wave is on its way or passing, 0 with none, or once it is spent */
    OC_SEA_WAVE_ETA,               /* s until its crest is at the platform; under nought, since */
    OC_SEA_WAVE_AWAY,              /* m, along the way it goes, from its crest to the craft: under nought once it has gone by */
    OC_SEA_WAVE_HIGH,              /* m: how high it is now, its middle, over the still level */
    OC_SEA_WAVE_PACE,              /* m/s: how fast its crest goes */
    /* what the page draws it by (its shape: sea.cpp, greatAt) */
    OC_SEA_WAVE_CREST,             /* m: its middle's crest, from the platform along the way to the shore */
    OC_SEA_WAVE_FRONT,             /* m: the length its front is measured in, */
    OC_SEA_WAVE_BACK,              /* and its back */
    OC_SEA_WAVE_DRAW,              /* m: how far the sea is drawn down before it, */
    OC_SEA_WAVE_DRAW_AT,           /* m ahead of the crest where that is most, */
    OC_SEA_WAVE_DRAW_LONG,         /* m: and the length it is measured in */
    OC_SEA_WAVE_BREAKS,            /* 0 to 1: how far it has broken */
    OC_SEA_COUNT
};
const double* oc_sea_out(void);
int oc_sea_out_len(void);

/* The water's height at a place now, m over the core's sphere: for the page's eye, its spray, its boats, and for tests. */
double oc_sea_at(double lat_deg, double lon_deg);
/* The same on the Gulf's level, at any time. */
double oc_sea_level_at(double x, double y, double t);
/* The great wave alone, at a time: m of it at so many m along the way to the shore from the platform and so many to the right of that way. */
double oc_wave_at(double along, double aside, double t);

#ifdef __cplusplus
}
#endif
