// The open Ring's air and the world it is in (orbit_ring_air.h, handoff/RING_AIR_SPEC.md), each test stated as physics
// or as a promise of the core; RA1 to RA4 are the specification's own. Run one by name (test_ring_air the_values) or
// all; ctest runs each line below that reads "// TEST: <name>". MIT.
//
// TEST: the_floor
// TEST: the_shape
// TEST: the_values
// TEST: the_column
// TEST: held_by_the_spin
// TEST: at_rest_in_the_ring
// TEST: the_open_world_far_away
// TEST: the_walls_stay_under_a_craft

#include "../core/orbit_core.h"
#include "../core/orbit_deck.h"
#include "../core/orbit_dock.h"
#include "../core/orbit_ring_air.h"
#include "../core/internal.h"

#include <cmath>
#include <cstdio>
#include <cstring>
#include <limits>
#include <vector>

namespace {

int failures = 0;

#define CHECK(cond, ...)                                                   \
    do {                                                                   \
        if (!(cond)) {                                                     \
            std::printf("  FAIL %s:%d: %s — ", __FILE__, __LINE__, #cond); \
            std::printf(__VA_ARGS__);                                      \
            std::printf("\n");                                             \
            ++failures;                                                    \
        }                                                                  \
    } while (0)

using oc::V3;

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C, docs/provenance.md 1f

double get(int i) { return oc_out()[i]; }

double ra(int i) { return oc_ring_air_out()[i]; }

struct Air { double a[OC_AIR_FIELDS]; };
Air air(double h, double y = 0) { Air q; oc_ring_air(h, y, q.a); return q; }
double sigma(double h, double y = 0) { return air(h, y).a[OC_AIR_SIGMA]; }

const double R = OC_RING_FLOOR_M, W = OC_RING_SPIN;

// RA1: at the floor the air is sea level's, exactly.
void theFloor() {
    const Air q = air(0);
    CHECK(q.a[OC_AIR_RHO] == 1.225 && q.a[OC_AIR_PRESSURE] == 101325.0 && q.a[OC_AIR_SIGMA] == 1.0, "%.17g kg/m3, %.17g Pa", q.a[OC_AIR_RHO], q.a[OC_AIR_PRESSURE]);
    // one gas throughout: the pressure is the density's, by the gas law, to the two parts in 10^8 the standard's own numbers leave
    CHECK(std::fabs(q.a[OC_AIR_PRESSURE] / (q.a[OC_AIR_RHO] * OC_AIR_GAS * OC_AIR_TEMP_K) - 1) < 3e-8, "p is not rho R T");
    CHECK(std::fabs(q.a[OC_AIR_SOUND] - 340.294) < 1e-3, "sound at %.4f m/s", q.a[OC_AIR_SOUND]);
}

// RA2: the density never rises with height and never steps; from the layer's top up, outside the band and outside the
// hull there is no air at all, to the last bit, and none where the question is not a number.
void theShape() {
    double last = sigma(-10), step = 0;
    int rose = 0, left = 0;
    for (int mm = -10000; mm <= 1000000; ++mm) {
        const double h = mm / 1000.0, s = sigma(h);
        rose += s > last;
        step = std::fmax(step, last - s);
        left += h >= OC_AIR_TOP_M && s != 0;
        last = s;
    }
    std::printf("  over -10 m to 1 km by the millimetre: the greatest fall in one %.3g of the floor's density\n", step);
    CHECK(rose == 0, "the density rises with height at %d places", rose);
    CHECK(step < 1e-4, "a step of %.3g in a millimetre", step);
    CHECK(left == 0, "air left at %d places over the top", left);
    const double nan = std::numeric_limits<double>::quiet_NaN(), inf = std::numeric_limits<double>::infinity(), half = OC_RING_WIDTH_M / 2;
    const double none[][2] = {{50, 0}, {1e9, 0}, {inf, 0}, {nan, 0}, {10, nan}, {10, half + 1e-6}, {10, -half - 1e-6}, {R - OC_RING_HULL_M - 1e-6, 0}, {-inf, 0}};
    for (const double* p : none) {
        const Air q = air(p[0], p[1]);
        CHECK(q.a[OC_AIR_RHO] == 0 && q.a[OC_AIR_PRESSURE] == 0 && q.a[OC_AIR_SIGMA] == 0, "air at h %g, y %g", p[0], p[1]);
        CHECK(q.a[OC_AIR_SOUND] > 340 && q.a[OC_AIR_TEMP] == OC_AIR_TEMP_K, "no speed of sound to divide by at h %g, y %g", p[0], p[1]);
    }
    CHECK(sigma(10, half) == sigma(10) && sigma(10, -half) == sigma(10) && sigma(-1) == 1, "the air does not reach the walls, or a tyre pressed into the deck");
}

// RA3: the specification's table (2.2).
void theValues() {
    const double want[][2] = {{0, 1}, {1.7, 0.99980}, {10, 0.99882}, {20, 0.99763}, {30, 0.99646}, {35, 0.76824}, {40, 0.34823}, {45, 0.08493}, {48, 0.02005}, {49, 0.00836}, {50, 0}};
    for (const double* w : want) CHECK(std::fabs(sigma(w[0]) - w[1]) <= 1e-5, "at %g m, %.6f against %.5f", w[0], sigma(w[0]), w[1]);
}

// RA4: the column over a square metre of floor, by quadrature, against the closed form of its two parts and the
// specification's 47.11 kg.
void theColumn() {
    double column = 0;
    const int n = 200000;
    for (int i = 0; i < n; ++i) column += air((i + 0.5) * OC_AIR_TOP_M / n).a[OC_AIR_RHO] * OC_AIR_TOP_M / n;
    // the plateau: to the fifth decimal its fall is a straight line, e^-x less x's square; the skin: a Gaussian's half, by erf
    const double H = OC_AIR_GAS * OC_AIR_TEMP_K / (W * W * R), P = OC_AIR_PLATEAU_M, D = OC_AIR_TOP_M - P, d = OC_AIR_SKIN_M;
    const double flat = H * (1 - std::exp(-P / H)) + P * P * P / (6 * R * H);
    const double tail = std::exp(-D * D / (2 * d * d));
    const double skin = std::exp(-(P / H) * (1 - P / (2 * R))) * (d * std::sqrt(M_PI / 2) * std::erf(D / (d * std::sqrt(2.0))) - D * tail) / (1 - tail);
    const double want = 1.225 * (flat + skin);
    std::printf("  %.4f kg over each square metre; in closed form %.4f\n", column, want);
    CHECK(std::fabs(column / want - 1) < 1e-6, "%.6f against %.6f", column, want);
    CHECK(std::fabs(column - 47.11) < 0.005, "%.4f against the specification's 47.11", column);
}

// The plateau is held by the spin and by nothing else: its pressure falls with height as the weight of the air above
// it does, dp/dh = -rho w^2 r, all the way up; in the skin the field holds more, so there it falls faster.
void heldByTheSpin() {
    double worst = 0, least = 1e30;
    const double e = 1e-3;
    for (double h = 0.5; h < OC_AIR_PLATEAU_M - 0.01; h += 0.5) {
        const double slope = (air(h + e).a[OC_AIR_PRESSURE] - air(h - e).a[OC_AIR_PRESSURE]) / (2 * e), weight = air(h).a[OC_AIR_RHO] * W * W * (R - h);
        worst = std::fmax(worst, std::fabs(slope / -weight - 1));
    }
    for (double h = OC_AIR_PLATEAU_M + 1; h < OC_AIR_TOP_M - 0.01; h += 0.5) {
        const double slope = (air(h + e).a[OC_AIR_PRESSURE] - air(h - e).a[OC_AIR_PRESSURE]) / (2 * e), weight = air(h).a[OC_AIR_RHO] * W * W * (R - h);
        least = std::fmin(least, -slope / weight);
    }
    std::printf("  the plateau's pressure falls as its weight to %.1e; in the skin the field holds at least %.0f times the pull\n", worst, least);
    CHECK(worst < 1e-6, "the plateau is not in balance: %.3g off", worst);
    CHECK(least > 100, "the skin holds only %.1f times the pull", least);
}

// The craft at rest in the Ring's frame, h m over the floor and y along the axis, a third of the way round.
void putInTheRing(double h, double y) {
    oc::State& s = oc::g;
    const double t = oc::timeOf(s);
    const V3 x = oc::ringRef(t), z = oc::cross(x, oc::ring.axis);
    const V3 d = (x * std::sin(2.0) + z * std::cos(2.0)) * (R - h) + oc::ring.axis * y;
    s.r = oc::ringPos(t) + d;
    s.v = oc::ringVel(t) + oc::cross(oc::ring.axis * oc::RING_SPIN, d);
    oc::writeOut();
}

// The open Ring's readouts: at rest in the turning frame the craft has no airspeed, whatever its speed among the
// stars, and the air it reads is the function's; over the layer it reads none. Roofed, only the height is read.
void atRestInTheRing() {
    oc_reset(LAT, LON, HDG);
    CHECK(oc_world(OC_WORLD_OPEN) == OC_WORLD_OPEN, "the world did not open");
    for (double h : {3.0, 20.0, 41.5, 49.9, 50.0, 200.0}) {
        putInTheRing(h, 120);
        CHECK(std::fabs(ra(OC_RA_HEIGHT) - h) < 1e-6, "at %g m it reads %.9f", h, ra(OC_RA_HEIGHT));
        CHECK(std::fabs(ra(OC_RA_SIGMA) - sigma(h)) < 1e-6 && std::fabs(ra(OC_RA_PRESSURE) - air(h).a[OC_AIR_PRESSURE]) < 0.1, "the air at %g m", h);
        CHECK(ra(OC_RA_INSIDE) == (h < OC_AIR_TOP_M ? 1 : 0), "inside at %g m reads %g", h, ra(OC_RA_INSIDE));
        CHECK(ra(OC_RA_AIRSPEED) < 1e-6 && ra(OC_RA_QBAR) < 1e-9, "at rest at %g m, an airspeed of %g m/s", h, ra(OC_RA_AIRSPEED));
    }
    std::printf("  at rest 200 m over the floor: %.1f m/s against the Ring's centre, %.1e through its air\n", oc::norm(oc::g.v - oc::ringVel(oc::timeOf(oc::g))), ra(OC_RA_AIRSPEED));
    putInTheRing(20, 0);
    oc::g.v = oc::g.v + oc::ring.axis * 7.0;
    oc::writeOut();
    CHECK(std::fabs(ra(OC_RA_AIRSPEED) - 7) < 1e-6 && std::fabs(ra(OC_RA_QBAR) - 0.5 * 1.225 * sigma(20) * 49) < 1e-5, "7 m/s along the axis reads %g", ra(OC_RA_AIRSPEED));
    oc::g.ringAir.open = OC_WORLD_ROOFED;   // behind oc_world's back, which refuses this near
    oc::writeOut();
    for (int i = 0; i < OC_RA_COUNT; ++i) CHECK(i == OC_RA_HEIGHT ? std::fabs(ra(i) - 20) < 1e-6 : ra(i) == 0, "roofed, readout %d is %g", i, ra(i));
}

// RA6, its second half: a flight that never comes near the band is the same flight in either world, bit for bit; the
// hash says which world it was flown in, and in the roofed one is what it was before there were two.
void theOpenWorldFarAway() {
    double marks[2][14][OC_COUNT];
    unsigned hash[2];
    for (int world : {OC_WORLD_OPEN, OC_WORLD_ROOFED}) {
        oc_reset(LAT, LON, HDG);
        CHECK(oc_world(world) == world, "world %d refused on the runway", world);
        for (int k = 0; k < 14; ++k) {   // the crew to orbit and on, 840 s
            oc_step(3000);
            std::memcpy(marks[world][k], oc_out(), sizeof marks[world][k]);
        }
        hash[world] = oc_hash();
    }
    CHECK(get(OC_PHASE) == OC_PH_ORBIT, "not in orbit");
    CHECK(std::memcmp(marks[0], marks[1], sizeof marks[0]) == 0, "the climb is another in the open world");
    CHECK(hash[0] != hash[1], "the hash does not say which world");
    // a new flight is flown in the world there is
    oc_world(OC_WORLD_OPEN);
    oc_reset(LAT, LON, HDG);
    CHECK(ra(OC_RA_OPEN) == 1, "a reset closed the Ring");
    oc_world(OC_WORLD_ROOFED);
}

// The world does not change under a craft: near the Ring, docked or on its deck, oc_world is refused and nothing
// changes; nor is there a third world.
void theWallsStayUnderACraft() {
    oc_reset(LAT, LON, HDG);
    CHECK(oc_world(2) == OC_WORLD_ROOFED && oc_world(-1) == OC_WORLD_ROOFED, "a world there is not was taken");
    putInTheRing(200, 0);
    const unsigned h0 = oc_hash();
    CHECK(oc_world(OC_WORLD_OPEN) == OC_WORLD_ROOFED && oc_hash() == h0, "the roof went with the craft under it");
    const double t = oc::timeOf(oc::g);
    oc::g.r = oc::ringPos(t) + oc::ring.normal * (OC_WORLD_CLEAR_M - 1);
    CHECK(oc_world(OC_WORLD_OPEN) == OC_WORLD_ROOFED, "taken a metre inside %g m", OC_WORLD_CLEAR_M);
    oc::g.r = oc::ringPos(t) + oc::ring.normal * (OC_WORLD_CLEAR_M + 1);
    oc::g.dock.held = 1;
    CHECK(oc_world(OC_WORLD_OPEN) == OC_WORLD_ROOFED, "taken docked");
    oc::g.dock.held = 0;
    oc::g.deck.onDeck = 1;
    CHECK(oc_world(OC_WORLD_OPEN) == OC_WORLD_ROOFED, "taken on the deck");
    oc::g.deck.onDeck = 0;
    CHECK(oc_world(OC_WORLD_OPEN) == OC_WORLD_OPEN, "refused a metre outside %g m", OC_WORLD_CLEAR_M);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"the_floor", theFloor},
    {"the_shape", theShape},
    {"the_values", theValues},
    {"the_column", theColumn},
    {"held_by_the_spin", heldByTheSpin},
    {"at_rest_in_the_ring", atRestInTheRing},
    {"the_open_world_far_away", theOpenWorldFarAway},
    {"the_walls_stay_under_a_craft", theWallsStayUnderACraft},
};

}   // namespace

int main(int argc, char** argv) {
    int ran = 0;
    for (const Test& t : tests) {
        if (argc > 1 && std::strcmp(argv[1], t.name) != 0) continue;
        const int before = failures;
        std::printf("%s\n", t.name);
        t.fn();
        std::printf("  %s\n", failures == before ? "ok" : "FAILED");
        ++ran;
    }
    if (ran == 0) { std::printf("no test named %s\n", argc > 1 ? argv[1] : "?"); return 2; }
    return failures ? 1 : 0;
}
