// ring_guard_state.h — ring_guard.cpp's state, kept in oc::State so a run replays. Owned by ring_guard.cpp. All of it is nil while
// the guard is off, or far from the Ring. MIT.
#pragma once

namespace oc {

struct RingGuardState {
    int kind;       // the recovery it would fly from here, or is flying: ring_guard.cpp's Way
    double to[3];   // and where that goes: a place or a way, from the Ring's centre, not turning
    double turn;    // and the throttle it turns the craft by
    int off;        // OC_DOCK_HIT_*: what it keeps the craft from
    int looked;     // the candidate it tried last, so that the next look goes on from there
    double askew;   // rad: how far the craft lay from the attitude the recovery wanted, a step ago
    int lasts;      // steps the recovery took, when it last looked
    double lows;    // m: the clearance when it last looked, and
    double spare;   // m more than the clearance it needs; 999: nothing near
    double going;   // m/s: how fast that has been going, smoothed
    long long at;   // the step of that look
};

}   // namespace oc
