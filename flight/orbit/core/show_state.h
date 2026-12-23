// show_state.h — show.cpp's state, kept in oc::State so a run replays. Owned by show.cpp. MIT.
#pragma once

namespace oc {

struct ShowState {
    int figure;      // OC_SHOW_*: the one flown, or the one the craft is being brought to
    int part;        // of the figure, from 1; 0 while the craft is brought to its start, -1 while it settles after it, -2 while it turns back
    int number;      // which figure it is, from 1
    int way;         // 1 along the display's line, -1 back along it
    int refused;     // OC_SHOW_NO_*
    int tvWas;       // the pilot's thrust vectoring as the display found it
    long long began, since;   // the steps the figure and its part began at
    double turned;   // rad, about the axis the part turns about
    double line;     // rad: the line's heading
    double floor;    // m added to every figure's height, for a display begun up in the air
    double mark;     // what the part has to remember
    V3 centre;       // the point it is flown over, site frame
};

}   // namespace oc
