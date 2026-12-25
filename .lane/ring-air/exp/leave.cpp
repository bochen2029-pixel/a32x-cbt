// What happens when a person in the deck hold at speed, nose first against the spin, asks for the plain hold ("1") and lets go of everything.
#include "ringfly.h"
int main() {
    std::printf("the lever stays where the hold had it (0.5); hands off. h0 v0 -> over 40 s: lowest, highest, the speed at 5 and 20 s, what became of it\n");
    for (double lever : {-1.0, 0.5, 0.05}) for (double h0 : {15.0, 25.0, 40.0}) for (double fwd : {0.0, 20.0, 50.0, 80.0, 98.0}) {
        start(4000, 1);
        placeOver(150, 0, h0, -fwd, 0, 0, oc::PI);
        oc_sas(OC_SAS_DECK);
        oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0);
        // fly the hold up to its speed first, so that it is settled there
        int n = 0;
        for (; n < 50 * 90 && fwd > 1; ++n) { const double v = -dk(OC_DECK_ALONG); oc_controls(v < fwd - 0.5 ? -1 : -0.5, 0, 0, 0.5, 0, 0, 0, 1, 0); oc_step(1); if (v >= fwd - 0.6 && n > 250) break; }
        const double v0 = -dk(OC_DECK_ALONG), h1 = dk(OC_DECK_HEIGHT), p0 = ra(0) * 0;
        (void)p0;
        oc_sas(OC_SAS_HOLD); const double lev = lever < 0 ? get(OC_THROTTLE) : lever;
        double lo = 1e9, hi = -1e9, v5 = 0; const char* end = "flying";
        for (int i = 0; i < 2000; ++i) {
            oc_controls(0, 0, 0, lev, 0, 0, 0, 1, 0); oc_step(1);
            const double h = dk(OC_DECK_HEIGHT); lo = std::fmin(lo, h); hi = std::fmax(hi, h);
            if (i == 250) v5 = -dk(OC_DECK_ALONG);
            if (get(OC_CRASHED) > 0) { end = "CRASHED"; break; }
            if (dk(OC_DECK_ON_DECK) > 0) { end = "down on its wheels"; break; }
        }
        std::printf("  lever %5.2f, %2.0f m, %3.0f m/s (%.1f m up when let go): %5.1f to %5.1f m, %4.0f m/s then %4.0f; %s\n", lever, h0, v0, h1, lo, hi, v5, -dk(OC_DECK_ALONG), end);
    }
}
