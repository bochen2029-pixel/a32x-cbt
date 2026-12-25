#pragma once
// helpers that place a craft over the open floor (after .lane/ring-air/exp/ringfly.h)
#include "core/internal.h"
#include "core/deck_plan.h"
#include "core/deck_internal.h"
#include <cstdio>
#include <cmath>
#include <cstdlib>
#include <cstring>
#include <vector>
#include <initializer_list>
using oc::V3;
inline double get(int i) { return oc_out()[i]; }
inline double dk(int i) { return oc_deck_out()[i]; }
inline double dc(int i) { return oc_dock_out()[i]; }
inline double ra(int i) { return oc_ring_air_out()[i]; }
const double RR = OC_RING_FLOOR_M, WW = OC_RING_SPIN;
inline const char* hitName(int h) {
    static const char* names[] = {"nothing", "hull", "roof", "rim wall", "spoke", "hub", "port", "deck/floor", "bulkhead", "radiator", "mast", "yoke"};
    return h >= 0 && h <= 11 ? names[h] : "?";
}
inline const char* partName(int p) { static const char* n[] = {"none","probe","nose","left wing","right wing","tail","body","gear"}; return p >= 0 && p < 8 ? n[p] : "?"; }
inline void start(double prop = 4000, int world = 1) {
    oc_reset(32.91569901, -97.02600098, 180.3);
    if (oc_world(world) != world) { std::printf("WORLD REFUSED\n"); }
    oc_auto(OC_AUTO_OFF); oc_sas(OC_SAS_HOLD); oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
    oc::g.prop = prop; oc::g.onGround = 0;
}
inline void placeOver(double deg, double y, double h, double along = 0, double up = 0, double across = 0, double heading = 0, double pitch = 0, double nozzle = 90, double roll = 0) {
    oc::State& s = oc::g;
    const double t = oc::timeOf(s), a = deg * oc::D2R;
    const V3 ax = oc::ring.axis, x = oc::ringRef(t), z = oc::cross(x, ax);
    const V3 out = x * std::sin(a) + z * std::cos(a), spin = x * std::cos(a) - z * std::sin(a);
    const V3 d = out * (RR - h) + ax * y;
    V3 nose = spin * std::cos(heading) + ax * std::sin(heading), down = out;
    V3 right = oc::cross(down, nose);
    nose = oc::rotateAbout(nose, right, pitch * oc::D2R); down = oc::cross(nose, right);
    right = oc::rotateAbout(right, nose, roll * oc::D2R); down = oc::cross(nose, right);
    s.r = oc::ringPos(t) + d;
    s.v = oc::ringVel(t) + oc::cross(ax * WW, d) + spin * along - out * up + ax * across;
    s.q = oc::fromAxes(nose, right, down);
    s.w = oc::irot(s.q, ax * (WW + along / (RR - h)));
    s.nozzle = s.nozzleCmd = nozzle * oc::D2R;
    s.thr = (oc::M_DRY + s.prop) * WW * WW * (RR - h) / oc::T_MAX;
    s.gear = 1; s.deck.armed = 0; s.atmoLaw = 0; s.holdValid = 0;
    oc::writeOut();
}
struct Rng { unsigned long long s; double operator()(double lo, double hi) { unsigned long long z = (s += 0x9e3779b97f4a7c15ULL); z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL; z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL; return lo + (hi - lo) * ((z ^ (z >> 31)) >> 11) / 9007199254740992.0; } };
