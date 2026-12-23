#include "../core/internal.h"
#include "../core/deck_plan.h"
#include <cstdio>
#include <cmath>
#include <vector>
#include <string>
#include <cstring>
namespace {
using oc::V3;
int failures = 0;
#define CHECK(cond, ...) do { if (!(cond)) { std::printf("  FAIL %s:%d: %s — ", __FILE__, __LINE__, #cond); std::printf(__VA_ARGS__); std::printf("\n"); ++failures; } } while (0)
const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;
const double R = OC_RING_FLOOR_M, W = OC_RING_SPIN, D2R = oc::D2R, R2D = oc::R2D;
double get(int i) { return oc_out()[i]; }
double dk(int i) { return oc_deck_out()[i]; }
double dock(int i) { return oc_dock_out()[i]; }
const char* hitName(int h) {
    static const char* names[] = {"nothing", "the hull", "the roof", "a rim wall", "a spoke", "the hub", "the port", "the deck", "a bulkhead", "a radiator", "the mast", "a yoke"};
    return h >= 0 && h <= 11 ? names[h] : "?";
}
const char* partName(int p) {
    static const char* names[] = {"nothing", "the probe", "the nose", "the body", "the left wing", "the right wing", "the tail", "the gear"};
    return p >= 0 && p <= 7 ? names[p] : "?";
}
bool toOrbit(int world) {
    oc_reset(LAT, LON, HDG);
    oc_world(world);
    while (get(OC_PHASE) != OC_PH_ORBIT) { oc_step(1); if (get(OC_CRASHED) > 0 || get(OC_T) > 1500) { CHECK(false, "no orbit"); return false; } }
    oc_step(250);
    return true;
}
bool toHold(int world) {
    if (!toOrbit(world)) return false;
    oc_auto(OC_AUTO_APPROACH);
    const double t0 = get(OC_T);
    double last = 1e30;
    while (get(OC_T) - t0 < 3600 && get(OC_CRASHED) == 0) {
        oc_step(50);
        if (get(OC_PORT_RANGE) < 5 && std::fabs(get(OC_PORT_RANGE) - last) < 0.2) return true;
        last = get(OC_PORT_RANGE);
    }
    CHECK(false, "no hold point"); return false;
}
// The craft level over the floor at angle a (rad, the spokes' convention), c across, h over it, moving at us along (spinward),
// vh up and vc across in the turning frame; nose along heading (0 spinward).
void place(double a, double c, double h, double us, double vh, double vcr, double heading, bool gear = true) {
    oc::State& g = oc::g;
    const double t = oc::timeOf(g);
    const V3 x = oc::ringRef(t), y = oc::ring.axis, z = oc::cross(x, y);
    const V3 out = x * std::sin(a) + z * std::cos(a), spin = x * std::cos(a) - z * std::sin(a);
    const V3 rel = out * (R - h) + y * c;
    g.r = oc::ringPos(t) + rel;
    g.v = oc::ringVel(t) + oc::cross(y * W, rel) + spin * us - out * vh + y * vcr;
    const V3 nose = spin * std::cos(heading) + y * std::sin(heading), down = out;
    g.q = oc::fromAxes(nose, oc::cross(down, nose), down);
    g.w = oc::irot(g.q, y * (W + us / (R - h)));
    g.nozzle = g.nozzleCmd = oc::NOZZLE_MAX;
    g.thr = (oc::M_DRY + g.prop) * W * W * (R - h) / oc::T_MAX;
    g.gear = gear ? 1 : 0;
    g.onGround = 0;
    g.deck.armed = 0;
}
}


int main(int argc, char** argv) {
    const double deg = std::atof(argv[1]), c = std::atof(argv[2]);
    if (!toHold(1)) return 1;
    place(deg * D2R, c, 2.97, 0, 0, 0, 0.7);
    oc::g.thr = 0;
    oc_auto(OC_AUTO_OFF); oc_sas(OC_SAS_DECK); oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
    oc_step(150);
    const double t1 = get(OC_T);
    oc_auto(OC_AUTO_TAKEOFF);
    int n = 0;
    while (get(OC_T) - t1 < 600 && get(OC_CRASHED) == 0 && get(OC_AUTO) == OC_AUTO_TAKEOFF) {
        oc_step(1);
        if (++n % 25 == 0 && get(OC_T) - t1 < 60) {
            const double t = oc::timeOf(oc::g);
            const V3 d = oc::g.r - oc::ringPos(t), x = oc::ringRef(t), y = oc::ring.axis, z = oc::cross(x, y);
            const double px = oc::dot(d, x), py = oc::dot(d, y), pz = oc::dot(d, z), rho = std::hypot(px, pz), th = std::atan2(px, pz);
            const oc::Flown& P = oc::g.deck.plan;
            double pr = 0, pth = 0, py2 = 0;
            if (P.n) { V3 a, b, u; oc::flownAt(P, t, &a, &b, &u); pr = std::hypot(a.x, a.z); pth = std::atan2(a.x, a.z); py2 = a.y; }
            std::printf("t %5.2f ph %.0f  h %7.2f  along(yoke) %8.2f  y %7.2f | plan h %7.2f along %8.2f y %7.2f | thr %.2f nz %.0f solves %.0f\n", get(OC_T) - t1, dk(OC_DECK_PHASE), R - rho, rho * std::sin(th - 120 * D2R), py,
                        R - pr, pr * std::sin(pth - 120 * D2R), py2, get(OC_THROTTLE), dk(OC_DECK_NOZZLE_DEG), dk(OC_DECK_PLAN_SOLVES));
        }
    }
    std::printf("crashed %.0f (%s with %s)\n", get(OC_CRASHED), hitName((int)dock(OC_DOCK_HIT)), partName((int)dock(OC_DOCK_HIT_PART)));
}
