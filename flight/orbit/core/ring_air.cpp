// ring_air.cpp — see orbit_ring_air.h. The open Ring's air: one function of the height over the floor, and what it is
// at the craft and at its nozzle. handoff/RING_AIR_SPEC.md, section 2, has the reasons and the numbers. MIT.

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

void ringAirReset(State&) {}   // the world is kept (oc_reset); the part has no other state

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
    out[OC_RA_SUCK] = 0;   // the jets' suck-down is not built yet
}

void ringAirHash(const State& s, unsigned& h) {
    if (!ringOpen(s)) return;
    const double v[] = {(double)s.ringAir.open};
    hashDoubles(h, v, 1);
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

const double* oc_ring_air_out(void) { return oc::out; }
int oc_ring_air_out_len(void) { return OC_RA_COUNT; }

}   // extern "C"
