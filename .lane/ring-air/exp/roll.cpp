#include "ringfly.h"
// a take-off run on the wheels from the open floor, by a person in the plain hold: nose along `way`, full throttle, rotate at vr
int main(int argc, char** argv) {
    const double way = std::atof(argv[1]) ? oc::PI : 0, thr = std::atof(argv[2]), vr = std::atof(argv[3]); const int sas = std::atoi(argv[4]);
    start(); placeOver(42, 0, 2.95, 0, 0, 0, way);
    oc::g.thr = 0; oc::g.nozzle = oc::g.nozzleCmd = 0;
    oc_sas(OC_SAS_DECK); oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1); oc_step(150);
    oc_sas(sas); oc_controls(0, 0, 0, thr, 0, 0, 0, 1, 0);
    for (int i = 0; i < 1500 && get(OC_CRASHED) == 0; ++i) {
        V3 t; const oc::Local L = oc::ringFloor(oc::g, oc::localOf(oc::g), &t);
        const double v = std::fabs(dk(OC_DECK_ALONG));
        oc_controls(v > vr && L.pitch < 0.17 ? 0.6 : 0, 0, 0, thr, 0, 0, 0, dk(OC_DECK_HEIGHT) < 6, 0);
        if (i % 25 == 0) std::printf("t %5.2f along %7.2f h %6.2f hd %5.2f c %5.2f pitch %5.1f roll %5.1f hdg %6.1f | ondeck %.0f q %5.0f law %.0f alpha %5.1f thr %.2f nz %4.0f app %.2f G %.2f w_y %.3f\n", i * .02, dk(OC_DECK_ALONG), dk(OC_DECK_HEIGHT), dk(OC_DECK_VERTICAL), dk(OC_DECK_C), L.pitch * oc::R2D, L.roll * oc::R2D, dk(OC_DECK_HEADING_DEG),
            dk(OC_DECK_ON_DECK), get(OC_QBAR), get(OC_AIR_LAW), get(OC_ALPHA_DEG), get(OC_THROTTLE), dk(OC_DECK_NOZZLE_DEG), dk(OC_DECK_APPARENT_G), get(OC_G), oc::g.w.y);
        if (dk(OC_DECK_HEIGHT) > 60) break;
        oc_step(1);
    }
    std::printf("crashed %.0f hit %.0f part %.0f\n", get(OC_CRASHED), oc_dock_out()[OC_DOCK_HIT], oc_dock_out()[OC_DOCK_HIT_PART]);
}
