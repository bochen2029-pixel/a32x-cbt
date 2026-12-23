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

int main(int argc, char** argv) {
    const int mode = std::atoi(argv[1]); const unsigned k = std::atoi(argv[2]); const double every = std::atof(argv[3]);
    hold(mode > 0);
    seedOf = 0x9e3779b97f4a7c15ULL * (k + 1ULL);
    auto normal = [&]() { const double u1 = 1 - draw(0, 1), u2 = draw(0, 1); return std::fmax(-3.0, std::fmin(3.0, std::sqrt(-2 * std::log(u1)) * std::cos(2 * oc::PI * u2))); };
    const double thrust = 0.02 * normal(), mass = 0.02 * normal(), lag = draw(0, 0.3), suck = draw(-0.25, 0.25);
    for (double* v : {&oc::g.r.x, &oc::g.r.y, &oc::g.r.z}) *v += draw(-50, 50);
    for (double* v : {&oc::g.v.x, &oc::g.v.y, &oc::g.v.z}) *v += draw(-0.5, 0.5);
    oc_deck_disturb(thrust, mass, lag, 0.3, 0.05, k);
    if (mode == 2) oc_ring_air_disturb(suck);
    oc::writeOut();
    const double t0 = get(OC_T);
    oc_auto(OC_AUTO_DECK);
    int n = 0;
    while (get(OC_T) - t0 < 600 && get(OC_CRASHED) == 0 && !(dk(OC_DECK_ON_DECK) == 1)) {
        oc_step(1);
        if (dk(OC_DECK_HEIGHT) < 60 && dk(OC_DECK_PHASE) >= OC_DECK_PH_GLIDE && n++ % (int)(every / OC_DT) == 0) {
            const oc::RingFrame f = oc::ringFrameAt(oc::timeOf(oc::g));
            const V3 out = oc::unit(V3{oc::dot(oc::g.r - f.c, f.x), 0, oc::dot(oc::g.r - f.c, f.z)});
            const double* e = oc::g.deck.noise;
            const double navh = -(e[0] * out.x + e[2] * out.z), navv = -(e[3] * out.x + e[5] * out.z);
            const V3 p = oc::ringPush(oc::g, oc::timeOf(oc::g), oc::g.r, oc::g.v, oc::g.q, oc::g.thr * oc::T_MAX);
            const double pu = -(oc::dot(p, f.x) * out.x + oc::dot(p, f.z) * out.z);
            std::printf("t %6.2f ph %.0f h %6.2f hd %6.3f | nav err h %+.2f hd %+.3f | along %6.2f across %5.2f | thr %.3f nz %5.1f | push up %+.3f (suck %.3f) q %4.0f | kT %.4f (true %.4f)\n", get(OC_T) - t0, dk(OC_DECK_PHASE), dk(OC_DECK_HEIGHT), dk(OC_DECK_VERTICAL), navh, navv, dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS),
                        get(OC_THROTTLE), dk(OC_DECK_NOZZLE_DEG), pu, ra(OC_RA_SUCK) / get(OC_MASS), get(OC_QBAR), oc::g.deck.kT, (1 + thrust) * (1 + mass) - 1);
        }
    }
    std::printf("sink %.3f\n", dk(OC_DECK_TD_SINK));
}
