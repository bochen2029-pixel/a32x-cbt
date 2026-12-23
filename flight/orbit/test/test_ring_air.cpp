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
// TEST: the_open_band_stands_where_it_is_drawn
// TEST: no_roof_and_no_bulkheads
// TEST: a_yoke_is_solid
// TEST: nothing_flies_through_the_floor
// TEST: the_floor_takes_the_gear_all_the_way_round
// TEST: the_deck_crew_flies_the_open_ring
// TEST: the_crew_takes_off_from_anywhere
// TEST: still_air_turns_with_the_ring
// TEST: the_lift_does_no_work_in_the_ring
// TEST: the_air_damps_against_its_own_turn
// TEST: roofed_the_deck_is_in_vacuum
// TEST: docking_is_the_same_in_either_world
// TEST: the_jets_pull_down_near_the_floor
// TEST: the_crew_lands_in_the_air
// TEST: the_hold_keeps_the_craft_at_speed
// TEST: the_wings_ride_the_skin
// TEST: a_banked_turn_is_balanced
// TEST: replays_in_the_ring_s_air
// TEST: hash_covers_the_ring_air
//
// By name only, ctest does not run it: the_crew_lands_in_the_air_as_roofed, the pool the README's numbers are from, 200
// draws in either world, three minutes.

#include "../core/orbit_core.h"
#include "../core/orbit_deck.h"
#include "../core/orbit_dock.h"
#include "../core/orbit_ring_air.h"
#include "../core/internal.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <initializer_list>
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

// ---- the open world's solid shape (RING_AIR_SPEC.md, D1) --------------------------------------------------------

double dk(int i) { return oc_deck_out()[i]; }
int hit() { return (int)oc_dock_out()[OC_DOCK_HIT]; }
const char* hitName(int h) {
    static const char* names[] = {"nothing", "the hull", "the roof", "a rim wall", "a spoke", "the hub", "the port", "the deck", "a bulkhead", "a radiator", "the mast", "a yoke"};
    return h >= 0 && h <= OC_DOCK_HIT_YOKE ? names[h] : "?";
}
const double DEG = oc::D2R;

// A flight begun over the Ring's floor in the world asked for, the craft light, as it is after the climb, and the pilot's.
bool overTheRing(int world) {
    oc_reset(LAT, LON, HDG);   // back on the runway first: the world does not change near the Ring, where the last flight ended
    if (oc_world(world) != world) { CHECK(false, "not in world %d", world); return false; }
    oc_auto(OC_AUTO_OFF);
    oc_sas(OC_SAS_HOLD);
    oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
    oc::g.prop = 4000;
    oc::g.onGround = 0;
    return true;
}

// The craft level h m over the floor at `deg` round the Ring (the spokes' convention) and y along the axis, its nose
// `heading` from spinward toward +axis; moving at along (spinward), up and across against the floor, and turning with
// it; the drive swivelled down and giving what holds the craft up there.
void placeOver(double deg, double y, double h, double along = 0, double up = 0, double across = 0, double heading = 0) {
    oc::State& s = oc::g;
    const double t = oc::timeOf(s), a = deg * DEG;
    const V3 ax = oc::ring.axis, x = oc::ringRef(t), z = oc::cross(x, ax);
    const V3 out = x * std::sin(a) + z * std::cos(a), spin = x * std::cos(a) - z * std::sin(a);
    const V3 d = out * (R - h) + ax * y, nose = spin * std::cos(heading) + ax * std::sin(heading);
    s.r = oc::ringPos(t) + d;
    s.v = oc::ringVel(t) + oc::cross(ax * W, d) + spin * along - out * up + ax * across;
    s.q = oc::fromAxes(nose, oc::cross(out, nose), out);
    s.w = oc::irot(s.q, ax * (W + along / (R - h)));
    s.nozzle = s.nozzleCmd = oc::NOZZLE_MAX;
    s.thr = (oc::M_DRY + s.prop) * W * W * (R - h) / oc::T_MAX;
    s.gear = 1;
    s.deck.armed = 0;
    oc::writeOut();
}

// The open band's structure and the spokes into it, written here from the header's numbers and no other code of the
// core's: how far p, in the Ring's frame, is from the nearest of them. The floor's slab counts only where the core's
// sweep has it: from outside the band, or past half way through it.
double farFromTheOpenBand(V3 p, int* what) {
    const double rho = std::hypot(p.x, p.z), y = std::fabs(p.y), half = OC_RING_WIDTH_M / 2;
    auto past = [](double v, double lo, double hi) { return std::fmax(std::fmax(lo - v, v - hi), 0.0); };   // how far v is outside [lo, hi]
    double best = std::hypot(past(rho, OC_RING_RIM_M, OC_RING_HULL_M), y - half);
    *what = OC_DOCK_HIT_RIM;
    auto take = [&](double d, int w) { if (d < best) { best = d; *what = w; } };
    if (y >= half || rho >= (OC_RING_FLOOR_M + OC_RING_HULL_M) / 2) take(std::hypot(past(rho, OC_RING_FLOOR_M, OC_RING_HULL_M), past(y, 0, half)), OC_DOCK_HIT_HULL);
    for (int k = 0; k < OC_RING_SPOKES; ++k) {
        const double a = 2 * oc::PI * k / OC_RING_SPOKES, along = p.x * std::sin(a) + p.z * std::cos(a), across = std::fabs(p.x * std::cos(a) - p.z * std::sin(a));
        take(std::hypot(std::hypot(past(along, OC_YOKE_R0_M, OC_YOKE_R1_M), past(across, 0, OC_YOKE_HALF_M)), past(y, 0, half)), OC_DOCK_HIT_YOKE);
        take(std::hypot(std::hypot(past(along, OC_HUB_RADIUS_M, OC_RING_ROOF_M), past(across, 0, OC_RING_SPOKE_M / 2)), past(y, 0, OC_RING_SPOKE_M / 2)), OC_DOCK_HIT_SPOKE);
    }
    return best;
}

// What the core has the craft strike in the open world is what stands there, no more and no less: a sphere touches at
// a point exactly when it is nearer to the structure than its radius, for the craft's smallest sphere and its largest,
// at two million points in and round the band; and the roof and the bulkheads are gone.
void theOpenBandStandsWhereItIsDrawn() {
    if (!overTheRing(OC_WORLD_OPEN)) return;
    unsigned long long seed = 7;
    auto u = [&](double lo, double hi) {   // splitmix64
        unsigned long long z = (seed += 0x9e3779b97f4a7c15ULL);
        z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL;
        z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL;
        return lo + (hi - lo) * ((z ^ (z >> 31)) >> 11) / 9007199254740992.0;
    };
    long n = 0, wrong = 0, near = 0, met[OC_DOCK_HIT_YOKE + 1] = {0};
    for (int i = 0; i < 2000000; ++i) {
        const double r = i % 2 ? 0.15 : 5.0;
        double a = u(0, 2 * oc::PI), rho = u(4500, 5070), y = u(-530, 530);
        if (i % 4 == 0) { a = std::floor(u(0, 6)) * oc::PI / 3 + u(-60, 60) / 4680; rho = u(4600, 4760); }              // round a yoke
        if (i % 4 == 1) y = std::copysign(500 + u(-3, 3), y);                                                          // round a wall
        const V3 p{rho * std::sin(a), y, rho * std::cos(a)};
        int what;
        const double d = farFromTheOpenBand(p, &what);
        if (std::fabs(d - r) < 1e-6) { ++near; continue; }   // on the edge, to rounding
        const int got = oc::dockTouches(oc::g, p, r);
        ++n;
        if ((got != 0) != (d < r) || got == OC_DOCK_HIT_ROOF || got == OC_DOCK_HIT_BULKHEAD) {
            if (++wrong < 5) std::printf("  %.2f m from the axis, %.2f along it, %.3f deg: the core says %s, and it is %.3f m from %s (r %.2f)\n", rho, y, a / DEG, hitName(got), d, hitName(what), r);
        }
        ++met[got];
    }
    std::printf("  %ld points: %ld wrong; touching a wall %ld, the hull %ld, a yoke %ld, a spoke %ld\n", n, wrong, met[OC_DOCK_HIT_RIM], met[OC_DOCK_HIT_HULL], met[OC_DOCK_HIT_YOKE], met[OC_DOCK_HIT_SPOKE]);
    CHECK(wrong == 0, "%ld points of %ld", wrong, n);
    CHECK(met[OC_DOCK_HIT_RIM] > 1000 && met[OC_DOCK_HIT_HULL] > 1000 && met[OC_DOCK_HIT_YOKE] > 1000 && met[OC_DOCK_HIT_SPOKE] > 1000, "the points did not find every part");
}

