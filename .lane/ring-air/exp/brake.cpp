#include "ringfly.h"
int main(int argc, char** argv) {
    for (double way : {0.0, oc::PI}) for (double v : {40.0, 60.0, 80.0}) {
        start(); placeOver(140, 0, 20, 0, 0, 0, way);
        oc_sas(OC_SAS_DECK); oc_controls(-1, 0, 0, 0.5, 0, 0, 0, 1, 0);
        while (std::fabs(dk(OC_DECK_ALONG)) < v && get(OC_CRASHED) == 0) oc_step(1);
        oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0);
        double lo = 1e9, hi = 0, t0 = get(OC_T), amax = 0;
        while (std::fabs(dk(OC_DECK_ALONG)) > 0.5 && get(OC_CRASHED) == 0 && get(OC_T) - t0 < 100) { oc_step(1); lo = std::fmin(lo, dk(OC_DECK_HEIGHT)); hi = std::fmax(hi, dk(OC_DECK_HEIGHT)); amax = std::fmax(amax, std::fabs(get(OC_ALPHA_DEG)) < 90 && get(OC_TAS) > 10 ? std::fabs(get(OC_ALPHA_DEG)) : 0); }
        std::printf("way %.1f from %.0f m/s: braked in %.1f s, h %.2f to %.2f, alpha to %.1f, crashed %.0f\n", way, v, get(OC_T) - t0, lo, hi, amax, get(OC_CRASHED));
    }
}
