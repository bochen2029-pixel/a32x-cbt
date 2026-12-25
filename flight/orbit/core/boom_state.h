// boom_state.h — boom.cpp's state, kept in oc::State so a run replays; it only observes, and is no part of the
// flight's hash (oc_boom_hash is its own). Owned by boom.cpp. MIT.
#pragma once

namespace oc {

const int BOOM_QUEUE = 4;   // shock waves on their way to one listener at once: a craft speeding up sends it two

struct BoomArrival {
    double t;              // s: when its bow shock comes; 0 none
    double dur, dp, lead;  // s from bow to tail shock; Pa; s: how long after the bow shock its sound itself would have come
    double focus, left;    // times harder than from a craft flying straight and steady; s: when it left the craft
    double az, el;         // rad: where it comes from
    int kind;              // OC_BOOM_KIND_*
};

struct BoomEar {
    int on, lit;           // lit: the last look found a ray to it
    double lat, lon, h;    // rad, rad, m
    double t;              // s: when that look was,
    double at, close;      // when the sound that left then arrives, and how fast that hour goes by,
    double sx, sy;         // its ray's slowness, s/m on the ground, where the next look starts from,
    double x, y, z;        // m: the way from the craft to it on the ground, east and north, and the craft's height
    double ve, vn, vu;     // m/s: the craft's velocity over the ground,
    double spread, az, el; // m; rad
    int heard, waiting;    // shock waves gone by, and queued, the soonest first
    BoomArrival last, next[BOOM_QUEUE];
};

struct BoomState {
    int valid;                     // 1 once a step has been seen in the air it is in:
    int air;                       // 2 the open Ring's, 1 the Earth's, 0 none to speak of
    double machLast;               // the last step's
    double veLast, vnLast, vuLast; // m/s: its velocity over the ground, for
    double ae, an, au;             // m/s2: how it changes, smoothed
    int super, armed;              // past Mach 1 as counted; and far enough from it since for the next passing to count at once
    int crossings, downs;          // up through Mach 1, and back down
    int crossUp;                   // the last crossing's way
    double crossT, crossAlt, crossTas, crossLat, crossLon, crossTemp, crossSound, crossQbar;
    double pass[8];                // the last passing of Mach 1, counted or not: the same eight
    BoomEar ear[3];                // OC_BOOM_EARS
};

}   // namespace oc
