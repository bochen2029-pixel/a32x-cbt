#include "fly.h"
// the deck's hold, the stick held to the side (roll) at its stop: the craft goes sideways, the nose along (heading 0) or across
int main(int argc, char** argv) {
    for (double heading : {0.0, 90.0}) for (int way : {1, -1}) for (double fwd : {0.0, 1.0}) {
        start(); placeOver(140, heading == 0 ? -450 * way : 0, 20, 0, 0, 0, heading * oc::D2R);
        oc_sas(OC_SAS_DECK);
        oc_controls(-fwd, way, 0, 0.5, 0, 0, 0, 1, 0);
        double worst = 0; bool lost = false;
        std::printf("heading %.0f, roll %+d fwd %.0f:\n", heading, way, fwd);
        for (int i = 0; i <= 5000 && get(OC_CRASHED) == 0; ++i) {
            const double sp = std::hypot(dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS));
            worst = std::fmax(worst, std::fabs(dk(OC_DECK_HEIGHT) - 20));
            if (i % 200 == 0 || (get(OC_CRASHED) != 0)) std::printf("  t %5.1f along %7.2f across %7.2f c %6.1f h %6.2f hd %6.2f | tas %5.1f q %5.0f beta %6.1f alpha %6.1f | thr %.2f nz %5.1f G %.2f head %6.1f set %5.1f %5.1f\n", i * OC_DT, dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS), dk(OC_DECK_C), dk(OC_DECK_HEIGHT), dk(OC_DECK_VERTICAL), get(OC_TAS), get(OC_QBAR), get(OC_BETA_DEG), get(OC_ALPHA_DEG), get(OC_THROTTLE), dk(OC_DECK_NOZZLE_DEG), get(OC_G), dk(OC_DECK_HEADING_DEG), dk(OC_DECK_SET_ALONG), dk(OC_DECK_SET_ACROSS));
            oc_step(1);
        }
        std::printf("  -> crashed %.0f on %s with %s at t %.1f; along %.1f across %.1f c %.0f h %.1f; worst height err %.2f\n", get(OC_CRASHED), hitName((int)dc(OC_DOCK_HIT)), partName((int)dc(OC_DOCK_HIT_PART)), get(OC_T), dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS), dk(OC_DECK_C), dk(OC_DECK_HEIGHT), worst);
    }
}
