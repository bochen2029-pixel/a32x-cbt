// ring_air_state.h — the open Ring's state, kept in oc::State so a run replays. Owned by ring_air.cpp. MIT.
#pragma once

namespace oc {

struct RingAirState {
    int open;   // OC_WORLD_*: which world this flight is in
};

}   // namespace oc
