#include "ringfly_w2.h"
int main(int argc, char** argv) {
    const double deg = std::atof(argv[1]), c = std::atof(argv[2]), hd = std::atof(argv[3]);
    start(); placeOver(deg, c, 2.95, 0, 0, 0, hd * oc::D2R); oc::g.thr = 0; oc_sas(OC_SAS_DECK); oc_step(100);
    std::printf("stands %.0f crashed %.0f at c %.2f\n", dk(OC_DECK_ON_DECK), get(OC_CRASHED), dk(OC_DECK_C));
    oc_auto(OC_AUTO_TAKEOFF); const double t0 = get(OC_T); double least = 1e9;
    for (int i = 0; get(OC_T) - t0 < 600 && !get(OC_CRASHED) && get(OC_AUTO) == OC_AUTO_TAKEOFF; ++i) {
        oc_step(1);
        const double t = oc::timeOf(oc::g); const V3 d = oc::g.r - oc::ringPos(t), x = oc::ringRef(t), y = oc::ring.axis, z = oc::cross(x, y);
        double lo = 0, hi = 200; for (int k = 0; k < 20; ++k) { const double m = (lo + hi) / 2; const int w = oc::dockTouches(oc::g, V3{oc::dot(d, x), oc::dot(d, y), oc::dot(d, z)}, m); (w == OC_DOCK_HIT_YOKE || w == OC_DOCK_HIT_SPOKE || w == OC_DOCK_HIT_RIM ? hi : lo) = m; }
        if (lo < least - 0.5 || i % 100 == 0) { least = std::fmin(least, lo); if (i < 1500) std::printf("t %5.2f h %6.2f along %7.1f c %7.2f hdg %6.1f: nearest %.1f (%d)\n", get(OC_T) - t0, dk(OC_DECK_HEIGHT), dk(OC_DECK_SECTOR_S), dk(OC_DECK_C), dk(OC_DECK_HEADING_DEG), lo, oc::dockTouches(oc::g, V3{oc::dot(d, x), oc::dot(d, y), oc::dot(d, z)}, hi + 0.01)); }
    }
    std::printf("crashed %.0f auto %.0f least %.1f\n", get(OC_CRASHED), get(OC_AUTO), least);
}
