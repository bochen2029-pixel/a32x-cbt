// As rg.cpp, from other places: 1 about the hub, 2 inside the wheel, 3 from far out and fast, 4 off the deck.
#include "ringfly.h"
#include <chrono>
#include <map>
#include <string>
static double now() { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); }
struct Dice { unsigned long long x; double u() { x ^= x << 13; x ^= x >> 7; x ^= x << 17; return (x >> 11) * (1.0 / 9007199254740992.0); } double r(double a, double b) { return a + (b - a) * u(); } };
int main(int argc, char** argv) {
    const int from = argc > 1 ? atoi(argv[1]) : 0, count = argc > 2 ? atoi(argv[2]) : 40, on = argc > 3 ? atoi(argv[3]) : 1, talk = argc > 4 ? atoi(argv[4]) : 1, world = argc > 5 ? atoi(argv[5]) : 1, where = argc > 6 ? atoi(argv[6]) : 1; int doomed = 0; const double from_t = argc > 7 ? atof(argv[7]) : 0;
    std::map<std::string, int> hits; int crashed = 0, hopeless = 0; double cost = 0, worstStep = 0, flown = 0, held = 0, saves = 0;
    for (int run = from; run < from + count; ++run) { const double c0 = cost, f0 = flown;
        Dice d{0x9E3779B97F4A7C15ull * (run + 1)}; for (int i = 0; i < 8; ++i) d.u();
        start(d.r(1500, 6000), world); oc_guard(on);
        int kind = run % 4;
        for (int tries = 0; ; ++tries) {
            oc::State& q = oc::g; const double t = oc::timeOf(q); const V3 ax = oc::ring.axis, rx = oc::ringRef(t), rz = oc::cross(rx, ax);
            auto any = [&] { V3 v; do v = {d.r(-1, 1), d.r(-1, 1), d.r(-1, 1)}; while (oc::norm(v) > 1 || oc::norm(v) < 0.1); return oc::unit(v); };
            V3 p, u; const double a = d.r(0, 6.2832);
            if (where == 1) { p = ax * d.r(-900, 900) + (rx * std::sin(a) + rz * std::cos(a)) * d.r(0, 700); u = any() * d.r(0, 25); }
            else if (where == 2) { p = ax * d.r(-300, 300) + (rx * std::sin(a) + rz * std::cos(a)) * d.r(500, 4500); u = any() * d.r(0, 120); }
            else if (where == 3) { const V3 from = any(); p = from * d.r(9000, 60000); const V3 aim = ax * d.r(-600, 600) + (rx * std::sin(a) + rz * std::cos(a)) * d.r(0, 5200); u = oc::unit(aim - p) * d.r(50, 1500); }
            else { placeOver(30 + d.r(-6, 6), d.r(-100, 100), 2.95, 0, 0, 0, d.r(0, 6.28)); q.thr = 0; q.gear = 1; break; }
            q.r = oc::ringPos(t) + p; q.v = oc::ringVel(t) + u; const V3 n = any(), m = oc::unit(oc::cross(n, any())); q.q = oc::fromAxes(n, m, oc::cross(n, m)); q.w = any() * d.r(0, 0.3); q.nozzle = q.nozzleCmd = d.u() < 0.5 ? 0 : d.r(0, 1.57); q.thr = d.r(0, 0.5); q.gear = 0; q.deck.armed = 0; oc::writeOut();
            double low; int off, steps; if (oc::dockWithin(q, 1) == 0 && oc::ringGuardLook(q, &low, &off, &steps)) break; ++doomed; if (tries > 200) break;
        }
        if (where == 4) { oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1); oc_sas(OC_SAS_DECK); oc_step(100); }
        oc_sas(where == 4 || kind == 1 ? OC_SAS_DECK : OC_SAS_HOLD); if (kind == 2) oc_tv(1);
        double p = 0, r = 0, y = 0, th = where == 4 ? 0.8 : d.u(), gear = where == 4; int left = 0, hope = 0; double t0 = 0, was = 0;
        const V3 p00 = oc::g.r; (void)p00; for (int i = 0; i < 50 * 60; ++i) {
            if (left-- <= 0) { left = (int)d.r(5, 150); const double w = d.u(); auto st = [&] { const double q = d.u(); return q < 0.35 ? 0.0 : q < 0.65 ? 1.0 : q < 0.9 ? -1.0 : d.r(-1, 1); }; p = st(); r = st(); y = d.u() < 0.6 ? 0 : st(); if (w < 0.3) th = d.u() < 0.3 ? 1 : d.u() < 0.4 ? 0 : d.u(); if (d.u() < 0.1) gear = !gear; if (d.u() < 0.08) oc_sas(d.u() < 0.5 ? OC_SAS_DECK : OC_SAS_HOLD); }
            oc_controls(p, r, y, th, 0, 0, 0, gear, 0);
            if (talk == 4 && (oc::g.n >= oc::g.guard.next || oc::g.guard.flying) && i * 0.02 > from_t) { const oc::RingGuardState& q = oc::g.ringGuard; const V3 pp = oc::g.r - oc::ringPos(oc::timeOf(oc::g)), uu = oc::g.v - oc::ringVel(oc::timeOf(oc::g)); double low; int off, steps; const int got = oc::ringGuardLook(oc::g, &low, &off, &steps);
                std::printf("  %6.2f %s has %d, a look says %d off %d in %d steps | %.0f m from the centre, %.0f along the axis, %.0f m/s, %.1f s to go | thr %.2f sas %d tv %d\n", i * 0.02, oc::g.guard.flying ? "GUARD" : "pilot", q.kind, got, off, steps, oc::norm(pp), oc::dot(pp, oc::ring.axis), oc::norm(uu), -oc::dot(pp, uu) / oc::dot(uu, uu), oc::g.thr, oc::g.sas, oc::g.tv.on); }
            t0 = now(); oc_step(1); const double dt = now() - t0; cost += dt; worstStep = std::fmax(worstStep, dt); ++flown;
            held += oc_guard_out()[OC_GUARD_FLYING]; if (talk > 1) { static int hw = 0, fw = 0, kindWas = 0; const auto q_kind = [] { return oc::g.ringGuard.kind; }; const int hp = oc_guard_out()[OC_GUARD_HOPELESS] > 0, fl = (int)oc_guard_out()[OC_GUARD_FLYING];
                if ((hp && !hw) || (talk > 2 && fl != fw)) { V3 turn; const oc::Local L = oc::ringFloor(oc::g, oc::localOf(oc::g), &turn); const oc::RingGuardState& q = oc::g.ringGuard;
                    std::printf("    %6.2f s %s: kind %d off %d | h %.1f c %.1f along %.1f across %.1f up %.1f | pitch %.0f bank %.0f w %.2f swivel %.0f thr %.2f prop %.0f | low %.1f since %.2f was %d\n", i * 0.02, hp && !hw ? (oc::g.n - oc::g.guard.since < 3 ? "HOPELESS AT ONCE" : "HOPELESS LATER") : fl ? "takes" : "gives", q.kind, q.off, dk(OC_DECK_HEIGHT), dk(OC_DECK_C), dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS), dk(OC_DECK_VERTICAL), L.pitch * oc::R2D, L.roll * oc::R2D, oc::norm(oc::g.w), oc::g.nozzle * oc::R2D, oc::g.thr, get(OC_PROP), oc_guard_out()[OC_GUARD_LOW_M], (oc::g.n - oc::g.guard.since) * 0.02, kindWas); }
                kindWas = q_kind();
                hw = hp; fw = fl; }
            hope |= oc_guard_out()[OC_GUARD_HOPELESS] > 0;
            if (get(OC_CRASHED) > 0) { was = i * 0.02; break; }
        }
        saves += oc_guard_out()[OC_GUARD_SAVES]; hopeless += hope; if ((cost - c0) / (flown - f0) * 1e6 > 900) std::printf("    run %d (kind %d) costs %.0f us a step; ends h %.0f c %.0f along %.0f up %.0f, way %d\n", run, kind, (cost - c0) / (flown - f0) * 1e6, dk(OC_DECK_HEIGHT), dk(OC_DECK_C), dk(OC_DECK_ALONG), dk(OC_DECK_VERTICAL), oc::g.ringGuard.kind);
        if (get(OC_CRASHED) > 0) { ++crashed; const char* names[] = {"none", "hub", "spoke", "rim", "roof", "hull", "port", "deck", "bulkhead", "radiator", "mast", "yoke"}; const int h = (int)oc_dock_out()[OC_DOCK_HIT]; ++hits[names[h]];
            if (talk) std::printf("  run %d (%s): struck the %s after %.1f s, h %.1f c %.1f, along %.1f across %.1f up %.1f, prop %.0f, flying %g hopeless %d saves %g\n", run, kind == 2 ? "vectoring" : kind == 1 ? "hold" : "plain", names[h], was, dk(OC_DECK_HEIGHT), dk(OC_DECK_C), dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS), dk(OC_DECK_VERTICAL), get(OC_PROP), oc_guard_out()[OC_GUARD_FLYING], hope, oc_guard_out()[OC_GUARD_SAVES]); }
    }
    std::printf("%d starts had no way; ", doomed); std::printf("%d of %d struck something (", crashed, count); for (auto& h : hits) std::printf("%s %d ", h.first.c_str(), h.second);
    std::printf("); %d hopeless at some time; the guard had the craft %.1f %% of the time, %.1f saves a run; a step %.1f us on the mean, %.1f ms at most\n", hopeless, 100 * held / flown, saves / count, cost / flown * 1e6, worstStep * 1e3);
}
