// tv_state.h — tv.cpp's state, kept in oc::State so a run replays. Owned by tv.cpp. MIT.
#pragma once

namespace oc {

struct TvState {
    int on;       // the mode, as the pilot set it
    int flying;   // 1 while its law flew the last step
    int why;      // OC_TV_NO_*: why it did not
};

}   // namespace oc
