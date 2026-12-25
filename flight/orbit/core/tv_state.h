// tv_state.h — tv.cpp's state, kept in oc::State so a run replays. Owned by tv.cpp. All of it is nil while the mode is
// off, the hands are calm and nothing of it is still flying. MIT.
#pragma once

namespace oc {

struct TvState {
    int on;       // the mode, as the pilot set it
    int flying;   // 1 while its law flew the last step: the bells push the way they point (tvDrive)
    int why;      // OC_TV_NO_*: why it did not
    int back;     // 1 while it brings the craft back to where the normal law can have it
    int hang;     // 1 while the craft stands on its thrust and the law keeps its height
    int held;     // 1 while hold is the attitude to keep, hands off; 2 while the stick leads it on
    int free;     // OC_HANDS_*: what the stick asks for when a person flies, as it was set
    int calm;     // 1 while free hands are the calm ones after all: coming in to land, or just off the runway
    int leaves;   // 1 while a person takes off: from the drive opened on the wheels until the tail is clear
    long long step;   // the last step its law flew: a craft docked or wrecked is not flown on
    double up, side, twist;   // rad, the bells on their gimbals: + turns the nose up, the nose right, and, set apart, rolls right
    V3 stick;     // the stick as the law takes it, -1 to 1: x roll, y pitch, z yaw
    Q hold;
    double hangAlt;   // m, the height the hang keeps
    double lever;     // 0 to 1, the pilot's throttle when the hang began
    double pace;      // m/s: the speed a pull with free hands began with, which the drive keeps up
};

}   // namespace oc