// Hands off but for the hold's way, until the craft touches something or `limit` s pass: 1 if it is wrecked.
int flyOn(double limit) {
    for (const double t0 = get(OC_T); get(OC_T) - t0 < limit && get(OC_CRASHED) == 0;) oc_step(1);
    return (int)get(OC_CRASHED);
}

// Where the roof was there is nothing, and where a bulkhead stood the band goes on. Half way between two spokes and
// away from the deck, let go 340 m over the floor and moving toward it, the roofed Ring stops the craft at its roof,
// the open one at its floor; and moving along the band from over the deck, the roofed one stops it at the sector's
// end, the open one not at all.
void noRoofAndNoBulkheads() {
    for (int world : {OC_WORLD_ROOFED, OC_WORLD_OPEN}) {
        if (!overTheRing(world)) return;
        placeOver(90, 0, 340, 0, -30);
        oc::g.thr = 0;
        const int down = flyOn(20);
        const double h = dk(OC_DECK_HEIGHT);
        std::printf("  %s, sinking from 340 m: %s at %.1f m over the floor\n", world ? "open" : "roofed", down ? hitName(hit()) : "nothing", h);
        CHECK(down == 1 && hit() == (world ? OC_DOCK_HIT_DECK : OC_DOCK_HIT_ROOF), "struck %s", hitName(hit()));
        CHECK(world ? h < 10 : h > 300 && h < 320, "%.1f m over the floor", h);
        if (!overTheRing(world)) return;
        placeOver(OC_DECK_ANGLE_DEG, 0, 150, 60);
        oc_sas(OC_SAS_DECK);
        oc_controls(-1, 0, 0, 0.5, 0, 0, 0, 1, 0);   // spinward at the stick's stop
        const int along = flyOn(20);
        std::printf("  %s, along the band at %.0f m/s from over the deck: %s, %.0f m on\n", world ? "open" : "roofed", dk(OC_DECK_ALONG), along ? hitName(hit()) : "nothing", dk(OC_DECK_SECTOR_S));
        if (world) CHECK(along == 0 && dk(OC_DECK_SECTOR_S) > OC_DECK_ARC_M / 2 + 500, "struck %s %.0f m on", hitName(hit()), dk(OC_DECK_SECTOR_S));
        else CHECK(along == 1 && hit() == OC_DOCK_HIT_BULKHEAD, "struck %s", hitName(hit()));
    }
}

// At each spoke's end a yoke crosses the open band 300 m over its floor, and is as solid as the rest: flown up under
// one the craft strikes it, and flown along the band at its height; under 280 m the way is clear, all the way past.
void aYokeIsSolid() {
    const struct { const char* what; double deg, y, h, along, up; int want; double lo, hi; } legs[] = {
        {"up under one, 200 m off the spoke", 60, 200, 270, 0, 8, OC_DOCK_HIT_YOKE, 290, 301},
        {"along the band at its height, 300 m off the spoke", 178.5, -300, 320, 60, 0, OC_DOCK_HIT_YOKE, 315, 325},
        {"down on top of one", 240, 350, 360, 0, -8, OC_DOCK_HIT_YOKE, 339, 356},
        {"along the band 280 m up", 298, -300, 280, 60, 0, OC_DOCK_HIT_NONE, 275, 285},
    };
    for (const auto& l : legs) {
        if (!overTheRing(OC_WORLD_OPEN)) return;
        placeOver(l.deg, l.y, l.h, l.along, l.up);
        oc_sas(l.up < 0 ? OC_SAS_HOLD : OC_SAS_DECK);   // the hold eases a sink onto a yoke to a stop over it: this one is let fall
        if (l.up < 0) oc::g.thr = 0;
        oc_controls(l.along != 0 ? -1 : 0, 0, 0, l.up > 0 ? 1 : l.up < 0 ? 0 : 0.5, 0, 0, 0, 1, 0);
        const int down = flyOn(l.want ? 20 : 8);
        std::printf("  %s: %s, %.1f m over the floor, %.0f m from the yoke's middle\n", l.what, down ? hitName(hit()) : "nothing", dk(OC_DECK_HEIGHT),
                    (R - dk(OC_DECK_HEIGHT)) * oc::wrap(dk(OC_DECK_SECTOR_S) / R + (OC_DECK_ANGLE_DEG - std::round(l.deg / 60) * 60) * DEG));
        CHECK(hit() == l.want && down == (l.want != 0), "struck %s", hitName(hit()));
        CHECK(dk(OC_DECK_HEIGHT) > l.lo && dk(OC_DECK_HEIGHT) < l.hi, "at %.1f m", dk(OC_DECK_HEIGHT));
    }
    // and in the hold a sink onto a yoke is eased to a stop over it, as onto the roof
    if (!overTheRing(OC_WORLD_OPEN)) return;
    placeOver(120, 200, 420);
    oc_sas(OC_SAS_DECK);
    oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 0);
    CHECK(flyOn(90) == 0 && dk(OC_DECK_HEIGHT) > R - OC_YOKE_R0_M + 10 && dk(OC_DECK_HEIGHT) < R - OC_YOKE_R0_M + 20, "let down over a yoke: %s, %.1f m up", hitName(hit()), dk(OC_DECK_HEIGHT));
}

// Nothing goes through the open floor, or a wall, however fast: driven at either at 50 m/s to 7 km/s, 140 m in a step,
// the craft is wrecked at its face.
void nothingFliesThroughTheFloor() {
    for (double v : {50.0, 400.0, 1500.0, 4000.0, 7000.0}) {
        for (int way = 0; way < 2; ++way) {   // down onto the floor; across at a wall
            if (!overTheRing(OC_WORLD_OPEN)) return;
            placeOver(200, way ? 440 : 0, way ? 120 : 370, 0, way ? 0 : -v, way ? v : 0);
            oc::g.thr = 0;
            const int down = flyOn(12);
            const double at = way ? std::fabs(dk(OC_DECK_C)) - OC_RING_WIDTH_M / 2 : -dk(OC_DECK_HEIGHT);   // past the floor's or the wall's face
            CHECK(down == 1 && hit() == (way ? OC_DOCK_HIT_RIM : v < 4000 ? OC_DOCK_HIT_DECK : hit()), "%s at %g m/s: struck %s", way ? "across" : "down", v, hitName(hit()));
            CHECK(at > -25 && at < 20, "%s at %g m/s: wrecked %.1f m past the face", way ? "across" : "down", v, at);
        }
    }
}

