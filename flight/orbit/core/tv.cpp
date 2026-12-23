// tv.cpp — see orbit_tv.h. The mode can be switched on and off; its law is not built yet, so the pilot's own law
// flies on, and the readout says so. MIT.

#include "internal.h"

#include <cmath>
#include <cstring>

namespace oc {

namespace {
double out[OC_TV_COUNT];
}

void tvReset(State& s) { s.tv = TvState{}; }

bool tvPilot(State& s, const Local&, double*) {
    s.tv.flying = 0;
    s.tv.why = OC_TV_NO_BUILT;
    return false;
}

void tvWriteOut(const State& s) {
    std::memset(out, 0, sizeof out);
    out[OC_TV_ON] = s.tv.on;
    out[OC_TV_FLYING] = s.tv.flying;
    if (s.tv.on && !s.tv.flying) out[OC_TV_WHY] = s.autoMode != OC_AUTO_OFF ? OC_TV_NO_CREW : s.tv.why;
    const V3 v = localOf(s).vAirBody;
    if (norm(v) > 1) out[OC_TV_ATTACK_DEG] = std::atan2(std::hypot(v.y, v.z), v.x) * R2D;
    out[OC_TV_GRIP] = 1;
    out[OC_TV_ROLL_RATE_DEG] = s.w.x * R2D;
    out[OC_TV_PITCH_RATE_DEG] = s.w.y * R2D;
    out[OC_TV_YAW_RATE_DEG] = s.w.z * R2D;
}

void tvHash(const State& s, unsigned& h) {
    if (!s.tv.on) return;
    const double v[] = {(double)s.tv.on, (double)s.tv.flying, (double)s.tv.why};
    hashDoubles(h, v, 3);
}

}   // namespace oc

extern "C" {

void oc_tv(int on) {
    oc::g.tv = oc::TvState{};
    oc::g.tv.on = on ? 1 : 0;
    oc::writeOut();
}

const double* oc_tv_out(void) { return oc::out; }
int oc_tv_out_len(void) { return OC_TV_COUNT; }

}   // extern "C"
