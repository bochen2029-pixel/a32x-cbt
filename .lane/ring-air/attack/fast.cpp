#include "fly.h"
// how far past the floor's face the wreck lies, driven down at it (lowest hard point against the face), and what the core says it struck
double lowest() {   // the craft's lowest hard point over the floor, m (negative: under it), from the drawing's points in deck.cpp
    const oc::State& s = oc::g; const double t = oc::timeOf(s); const V3 c = oc::ringPos(t), ax = oc::ring.axis;
    double low = 1e9;
    for (V3 b : {V3{17.5,0,0}, V3{15.5,0,0.5}, V3{0,0,1.25}, V3{-12,0,1.25}, V3{-17.8,1.3,1.05}, V3{-14,9,0.6}, V3{-14,-9,0.6}, V3{-14.6,3.9,-5.1}, V3{10,0,3}, V3{-3,3.5,3}, V3{-3,-3.5,3}}) {
        if (b.z == 3 && !s.gear) continue;
        const V3 d = s.r + oc::rot(s.q, b) - c; const double rho = oc::norm(d - ax * oc::dot(d, ax)); low = std::fmin(low, RR - rho); }
    return low;
}
int main() {
    Rng u{99};
    for (double v : {50.0, 200.0, 400.0, 1000.0, 1500.0, 2000.0, 2500.0, 3000.0, 4000.0, 7000.0}) {
        double worst = 1e9, best = -1e9; int hits[12] = {0}; int none = 0;
        for (int k = 0; k < 40; ++k) {
            start(); placeOver(200 + u(-5, 5), u(-200, 200), 250 + u(0, 1) * v * OC_DT, 0, -v, 0, u(0, 6.28));
            oc::g.thr = 0; oc::g.gear = 0; oc_controls(0,0,0,0,0,0,0,0,0);
            const double t0 = get(OC_T);
            while (get(OC_T) - t0 < 12 && !get(OC_CRASHED)) oc_step(1);
            if (!get(OC_CRASHED)) { ++none; continue; }
            const double l = lowest(); worst = std::fmin(worst, l); best = std::fmax(best, l); ++hits[(int)dc(OC_DOCK_HIT)];
        }
        std::printf("down at %5.0f m/s (%5.1f m a step): the wreck's lowest point from %+.1f to %+.1f m over the floor; struck:", v, v * OC_DT, worst, best);
        for (int i = 0; i < 12; ++i) if (hits[i]) std::printf(" %s %d", hitName(i), hits[i]);
        std::printf(none ? "; %d went through\n" : "\n", none);
    }
    // a slanting pass: along the band fast and down
    for (double v : {1000.0, 3000.0, 7000.0}) {
        double worst = 1e9, best = -1e9; int hits[12] = {0}; int none = 0;
        for (int k = 0; k < 40; ++k) {
            start(); placeOver(200 + u(-5, 5), 0, 200 + u(0, 40), v, -v * 0.3, 0, 0);
            oc::g.thr = 0; oc::g.gear = 0; oc_controls(0,0,0,0,0,0,0,0,0);
            const double t0 = get(OC_T);
            while (get(OC_T) - t0 < 12 && !get(OC_CRASHED)) oc_step(1);
            if (!get(OC_CRASHED)) { ++none; continue; }
            const double l = lowest(); worst = std::fmin(worst, l); best = std::fmax(best, l); ++hits[(int)dc(OC_DOCK_HIT)];
        }
        std::printf("slanting, %5.0f along and %4.0f down: from %+.1f to %+.1f m; struck:", v, v * 0.3, worst, best);
        for (int i = 0; i < 12; ++i) if (hits[i]) std::printf(" %s %d", hitName(i), hits[i]);
        std::printf(none ? "; %d went through\n" : "\n", none);
    }
}