// The open floor is landable everywhere: let down by hand in the deck's hold at eleven places round it, in the town,
// under yokes and close by the walls, the craft comes down on its gear inside the touchdown's limits, and stays put.
void theFloorTakesTheGear() {
    const double at[][3] = {{30, 0, 0}, {75, 0, 0}, {90, 100, 1}, {120, 0, 0}, {120.6, -250, 2}, {150, 0, 3}, {200, 440, 0}, {270, -460, 0}, {300.3, 0, 0}, {359, 60, -1}, {45, 0, 0}};
    double worstSink = 0, worstMove = 0;
    int down = 0;
    for (const double* p : at) {
        if (!overTheRing(OC_WORLD_OPEN)) return;
        placeOver(p[0], p[1], 15, 0, 0, 0, p[2]);
        oc_sas(OC_SAS_DECK);
        oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
        for (int i = 0; i < 2000 && get(OC_CRASHED) == 0 && dk(OC_DECK_PHASE) != OC_DECK_PH_LANDED; ++i) oc_step(1);
        const bool pad = p[0] == 30 && p[1] == 0;
        CHECK(get(OC_CRASHED) == 0 && dk(OC_DECK_PHASE) == OC_DECK_PH_LANDED && dk(OC_DECK_ON_DECK) == 1, "at %.1f deg, %.0f m across: phase %.0f, struck %s", p[0], p[1], dk(OC_DECK_PHASE), hitName(hit()));
        CHECK(dk(OC_DECK_TD_VERDICT) == (pad ? OC_DECK_V_LANDED : OC_DECK_V_OFF_PAD), "at %.1f deg: verdict %.0f", p[0], dk(OC_DECK_TD_VERDICT));
        CHECK(dk(OC_DECK_TD_SINK) < OC_DECK_TOL_SINK && dk(OC_DECK_TD_DRIFT) < OC_DECK_TOL_DRIFT, "at %.1f deg: %.2f m/s down, %.2f across", p[0], dk(OC_DECK_TD_SINK), dk(OC_DECK_TD_DRIFT));
        const double s0 = dk(OC_DECK_SECTOR_S), c0 = dk(OC_DECK_C);
        oc_step(3000);   // a minute's sitting
        worstMove = std::fmax(worstMove, std::hypot(dk(OC_DECK_SECTOR_S) - s0, dk(OC_DECK_C) - c0));
        worstSink = std::fmax(worstSink, dk(OC_DECK_TD_SINK));
        down += dk(OC_DECK_ON_DECK) == 1;
    }
    std::printf("  %d places: down at %.3f m/s at most, and in a minute moved %.1e m at most\n", down, worstSink, worstMove);
    CHECK(down == 11 && worstMove < 1e-3, "%d down, moved %.3g m", down, worstMove);
}

// To the hold point, 300 m off the hub's port, by the crew's flight to orbit and its approach.
bool toTheHoldPoint(int world) {
    oc_reset(LAT, LON, HDG);
    if (oc_world(world) != world) { CHECK(false, "not in world %d", world); return false; }
    while (get(OC_PHASE) != OC_PH_ORBIT && get(OC_T) < 1500) oc_step(1);
    oc_step(250);
    oc_auto(OC_AUTO_APPROACH);
    double last = 1e30;
    for (const double t0 = get(OC_T); get(OC_T) - t0 < 3600 && get(OC_CRASHED) == 0;) {
        oc_step(50);
        if (get(OC_PORT_RANGE) < 5 && std::fabs(get(OC_PORT_RANGE) - last) < 0.2) return true;
        last = get(OC_PORT_RANGE);
    }
    CHECK(false, "no hold point: %.0f m off it", get(OC_PORT_RANGE));
    return false;
}

// Whether anything standing over the open floor (a yoke, a spoke, a wall) is within `room` of a sphere round the whole
// craft: 22 m, its furthest point from its centre of mass however it is turned.
bool brushes(double room) {
    const double t = oc::timeOf(oc::g);
    const V3 d = oc::g.r - oc::ringPos(t), x = oc::ringRef(t), y = oc::ring.axis, z = oc::cross(x, y);
    const int what = oc::dockTouches(oc::g, V3{oc::dot(d, x), oc::dot(d, y), oc::dot(d, z)}, 22 + room);
    return what == OC_DOCK_HIT_YOKE || what == OC_DOCK_HIT_SPOKE || what == OC_DOCK_HIT_RIM;
}

// The deck's crew flies the open Ring as it flies the roofed one: from the hold point down onto a pad inside every
// tolerance, and off it again to the hold point, clear of the yokes and the spokes by 30 m and more all the way.
void theDeckCrewFliesTheOpenRing() {
    if (!toTheHoldPoint(OC_WORLD_OPEN)) return;
    int brushed = 0;
    const double p0 = get(OC_PROP), t0 = get(OC_T);
    oc_auto(OC_AUTO_DECK);
    while (get(OC_T) - t0 < 900 && get(OC_CRASHED) == 0 && !(dk(OC_DECK_PHASE) == OC_DECK_PH_LANDED && get(OC_AUTO) == OC_AUTO_OFF)) { oc_step(1); brushed += brushes(30); }
    const double p1 = get(OC_PROP), t1 = get(OC_T);
    std::printf("  down in %.0f s for %.0f kg: %.3f m/s, %.2f m from the pad's centre, verdict %.0f\n", t1 - t0, p0 - p1, dk(OC_DECK_TD_SINK), dk(OC_DECK_TD_OFF), dk(OC_DECK_TD_VERDICT));
    CHECK(get(OC_CRASHED) == 0 && dk(OC_DECK_TD_VERDICT) == OC_DECK_V_LANDED, "struck %s; verdict %.0f", hitName(hit()), dk(OC_DECK_TD_VERDICT));
    CHECK(p0 - p1 < 850, "%.0f kg", p0 - p1);
    oc_auto(OC_AUTO_TAKEOFF);
    while (get(OC_T) - t1 < 900 && get(OC_CRASHED) == 0 && get(OC_AUTO) == OC_AUTO_TAKEOFF) { oc_step(1); brushed += brushes(30); }
    std::printf("  off again and at the hold point in %.0f s for %.0f kg, %.1f m from it\n", get(OC_T) - t1, p1 - get(OC_PROP), get(OC_PORT_RANGE));
    CHECK(get(OC_CRASHED) == 0 && get(OC_AUTO) == OC_AUTO_APPROACH && get(OC_PORT_RANGE) < 30, "struck %s; %.0f m from the hold point", hitName(hit()), get(OC_PORT_RANGE));
    CHECK(brushed == 0, "within 30 m of a yoke, a spoke or a wall for %d steps", brushed);
}

