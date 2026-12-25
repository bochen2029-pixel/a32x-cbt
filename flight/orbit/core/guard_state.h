// guard_state.h — guard.cpp's state, kept in oc::State so a run replays. Owned by guard.cpp. All of it is nil while the
// guard is off. MIT.
#pragma once

namespace oc {

struct GuardState {
    int on;            // the pilot's switch (oc_guard): off at reset
    int flying;        // 1 while it has the craft
    int doing;         // OC_GUARD_DO_*: what it is doing with it
    int plan;          // what the recovery is after, while it flies: away, a landing, a glide to one
    int way;           // and which of its ways it was judged by, slow: by the wing or on the drive
    int round;         // the way round it rolls from near upside down: 1 right, -1 left, 0 not chosen yet
    int silent;        // OC_GUARD_NO_*: why it is not watching, while it is on
    int hopeless;      // 1 while even its recovery does not clear the ground from here
    int vectored;      // 1 if thrust vectoring had the craft when it last looked: such hands can use up the clearance faster
    int minds;         // who it answers for: 1 a person; 2 a crew they have called, until the ground is out of its reach; 0 nobody
    int saves;         // how often it has taken the craft since the flight began
    long long next;    // the step before which nothing the pilot does can use up what is left, so it need not look
    long long since;   // the step it last took the craft, or gave it back
    double low;        // m: the least clearance of the recovery it would fly, when it last looked
    double keep;       // m: the clearance it kept then
    double load;       // g: the most it has pulled in this recovery
};

}   // namespace oc
