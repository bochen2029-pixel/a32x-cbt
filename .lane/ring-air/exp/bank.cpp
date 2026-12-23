#include "ringfly.h"
int main(int argc, char** argv) {
    for (double along : {-100.0, 90.0}) for (double bank : {15.0, 30.0}) {
        start(); placeOver(200, 0, 22, along, 0, 0, along < 0 ? oc::PI : 0, 0, 0);
        oc::State& s = oc::g; s.gear = 0; s.thr = 0.03;
        oc_controls(0, 0, 0, 0.03, 0, 0, 0, 0, 0); oc_step(1);
        s.phiT = bank * oc::D2R; s.thetaT = (along < 0 ? 4 : 13) * oc::D2R;
        double worst = 0; V3 t; double psi0 = 0; double sumErr = 0;
        for (int i = 0; i < 400 && get(OC_CRASHED) == 0 && ra(OC_RA_INSIDE) == 1; ++i) {
            oc_step(1);
            if (i == 200) psi0 = dk(OC_DECK_HEADING_DEG);
            if (i > 200) worst = std::fmax(worst, std::fabs(get(OC_BETA_DEG)));
            if (i % 100 == 0) { const oc::Local L = oc::ringFloor(s, oc::localOf(s), &t);
                std::printf("  along %.0f bank %.0f t %.1f: h %.1f hd %.2f V %.1f beta %.2f alpha %.2f roll %.1f pull %.2f heading %.1f across %.2f\n", along, bank, i * .02, dk(OC_DECK_HEIGHT), dk(OC_DECK_VERTICAL), get(OC_TAS), get(OC_BETA_DEG), get(OC_ALPHA_DEG), L.roll * oc::R2D, L.pull, dk(OC_DECK_HEADING_DEG), dk(OC_DECK_ACROSS)); }
        }
        std::printf(" worst beta after 4 s: %.3f deg; crashed %.0f\n", worst, get(OC_CRASHED));
    }
}
