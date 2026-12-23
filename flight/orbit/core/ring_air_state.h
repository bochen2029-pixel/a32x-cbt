// ring_air_state.h — the open Ring's state, kept in oc::State so a run replays. Owned by ring_air.cpp. MIT.
#pragma once

namespace oc {

struct RingAirState {
    int open;          // OC_WORLD_*: which world this flight is in
    double suckOff;    // the jets' suck-down as it is over what its law, which the crew knows, says, less one: a test's (oc_ring_air_disturb)
};

}   // namespace oc
