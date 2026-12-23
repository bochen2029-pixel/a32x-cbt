// boom.cpp — see orbit_boom.h. Mach 1 where the craft is, and when it went through. The buffet, the shocks and who
// hears them are not built yet. MIT.

#include "internal.h"

#include <cmath>
#include <cstring>

namespace oc {

namespace {
double out[OC_BOOM_COUNT];
}

void boomReset(State& s) { s.boom = BoomState{}; }

void boomSee(State& s, const Local& L) {
    BoomState& b = s.boom;
    if (b.valid && (b.machLast < 1) != (L.mach < 1)) {   // through it, up or down
        b.crossUp = L.mach >= 1;
        b.crossings += b.crossUp;
        b.crossT = timeOf(s);
        b.crossAlt = L.alt;
        b.crossTas = L.tas;
    }
    b.machLast = L.mach;
    b.valid = 1;
}

void boomWriteOut(const State& s) {
    std::memset(out, 0, sizeof out);
    const Local L = localOf(s);
    out[OC_BOOM_MACH] = L.mach;
    out[OC_BOOM_SOUND] = L.air.sound;
    out[OC_BOOM_TEMP] = L.air.temp;
    out[OC_BOOM_CONE_DEG] = L.mach >= 1 ? std::asin(1 / L.mach) * R2D : 0;
    out[OC_BOOM_CROSSINGS] = s.boom.crossings;
    out[OC_BOOM_CROSS_T] = s.boom.crossT;
    out[OC_BOOM_CROSS_UP] = s.boom.crossUp;
    out[OC_BOOM_CROSS_ALT] = s.boom.crossAlt;
    out[OC_BOOM_CROSS_TAS] = s.boom.crossTas;
}

}   // namespace oc

extern "C" {
const double* oc_boom_out(void) { return oc::out; }
int oc_boom_out_len(void) { return OC_BOOM_COUNT; }
}
