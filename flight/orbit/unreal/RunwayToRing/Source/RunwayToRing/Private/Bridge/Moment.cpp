// Moment.cpp - see Bridge/Moment.h. MIT.

#include "Bridge/Moment.h"

#include "../Quiet.h"

namespace rtr {

Moment moment(const Snapshot& a, const Snapshot& b, double f) {
    f = a.flight == b.flight ? clamp(f, 0, 1 + AHEAD_STEPS) : 1;
    const auto at = [&](const double* p, const double* q, int i) { return p[i] + (q[i] - p[i]) * f; };
    const auto three = [&](const double* p, const double* q, int i) { return Vec3{at(p, q, i), at(p, q, i + 1), at(p, q, i + 2)}; };

    Moment m;
    m.t = at(a.out, b.out, OC_T);
    m.craft = mix(a.craft(), b.craft(), f);
    m.turn = slerp(a.turn(), b.turn(), f);
    m.body = bodyAxes(m.turn);
    m.up = verticalAt(m.craft);
    m.height = heightOf(m.craft);

    // the Ring's frame turned as a whole, so that its ref goes round at its even rate and not along the chord
    const RingFrame p = ringFrame(a), q = ringFrame(b);
    const Quat turn = slerp(fromAxes(p.x, p.y, p.z), fromAxes(q.x, q.y, q.z), f);
    m.ring = ringFrame(mix(p.centre, q.centre, f), rotate(turn, {0, 1, 0}), rotate(turn, {1, 0, 0}));

    m.sun = unit(mix(a.sun(), b.sun(), f));
    m.moon = EARTH_CENTRE + unit(three(a.sky, b.sky, OC_SKY_MOON_E)) * at(a.sky, b.sky, OC_SKY_MOON_DIST);
    m.moonPole = unit(three(a.sky, b.sky, OC_SKY_MOON_POLE_E));
    m.moonFace = unit(three(a.sky, b.sky, OC_SKY_MOON_FACE_E));
    m.starsX = unit(three(a.sky, b.sky, OC_SKY_J2000_XE));
    m.starsY = unit(three(a.sky, b.sky, OC_SKY_J2000_YE));
    m.starsZ = unit(three(a.sky, b.sky, OC_SKY_J2000_ZE));
    m.eye = three(a.walk, b.walk, OC_WALK_EYE_X);
    for (int k = 0; k < OC_RING_SPOKES; ++k) m.lift[k] = at(a.walk, b.walk, OC_WALK_CAR_R0 + k);
    return m;
}

}   // namespace rtr
