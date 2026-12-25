// Random hands in the open Ring with the guard on: what is struck, how often it takes the craft, what it costs.
#include "ringfly.h"
#include <chrono>
#include <map>
#include <string>
static double now() { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); }
struct Dice { unsigned long long x; double u() { x ^= x << 13; x ^= x >> 7; x ^= x << 17; return (x >> 11) * (1.0 / 9007199254740992.0); } double r(double a, double b) { return a + (b - a) * u(); } };
int main(int argc, char** argv) {
    const int from = argc > 1 ? atoi(argv[1]) : 0, count = argc > 2 ? atoi(argv[2]) : 40, on = argc > 3 ? atoi(argv[3]) : 1, talk = argc > 4 ? atoi(argv[4]) : 1, world = argc > 5 ? atoi(argv[5]) : 1;
    std::map<std::string, int> hits; int crashed = 0, hopeless = 0; double cost = 0, worstStep = 0, flown = 0, held = 0, saves = 0;
    for (int run = from; run < from + count; ++run) { const double c0 = cost, f0 = flown;
        Dice d{0x9E3779B97F4A7C15ull * (run + 1)}; for (int i = 0; i < 8; ++i) d.u();
        start(d.r(1500, 6000), world); oc_guard(on);
        const int kind = run % 4;   // the wings, the hold, thrust vectoring, adrift
        const double dir = d.u() < 0.8 ? oc::PI : 0;
        const double deg = world ? d.r(0, 360) : d.r(24, 36);
        if (kind == 0) placeOver(deg, d.r(-300, 300), d.r(15, 45), -d.r(80, 120), 0, 0, oc::PI, 4, 0);
        else if (kind == 1) placeOver(deg, d.r(-350, 350), d.r(5, 60), 0, 0, 0, dir + d.r(-1, 1));
        else if (kind == 2) placeOver(deg, d.r(-300, 300), d.r(30, 250), -d.r(0, 100), 0, d.r(-10, 10), oc::PI, d.r(-10, 20), d.r(0, 90));
        else placeOver(deg, d.r(-400, 400), d.r(60, 350), -d.r(0, 220), d.r(-15, 15), d.r(-20, 20), d.r(0, 6.28), d.r(-60, 60), d.r(0, 90));
        oc_sas(kind == 1 ? OC_SAS_DECK : OC_SAS_HOLD); if (kind == 2) oc_tv(1);
        double p = 0, r = 0, y = 0, th = kind == 1 ? 0.5 : kind == 0 ? 0.05 : 0.4, gear = kind == 1; int left = 0, hope = 0; double t0 = 0, was = 0;
        for (int i = 0; i < 50 * 60; ++i) {
            if (left-- <= 0) { left = (int)d.r(5, 150); const double w = d.u(); auto st = [&] { const double q = d.u(); return q < 0.35 ? 0.0 : q < 0.65 ? 1.0 : q < 0.9 ? -1.0 : d.r(-1, 1); }; p = st(); r = st(); y = d.u() < 0.6 ? 0 : st(); if (w < 0.3) th = d.u() < 0.3 ? 1 : d.u() < 0.4 ? 0 : d.u(); if (d.u() < 0.1) gear = !gear; if (d.u() < 0.08) oc_sas(d.u() < 0.5 ? OC_SAS_DECK : OC_SAS_HOLD); }
            oc_controls(p, r, y, th, 0, 0, 0, gear, 0);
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
            if (talk) std::printf("  run %d (%s): struck the %s after %.1f s, h %.1f c %.1f, along %.1f across %.1f up %.1f, prop %.0f, flying %g hopeless %d saves %g\n", run, kind == 0 ? "wings" : kind == 1 ? "hold" : kind == 2 ? "vectoring" : "adrift", names[h], was, dk(OC_DECK_HEIGHT), dk(OC_DECK_C), dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS), dk(OC_DECK_VERTICAL), get(OC_PROP), oc_guard_out()[OC_GUARD_FLYING], hope, oc_guard_out()[OC_GUARD_SAVES]); }
    }
    std::printf("%d of %d struck something (", crashed, count); for (auto& h : hits) std::printf("%s %d ", h.first.c_str(), h.second);
    std::printf("); %d hopeless at some time; the guard had the craft %.1f %% of the time, %.1f saves a run; a step %.1f us on the mean, %.1f ms at most\n", hopeless, 100 * held / flown, saves / count, cost / flown * 1e6, worstStep * 1e3);
}
