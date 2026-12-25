#pragma once
#include "../quick/core/internal.h"
#include "../quick/core/deck_plan.h"
#include <cstdio>
#include <cmath>
#include <cstdlib>
#include <initializer_list>
using oc::V3;
inline double get(int i) { return oc_out()[i]; }
inline double dk(int i) { return oc_deck_out()[i]; }
inline double ra(int i) { return oc_ring_air_out()[i]; }
const double R = OC_RING_FLOOR_M, W = OC_RING_SPIN;
inline void start(double prop = 4000, int world = 1) {
    oc_reset(32.91569901, -97.02600098, 180.3); oc_world(world);
    oc_auto(OC_AUTO_OFF); oc_sas(OC_SAS_HOLD); oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
    oc::g.prop = prop; oc::g.onGround = 0;
}
inline void placeOver(double deg, double y, double h, double along = 0, double up = 0, double across = 0, double heading = 0, double pitch = 0, double nozzle = 90) {
    oc::State& s = oc::g;
    const double t = oc::timeOf(s), a = deg * oc::D2R;
    const V3 ax = oc::ring.axis, x = oc::ringRef(t), z = oc::cross(x, ax);
    const V3 out = x * std::sin(a) + z * std::cos(a), spin = x * std::cos(a) - z * std::sin(a);
    const V3 d = out * (R - h) + ax * y;
    V3 nose = spin * std::cos(heading) + ax * std::sin(heading), down = out;
    const V3 right = oc::cross(down, nose);
    nose = oc::rotateAbout(nose, right, pitch * oc::D2R); down = oc::cross(nose, right);
    s.r = oc::ringPos(t) + d;
    s.v = oc::ringVel(t) + oc::cross(ax * W, d) + spin * along - out * up + ax * across;
    s.q = oc::fromAxes(nose, right, down);
    s.w = oc::irot(s.q, ax * (W + along / (R - h)));
    s.nozzle = s.nozzleCmd = nozzle * oc::D2R;
    s.thr = (oc::M_DRY + s.prop) * W * W * (R - h) / oc::T_MAX;
    s.gear = 1; s.deck.armed = 0; s.atmoLaw = 0;
    oc::writeOut();
}
