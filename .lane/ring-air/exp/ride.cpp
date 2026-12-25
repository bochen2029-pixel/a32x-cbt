// How the deck hold rides at speed, nose first against the spin: attitude, the drive, the swivel, the wing's share of the pull, the propellant.
#include "ringfly.h"
int main() {
    std::printf("   h  asked    v     pitch  alpha   thr   nozzle  felt g  pull g  wing g(up)  kg/s\n");
    for (double h0 : {15.0, 28.0, 36.0, 45.0}) for (double fwd : {30.0, 60.0, 80.0, 98.0}) {
        start(4000, 1);
        placeOver(150, 0, h0, 0, 0, 0, oc::PI);
        oc_sas(OC_SAS_DECK);
        for (int n = 0; n < 50 * 80; ++n) { const double v = -dk(OC_DECK_ALONG); oc_controls(fwd > 90 ? -1 : v < fwd - 0.05 ? -0.95 : -0.0, 0, 0, 0.5, 0, 0, 0, 1, 0); oc_step(1); }
        const double p0 = get(OC_PROP); double pit = 0, al = 0, th = 0, nz = 0, g = 0, v = 0, wing = 0; int N = 500;
        for (int i = 0; i < N; ++i) {
            const double vv = -dk(OC_DECK_ALONG); oc_controls(fwd > 90 ? -1 : vv < fwd - 0.05 ? -0.95 : 0, 0, 0, 0.5, 0, 0, 0, 1, 0); oc_step(1);
            oc::V3 turn; const oc::Local L = oc::ringFloor(oc::g, oc::localOf(oc::g), &turn);
            const V3 f = oc::ringPush(oc::g, oc::timeOf(oc::g), oc::g.r, oc::g.v, oc::g.q, 0);
            const V3 up = oc::unit((oc::g.r - oc::ringPos(oc::timeOf(oc::g))) - oc::ring.axis * oc::dot(oc::g.r - oc::ringPos(oc::timeOf(oc::g)), oc::ring.axis)) * -1;
            pit += L.pitch * oc::R2D; al += get(OC_ALPHA_DEG); th += get(OC_THROTTLE); nz += oc::g.nozzle * oc::R2D; g += get(OC_G); v += -dk(OC_DECK_ALONG); wing += oc::dot(f, up) / oc::G0;
        }
        const double pull = std::pow(W * (R - h0) - v / N, 2) / (R - h0) / oc::G0;
        std::printf("  %2.0f  %3.0f  %5.1f   %5.2f  %5.2f  %5.3f  %5.1f   %5.3f   %5.3f   %6.3f   %5.2f\n", h0, fwd, v / N, pit / N, al / N, th / N, nz / N, g / N, pull, wing / N, (p0 - get(OC_PROP)) / (N * 0.02));
    }
}