// And from anywhere on the open floor, not a pad only: under a yoke, beside a spoke on either side, by each wall, the
// crew lifts the craft off and has it at the hold point, never so near what stands over the floor that any part of the
// craft could touch it, however it were turned.
void takesOffFromAnywhere() {
    const double at[][2] = {{30, 300}, {75, 0}, {90, -200}, {117, 200}, {120, 0}, {120, 440}, {121.5, -430}, {122, -200}, {122, 200}, {124, 0}, {128, 200}, {150, 440}, {239, 0}, {300.5, 0}, {5, -440}};
    double most = 0, sum = 0;
    int n = 0;
    for (const auto& p : at) {
        if (!overTheRing(OC_WORLD_OPEN)) return;
        placeOver(p[0], p[1], 2.95, 0, 0, 0, 0.7);
        oc::g.thr = 0;
        oc_sas(OC_SAS_DECK);
        oc_step(100);
        if (dk(OC_DECK_ON_DECK) != 1) { CHECK(false, "not on the floor at %.1f deg", p[0]); continue; }
        const double p0 = get(OC_PROP), t0 = get(OC_T);
        int brushed = 0;
        oc_auto(OC_AUTO_TAKEOFF);
        while (get(OC_T) - t0 < 600 && get(OC_CRASHED) == 0 && get(OC_AUTO) == OC_AUTO_TAKEOFF) { oc_step(1); brushed += brushes(0); }
        CHECK(brushed == 0, "from %.1f deg, %.0f m across: near enough to touch a yoke, a spoke or a wall for %d steps", p[0], p[1], brushed);
        const double used = p0 - get(OC_PROP);
        std::printf("  %5.1f deg, %4.0f m across: %4.0f kg in %3.0f s\n", p[0], p[1], used, get(OC_T) - t0);
        CHECK(get(OC_CRASHED) == 0 && get(OC_AUTO) == OC_AUTO_APPROACH && get(OC_PORT_RANGE) < 60, "from %.1f deg, %.0f m across: struck %s, refused %.0f, %.0f m from the hold point",
              p[0], p[1], hitName(hit()), dk(OC_DECK_REFUSED), get(OC_PORT_RANGE));
        most = std::fmax(most, used);
        sum += used;
        ++n;
    }
    std::printf("  from %d places, most of them the hard ones: %.0f kg on the mean, %.0f at most\n", n, sum / n, most);
    CHECK(n == 15, "%d places flown from", n);
    // with too little for the climb it is refused, says why, and nothing changes; with what it asks for, it gets there:
    // from beside a spoke, and from under a yoke, where it asks for the way out from under it too
    for (const double deg : {121.9, 120.0}) {
        for (const double prop : {OC_DECK_SPOT_PROP_MIN - 1, OC_DECK_SPOT_PROP_MIN + 1, 1750.0}) {
            if (!overTheRing(OC_WORLD_OPEN)) return;
            placeOver(deg, -300, 2.95);
            oc::g.thr = 0;
            oc_sas(OC_SAS_DECK);
            oc_step(100);
            oc::g.prop = prop;
            oc_auto(OC_AUTO_TAKEOFF);
            const bool enough = prop > (deg == 120 ? 1700 : OC_DECK_SPOT_PROP_MIN);
            CHECK((get(OC_AUTO) == OC_AUTO_TAKEOFF) == enough && dk(OC_DECK_REFUSED) == (enough ? OC_DECK_NO_NONE : OC_DECK_NO_PROP), "%.1f deg with %.0f kg: refused %.0f", deg, prop, dk(OC_DECK_REFUSED));
            if (!enough) continue;
            for (const double t0 = get(OC_T); get(OC_T) - t0 < 600 && get(OC_CRASHED) == 0 && get(OC_AUTO) == OC_AUTO_TAKEOFF;) oc_step(1);
            std::printf("  %5.1f deg with %.0f kg: %.0f left at the hold point\n", deg, prop, get(OC_PROP));
            CHECK(get(OC_CRASHED) == 0 && get(OC_AUTO) == OC_AUTO_APPROACH && get(OC_PROP) > 0, "%.1f deg with %.0f kg: struck %s, %.0f kg left", deg, prop, hitName(hit()), get(OC_PROP));
        }
    }
}

// ---- what the air does (RING_AIR_SPEC.md, 3) ------------------------------------------------------------------------

unsigned long long seedOf = 1;
double draw(double lo, double hi) {   // splitmix64
    unsigned long long z = (seedOf += 0x9e3779b97f4a7c15ULL);
    z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL;
    z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL;
    return lo + (hi - lo) * ((z ^ (z >> 31)) >> 11) / 9007199254740992.0;
}

// The craft in the Ring's turning frame: where it is from the centre, its velocity there, its distance from the axis.
struct Turning { V3 d, u; double rho; };
Turning turning() {
    const oc::State& s = oc::g;
    const double t = oc::timeOf(s);
    const V3 d = s.r - oc::ringPos(t), ax = oc::ring.axis;
    return {d, s.v - oc::ringVel(t) - oc::cross(ax * W, d), oc::norm(d - ax * oc::dot(d, ax))};
}

// RA5: still air is still in the Ring's frame. A craft at rest there, anywhere in the layer and turned any way, has no
// airspeed and nothing pushes on it, though among the stars it goes at 211 to 222 m/s; one at rest among the stars
// has the whole of that for its airspeed.
void stillAirTurnsWithTheRing() {
    if (!overTheRing(OC_WORLD_OPEN)) return;
    double fastest = 0, felt = 0, stars = 0;
    seedOf = 5;
    for (int i = 0; i < 2000; ++i) {
        placeOver(draw(0, 360), draw(-499, 499), draw(0, 50));
        oc::g.thr = 0;
        oc::g.gear = 0;
        oc::g.q = oc::qunit(oc::Q{draw(-1, 1), draw(-1, 1), draw(-1, 1), draw(-1, 1)});
        oc::writeOut();
        CHECK(ra(OC_RA_INSIDE) == 1, "not in the layer");
        fastest = std::fmax(fastest, get(OC_TAS));
        felt = std::fmax(felt, get(OC_G));
        stars = std::fmax(stars, oc::norm(oc::g.v - oc::ringVel(oc::timeOf(oc::g))));
        CHECK(get(OC_QBAR) < 1e-9 && ra(OC_RA_AIRSPEED) < 1e-6, "%g Pa", get(OC_QBAR));
    }
    std::printf("  at rest in the layer at 2000 places: %.1e m/s through the air at most, %.1f among the stars; felt %g g\n", fastest, stars, felt);
    CHECK(fastest < 1e-6 && felt == 0, "%.3g m/s, %.3g g", fastest, felt);
    placeOver(90, 0, 20);
    oc::g.v = oc::ringVel(oc::timeOf(oc::g));
    oc::writeOut();
    CHECK(std::fabs(get(OC_TAS) - W * (R - 20)) < 1e-6 && std::fabs(get(OC_MACH) - W * (R - 20) / 340.294) < 1e-5, "at rest among the stars: %.6f m/s against %.6f", get(OC_TAS), W * (R - 20));
    CHECK(std::fabs(get(OC_QBAR) - 0.5 * 1.225 * sigma(20) * std::pow(W * (R - 20), 2)) < 1e-3, "%.3f Pa", get(OC_QBAR));
}

