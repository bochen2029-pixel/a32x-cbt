// What a step of the core costs near the Ring, by its parts, on a copy: what a look ahead can afford.
#include "ringfly.h"
#include <chrono>
#include <cstring>
static double now() { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); }
int main() {
    for (double h : {25.0, 400.0}) {
        start(4000, 1); placeOver(150, 0, h, -90, 0, 0, oc::PI, 4, 0); oc_controls(0, 0, 0, 0.05, 0, 0, 0, 0, 0); oc_step(5);
        const int N = 100000;
        oc::State a = oc::g; double x = 0;
        double t = now(); for (int i = 0; i < N; ++i) { oc::State b = oc::g; b.n += i; x += b.thr; } std::printf("h %3.0f: a copy of the state (%zu B) %.3f us", h, sizeof(oc::State), (now() - t) / N * 1e6);
        t = now(); for (int i = 0; i < N; ++i) { const oc::Local L = oc::localOf(oc::g); x += L.tas; } std::printf(", localOf %.3f", (now() - t) / N * 1e6);
        t = now(); for (int i = 0; i < N; ++i) { if (i % 200 == 0) a = oc::g; const oc::Local L = oc::localOf(a); double th = 0; oc::pilot(a, L, &th); x += th; } std::printf(", localOf + pilot %.3f", (now() - t) / N * 1e6);
        t = now(); for (int i = 0; i < N; ++i) { if (i % 200 == 0) a = oc::g; oc::integrate(a); ++a.n; x += a.thr; } std::printf(", integrate %.3f", (now() - t) / N * 1e6);
        t = now(); for (int i = 0; i < N; ++i) x += oc::dockTouches(oc::g, V3{100, 3.0 * (i % 100), 4000 + (i % 700)}, 20); std::printf(", a sphere against the Ring %.3f", (now() - t) / N * 1e6);
        t = now(); for (int i = 0; i < 20000; ++i) oc_step(1); std::printf(", a whole step %.3f us  (%g)\n", (now() - t) / 20000 * 1e6, x * 0);
    }
}
