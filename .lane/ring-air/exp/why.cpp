// One run of rg.cpp's, and each look of the guard's before a time: what it had, and how much was left.
#include "ringfly.h"
#include <string>
struct Dice { unsigned long long x; double u() { x ^= x << 13; x ^= x >> 7; x ^= x << 17; return (x >> 11) * (1.0 / 9007199254740992.0); } double r(double a, double b) { return a + (b - a) * u(); } };
int main(int argc, char** argv) {
    const int run = atoi(argv[1]); const double t0 = atof(argv[2]), t1 = atof(argv[3]); const int world = argc > 4 ? atoi(argv[4]) : 1, on = 1;
    Dice d{0x9E3779B97F4A7C15ull * (run + 1)}; for (int i = 0; i < 8; ++i) d.u();
    start(d.r(1500, 6000), world); oc_guard(on);
    const int kind = run % 4; for (int tries = 0; tries < 200; ++tries) { const double dir = d.u() < 0.8 ? oc::PI : 0; const double deg = world ? d.r(0, 360) : d.r(24, 36);
    if (kind == 0) placeOver(deg, d.r(-300, 300), d.r(15, 45), -d.r(80, 120), 0, 0, oc::PI, 4, 0);
    else if (kind == 1) placeOver(deg, d.r(-350, 350), d.r(5, 60), 0, 0, 0, dir + d.r(-1, 1));
    else if (kind == 2) placeOver(deg, d.r(-300, 300), d.r(30, 250), -d.r(0, 100), 0, d.r(-10, 10), oc::PI, d.r(-10, 20), d.r(0, 90));
    else placeOver(deg, d.r(-400, 400), d.r(60, 350), -d.r(0, 220), d.r(-15, 15), d.r(-20, 20), d.r(0, 6.28), d.r(-60, 60), d.r(0, 90));
    { double low; int off, steps; if (oc::dockWithin(oc::g, 1) == 0 && oc::ringGuardLook(oc::g, &low, &off, &steps)) break; } }
    oc_sas(kind == 1 ? OC_SAS_DECK : OC_SAS_HOLD); if (kind == 2) oc_tv(1);
    double p = 0, r = 0, y = 0, th = kind == 1 ? 0.5 : kind == 0 ? 0.05 : 0.4, gear = kind == 1; int left = 0; long long next = -1;
    for (int i = 0; i < 50 * 60; ++i) {
        if (left-- <= 0) { left = (int)d.r(5, 150); const double w = d.u(); auto st = [&] { const double q = d.u(); return q < 0.35 ? 0.0 : q < 0.65 ? 1.0 : q < 0.9 ? -1.0 : d.r(-1, 1); }; p = st(); r = st(); y = d.u() < 0.6 ? 0 : st(); if (w < 0.3) th = d.u() < 0.3 ? 1 : d.u() < 0.4 ? 0 : d.u(); if (d.u() < 0.1) gear = !gear; if (d.u() < 0.08) oc_sas(d.u() < 0.5 ? OC_SAS_DECK : OC_SAS_HOLD); }
        oc_controls(p, r, y, th, 0, 0, 0, gear, 0); oc_step(1);
        const double t = i * 0.02; if (t > t1 || get(OC_CRASHED) > 0) break;
        if (t >= t0 && (oc::g.guard.next != next || oc::g.guard.flying)) { next = oc::g.guard.next; double low; int off, steps; const oc::RingGuardState q = oc::g.ringGuard; const int got = oc::ringGuardLook(oc::g, &low, &off, &steps);
            V3 turn; const oc::Local L = oc::ringFloor(oc::g, oc::localOf(oc::g), &turn);
            { oc::State q2 = oc::g; double cm = 0, at = 0, hm = 1e9, hM = 0; std::string path; for (int j = 0; j < 60; ++j) { if (oc::ringGuardTry(q2, q.kind, {q.to[0], q.to[1], q.to[2]}, q.turn, 10, true) < 0) { path += " STRUCK"; break; } const V3 w = q2.r - oc::ringPos(oc::timeOf(q2)); const double c = oc::dot(w, oc::ring.axis), hh = R - oc::norm(w - oc::ring.axis * c); if (std::fabs(c) > std::fabs(cm)) { cm = c; at = j * 0.2; } hm = std::fmin(hm, hh); hM = std::fmax(hM, hh); if (j % 6 == 5) { char b[64]; std::snprintf(b, 64, " %.0f/%.0f", c, hh); path += b; } }
              std::printf("        its way goes to c %.0f at %.1f s, h %.0f to %.0f:%s\n", cm, at, hm, hM, path.c_str()); }
            std::printf("%6.2f %s kind %d looks next in %lld | now a look says %d low %.1f off %d steps %d | h %.1f c %.1f along %.1f across %.1f up %.1f pitch %.0f bank %.0f w %.2f swivel %.0f thr %.2f | stick %.1f %.1f %.1f lever %.2f sas %d prop %.0f\n", t, oc::g.guard.flying ? "GUARD" : "pilot", q.kind, next - oc::g.n, got, low, off, steps, dk(OC_DECK_HEIGHT), dk(OC_DECK_C), dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS), dk(OC_DECK_VERTICAL), L.pitch * oc::R2D, L.roll * oc::R2D, oc::norm(oc::g.w), oc::g.nozzle * oc::R2D, oc::g.thr, p, r, y, th, oc::g.sas, get(OC_PROP)); }
    }
}
