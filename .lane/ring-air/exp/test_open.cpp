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
int main(int argc, char** argv) {
    // 1. the crew's cycle in both worlds
    for (int world = 0; world < 2; ++world) {
        if (!toHold(world)) return 1;
        const double p0 = get(OC_PROP), t0 = get(OC_T);
        oc_auto(OC_AUTO_DECK);
        double low = 1e9;
        while (get(OC_T) - t0 < 600 && get(OC_CRASHED) == 0 && !(dk(OC_DECK_PHASE) == OC_DECK_PH_LANDED && get(OC_AUTO) == OC_AUTO_OFF)) { oc_step(1); low = std::fmin(low, dk(OC_DECK_HEIGHT)); }
        std::printf("world %d: landed after %.1f s, crashed %.0f (%s with %s), verdict %.0f, sink %.3f, off %.2f, prop %.1f kg\n", world, get(OC_T) - t0, get(OC_CRASHED), hitName((int)dock(OC_DOCK_HIT)), partName((int)dock(OC_DOCK_HIT_PART)),
                    dk(OC_DECK_TD_VERDICT), dk(OC_DECK_TD_SINK), dk(OC_DECK_TD_OFF), p0 - get(OC_PROP));
        const double p1 = get(OC_PROP), t1 = get(OC_T);
        oc_auto(OC_AUTO_TAKEOFF);
        while (get(OC_T) - t1 < 600 && get(OC_CRASHED) == 0 && get(OC_AUTO) != OC_AUTO_APPROACH) oc_step(1);
        std::printf("   took off: %.1f s, crashed %.0f, auto %.0f, port range %.1f, prop %.1f kg\n", get(OC_T) - t1, get(OC_CRASHED), get(OC_AUTO), get(OC_PORT_RANGE), p1 - get(OC_PROP));
    }
    // 2. down by hand anywhere on the open floor
    const double angles[] = {30, 75, 90, 120.6, 150, 200, 270, 300.3, 359, 45};
    if (!toHold(1)) return 1;
    const oc::State held = oc::g;
    for (double deg : angles) {
        oc::g = held;
        const double c = deg == 200 ? 440 : deg == 270 ? -460 : 0;
        place(deg * D2R, c, 25, 0, 0, 0, deg == 150 ? 1.0 : 0);
        oc_auto(OC_AUTO_OFF);
        oc_sas(OC_SAS_DECK);
        oc_controls(0, 0, 0, 0.2, 0, 0, 0, 1, 1);
        const double t0 = get(OC_T);
        while (get(OC_T) - t0 < 60 && get(OC_CRASHED) == 0 && dk(OC_DECK_PHASE) != OC_DECK_PH_LANDED) oc_step(1);
        std::printf("by hand at %.1f deg, %.0f m across: %s after %.1f s: verdict %.0f, sink %.3f, drift %.3f, off %.0f m, crashed %.0f (%s with %s)\n", deg, c, dk(OC_DECK_ON_DECK) ? "down" : "not down", get(OC_T) - t0,
                    dk(OC_DECK_TD_VERDICT), dk(OC_DECK_TD_SINK), dk(OC_DECK_TD_DRIFT), dk(OC_DECK_TD_OFF), get(OC_CRASHED), hitName((int)dock(OC_DOCK_HIT)), partName((int)dock(OC_DOCK_HIT_PART)));
        // and off again by the crew
        const double p1 = get(OC_PROP), t1 = get(OC_T);
        oc_auto(OC_AUTO_TAKEOFF);
        while (get(OC_T) - t1 < 600 && get(OC_CRASHED) == 0 && get(OC_AUTO) != OC_AUTO_APPROACH && get(OC_AUTO) != OC_AUTO_OFF) oc_step(1);
        std::printf("     the crew off: %.1f s, crashed %.0f (%s with %s), auto %.0f, refused %.0f, port range %.1f, prop %.1f kg\n", get(OC_T) - t1, get(OC_CRASHED), hitName((int)dock(OC_DOCK_HIT)), partName((int)dock(OC_DOCK_HIT_PART)), get(OC_AUTO), dk(OC_DECK_REFUSED), get(OC_PORT_RANGE), p1 - get(OC_PROP));
    }
    return failures ? 1 : 0;
}