// The air being still in the turning frame, the lift, square to the craft's way through it, does no work there, and the
// drag all of it: over a glide through the layer the turning frame's energy, u^2 / 2 less w^2 rho^2 / 2, falls by the
// drag's work (and the tide's small one) and by nothing else, to a ten-thousandth of it. The lift is a quarter of a g and
// more: on air that stood still among the stars instead it would do hundreds of joules a kilogram of work a second.
void theLiftDoesNoWorkInTheRing() {
    if (!overTheRing(OC_WORLD_OPEN)) return;
    placeOver(90, -100, 25, -110, 0, 0, oc::PI);
    oc::g.thr = 0;
    oc::g.nozzle = 0;
    oc::g.gear = 0;
    oc_sas(OC_SAS_HOLD);
    oc_controls(0.8, 0, 0, 0, 0, 0, 0, 0, 0);   // the nose up, a third of a second
    oc_step(17);
    oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
    auto energy = [](const Turning& f) { return 0.5 * oc::dot(f.u, f.u) - 0.5 * W * W * f.rho * f.rho; };
    auto pull = [](V3 r) { const double m = oc::norm(r); return r * (-oc::MU / (m * m * m)); };
    double lifted = 0, tide = 0;
    auto power = [&](double* side) {   // of the drag and of the side force, per kilogram; and the lift's size
        const double q = get(OC_QBAR), a = get(OC_ALPHA_DEG) * DEG, b = get(OC_BETA_DEG) * DEG;
        double cl, cd;
        oc::liftDrag(a, get(OC_MACH), &cl, &cd);
        lifted = std::fmax(lifted, std::fabs(cl) * q * oc::S_REF / get(OC_MASS));
        *side = oc::CY_BETA * b * std::sin(b) * q * oc::S_REF * get(OC_TAS) / get(OC_MASS);
        const Turning f = turning();
        tide = oc::dot(pull(oc::g.r) - pull(oc::ringPos(oc::timeOf(oc::g))), f.u);
        return -cd * q * oc::S_REF * get(OC_TAS) / get(OC_MASS) + *side + tide;
    };
    double side, work = 0, drag = 0, before = power(&side);
    const double e0 = energy(turning()), t0 = get(OC_T);
    double most = 0;
    while (get(OC_T) - t0 < 12 && get(OC_CRASHED) == 0) {
        oc_step(1);
        const double now = power(&side);
        work += (before + now) / 2 * OC_DT;
        drag += (now - tide) * OC_DT;
        before = now;
        most = std::fmax(most, lifted * oc::norm(turning().u) * OC_DT);
    }
    const double got = energy(turning()) - e0;
    std::printf("  12 s through the layer from 110 m/s: the energy in the turning frame %+.4f J/kg, the drag's and the tide's work %+.4f (the drag's %.1f); the lift to %.2f g\n", got, work, drag, lifted / oc::G0);
    CHECK(get(OC_CRASHED) == 0 && ra(OC_RA_INSIDE) == 1, "struck %s, %.1f m up", hitName(hit()), ra(OC_RA_HEIGHT));
    CHECK(lifted > 0.25 * oc::G0 && drag < -300, "a glide that shows nothing: lift %.2f g, drag's work %.1f J/kg", lifted / oc::G0, drag);
    CHECK(std::fabs(got - work) < 1e-4 * std::fabs(drag), "the energy and the work part by %.3g J/kg of %.1f", got - work, drag);
}

// The air turns as it goes round, with the Ring, and a craft's turn is damped against that, not against the stars: one
// that hangs still among them, not turning, its nose into the air that sweeps past at 221 m/s, is turned by it, toward
// turning with it, by the pitch damping of the Ring's whole 0.0443 rad/s; and one that turns with the Ring is not.
void theAirDampsAgainstItsOwnTurn() {
    for (double turn : {0.0, W}) {
        if (!overTheRing(OC_WORLD_OPEN)) return;
        placeOver(90, 0, 20, 0, 0, 0, oc::PI);   // the nose antispinward, the way it goes through the air
        oc::State& s = oc::g;
        s.v = oc::ringVel(oc::timeOf(s));
        s.thr = 0;
        s.gear = 0;
        s.torque = s.rcs = V3{0, 0, 0};
        s.w = oc::irot(s.q, oc::ring.axis * turn);
        CHECK(std::fabs(oc::localOf(s).alpha) < 1e-9 && std::fabs(oc::localOf(s).beta) < 1e-9, "not nose on: %g, %g", oc::localOf(s).alpha, oc::localOf(s).beta);
        const double v = W * (R - 20), q = 0.5 * 1.225 * sigma(20) * v * v;
        oc::integrate(s);
        const double got = (oc::dot(oc::rot(s.q, s.w), oc::ring.axis) - turn) / OC_DT;
        const double want = -q * oc::S_REF * oc::CHORD * oc::CM_Q * (W - turn) * oc::CHORD / (2 * v) / oc::IYY;
        // turning, the nose leaves the wind by the turn's angle over the step, half a thousandth of a radian on the mean: its stability's share
        const double swung = q * oc::S_REF * oc::CHORD * std::fabs(oc::CM_ALPHA) * turn * OC_DT / 2 / oc::IYY;
        std::printf("  turning at %.4f rad/s: %+.5f rad/s2 toward the air's turn (%.5f by its damping)\n", turn, got, want);
        CHECK(std::fabs(got - want) < 0.02 * std::fabs(want) + 1.1 * swung, "%.5g rad/s2 against %.5g", got, want);   // it falls 1.2 % over the step, as the craft is turned
        CHECK(turn > 0 || got > 0.05, "%.4g rad/s2: hardly turned", got);
    }
}

// RA6, its first half: roofed, the deck is where it always was, in vacuum: nothing pushes on a craft moving over it as
// fast as you like, its jets pull nothing down, and its air data are the Earth's last trace, as in orbit.
void roofedTheDeckIsInVacuum() {
    if (!overTheRing(OC_WORLD_ROOFED)) return;
    for (double along : {0.0, 60.0, -150.0}) {
        placeOver(OC_DECK_ANGLE_DEG, 0, 20, along);
        const double thrust = oc::g.thr * oc::T_MAX;
        CHECK(std::fabs(get(OC_G) * oc::G0 * get(OC_MASS) / thrust - 1) < 1e-6, "at %.0f m/s along the deck it feels %.6f of its thrust", along, get(OC_G) * oc::G0 * get(OC_MASS) / thrust);
        CHECK(ra(OC_RA_SUCK) == 0 && get(OC_QBAR) < 1e-3 && get(OC_TAS) > 6500, "suck-down %g N, %g Pa, %g m/s", ra(OC_RA_SUCK), get(OC_QBAR), get(OC_TAS));
    }
}

// RA6, its second half, nearer: the crew docks at the hub, lets go, and leaves for home in the same flight in either
// world, bit for bit, since the open world changes nothing but the band.
void dockingIsTheSameInEitherWorld() {
    std::vector<double> marks[2];
    for (int world : {OC_WORLD_ROOFED, OC_WORLD_OPEN}) {
        if (!toTheHoldPoint(world)) return;
        auto mark = [&]() {
            for (const double* v : {oc_out(), oc_dock_out(), oc_deck_out(), oc_return_out()}) {
                const int n = v == oc_out() ? oc_out_len() : v == oc_dock_out() ? oc_dock_out_len() : v == oc_deck_out() ? oc_deck_out_len() : oc_return_out_len();
                marks[world].insert(marks[world].end(), v, v + n);
            }
        };
        oc_auto(OC_AUTO_DOCK);
        for (int i = 0; i < 40; ++i) { oc_step(500); mark(); }
        CHECK(oc_dock_out()[OC_DOCK_DOCKED] == 1, "not docked in world %d", world);
        oc_undock();
        oc_auto(OC_AUTO_RETURN);
        for (int i = 0; i < 40; ++i) { oc_step(500); mark(); }
    }
    CHECK(marks[0].size() == marks[1].size() && std::memcmp(marks[0].data(), marks[1].data(), marks[0].size() * sizeof(double)) == 0, "the flights part");
    std::printf("  docked, let go and leaving: %zu readouts the same to the bit\n", marks[0].size());
}

