// autoland.cpp — see orbit_autoland.h. Not built yet: asked for, it refuses, and says why. MIT.

#include "internal.h"

#include <cstring>

namespace oc {

namespace {
double out[OC_AL_COUNT];
}

void autolandReset(State& s) { s.autoland = AutolandState{}; }

void autolandEngage(State& s, int was) {
    s.autoland.refused = ringOpen(s) ? OC_AL_NO_BUILT : OC_AL_NO_ROOFED;
    s.autoMode = was;   // refused: whoever was flying still is
}

void autolandCrew(State&, const Local&, double* throttle) { *throttle = 0; }

void autolandAfterStep(State&) {}

void autolandWriteOut(const State& s) {
    std::memset(out, 0, sizeof out);
    out[OC_AL_PHASE] = s.autoland.phase;
    out[OC_AL_PAD] = -1;
    out[OC_AL_REFUSED] = s.autoland.refused;
}

void autolandHash(const State& s, unsigned& h) {
    if (s.autoland.phase == OC_AL_PH_NONE) return;
    const double v[] = {(double)s.autoland.phase, (double)s.autoland.refused};
    hashDoubles(h, v, 2);
}

}   // namespace oc

extern "C" {
const double* oc_autoland_out(void) { return oc::out; }
int oc_autoland_out_len(void) { return OC_AL_COUNT; }
}
