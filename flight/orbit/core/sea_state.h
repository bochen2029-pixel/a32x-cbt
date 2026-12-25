// sea_state.h — sea.cpp's state, kept in oc::State so a run replays: when the great wave was let go, and nothing else, for the sea is a
// function of place and time (orbit_sea.h). MIT.
#pragma once

namespace oc {

struct SeaState {
    int wave;          // 1 once the great wave has been let go
    double waveFrom;   // s, the flight's time: when that was; it rises out of the sea from then
    double waveAt;     // s: when its crest comes to the platform
};

}   // namespace oc
