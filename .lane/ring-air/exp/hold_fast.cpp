#include "ringfly.h"
int main() {
    for (double way : {0.0, oc::PI}) {
        start(); placeOver(140, 0, 20, 0, 0, 0, way);
        oc_sas(OC_SAS_DECK);
        oc_controls(-1, 0, 0, 0.5, 0, 0, 0, 1, 0);
        std::printf("the deck's hold, nose %s, the stick held at its stop:\n", way ? "antispinward" : "spinward");
        for (int i = 0; i <= 3000 && get(OC_CRASHED) == 0; ++i) {
            if (i == 2500) oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0);
            if (i % 250 == 0) std::printf("  t %4.0f along %7.2f h %6.2f hd %5.2f c %5.2f | tas %6.1f q %6.0f law %.0f | alpha %5.1f thr %.2f nz %5.1f  G %.2f app %.2f  suck %.0f kT %.4f\n", i * OC_DT, dk(OC_DECK_ALONG), dk(OC_DECK_HEIGHT), dk(OC_DECK_VERTICAL), dk(OC_DECK_C),
                        get(OC_TAS), get(OC_QBAR), get(OC_AIR_LAW), get(OC_ALPHA_DEG), get(OC_THROTTLE), dk(OC_DECK_NOZZLE_DEG), get(OC_G), dk(OC_DECK_APPARENT_G), ra(OC_RA_SUCK), oc::g.deck.kT);
            oc_step(1);
        }
    }
    // then the pilot takes the wings: from the hold at 100 m/s antispinward, the plain hold
    start(); placeOver(140, 0, 22, -100, 0, 0, oc::PI);
    oc_sas(OC_SAS_DECK); oc_controls(-1, 0, 0, 0.5, 0, 0, 0, 0, 0); oc_step(100);
    oc_sas(OC_SAS_HOLD); oc_controls(0.35, 0, 0, 0.1, 0, 0, 0, 0, 0);
    std::printf("the wings, taken from the hold at 100 m/s antispinward:\n");
    for (int i = 0; i <= 1500 && get(OC_CRASHED) == 0; ++i) {
        if (i == 50) oc_controls(0, 0, 0, 0.1, 0, 0, 0, 0, 0);
        if (i % 75 == 0) { V3 t; const oc::Local L = oc::ringFloor(oc::g, oc::localOf(oc::g), &t);
            std::printf("  t %4.1f along %7.2f h %6.2f hd %5.2f c %6.2f | tas %6.1f q %6.0f law %.0f in %.0f | alpha %5.1f floor pitch %5.1f roll %5.1f thr %.2f nz %5.1f  G %.2f app %.2f\n", i * OC_DT, dk(OC_DECK_ALONG), dk(OC_DECK_HEIGHT), dk(OC_DECK_VERTICAL), dk(OC_DECK_C),
                    get(OC_TAS), get(OC_QBAR), get(OC_AIR_LAW), ra(OC_RA_INSIDE), get(OC_ALPHA_DEG), L.pitch * oc::R2D, L.roll * oc::R2D, get(OC_THROTTLE), dk(OC_DECK_NOZZLE_DEG), get(OC_G), dk(OC_DECK_APPARENT_G)); }
        oc_step(1);
    }
    std::printf("crashed %.0f\n", get(OC_CRASHED));
}
