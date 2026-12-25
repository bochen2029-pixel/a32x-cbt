// How long the guard keeps the craft at a time, over open country: holds <from> <to> <slow|fast> [tv]
#include "orbit_core.h"
#include "orbit_guard.h"
#include "orbit_tv.h"
#include "internal.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>
using oc::V3; using oc::State; using oc::D2R;
struct Dice { unsigned long long a; explicit Dice(unsigned long long n) : a(n * 0x9E3779B97F4A7C15ull + 1) {} double u() { a ^= a >> 12; a ^= a << 25; a ^= a >> 27; return (double)((a * 0x2545F4914F6CDD1Dull) >> 11) / 9007199254740992.0; } double operator()(double p, double q) { return p + (q - p) * u(); } double stop() { const double x = u(); return x < 0.33 ? -1 : x < 0.66 ? 0 : 1; } };
int main(int argc, char** argv) {
    const int from = atoi(argv[1]), to = atoi(argv[2]); const bool slow = !strcmp(argv[3], "slow"), tv = argc > 4;
    oc_reset(32.91569901, -97.02600098, 180.3); oc_fd(0); oc_auto(OC_AUTO_OFF); const State start = oc::g; std::vector<double> holds; int flights = 0, crashed = 0; double minutes = 0; long worst = -1; double most = 0;
    const auto began = std::chrono::steady_clock::now(); const double budget = getenv("BUDGET") ? atof(getenv("BUDGET")) : 1e9;
    for (int k = from; k < to; ++k) {
        if (std::chrono::duration<double>(std::chrono::steady_clock::now() - began).count() > budget) break;
        Dice d(k); oc::g = start; oc::hands = oc::Controls{}; State& s = oc::g; s.prop = d(2000, 30000); s.thr = 0.5; s.gear = 0; s.onGround = 0;
        const double speed = slow ? d(5, 70) : d(90, 330), h = slow ? d(100, 330) : d(150, 900), course = d(0, 6.2832); const V3 up = oc::site.u, way = oc::site.e * std::sin(course) + oc::site.n * std::cos(course), right = oc::cross(way, up);
        s.r = up * (oc::RE + h); s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + way * speed; s.q = oc::fromAxes(way, right, up * -1.0); if (tv) oc_tv(1); oc_guard(1);
        double next = 0, p = 0, r = 0, y = 0, thr = 0.6, held = 0;
        for (int i = 0; i < 3000 && !s.crashed; ++i) {
            const double t = i * OC_DT; if (t >= next) { next = t + d(0.1, 2.5); p = d.u() < 0.35 ? -1 : d.stop(); r = d.u() < 0.5 ? 0 : d.stop(); y = d.u() < 0.8 ? 0 : d.stop(); thr = d.u() < 0.5 ? thr : d.u(); }
            oc_controls(p, r, y, thr, 0, 0, 0, 0, 0); oc_step(1);
            if (s.guard.flying) held += OC_DT; else if (held > 0) { holds.push_back(held); if (held > most) { most = held; worst = k; } held = 0; }
        }
        if (held > 0) { holds.push_back(held); if (held > most) { most = held; worst = k; } } ++flights; crashed += s.crashed; minutes += oc::timeOf(s) / 60;
    }
    std::sort(holds.begin(), holds.end()); const int n = (int)holds.size(); int ten = 0, twenty = 0; for (double x : holds) { ten += x > 10; twenty += x > 20; }
    printf("%s%s: %d flights, %d crashed; %d times taken, for %.1f s at the median, %.1f at 95 %%, %.1f at the most (#%ld); over 10 s %d, over 20 s %d\n", argv[3], tv ? " with thrust vectoring" : "", flights, crashed, n, n ? holds[n / 2] : 0, n ? holds[n * 95 / 100] : 0, most, worst, ten, twenty);
}
