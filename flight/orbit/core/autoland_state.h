// autoland_state.h — autoland.cpp's state, kept in oc::State so a run replays. Owned by autoland.cpp. MIT.
#pragma once

namespace oc {

struct AutolandState {
    int phase;     // OC_AL_PH_*
    int refused;   // OC_AL_NO_* or the deck's OC_DECK_NO_*: why it was last not taken; 0 once it is
};

}   // namespace oc
