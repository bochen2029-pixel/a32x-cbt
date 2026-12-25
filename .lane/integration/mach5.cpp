// Dives at 900 to 2,600 m/s with the stick held somewhere for seconds at a time: struck, and how wrong the look was in its own margins.
#include "internal.h"
#include "orbit_guard.h"
#include "orbit_tv.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <initializer_list>
using namespace oc;
static unsigned a_ = 1; static double u() { a_ = a_ * 1664525u + 1013904223u; return (a_ >> 8) / 16777216.0; }
int main(int argc, char** argv) {
    const auto t0 = std::chrono::steady_clock::now(); const double budget = std::getenv("BUDGET") ? atof(std::getenv("BUDGET")) : 45;
    int flown = 0, struck = 0, over = 0; double worst = 0, least = 1e9; const bool say = argc > 3;
    for (int i = atoi(argv[1]); i < atoi(argv[2]) && std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() < budget; ++i) {
        a_ = i * 2654435761u + 17; for (int k = 0; k < 4; ++k) u();
        const double speed = 900 + 1700 * u(), path = -(6 + 60 * u()) * D2R, high = -speed * std::sin(path) * (2.2 + 5 * u()) + 300, bank = u() < 0.5 ? 0 : (u() - 0.5) * 6.28, course = 6.28 * u(), attack = (-4 + 6 * u()) * D2R;
        oc_reset(32.91569901, -97.02600098, 180.3); oc_scene(OC_SCENE_AEROBATICS); oc_auto(OC_AUTO_OFF); oc_hands(OC_HANDS_FREE); State& s = g; const double t = timeOf(s);
        const V3 up = unit(s.r), e = unit(cross(V3{0, 0, 1}, up)), n = cross(up, e), ahead = e * std::sin(course) + n * std::cos(course), way = ahead * std::cos(path) + up * std::sin(path), lift = rotateAbout(up * std::cos(path) - ahead * std::sin(path), way, bank), right = cross(way, lift);
        s.r = up * (RE + high); s.v = cross(V3{0, 0, WE}, s.r) + way * speed; s.q = fromAxes(way * std::cos(attack) + lift * std::sin(attack), right, way * std::sin(attack) - lift * std::cos(attack)); s.w = {0, 0, 0}; s.prop = 2000 + 20000 * u(); s.gear = u() < 0.3; s.thr = 0; (void)t;
        State c = s; c.guard.on = 1; if (guardLook(c) < 0.05 * high + 20) continue;
        ++flown; oc_guard(1); double p = -1, r = 0, thr = 0, low = 1e9, saw = 0, keep = 0; bool had = false; const int gear = s.gear;
        for (int k = 0; k < 50 * 40 && !g.crashed; ++k) {
            if (k % 60 == 0) { p = u() < 0.7 ? -1 : 2 * u() - 1; r = u() < 0.6 ? 0 : 2 * u() - 1; thr = u() < 0.5 ? 0 : 1; }
            oc_controls(p, r, 0, thr, 0, 0, 0, gear, 0); oc_step(1); low = std::fmin(low, norm(g.r) - RE);
            if (g.guard.flying && !had) { had = true; saw = oc_guard_out()[OC_GUARD_LOW_M]; keep = oc_guard_out()[OC_GUARD_KEEP_M]; low = 1e9; }
            if (had && !g.guard.flying) break;
        }
        struck += g.crashed != 0; least = std::fmin(least, low); if (had && keep > 0) { const double share = (saw - low) / keep; worst = std::fmax(worst, share); over += share > 0.8; }
        if (g.crashed && say) printf("  #%d struck: %.0f m/s, %.0f deg, from %.0f m, saw %.0f keep %.0f\n", i, speed, -path / D2R, high, saw, keep);
    }
    printf("%d dives: %d struck, %.0f m the least; %d used more than 0.8 of their margin, %.2f of it at the worst\n", flown, struck, least, over, worst);
}
