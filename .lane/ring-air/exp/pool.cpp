#include "ringfly.h"
#include <vector>
unsigned long long seedOf;
double draw(double lo, double hi) { unsigned long long z = (seedOf += 0x9e3779b97f4a7c15ULL); z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL; z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL; return lo + (hi - lo) * ((z ^ (z >> 31)) >> 11) / 9007199254740992.0; }
bool hold(int world) {
    oc_reset(32.91569901, -97.02600098, 180.3); oc_world(world);
    while (get(OC_PHASE) != OC_PH_ORBIT) oc_step(1);
    oc_step(250); oc_auto(OC_AUTO_APPROACH);
    double last = 1e30;
    while (get(OC_CRASHED) == 0) { oc_step(50); if (get(OC_PORT_RANGE) < 5 && std::fabs(get(OC_PORT_RANGE) - last) < 0.2) return true; last = get(OC_PORT_RANGE); }
    return false;
}
// pool <mode> <from> <to>: mode 0 roofed, 1 open with the suck-down as reckoned, 2 with it up to a quarter off, 3 no error of any kind but the draw's start
int main(int argc, char** argv) {
    const int mode = std::atoi(argv[1]); const unsigned from = std::atoi(argv[2]), to = std::atoi(argv[3]); const bool all = argc > 4;
    hold(mode > 0);
    const oc::State h = oc::g;
    double sum = 0, mx = 0, prop = 0; int n = 0, good = 0;
    for (unsigned k = from; k <= to; ++k) {
        oc::g = h; oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 0);
        seedOf = 0x9e3779b97f4a7c15ULL * (k + 1ULL);
        auto normal = [&]() { const double u1 = 1 - draw(0, 1), u2 = draw(0, 1); return std::fmax(-3.0, std::fmin(3.0, std::sqrt(-2 * std::log(u1)) * std::cos(2 * oc::PI * u2))); };
        const double thrust = 0.02 * normal(), mass = 0.02 * normal(), lag = draw(0, 0.3), suck = draw(-0.25, 0.25);
        for (double* v : {&oc::g.r.x, &oc::g.r.y, &oc::g.r.z}) *v += draw(-50, 50);
        for (double* v : {&oc::g.v.x, &oc::g.v.y, &oc::g.v.z}) *v += draw(-0.5, 0.5);
        oc_deck_disturb(thrust, mass, lag, 0.3, 0.05, k);
        if (mode == 2) oc_ring_air_disturb(suck);
        oc::writeOut();
        const double p0 = get(OC_PROP), t0 = get(OC_T);
        oc_auto(OC_AUTO_DECK);
        while (get(OC_T) - t0 < 600 && get(OC_CRASHED) == 0 && !(dk(OC_DECK_PHASE) == OC_DECK_PH_LANDED && get(OC_AUTO) == OC_AUTO_OFF)) oc_step(1);
        const double sink = dk(OC_DECK_TD_SINK);
        const bool ok = dk(OC_DECK_TD_VERDICT) == OC_DECK_V_LANDED;
        if (all) std::printf("%u %.3f %.0f %.4f %.4f %.2f %.2f kT %.4f true %.4f\n", k, sink, dk(OC_DECK_TD_VERDICT), thrust, mass, lag, mode == 2 ? suck : 0, oc::g.deck.kT, (1 + thrust) * (1 + mass) - 1);
        ++n; good += ok; sum += sink; mx = std::fmax(mx, sink); prop += p0 - get(OC_PROP);
    }
    std::printf("mode %d, %u to %u: %d of %d; sink mean %.4f, most %.3f; %.0f kg\n", mode, from, to, good, n, sum / n, mx, prop / n);
}
