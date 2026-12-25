#include "fly.h"
int main() {
    // the hold let down from high over the open floor, the throttle right back, with what the tour has on the pad
    for (int w : {1, 0}) for (double deg : {200.0, 30.0}) {
        start(3700, w); placeOver(deg, 0, 900); oc_sas(OC_SAS_DECK); oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 0);
        const double t0 = get(OC_T); double dry = -1, hDry = 0, sink60 = 0;
        while (get(OC_T) - t0 < 900 && !get(OC_CRASHED) && !dk(OC_DECK_ON_DECK)) { oc_step(1); if (dry < 0 && get(OC_PROP) <= 0) { dry = get(OC_T) - t0; hDry = dk(OC_DECK_HEIGHT); } if (std::fabs(get(OC_T) - t0 - 60) < 0.011) sink60 = -dk(OC_DECK_VERTICAL); }
        std::printf("%s, %.0f deg, from 900 m with 3700 kg, throttle 0: sinking at %.2f m/s after a minute; %s", w ? "open" : "roofed", deg, sink60, dry > 0 ? "" : "tank not dry; ");
        if (dry > 0) std::printf("tank dry at %.0f s, %.0f m up; ", dry, hDry);
        std::printf("end: %s %s, h %.0f, %.0f s\n", get(OC_CRASHED) ? "WRECKED on" : "not wrecked", hitName((int)dc(OC_DOCK_HIT)), dk(OC_DECK_HEIGHT), get(OC_T) - t0);
    }
    // the hold let down close by a wall, from over the wall's top
    for (double c : {470.0, 480.0, 485.0, 492.0, 498.0, 505.0}) for (double hd : {0.0, 90.0}) {
        start(); placeOver(200, c, 420, 0, 0, 0, hd * oc::D2R); oc_sas(OC_SAS_DECK); oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 0);
        const double t0 = get(OC_T); while (get(OC_T) - t0 < 60 && !get(OC_CRASHED)) oc_step(1);
        std::printf("hold let down at c %.0f from 420 m, nose %.0f: %s %s with %s, h %.1f after %.0f s\n", c, hd, get(OC_CRASHED) ? "WRECKED on" : "clear,", get(OC_CRASHED) ? hitName((int)dc(OC_DOCK_HIT)) : "", partName((int)dc(OC_DOCK_HIT_PART)), dk(OC_DECK_HEIGHT), get(OC_T) - t0);
    }
}
