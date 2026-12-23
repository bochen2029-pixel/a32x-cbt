// ring_air.cpp — see orbit_ring_air.h. The open Ring's air: one function of the height over the floor, what it is at the
// craft and at its nozzle, and what it does to the craft's jets near the floor. Its push on the craft is the Earth's air's,
// with this air and the speed through it (orbit_core.cpp, airPush). handoff/RING_AIR_SPEC.md, sections 2 and 3, has the
// reasons and the numbers. MIT.

#include "internal.h"

#include <cmath>
#include <cstring>

namespace oc {

namespace {

double out[OC_RA_COUNT];

const double R = OC_RING_FLOOR_M;
const double GAMMA = 1.4;
const double PULL = OC_RING_SPIN * OC_RING_SPIN * R;                   // m/s2, the floor's
const double SCALE = OC_AIR_GAS * OC_AIR_TEMP_K / PULL;                // m: 8,430, as the Earth's, since the pull is
const double SOUND = std::sqrt(GAMMA * OC_AIR_GAS * OC_AIR_TEMP_K);    // m/s

// The density over the floor's, h m up, 0 <= h < OC_AIR_TOP_M. In the plateau, air of one temperature turning with the
// Ring: its pressure falls as the pull times the density does, and the pull falls in a straight line toward the axis.
// In the skin, a Gaussian's fall less its value at the top, so that the density meets nothing with no step.
double sigmaOf(double h) {
    auto spun = [](double x) { return std::exp(-(x / SCALE) * (1 - x / (2 * R))); };
    if (h <= OC_AIR_PLATEAU_M) return spun(h);
    const double x = h - OC_AIR_PLATEAU_M, top = OC_AIR_TOP_M - OC_AIR_PLATEAU_M, two = 2 * OC_AIR_SKIN_M * OC_AIR_SKIN_M;
    const double last = std::exp(-top * top / two);
    return spun(OC_AIR_PLATEAU_M) * (std::exp(-x * x / two) - last) / (1 - last);
}

void airOf(double h, double y, double* a) {
    // written so that what is not a number falls outside, and is vacuum
    const bool in = h < OC_AIR_TOP_M && h >= OC_RING_FLOOR_M - OC_RING_HULL_M && std::fabs(y) <= OC_RING_WIDTH_M / 2;
    const double sigma = in ? sigmaOf(std::fmax(h, 0.0)) : 0;
    a[OC_AIR_RHO] = OC_AIR_FLOOR_RHO * sigma;
    a[OC_AIR_PRESSURE] = OC_AIR_FLOOR_PA * sigma;
    a[OC_AIR_TEMP] = OC_AIR_TEMP_K;
    a[OC_AIR_SOUND] = SOUND;
    a[OC_AIR_SIGMA] = sigma;
}

// where r (ECI) is in the Ring at time t: over the floor, and along the axis from its plane
struct Place { double h, y; V3 fromCentre; };
Place placeOf(double t, V3 r) {
    const V3 d = r - ringPos(t);
    const double y = dot(d, ring.axis);
    return {R - norm(d - ring.axis * y), y, d};
}

// The nozzle the plume leaves by, in the body: the drive's bells with the swivel aft, and, swivelled down, the
// opening in the belly under the centre of mass that the thrust passes through (chosen: 1 m under it, 2 m over the
// deck with the legs on it).
V3 nozzleAt(double swivel) { return {-17.8 * std::cos(swivel), 0, 1.0 * std::sin(swivel)}; }

// The jets' suck-down (RING_AIR_SPEC.md, 3.3; chosen, after the shape of the published hover correlations, which are
// not read yet): a jet blowing down at a floor in air drags the air under the craft along with it, and the pressure
// that leaves pulls the craft down. K of the thrust that goes down, times the density there over the floor's, times the
// square of the jet's effective diameter over the nozzle's height, less what that is at TOP, so that it begins there from
// nothing and not with a step; never over MOST of the thrust.
const double SUCK_K = 0.04, SUCK_JET = 2.0, SUCK_MOST = 0.05, SUCK_TOP = 30.0;

}   // namespace

bool ringAirAt(const State& s, double t, V3 r, double* air, V3* vAir) {
    if (!ringOpen(s) || !ring.valid) {
        airOf(OC_AIR_TOP_M, 0, air);
        *vAir = {0, 0, 0};
        return false;
    }
    const Place p = placeOf(t, r);
    airOf(p.h, p.y, air);
    *vAir = ringVel(t) + cross(ring.axis * RING_SPIN, p.fromCentre);   // the air turns with the Ring
    return air[OC_AIR_SIGMA] > 0;
}

// (the law's own, which the crew knows; as it is, in the force model and the readout, 1 + suckOff of it)
V3 ringSuck(const State& s, double t, V3 r, Q q, double thrust) {
    if (!ringOpen(s) || !ring.valid || !(thrust > 0)) return {0, 0, 0};
    const V3 nozzle = r + rot(q, nozzleAt(s.nozzle));
    double a[OC_AIR_FIELDS];
    V3 moves;
    if (!ringAirAt(s, t, nozzle, a, &moves)) return {0, 0, 0};
    const Place p = placeOf(t, nozzle);
    if (p.h > SUCK_TOP) return {0, 0, 0};
    const V3 up = unit(ring.axis * p.y - p.fromCentre);   // the way to the axis
    const double down = thrust * std::fmax(0.0, dot(rot(q, thrustAxis(s.nozzle)), up)), near = SUCK_JET / std::fmax(p.h, 0.1), first = SUCK_JET / SUCK_TOP;
    return up * (-down * std::fmin(SUCK_MOST, SUCK_K * a[OC_AIR_SIGMA] * (near * near - first * first)));
}

V3 ringPush(const State& s, double t, V3 r, V3 v, Q q, double thrust) {
    double a[OC_AIR_FIELDS];
    V3 moves, f{0, 0, 0}, m{0, 0, 0};
    if (ringAirAt(s, t, r, a, &moves)) airPush(irot(q, v - moves), Air{a[OC_AIR_RHO], a[OC_AIR_PRESSURE], a[OC_AIR_TEMP], a[OC_AIR_SOUND]}, V3{0, 0, 0}, 0, &f, &m);
    return (rot(q, f) + ringSuck(s, t, r, q, thrust)) * (1.0 / (M_DRY + s.prop));
}

Local ringFloor(const State& s, Local L, V3* turn) {
    const Place p = placeOf(timeOf(s), s.r);
    const V3 lat = p.fromCentre - ring.axis * p.y;
    const double rho = norm(lat);
    const V3 up = lat * (-1 / rho), spin = cross(ring.axis, lat * (1 / rho));
    const V3 xb = rot(s.q, {1, 0, 0}), yb = rot(s.q, {0, 1, 0}), zb = rot(s.q, {0, 0, 1});
    L.pitch = std::asin(clampd(dot(xb, up), -1, 1));
    L.roll = std::atan2(-dot(yb, up), -dot(zb, up));
    // Round the axis among the stars at the Ring's spin and what the craft makes along the floor: that turns the level
    // under it, and holds it down.
    const double rate = dot(s.v - ringVel(timeOf(s)), spin) / rho;
    L.pull = rate * rate * rho;
    *turn = ring.axis * rate;
    return L;
}

void ringAirReset(State& s) { s.ringAir.suckOff = 0; }   // the world is kept (oc_reset)

void ringAirWriteOut(const State& s) {
    std::memset(out, 0, sizeof out);
    if (!ring.valid) return;
    const double t = timeOf(s);
    out[OC_RA_HEIGHT] = placeOf(t, s.r).h;
    if (!ringOpen(s)) return;
    out[OC_RA_OPEN] = 1;
    double a[OC_AIR_FIELDS];
    V3 vAir;
    out[OC_RA_INSIDE] = ringAirAt(s, t, s.r, a, &vAir) ? 1 : 0;
    out[OC_RA_SIGMA] = a[OC_AIR_SIGMA];
    out[OC_RA_PRESSURE] = a[OC_AIR_PRESSURE];
    out[OC_RA_AIRSPEED] = norm(s.v - vAir);
    out[OC_RA_QBAR] = 0.5 * a[OC_AIR_RHO] * out[OC_RA_AIRSPEED] * out[OC_RA_AIRSPEED];
    const V3 nozzle = s.r + rot(s.q, nozzleAt(s.nozzle));
    ringAirAt(s, t, nozzle, a, &vAir);
    out[OC_RA_NOZZLE_SIGMA] = a[OC_AIR_SIGMA];
    out[OC_RA_NOZZLE_PRESSURE] = a[OC_AIR_PRESSURE];
    out[OC_RA_NOZZLE_HEIGHT] = placeOf(t, nozzle).h;
    out[OC_RA_SUCK] = norm(ringSuck(s, t, s.r, s.q, s.prop > 0 ? s.thr * T_MAX * (1 + s.deck.dThrust) : 0)) * (1 + s.ringAir.suckOff);
}

void ringAirHash(const State& s, unsigned& h) {
    if (!ringOpen(s)) return;
    const double v[] = {(double)s.ringAir.open, s.ringAir.suckOff};
    hashDoubles(h, v, 2);
}

}   // namespace oc

using namespace oc;

extern "C" {

int oc_world(int world) {
    if (world != OC_WORLD_ROOFED && world != OC_WORLD_OPEN) return g.ringAir.open;   // no such world
    // The walls do not move under a craft: not docked, not on the deck, not near.
    const bool near = ring.valid && norm(g.r - ringPos(timeOf(g))) < OC_WORLD_CLEAR_M;
    if (!g.dock.held && !g.deck.onDeck && !near) g.ringAir.open = world;
    writeOut();
    return g.ringAir.open;
}

void oc_ring_air(double h, double y, double* a) { airOf(h, y, a); }

void oc_ring_air_disturb(double suck) {
    if (std::isfinite(suck) && suck >= -1) g.ringAir.suckOff = suck;
}

const double* oc_ring_air_out(void) { return oc::out; }
int oc_ring_air_out_len(void) { return OC_RA_COUNT; }

}   // extern "C"
