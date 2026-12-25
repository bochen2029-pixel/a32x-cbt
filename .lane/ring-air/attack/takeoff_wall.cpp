#include "fly.h"
// the crew's take-off from the open floor close by a wall, and other hard places: settle on the gear, then OC_AUTO_TAKEOFF
int go(double deg, double c, double headingDeg, double prop, bool verbose = false) {
    start(prop); placeOver(deg, c, 2.95, 0, 0, 0, headingDeg * oc::D2R); oc::g.thr = 0;
    oc_sas(OC_SAS_DECK); oc_step(100);
    if (get(OC_CRASHED)) { return -2; }
    if (dk(OC_DECK_ON_DECK) != 1) return -3;
    oc_auto(OC_AUTO_TAKEOFF);
    if (get(OC_AUTO) != OC_AUTO_TAKEOFF) return -4;
    const double t0 = get(OC_T);
    while (get(OC_T) - t0 < 600 && !get(OC_CRASHED) && get(OC_AUTO) == OC_AUTO_TAKEOFF) oc_step(1);
    if (get(OC_CRASHED)) { if (verbose) std::printf("    %.1f deg c %.0f heading %.0f: struck %s with %s %.1f s after asking\n", deg, c, headingDeg, hitName((int)dc(OC_DOCK_HIT)), partName((int)dc(OC_DOCK_HIT_PART)), get(OC_T) - t0); return (int)dc(OC_DOCK_HIT); }
    if (get(OC_AUTO) != OC_AUTO_APPROACH) return -5;
    return 0;
}
int main() {
    for (double c : {440.0, 460.0, 470.0, 475.0, 480.0, 485.0, 490.0}) for (double side : {1.0, -1.0}) {
        int ok = 0, wrecked = 0, stood = 0, other = 0; 
        for (double hd = 0; hd < 360; hd += 15) {
            const int r = go(90, side * c, hd, 4000);
            if (r == -2) continue;   // could not even stand there with that heading
            ++stood;
            if (r == 0) ++ok; else if (r > 0) { ++wrecked; if (wrecked <= 3) go(90, side * c, hd, 4000, true); } else { ++other; std::printf("   other %d at heading %.0f\n", r, hd); }
        }
        std::printf("c %+5.0f: of 24 headings the craft stands with %d; taken off from %d, wrecked %d, other %d\n", side * c, stood, ok, wrecked, other);
        std::fflush(stdout);
    }
}
