#include "../core/internal.h"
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

// usage: scan part parts
int main(int argc, char** argv) {
    const int part = std::atoi(argv[1]), parts = std::atoi(argv[2]);
    const double stepDeg = argc > 3 ? std::atof(argv[3]) : 2;
    if (!toHold(1)) return 1;
    const oc::State held = oc::g;
    int n = 0, crashes = 0, refused = 0, k = 0; double most = 0, sum = 0;
    for (double deg = 90; deg < 150 - 1e-9; deg += stepDeg)          // from half way between two spokes, round one at 120, to the next half way
        for (double c : {-450.0, -200.0, 0.0, 200.0, 450.0}) {
            if (k++ % parts != part) continue;
            oc::g = held;
            place(deg * D2R, c, 2.97, 0, 0, 0, 0.7);
            oc::g.thr = 0;
            oc_auto(OC_AUTO_OFF); oc_sas(OC_SAS_DECK); oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
            oc_step(150);
            if (dk(OC_DECK_ON_DECK) != 1 || get(OC_CRASHED) > 0) { std::printf("not placed at %.1f, %.0f: crashed %.0f\n", deg, c, get(OC_CRASHED)); continue; }
            const double p1 = get(OC_PROP), t1 = get(OC_T);
            oc_auto(OC_AUTO_TAKEOFF);
            while (get(OC_T) - t1 < 600 && get(OC_CRASHED) == 0 && get(OC_AUTO) == OC_AUTO_TAKEOFF) oc_step(1);
            const bool ok = get(OC_AUTO) == OC_AUTO_APPROACH && get(OC_CRASHED) == 0;
            ++n; if (ok) { most = std::fmax(most, p1 - get(OC_PROP)); sum += p1 - get(OC_PROP); } if (get(OC_CRASHED) > 0) ++crashes; else if (!ok) ++refused;
            if (!ok || p1 - get(OC_PROP) > 1300) std::printf("%.1f deg (%.0f m from the yoke's middle), %.0f m across: %.1f s, crashed %.0f (%s with %s), auto %.0f, refused %.0f, prop %.0f\n", deg, (deg - 120) * D2R * R, c, get(OC_T) - t1, get(OC_CRASHED),
                        hitName((int)dock(OC_DOCK_HIT)), partName((int)dock(OC_DOCK_HIT_PART)), get(OC_AUTO), dk(OC_DECK_REFUSED), p1 - get(OC_PROP));
        }
    std::printf("part %d: %d take-offs, %d crashed, %d given back; propellant at most %.0f, mean %.0f\n", part, n, crashes, refused, most, sum / (n - crashes - refused));
    return 0;
}
