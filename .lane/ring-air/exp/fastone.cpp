// One fast approach of rg2.cpp's: from the moment the guard coasts, how near the coasting path comes, by the core's own shapes, and how near the flight does.
#include "ringfly.h"
struct Dice { unsigned long long x; double u() { x ^= x << 13; x ^= x >> 7; x ^= x << 17; return (x >> 11) * (1.0 / 9007199254740992.0); } double r(double a, double b) { return a + (b - a) * u(); } };
static double nearest(const oc::State& s, double t, V3 p) {   // from a place at t, m, to the Ring's solid, by growing a ball
    const V3 x = oc::ringRef(t), y = oc::ring.axis, z = oc::cross(x, y), q{oc::dot(p, x), oc::dot(p, y), oc::dot(p, z)};
    double lo = 0, hi = 3000; for (int i = 0; i < 30; ++i) { const double m = (lo + hi) / 2; (oc::dockSolidAt(s, t, q, m) ? hi : lo) = m; } return lo;
}
int main(int argc, char** argv) {
    const int run = atoi(argv[1]), where = 3; Dice d{0x9E3779B97F4A7C15ull * (run + 1)}; for (int i = 0; i < 8; ++i) d.u();
    start(d.r(1500, 6000), 1); oc_guard(1); int kind = run % 4;
    for (int tries = 0; ; ++tries) {
        oc::State& q = oc::g; const double t = oc::timeOf(q); const V3 ax = oc::ring.axis, rx = oc::ringRef(t), rz = oc::cross(rx, ax);
        auto any = [&] { V3 v; do v = {d.r(-1, 1), d.r(-1, 1), d.r(-1, 1)}; while (oc::norm(v) > 1 || oc::norm(v) < 0.1); return oc::unit(v); };
        V3 p, u; const double a = d.r(0, 6.2832);
        const V3 from = any(); p = from * d.r(9000, 60000); const V3 aim = ax * d.r(-600, 600) + (rx * std::sin(a) + rz * std::cos(a)) * d.r(0, 5200); u = oc::unit(aim - p) * d.r(50, 1500);
        q.r = oc::ringPos(t) + p; q.v = oc::ringVel(t) + u; const V3 n = any(), m = oc::unit(oc::cross(n, any())); q.q = oc::fromAxes(n, m, oc::cross(n, m)); q.w = any() * d.r(0, 0.3); q.nozzle = q.nozzleCmd = d.u() < 0.5 ? 0 : d.r(0, 1.57); q.thr = d.r(0, 0.5); q.gear = 0; q.deck.armed = 0; oc::writeOut();
        double low; int off, steps; if (oc::dockWithin(q, 1) == 0 && oc::ringGuardLook(q, &low, &off, &steps)) break; if (tries > 200) break;
    }
    (void)where; oc_sas(kind == 1 ? OC_SAS_DECK : OC_SAS_HOLD); if (kind == 2) oc_tv(1);
    double p = 0, r = 0, y = 0, th = d.u(), gear = 0; int left = 0, was = -1;
    for (int i = 0; i < 50 * 60; ++i) {
        if (left-- <= 0) { left = (int)d.r(5, 150); const double w = d.u(); auto st = [&] { const double q = d.u(); return q < 0.35 ? 0.0 : q < 0.65 ? 1.0 : q < 0.9 ? -1.0 : d.r(-1, 1); }; p = st(); r = st(); y = d.u() < 0.6 ? 0 : st(); if (w < 0.3) th = d.u() < 0.3 ? 1 : d.u() < 0.4 ? 0 : d.u(); if (d.u() < 0.1) gear = !gear; if (d.u() < 0.08) oc_sas(d.u() < 0.5 ? OC_SAS_DECK : OC_SAS_HOLD); }
        oc_controls(p, r, y, th, 0, 0, 0, gear, 0); oc_step(1);
        const oc::State& s = oc::g; const double t = oc::timeOf(s); const int k = s.guard.flying ? s.ringGuard.kind : 9;
        const V3 P = s.r - oc::ringPos(t), U = s.v - oc::ringVel(t);
        if (k != was || (s.guard.flying && oc::norm(P) < 6000 && i % 5 == 0)) {
            const double all = oc::T_MAX / (oc::M_DRY + s.prop); const V3 dv = oc::rot(s.q, oc::thrustAxis(s.nozzle)) * (all * s.thr * 0.4); double best = 1e9, at = 0;
            for (double x = 0; x < 12; x += 0.004) { const V3 q = P + U * x + dv * (x - 0.4 * (1 - std::exp(-x / 0.4))); const double m = nearest(s, t + x, q); if (m < best) { best = m; at = x; } }
            std::printf("%6.2f %s kind %d | coasting from here it would come within %.1f m, %.2f s on | now %.1f m off | y %.0f, %.0f from the axis, %.0f m/s, thr %.2f\n", i * 0.02, s.guard.flying ? "GUARD" : "pilot", s.ringGuard.kind, best, at, nearest(s, t, P), oc::dot(P, oc::ring.axis), oc::norm(P - oc::ring.axis * oc::dot(P, oc::ring.axis)), oc::norm(U), s.thr);
        }
        was = k; if (get(OC_CRASHED) > 0) { std::printf("%6.2f struck %g with part %g\n", i * 0.02, oc_dock_out()[OC_DOCK_HIT], oc_dock_out()[OC_DOCK_HIT_PART]); break; }
    }
}