// RA16, the physics: near the floor and in air, a jet that blows down at it pulls its craft down, toward the floor: by the
// square of the jet's size over the nozzle's height, times the air's density, 4 % of the thrust with the legs on the
// floor and never over 5; beginning from nothing at 30 m, with no step anywhere; nothing with the swivel aft or the
// drive shut (and nothing in the roofed world's vacuum: roofed_the_deck_is_in_vacuum).
void theJetsPullDown() {
    if (!overTheRing(OC_WORLD_OPEN)) return;
    auto share = [&](double h) {   // of the thrust, the craft hovering with its centre of mass h m up
        placeOver(90, 0, h);
        CHECK(std::fabs(ra(OC_RA_NOZZLE_HEIGHT) - (h - 1)) < 1e-4, "the nozzle %.4f m up", ra(OC_RA_NOZZLE_HEIGHT));
        // what the craft feels is the thrust less the pull
        const double thrust = oc::g.thr * oc::T_MAX;
        CHECK(std::fabs(get(OC_G) * oc::G0 * get(OC_MASS) - (thrust - ra(OC_RA_SUCK))) < 1e-6 * thrust, "it feels %.1f N, not %.1f less %.1f", get(OC_G) * oc::G0 * get(OC_MASS), thrust, ra(OC_RA_SUCK));
        return ra(OC_RA_SUCK) / thrust;
    };
    double last = share(1.2), most = 0, step = 0;
    for (double h = 1.21; h < 40; h += 0.01) {
        const double s = share(h);
        CHECK(s <= last + 1e-12, "it grows with height at %.2f m", h);
        CHECK(h - 1 < 30 + 1e-6 || s == 0, "%.3g of the thrust with the nozzle %.2f m up", s, h - 1);
        if (h > 20) step = std::fmax(step, last - s);
        last = s;
        most = std::fmax(most, s);
    }
    CHECK(step < 1e-6, "a step of %.3g of the thrust, high up", step);
    const double legs = share(3), four = share(5), eight = share(9);
    std::printf("  of the thrust: %.2f %% with the legs on the floor, %.2f %% with the nozzle 4 m up, %.3f %% 8 m up; at most %.1f %%\n", 100 * legs, 100 * four, 100 * eight, 100 * most);
    CHECK(std::fabs(legs - 0.04) < 3e-4 && std::fabs(most - 0.05) < 1e-9, "%.4f with the legs on the floor, %.4f at most", legs, most);
    CHECK(std::fabs(four / eight - (1.0 / 4 - 1.0 / 225) / (1.0 / 16 - 1.0 / 225) * sigma(4) / sigma(8)) < 1e-6, "twice as high it is %.4f of it", eight / four);
    // the swivel aft, level: the jet blows along the floor, but for the floor's curve over the 18 m to the tail
    placeOver(90, 0, 5);
    oc::g.nozzle = 0;
    oc::writeOut();
    CHECK(ra(OC_RA_SUCK) < 1e-4 * oc::g.thr * oc::T_MAX, "%.1f N with the swivel aft", ra(OC_RA_SUCK));
    oc::g.thr = 0;
    oc::writeOut();
    CHECK(ra(OC_RA_SUCK) == 0, "%.1f N with the drive shut", ra(OC_RA_SUCK));
    // made half as much again by a test, it is that in the force and in the readout alike
    oc_ring_air_disturb(0.5);
    CHECK(std::fabs(share(5) / four - 1.5) < 1e-9, "made half as much again it is %.4f times", share(5) / four);
}

// RA16, the crew: from the hold point, with the deck's own disturbances (test_deck.cpp's drawOf: the drive 2 % out, the
// mass 2 %, the swivel lagging up to 0.3 s, the navigation 0.3 m and 0.05 m/s out an axis, the start 50 m and 0.5 m/s off)
// and the suck-down up to a quarter off what the crew reckons it is, either way, the deck's crew comes down through the
// skin and the plateau onto a pad inside every tolerance.
struct Pool { int n = 0, good = 0, crashed = 0; };
Pool airPool(int world, unsigned from, unsigned to) {
    if (!toTheHoldPoint(world)) return {};
    const oc::State hold = oc::g;
    int good = 0, crashed = 0, n = 0;
    double sink = 0, sinks = 0, drift = 0, off = 0, prop = 0, propMost = 0, q = 0;
    for (unsigned k = from; k <= to; ++k, ++n) {
        oc::g = hold;
        oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 0);
        seedOf = 0x9e3779b97f4a7c15ULL * (k + 1ULL);
        auto normal = [&]() { const double u1 = 1 - draw(0, 1), u2 = draw(0, 1); return std::fmax(-3.0, std::fmin(3.0, std::sqrt(-2 * std::log(u1)) * std::cos(2 * oc::PI * u2))); };
        const double thrust = 0.02 * normal(), mass = 0.02 * normal(), lag = draw(0, 0.3), suck = draw(-0.25, 0.25);
        for (double* v : {&oc::g.r.x, &oc::g.r.y, &oc::g.r.z}) *v += draw(-50, 50);
        for (double* v : {&oc::g.v.x, &oc::g.v.y, &oc::g.v.z}) *v += draw(-0.5, 0.5);
        oc_deck_disturb(thrust, mass, lag, 0.3, 0.05, k);
        oc_ring_air_disturb(suck);
        oc::writeOut();
        const double p0 = get(OC_PROP), t0 = get(OC_T);
        oc_auto(OC_AUTO_DECK);
        while (get(OC_T) - t0 < 600 && get(OC_CRASHED) == 0 && !(dk(OC_DECK_PHASE) == OC_DECK_PH_LANDED && get(OC_AUTO) == OC_AUTO_OFF)) {
            oc_step(1);
            if (ra(OC_RA_INSIDE) == 1) q = std::fmax(q, get(OC_QBAR));
        }
        const bool ok = get(OC_CRASHED) == 0 && dk(OC_DECK_TD_VERDICT) == OC_DECK_V_LANDED && dk(OC_DECK_PHASE) == OC_DECK_PH_LANDED;
        if (!ok) std::printf("    draw %u: thrust %+.3f, mass %+.3f, lag %.2f s, suck-down %+.2f: %s, verdict %.0f, sink %.3f, drift %.3f, %.2f m off\n", k, thrust, mass, lag, suck, get(OC_CRASHED) ? "CRASHED" : "not landed",
                             dk(OC_DECK_TD_VERDICT), dk(OC_DECK_TD_SINK), dk(OC_DECK_TD_DRIFT), dk(OC_DECK_TD_OFF));
        good += ok;
        crashed += get(OC_CRASHED) > 0;
        sink = std::fmax(sink, dk(OC_DECK_TD_SINK));
        sinks += dk(OC_DECK_TD_SINK);
        drift = std::fmax(drift, dk(OC_DECK_TD_DRIFT));
        off = std::fmax(off, dk(OC_DECK_TD_OFF));
        prop += p0 - get(OC_PROP);
        propMost = std::fmax(propMost, p0 - get(OC_PROP));
    }
    std::printf("  %s, draws %u to %u: %d of %d inside every tolerance, %d crashed; sink %.3f m/s on the mean, to %.3f, drift to %.3f, %.2f m off; %.0f kg on the mean, %.0f at most; %.0f Pa at most in the layer\n",
                world ? "open" : "roofed", from, to, good, n, crashed, sinks / n, sink, drift, off, prop / n, propMost, q);
    return {n, good, crashed};
}
void theCrewLandsInTheAir() {
    const Pool p = airPool(OC_WORLD_OPEN, 1, 40);
    CHECK(p.n == 40 && p.good == p.n && p.crashed == 0, "%d of %d, %d crashed", p.good, p.n, p.crashed);
}
// The air costs the crew nothing it can measure: over 200 draws, half of them (40001 to 40100) drawn after its law was
// settled and flown once, it lands in the open Ring as it does in the roofed one, to a draw or two, and crashes no more.
// (Its own misses are its law's in either world: INVARIANTS.md, G22.)
void theCrewLandsInTheAirAsRoofed() {
    Pool sum[2];
    for (int world : {OC_WORLD_ROOFED, OC_WORLD_OPEN})
        for (unsigned from : {1u, 40001u}) {
            const Pool p = airPool(world, from, from + 99);
            sum[world].n += p.n;
            sum[world].good += p.good;
            sum[world].crashed += p.crashed;
        }
    CHECK(sum[1].n == 200 && sum[1].good >= sum[0].good - 2 && sum[1].crashed <= sum[0].crashed, "open %d of %d, %d crashed; roofed %d of %d, %d crashed", sum[1].good, sum[1].n, sum[1].crashed, sum[0].good, sum[0].n,
          sum[0].crashed);
}

