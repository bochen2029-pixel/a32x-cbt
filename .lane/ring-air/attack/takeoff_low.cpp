#include "fly.h"
#include <chrono>
// the crew's take-off with just the propellant it asks for (one kilogram over what it refuses), from random places close round the spokes: does it get to the hold point?
int main(int argc, char** argv) {
    const int from = std::atoi(argv[1]), to = std::atoi(argv[2]); const double secs = std::atof(argv[3]); const bool disturb = std::atoi(argv[4]);
    const auto t00 = std::chrono::steady_clock::now();
    int n = 0, good = 0; double least = 1e9;
    for (int k = from; k <= to; ++k) {
        if (std::chrono::duration<double>(std::chrono::steady_clock::now() - t00).count() > secs) break;
        Rng u{0x2545F4914F6CDD1DULL * (k + 1)};
        const int spoke = (int)u(0, 6);
        const double deg = spoke * 60 + u(-2.2, 9), c = u(-445, 445), hd = u(-3.14, 3.14);
        start(4000); placeOver(deg, c, 2.95, 0, 0, 0, hd); oc::g.thr = 0;
        if (disturb) oc_deck_disturb(u(-0.03, 0.03), u(-0.03, 0.03), u(0, 0.3), 0.3, 0.05, k);
        oc_sas(OC_SAS_DECK); oc_step(100);
        if (dk(OC_DECK_ON_DECK) != 1) continue;
        // the least it takes: found by halving
        double lo = 1000, hi = 3000;
        const oc::State was = oc::g;
        for (int i = 0; i < 14; ++i) { const double m = (lo + hi) / 2; oc::g = was; oc::g.prop = m; oc_auto(OC_AUTO_TAKEOFF); (get(OC_AUTO) == OC_AUTO_TAKEOFF ? hi : lo) = m; }
        oc::g = was; oc::g.prop = hi; oc_auto(OC_AUTO_TAKEOFF);
        const double t0 = get(OC_T);
        ++n;
        while (get(OC_T) - t0 < 600 && !get(OC_CRASHED) && get(OC_AUTO) == OC_AUTO_TAKEOFF && get(OC_PROP) > 0) oc_step(1);
        const bool ok = !get(OC_CRASHED) && get(OC_AUTO) == OC_AUTO_APPROACH && get(OC_PORT_RANGE) < 60;
        good += ok; if (ok) least = std::fmin(least, get(OC_PROP));
        if (!ok || get(OC_PROP) < 60) std::printf("  %d: %.2f deg, c %.0f, heading %.0f, accepted with %.0f kg: %s; %.0f kg left, h %.0f, %.0f s after asking, phase %.0f, auto %.0f refused %.0f, speed against the floor %.0f\n", k, deg, c, hd * oc::R2D, hi, ok ? "made it" : get(OC_CRASHED) ? "WRECKED" : get(OC_PROP) <= 0 ? "OUT OF PROPELLANT" : "NOT THERE", get(OC_PROP), dk(OC_DECK_HEIGHT), get(OC_T) - t0, dk(OC_DECK_PHASE), get(OC_AUTO), dk(OC_DECK_REFUSED), dk(OC_DECK_ALONG));
        std::fflush(stdout);
    }
    std::printf("%d taken with just enough: %d at the hold point; least left %.0f kg\n", n, good, least);
}
