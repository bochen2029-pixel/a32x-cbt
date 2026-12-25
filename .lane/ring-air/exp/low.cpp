// The deck hold low over the open floor, the stick thrown from stop to stop: how near the floor its parts come, by height.
#include "ringfly.h"
int main() {
    for (double h : {4.0, 5.0, 6.0, 7.2, 9.0, 12.0}) {
        double worst = 1e9, off = 0, most = 0, wt = 0, wa = 0, mp = 0, mr = 0, sp = 1e9; int crashed = 0;
        for (int way = 0; way < 16; ++way) {
            start(4000, 1); placeOver(150, 40, h, 0, 0, 0, 0.8 * way); oc_sas(OC_SAS_DECK); oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0); oc_step(200);
            const double a = way * oc::PI / 8, p = -std::cos(a), r = std::sin(a); double reached = 0;
            for (int i = 0; i < 1400 && get(OC_CRASHED) == 0; ++i) {
                const double k = i < 300 ? 1 : i < 700 ? -1 : 0;
                oc_controls(k * p, k * r, 0, 0.5, 0, 0, 0, 1, 0); oc_step(1);
                if (i < 300) reached = std::hypot(dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS));
                off = std::fmax(off, std::fabs(dk(OC_DECK_HEIGHT) - h));
                V3 turn; const oc::Local L = oc::ringFloor(oc::g, oc::localOf(oc::g), &turn);
                if (std::fabs(L.pitch) > mp) mp = std::fabs(L.pitch); if (std::fabs(L.roll) > mr) mr = std::fabs(L.roll);
                for (const V3 at : {V3{-17.8, 1.3, 1.05}, V3{-17.8, -1.3, 1.05}, V3{-14, 9, 0.6}, V3{-14, -9, 0.6}, V3{15.5, 0, 0.5}}) {
                    const double low = dk(OC_DECK_HEIGHT) + at.x * std::sin(L.pitch) - (at.y * std::sin(L.roll) + at.z * std::cos(L.roll)) * std::cos(L.pitch);
                    if (low < worst) { worst = low; wt = i * 0.02; wa = a * oc::R2D; }
                }
            }
            crashed += get(OC_CRASHED) > 0; sp = std::fmin(sp, reached);
        }
        (void)most;
        std::printf("%5.1f m: lowest part %.2f m (at %.1f s, stick %.0f deg round), pitch to %.1f, roll to %.1f, off its height by %.2f, slowest %.1f m/s, %d crashed\n", h, worst, wt, wa, mp * oc::R2D, mr * oc::R2D, off, sp, crashed);
    }
}