// The deck's hold flies the craft in the layer at any speed, and the air law does not take it from the hold when the
// dynamic pressure rises: the stick held at its stop, along the floor to 80 m/s either way, the craft keeps its 20 m to
// 5 cm, jet-borne, with 4 kPa on it. Let go, it brakes nose high, and the wings then lift it by as much as half its
// weight and more, which the hold takes off what it asks of the drive: it rises by no more than 3 m, stops, and is at its
// height again. And it is the hold's until the pilot asks for another.
void theHoldKeepsTheCraftAtSpeed() {
    for (double heading : {0.0, oc::PI}) {
        if (!overTheRing(OC_WORLD_OPEN)) return;
        placeOver(140, 0, 20, 0, 0, 0, heading);
        oc_sas(OC_SAS_DECK);
        oc_controls(-1, 0, 0, 0.5, 0, 0, 0, 1, 0);
        double worst = 0;
        int taken = 0;
        const double t0 = get(OC_T);
        while (std::fabs(dk(OC_DECK_ALONG)) < 80 && get(OC_CRASHED) == 0 && get(OC_T) - t0 < 100) {
            oc_step(1);
            worst = std::fmax(worst, std::fabs(dk(OC_DECK_HEIGHT) - 20));
            taken += get(OC_AIR_LAW) != 0;
        }
        std::printf("  nose %s: %.0f m/s after %.0f s, %.0f Pa: the height kept to %.3f m; the air law had it for %d steps\n", heading == 0 ? "spinward" : "antispinward", dk(OC_DECK_ALONG), get(OC_T) - t0, get(OC_QBAR), worst, taken);
        CHECK(get(OC_CRASHED) == 0 && std::fabs(dk(OC_DECK_ALONG)) >= 80 && get(OC_QBAR) > 3500, "%.1f m/s, %.0f Pa", dk(OC_DECK_ALONG), get(OC_QBAR));
        CHECK(taken == 0 && worst < 0.05, "taken for %d steps, %.3f m", taken, worst);
        const oc::State fast = oc::g;
        oc_sas(OC_SAS_HOLD);
        oc_step(1);
        CHECK(get(OC_AIR_LAW) == 1, "asked for, the air law does not take it");
        oc::g = fast;
        oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0);
        double rose = 0, high = 0;
        const double t1 = get(OC_T);
        while (std::fabs(dk(OC_DECK_ALONG)) > 0.1 && get(OC_CRASHED) == 0 && get(OC_T) - t1 < 80) {
            oc_step(1);
            rose = std::fmax(rose, std::fabs(dk(OC_DECK_HEIGHT) - 20));
            if (get(OC_TAS) > 20) high = std::fmax(high, std::fabs(get(OC_ALPHA_DEG)));
            taken += get(OC_AIR_LAW) != 0;
        }
        oc_step(500);
        std::printf("    let go, it stops in %.0f s, the attack to %.0f deg, off its height by %.2f m at most, and at the end by %.3f\n", get(OC_T) - t1 - 10, high, rose, std::fabs(dk(OC_DECK_HEIGHT) - 20));
        CHECK(get(OC_CRASHED) == 0 && taken == 0 && rose < 3 && std::fabs(dk(OC_DECK_HEIGHT) - 20) < 0.2 && std::fabs(dk(OC_DECK_ALONG)) < 0.1, "struck %s; %.2f m off, at the end %.3f, still going %.2f m/s", hitName(hit()), rose,
              dk(OC_DECK_HEIGHT) - 20, dk(OC_DECK_ALONG));
    }
}

// On its wings: at 100 m/s against the spin the craft weighs a third of a g, the wings carry that in the plateau, and the
// air law holds its pitch over the floor, not over the Earth or among the stars, while the floor's level turns under it by
// a third of a turn. At a fixed pitch and a little thrust it climbs to the skin and stays on it: higher the air is too
// thin to carry it, lower it is carried up.
void theWingsRideTheSkin() {
    if (!overTheRing(OC_WORLD_OPEN)) return;
    placeOver(200, 0, 25, -100, 0, 0, oc::PI);
    oc::State& s = oc::g;
    s.gear = 0;
    s.nozzle = 0;
    s.thr = 0.02;
    V3 turn;
    const oc::Local L0 = oc::ringFloor(s, oc::localOf(s), &turn);
    CHECK(std::fabs(L0.pitch) < 1e-9 && std::fabs(oc::wrap(L0.roll)) < 1e-9, "level over the floor it reads %.3g, %.3g", L0.pitch, L0.roll);
    CHECK(std::fabs(L0.pull - std::pow(W * (R - 25) - 100, 2) / (R - 25)) < 1e-6 && std::fabs(oc::norm(turn) - (W - 100 / (R - 25))) < 1e-9, "the pull %.5f m/s2, the floor's level turns at %.5f rad/s", L0.pull, oc::norm(turn));
    oc_controls(0.4, 0, 0, 0.02, 0, 0, 0, 0, 0);
    oc_step(42);   // four degrees of nose up
    oc_controls(0, 0, 0, 0.02, 0, 0, 0, 0, 0);   // and the drive at about its drag
    oc_step(500);
    double lo = 1e9, hi = 0, held = 0, turned = 0, felt = 0, weight = 0;
    int law = 0, n = 0;
    const double pitch0 = s.thetaT;
    for (int i = 0; i < 2500 && get(OC_CRASHED) == 0; ++i, ++n) {
        oc_step(1);
        const oc::Local L = oc::ringFloor(s, oc::localOf(s), &turn);
        lo = std::fmin(lo, dk(OC_DECK_HEIGHT));
        hi = std::fmax(hi, dk(OC_DECK_HEIGHT));
        held = std::fmax(held, std::fabs(L.pitch - pitch0));
        turned += oc::norm(turn) * OC_DT;
        felt += get(OC_G) * oc::G0;
        weight += L.pull;
        law += get(OC_AIR_LAW) == 1;
    }
    std::printf("  50 s on the wings, from %.0f m/s to %.0f: %.1f to %.1f m up, the pitch over the floor held to %.2f deg while its level turned %.0f; it feels %.3f g on the mean against a pull of %.3f\n", 100.0, -dk(OC_DECK_ALONG), lo, hi,
                held / DEG, turned / DEG, felt / n / oc::G0, weight / n / oc::G0);
    CHECK(get(OC_CRASHED) == 0 && law == n, "struck %s; the air law had it for %d of %d steps", hitName(hit()), law, n);
    CHECK(lo > OC_AIR_PLATEAU_M && hi < OC_AIR_TOP_M, "%.1f to %.1f m", lo, hi);
    CHECK(held < 0.1 * DEG && turned > 40 * DEG, "the pitch strayed %.3f deg while the level turned %.0f", held / DEG, turned / DEG);
    CHECK(std::fabs(felt / weight - 1) < 0.1, "it feels %.3f of its weight", felt / weight);
}

