#include "ringfly_w2.h"
int main() {
    for (double v : {1500.0, 2000.0, 4000.0, 7000.0}) for (int k = 0; k < 24; ++k) {
        start(); placeOver(200, 0, 220 + v * OC_DT * k / 24, 0, -v, 0); oc::g.thr = 0;
        double h0 = 0; int n = 0;
        while (get(OC_CRASHED) == 0 && n < 400) { h0 = dk(OC_DECK_HEIGHT); oc_step(1); ++n; }
        if (oc_dock_out()[OC_DOCK_HIT] != 7 || dk(OC_DECK_HEIGHT) < 0) std::printf("v %.0f k %d: the step before at %.2f, wrecked at %.2f after %d steps, hit %.0f part %.0f\n", v, k, h0, dk(OC_DECK_HEIGHT), n, oc_dock_out()[OC_DOCK_HIT], oc_dock_out()[OC_DOCK_HIT_PART]);
    }
}
