// boom_state.h — boom.cpp's state, kept in oc::State so a run replays; it only observes, and is no part of the
// flight's hash. Owned by boom.cpp. MIT.
#pragma once

namespace oc {

struct BoomState {
    int valid;                     // 1 once a step has been seen
    double machLast;               // the last step's
    int crossings;                 // up through Mach 1
    int crossUp;                   // the last crossing's way
    double crossT, crossAlt, crossTas;
};

}   // namespace oc