// A bank turns the craft by the Ring's pull on it there, not by the Earth's: at 100 m/s against the spin, a third of a
// g; banked, on its wings, its path bends at that pull times the bank's tangent, and the air law, which turns the nose
// at that over the speed, keeps it in balance, the air dead ahead to a fifth of a degree.
void aBankedTurnIsBalanced() {
    for (double bank : {15.0, 30.0}) {
        if (!overTheRing(OC_WORLD_OPEN)) return;
        placeOver(200, 0, 22, -100, 0, 0, oc::PI);
        oc::State& s = oc::g;
        s.gear = 0;
        s.nozzle = 0;
        s.thr = 0.03;
        oc_controls(0, 0, 0, 0.03, 0, 0, 0, 0, 0);
        oc_step(1);
        s.thetaT = 4 * DEG;
        s.phiT = bank * DEG;
        oc_step(200);   // rolled in and settled
        V3 turn;
        const double across0 = dk(OC_DECK_ACROSS), nose0 = dk(OC_DECK_HEADING_DEG), pull = oc::ringFloor(s, oc::localOf(s), &turn).pull, v = get(OC_TAS);
        double slip = 0;
        for (int i = 0; i < 100; ++i) { oc_step(1); slip = std::fmax(slip, std::fabs(get(OC_BETA_DEG))); }
        const double bent = std::fabs(dk(OC_DECK_ACROSS) - across0) / (100 * OC_DT), turned = std::fabs(dk(OC_DECK_HEADING_DEG) - nose0) * DEG / (100 * OC_DT), want = pull * std::tan(bank * DEG);
        std::printf("  banked %.0f deg at %.0f m/s, held down at %.2f m/s2: the path bends at %.3f m/s2 (%.3f), the nose turns at %.5f rad/s (%.5f); sideslip to %.2f deg\n", bank, v, pull, bent, want, turned, want / v, slip);
        CHECK(get(OC_CRASHED) == 0 && ra(OC_RA_INSIDE) == 1 && get(OC_AIR_LAW) == 1, "struck %s, %.1f m up", hitName(hit()), dk(OC_DECK_HEIGHT));
        CHECK(slip < 0.2 && std::fabs(turned / (want / v) - 1) < 0.1 && std::fabs(bent / want - 1) < 0.15, "%.3f deg; %.5f rad/s against %.5f; %.3f m/s2 against %.3f", slip, turned, want / v, bent, want);
    }
}

// A flight through the Ring's air replays: the deck landing, the suck-down off what the crew reckons, in one call between
// marks and in pieces of seven steps, and taken up again from where it was parked in the skin: hash for hash.
void replaysInTheRingsAir() {
    std::vector<unsigned> one, pieces, resumed;
    if (!toTheHoldPoint(OC_WORLD_OPEN)) return;
    const oc::State hold = oc::g;
    const oc::Controls hands = oc::hands;
    oc::State parked;
    int parkedAt = -1;
    auto fly = [&](std::vector<unsigned>& marks, int from, bool cut) {
        for (int k = from; k < 260; ++k) {
            if (cut) { for (int i = 0; i < 7; ++i) oc_step(7); oc_step(1); }
            else oc_step(50);
            marks.push_back(oc_hash());
            if (!cut && from == 0 && parkedAt < 0 && ra(OC_RA_SIGMA) > 0.05 && ra(OC_RA_SIGMA) < 0.99) { parked = oc::g; parkedAt = k + 1; }
        }
    };
    for (int run = 0; run < 2; ++run) {
        oc::g = hold;
        oc::hands = hands;
        oc_deck_disturb(0.01, -0.01, 0.1, 0.3, 0.05, 3);
        oc_ring_air_disturb(0.2);
        oc_auto(OC_AUTO_DECK);
        fly(run ? pieces : one, 0, run == 1);
    }
    CHECK(parkedAt > 0, "never in the skin at a mark");
    if (parkedAt < 0) return;
    oc::g = parked;
    oc::hands = hands;
    fly(resumed, parkedAt, false);
    CHECK(one == pieces, "in pieces it is another flight");
    CHECK(std::equal(resumed.begin(), resumed.end(), one.begin() + parkedAt), "taken up in the skin it is another flight");
    CHECK(dk(OC_DECK_ON_DECK) == 1 && get(OC_CRASHED) == 0, "and it did not land");
    std::printf("  %zu marks to the deck and a minute on it, parked in the skin at %d: the same\n", one.size(), parkedAt);
}

// The hash covers the part's state in the open world, every field of it (ring_air_state.h), each changed alone by its
// least step; and in the roofed world folds none of it in, which is why the roofed world's hashes are what they were.
void hashCoversTheRingAir() {
    static_assert(sizeof(oc::RingAirState) == 16, "ring_air_state.h has changed: list its fields here");
    if (!overTheRing(OC_WORLD_OPEN)) return;
    oc::RingAirState& k = oc::g.ringAir;
    const unsigned open = oc_hash();
    k.suckOff = std::nextafter(k.suckOff, 1.0);
    CHECK(oc_hash() != open, "the suck-down's error is not in the hash");
    k.suckOff = 0;
    CHECK(oc_hash() == open, "not put back");
    k.open = OC_WORLD_ROOFED;
    const unsigned roofed = oc_hash();
    CHECK(roofed != open, "the world is not in the hash");
    k.suckOff = 0.5;
    CHECK(oc_hash() == roofed, "the roofed world's hash has the open one's state in it");
    // what is no error is refused, and a new flight starts without one
    k = oc::RingAirState{OC_WORLD_OPEN, 0.25};
    oc_ring_air_disturb(-1.5);
    oc_ring_air_disturb(std::nan(""));
    CHECK(k.suckOff == 0.25, "%g was taken", k.suckOff);
    oc_reset(LAT, LON, HDG);
    CHECK(k.suckOff == 0 && k.open == OC_WORLD_OPEN, "after a reset: %g, world %d", k.suckOff, k.open);
}

struct Test { const char* name; void (*fn)(); bool byName = false; };
const Test tests[] = {
    {"the_floor", theFloor},
    {"the_shape", theShape},
    {"the_values", theValues},
    {"the_column", theColumn},
    {"held_by_the_spin", heldByTheSpin},
    {"at_rest_in_the_ring", atRestInTheRing},
    {"the_open_world_far_away", theOpenWorldFarAway},
    {"the_walls_stay_under_a_craft", theWallsStayUnderACraft},
    {"the_open_band_stands_where_it_is_drawn", theOpenBandStandsWhereItIsDrawn},
    {"no_roof_and_no_bulkheads", noRoofAndNoBulkheads},
    {"a_yoke_is_solid", aYokeIsSolid},
    {"nothing_flies_through_the_floor", nothingFliesThroughTheFloor},
    {"the_floor_takes_the_gear_all_the_way_round", theFloorTakesTheGear},
    {"the_deck_crew_flies_the_open_ring", theDeckCrewFliesTheOpenRing},
    {"the_crew_takes_off_from_anywhere", takesOffFromAnywhere},
    {"still_air_turns_with_the_ring", stillAirTurnsWithTheRing},
    {"the_lift_does_no_work_in_the_ring", theLiftDoesNoWorkInTheRing},
    {"the_air_damps_against_its_own_turn", theAirDampsAgainstItsOwnTurn},
    {"roofed_the_deck_is_in_vacuum", roofedTheDeckIsInVacuum},
    {"docking_is_the_same_in_either_world", dockingIsTheSameInEitherWorld},
    {"the_jets_pull_down_near_the_floor", theJetsPullDown},
    {"the_crew_lands_in_the_air", theCrewLandsInTheAir},
    {"the_hold_keeps_the_craft_at_speed", theHoldKeepsTheCraftAtSpeed},
    {"the_wings_ride_the_skin", theWingsRideTheSkin},
    {"a_banked_turn_is_balanced", aBankedTurnIsBalanced},
    {"replays_in_the_ring_s_air", replaysInTheRingsAir},
    {"hash_covers_the_ring_air", hashCoversTheRingAir},
    {"the_crew_lands_in_the_air_as_roofed", theCrewLandsInTheAirAsRoofed, true},
};

}   // namespace

int main(int argc, char** argv) {
    int ran = 0;
    for (const Test& t : tests) {
        if (argc > 1 ? std::strcmp(argv[1], t.name) != 0 : t.byName) continue;
        const int before = failures;
        std::printf("%s\n", t.name);
        t.fn();
        std::printf("  %s\n", failures == before ? "ok" : "FAILED");
        ++ran;
    }
    if (ran == 0) { std::printf("no test named %s\n", argc > 1 ? argv[1] : "?"); return 2; }
    return failures ? 1 : 0;
}
