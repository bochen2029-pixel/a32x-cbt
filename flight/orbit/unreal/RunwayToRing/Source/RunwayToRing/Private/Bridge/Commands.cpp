// Commands.cpp - see Bridge/Commands.h. MIT.

#include "Bridge/Commands.h"
#include "Bridge/Readouts.h"

#include <cmath>
#include <cstring>

#include "../Quiet.h"

namespace rtr {

namespace {

struct Known {
    const char* name;
    int arguments;
};
// in the order of Call
const Known KNOWN[] = {
    {"start", 5}, {"scene", 1}, {"controls", 9}, {"auto", 1}, {"sas", 1}, {"undock", 0}, {"director", 1}, {"vectoring", 1},
    {"wind", 2}, {"world", 1}, {"epoch", 1}, {"walk", 1}, {"walk-from", 1}, {"walk-put", 2}, {"walk-controls", 7}, {"walk-ball", 2},
    {"deck-disturb", 6}, {"return-disturb", 4}, {"return-model", 5},
    {"autoland-pad", 1}, {"autoland-waveoff", 0}, {"ring-wind", 2}, {"guard", 1},
};
static_assert(sizeof KNOWN / sizeof KNOWN[0] == (size_t)Call::Count, "every Call has a name");

bool known(Call c) { return (int)c >= 0 && c < Call::Count; }

// Arguments the core takes as whole numbers: a double too large for one is not turned into it, which C++ leaves undefined.
bool fits(double v) { return v >= -2147483648.0 && v <= 2147483647.0; }
bool fitsUnsigned(double v) { return v >= 0 && v <= 4294967295.0; }

// The start, clean. The world and the epoch are not a flight's: oc_reset keeps the one and is meant to come after the
// other, and the world is refused near the Ring or on it. So: to the runway, 500 km from the Ring, first; then the
// world and the epoch; then the flight itself.
int start(const double* a) {
    oc_reset(a[0], a[1], a[2]);
    const int world = oc_world((int)a[4]) == (int)a[4], epoch = oc_sky_set_epoch(a[3]);
    oc_reset(a[0], a[1], a[2]);
    oc_walk_reset(OC_WALK_AT_HATCH);   // the walk has a state of its own, which oc_reset does not touch
    return world && epoch;
}

}   // namespace

const char* nameOf(Call c) { return known(c) ? KNOWN[(int)c].name : ""; }
int argumentsOf(Call c) { return known(c) ? KNOWN[(int)c].arguments : 0; }

bool callNamed(const char* name, Call* c) {
    for (int i = 0; i < (int)Call::Count; ++i)
        if (std::strcmp(KNOWN[i].name, name) == 0) { *c = (Call)i; return true; }
    return false;
}

int give(const Command& c) {
    if (!known(c.call)) return 0;
    const double* a = c.a;
    for (int i = 0; i < argumentsOf(c.call); ++i) {
        // the hands may be pushed past their stops, as far as infinity: the core clamps those (O7). Nothing else may be.
        if (c.call == Call::Controls && i != 7 ? std::isnan(a[i]) : !std::isfinite(a[i])) return 0;
    }
    bool ok = true;
    switch (c.call) {
    case Call::Start: ok = fits(a[4]); break;
    case Call::Controls: ok = fits(a[7]); break;
    case Call::Wind: case Call::RingWind: ok = fitsUnsigned(a[0]); break;
    case Call::WalkControls: ok = fits(a[4]) && fits(a[5]) && fits(a[6]); break;
    case Call::DeckDisturb: ok = fitsUnsigned(a[5]); break;
    case Call::ReturnDisturb: ok = fitsUnsigned(a[2]); break;
    case Call::Scene: case Call::Auto: case Call::Sas: case Call::Director: case Call::Vectoring: case Call::World: case Call::WalkFrom: case Call::AutolandPad: case Call::Guard: ok = fits(a[0]); break;
    default: break;
    }
    if (!ok) return 0;
    switch (c.call) {
    case Call::Start: return start(a);
    case Call::Scene: return oc_scene((int)a[0]);
    case Call::Controls: oc_controls(a[0], a[1], a[2], a[3], a[4], a[5], a[6], (int)a[7], a[8]); return 1;
    case Call::Auto: oc_auto((int)a[0]); return whole(oc_out()[OC_AUTO]) == (int)a[0];
    case Call::Sas: oc_sas((int)a[0]); return whole(oc_out()[OC_SAS]) == (int)a[0];
    case Call::Undock: {
        const bool held = oc_dock_out()[OC_DOCK_DOCKED] > 0.5;
        oc_undock();
        return held;
    }
    case Call::Director: oc_fd((int)a[0]); return 1;
    case Call::Vectoring: oc_tv((int)a[0]); return 1;
    case Call::Wind: oc_wind((unsigned)a[0], a[1]); return a[1] >= 0 && a[1] <= OC_WIND_MAX;
    case Call::World: return oc_world((int)a[0]) == (int)a[0];
    case Call::Epoch: return oc_sky_set_epoch(a[0]);
    case Call::Walk: return 1;   // the Flight's own (Flight.cpp)
    case Call::WalkFrom: {
        const bool can = oc_walk_refusal((int)a[0]) == OC_WALK_NO_NONE;
        oc_walk_reset((int)a[0]);
        return can;
    }
    case Call::WalkPut: return oc_walk_put(a[0], a[1]);
    case Call::WalkControls: oc_walk_controls(a[0], a[1], a[2], a[3], (int)a[4], (int)a[5], (int)a[6]); return 1;
    case Call::WalkBall: oc_walk_ball(a[0], a[1]); return 1;
    case Call::DeckDisturb: oc_deck_disturb(a[0], a[1], a[2], a[3], a[4], (unsigned)a[5]); return 1;
    case Call::ReturnDisturb: oc_return_disturb(a[0], a[1], (unsigned)a[2], a[3]); return 1;
    case Call::ReturnModel: oc_return_model_error(a[0], a[1], a[2], a[3], a[4]); return 1;
    case Call::AutolandPad: return oc_autoland_pad((int)a[0]) == (int)a[0];
    case Call::Waveoff: return oc_autoland_waveoff();
    case Call::Guard: oc_guard((int)a[0]); return 1;
    case Call::RingWind: oc_ring_wind((unsigned)a[0], a[1]); return a[1] >= 0 && a[1] <= OC_RING_WIND_MAX;
    case Call::Count: break;
    }
    return 0;
}

}   // namespace rtr
