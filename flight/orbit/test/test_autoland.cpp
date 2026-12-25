// The autoland's tests (orbit_autoland.h; handoff/RING_AIR_SPEC.md, sections 4 and 6, whose RA numbers are given). Each
// states a piece of physics or a promise. Where a test can, it measures the flight by its own readouts and the state
// itself, not by the autoland's. Run one by name or all; ctest runs each line below that reads "// TEST: <name>". MIT.
//
// TEST: refused_changes_nothing
// TEST: keeps_the_reserve
// TEST: the_schedule_holds_the_lean
// TEST: the_ramped_plan_is_the_motion
// TEST: lands_on_each_pad
// TEST: tracks_the_path
// TEST: clears_the_ring
// TEST: the_air_comes_at_fifty_metres
// TEST: comfort
// TEST: replays_bit_for_bit
// TEST: waves_off_and_lands
// TEST: from_anywhere
// TEST: from_all_over_the_wheel
// TEST: looked_at_before_it_is_flown
// TEST: joined_part_way
// TEST: called_in_the_middle_of_something
// TEST: thrown_about_it_is_steadied
// TEST: looked_at_to_the_hold_point
// TEST: lands_in_a_wind
// TEST: a_roof_put_back_ends_it
// TEST: a_pad_by_choice
// TEST: what_it_says_comes_true
// TEST: flown_by_hand_on_the_cues
// TEST: the_director_flies_the_capture_on
// TEST: departs_from_each_pad
// TEST: departs_however_it_stands
// TEST: refused_to_leave_changes_nothing
// TEST: the_way_out_replays
// TEST: departs_with_everything_wrong
// TEST: onto_a_carrier
// TEST: onto_a_carrier_with_everything_wrong
// TEST: hash_covers_the_autoland
// TEST: monte_carlo_development
// TEST: monte_carlo_held_out

#include "../core/autoland_internal.h"
#include "../core/deck_internal.h"
#include "../core/orbit_autoland.h"
#include "../core/orbit_core.h"
#include "../core/orbit_deck.h"
#include "../core/orbit_dock.h"
#include "../core/orbit_fd.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_ring_air.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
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
using oc::g;

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C, docs/provenance.md 1f
const double PI = 3.14159265358979323846, D2R = PI / 180, R2D = 180 / PI, G0 = 9.80665;
const double R = OC_RING_FLOOR_M, W = OC_RING_SPIN;

double get(int i) { return oc_out()[i]; }
double al(int i) { return oc_autoland_out()[i]; }
int phase() { return (int)oc_autoland_out()[OC_AL_PHASE]; }
double dk(int i) { return oc_deck_out()[i]; }
double now() { return oc::timeOf(g); }

const char* phaseName(int p) {
    static const char* n[] = {"none", "transfer", "depart", "capture", "final", "convert", "hover", "descend", "landed", "wave-off", "lift", "climb", "away"};
    return p >= 0 && p <= OC_AL_PH_AWAY ? n[p] : "?";
}

double padAngle(int k) { return OC_DECK_ANGLE_DEG * D2R + (k - (OC_DECK_PADS - 1) / 2.0) * OC_DECK_PAD_SPACING_M / R; }
double wrap(double a) { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }

// ---- where the craft is, from the state and the Ring's own motion -----------------------------------------

// The craft over the floor: its height, the floor's arc from the deck's middle (+ spinward), across; how those change; and
// the Ring's axes there, out from the axis and spinward, as seen among the stars.
struct Where { double h, arc, c, sink, along, across, turn; V3 out, spin; };
Where where() {
    const oc::RingFrame f = oc::ringFrameAt(now());
    const V3 d = g.r - f.c, dv = g.v - f.vc;
    const double x = oc::dot(d, f.x), y = oc::dot(d, f.y), z = oc::dot(d, f.z), rho = std::hypot(x, z);
    Where w;
    w.out = f.x * (x / rho) + f.z * (z / rho);
    w.spin = f.x * (z / rho) - f.z * (x / rho);
    w.h = R - rho;
    w.arc = R * wrap(std::atan2(x, z) - OC_DECK_ANGLE_DEG * D2R);
    w.c = y;
    w.sink = oc::dot(dv, w.out);
    w.along = oc::dot(dv, w.spin) - W * rho;
    w.across = oc::dot(dv, f.y);
    w.turn = oc::dot(dv, w.spin) / rho;   // rad/s about the axis, among the stars
    return w;
}
double toGo(const Where& w, int pad) { return w.arc - (pad - (OC_DECK_PADS - 1) / 2.0) * OC_DECK_PAD_SPACING_M; }

// ---- getting there ------------------------------------------------------------------------------------------

bool toOrbit(double prop) {   // by the crew, in the open world
    oc_reset(LAT, LON, HDG);
    if (oc_world(OC_WORLD_OPEN) != OC_WORLD_OPEN) { CHECK(false, "no open world"); return false; }
    while (get(OC_PHASE) != OC_PH_ORBIT) {
        oc_step(10);
        if (get(OC_CRASHED) > 0 || get(OC_T) > 1500) { CHECK(false, "no orbit"); return false; }
    }
    oc_step(250);
    if (prop > 0) g.prop = prop;
    return true;
}
bool toHold(double prop) {   // and to the hold point off the hub's port, at rest there
    if (!toOrbit(0)) return false;
    oc_auto(OC_AUTO_APPROACH);
    for (const double t0 = get(OC_T); get(OC_T) - t0 < 3600 && get(OC_PORT_RANGE) > 5;) oc_step(50);
    oc_step(500);
    if (prop > 0) g.prop = prop;
    CHECK(get(OC_PORT_RANGE) < 5 && get(OC_CRASHED) == 0, "no hold point: %.0f m off it", get(OC_PORT_RANGE));
    return get(OC_PORT_RANGE) < 5 && get(OC_CRASHED) == 0;
}
const double PROP = 4000;   // kg: about what the tour comes to the Ring with

// ---- what a passenger feels --------------------------------------------------------------------------------------

// Step by step from the state alone: the push on the craft (its velocity's change less gravity's), in its own axes; how
// fast that changes, over means of a fifth of a second, which is about what a person feels; how the cabin turns, among the
// stars; how far the push is from straight up through the seats; and the wings' lean to the floor.
struct Cabin {
    V3 rLast{}, vLast{};
    std::vector<V3> felt;
    double push = 0, jerk = 0, turn = 0, off = 0, bank = 0;   // m/s2, m/s3, deg/s, deg, deg
    bool begun = false;
    static V3 fall(V3 p) { const double m = oc::norm(p); return p * (-oc::MU / (m * m * m)); }
    void see() {
        const Where w = where();
        if (begun) {
            const V3 a = oc::irot(g.q, (g.v - vLast) * (1 / OC_DT) - (fall(g.r) + fall(rLast)) * 0.5);
            felt.push_back(a);
            push = oc::norm(a);
            off = push > 0.5 ? std::acos(oc::clampd(-a.z / push, -1, 1)) * R2D : 0;
            const size_t n = felt.size(), m = 10;
            jerk = 0;
            if (n >= 2 * m) {
                V3 late{0, 0, 0}, early{0, 0, 0};
                for (size_t i = 0; i < m; ++i) { late = late + felt[n - 1 - i]; early = early + felt[n - 1 - m - i]; }
                jerk = oc::norm(late - early) / m / (m * OC_DT);
            }
        }
        turn = oc::norm(g.w) * R2D;
        bank = std::asin(oc::clampd(oc::dot(oc::rot(g.q, {0, 1, 0}), w.out), -1, 1)) * R2D;
        rLast = g.r;
        vLast = g.v;
        begun = true;
    }
};

// One autoland flown to its end, from however it stands, and what it came to.
struct Flight {
    bool landed = false;
    double took = 0, prop = 0, sink = 0, drift = 0, off = 0, tilt = 0;
    int verdict = 0, pad = -1, waved = 0;
    double at[10];                       // s from the start to each phase
    double jerk[10], turn[10], push = 0, seat = 0, bank = 0;   // the most in each phase; the most push, g; off the seats, with a fifth of a g or more
    double up = 0, side = 0, fast = 0;   // m, m/s: off the path at most, from the fix to the decision point
    double fixUp = 0, fixSide = 0, fixFast = 0;                 // and at the fix
    double hoverAt = 0;                  // m: where the hover began
};
const double SLOPE = std::tan(OC_AL_GLIDE_DEG * D2R);
double scheduled(double s) {   // in the manner it is being flown
    const int how = g.autoMode == OC_AUTO_AUTOLAND && !g.autoland.out ? g.autoland.manner : (int)OC_AL_AIRLINER;
    return oc::autolandSchedule(oc::autolandToGo(s, how), how).u;
}

Flight fly(double limit = 1200) {
    Flight F;
    for (int i = 0; i < 10; ++i) F.at[i] = -1, F.jerk[i] = F.turn[i] = 0;
    const double t0 = now(), prop0 = g.prop;
    int last = phase();
    F.at[last] = 0;
    F.pad = g.autoland.pad;
    Cabin C;
    C.see();
    while (now() - t0 < limit && !g.crashed && g.autoMode == OC_AUTO_AUTOLAND) {
        oc_step(1);
        C.see();
        const int p = phase();
        const Where w = where();
        F.pad = g.autoland.pad;
        const double so = toGo(w, F.pad), up = w.h - (OC_DECK_HOVER_M + SLOPE * so), fast = -w.along * R / (R - w.h) - scheduled(so);
        if (p != last) {
            if (F.at[p] < 0) F.at[p] = now() - t0;
            if (p == OC_AL_PH_FINAL) { F.fixUp = up; F.fixSide = w.c; F.fixFast = fast; }
            if (p == OC_AL_PH_HOVER) F.hoverAt = w.h;
            last = p;
        }
        if (p == OC_AL_PH_FINAL) {
            F.up = std::fmax(F.up, std::fabs(up));
            F.side = std::fmax(F.side, std::fabs(w.c));
            F.fast = std::fmax(F.fast, std::fabs(fast));
        }
        if (p == OC_AL_PH_FINAL || p == OC_AL_PH_CONVERT) F.bank = std::fmax(F.bank, std::fabs(C.bank));
        if (g.deck.onDeck || now() - t0 < 0.5) continue;
        F.jerk[p] = std::fmax(F.jerk[p], C.jerk);
        F.turn[p] = std::fmax(F.turn[p], C.turn);
        F.push = std::fmax(F.push, C.push / G0);
        if (C.push > 0.2 * G0) F.seat = std::fmax(F.seat, C.off);
    }
    F.took = now() - t0;
    F.prop = prop0 - g.prop;
    F.verdict = (int)dk(OC_DECK_TD_VERDICT);
    F.sink = dk(OC_DECK_TD_SINK);
    F.drift = dk(OC_DECK_TD_DRIFT);
    F.off = dk(OC_DECK_TD_OFF);
    F.tilt = dk(OC_DECK_TD_TILT_DEG);
    F.waved = g.autoland.waved;
    F.landed = !g.crashed && g.autoMode == OC_AUTO_OFF && phase() == OC_AL_PH_LANDED && F.verdict == OC_DECK_V_LANDED && (int)dk(OC_DECK_TD_PAD) == F.pad;
    return F;
}
void say(const char* what, const Flight& F) {
    std::printf("  %s: %s on pad %d in %.0f s for %.0f kg; sink %.2f m/s, drift %.2f, %.2f m off, %.2f deg; at most %.2f m/s3, %.1f deg/s, %.2f g, the push %.1f deg off the seats\n",
                what, F.landed ? "down" : "NOT DOWN", F.pad, F.took, F.prop, F.sink, F.drift, F.off, F.tilt, *std::max_element(F.jerk, F.jerk + 10),
                *std::max_element(F.turn, F.turn + 10), F.push, F.seat);
}

// The craft over the deck's way in, by hand: s m of arc out from a pad, h over the floor, across, moving at u along the
// floor toward the pad and v up, nose the way it goes and up by `nose` degrees, the drive holding it up.
void putOver(int pad, double s, double h, double across, double u, double v, double nose) {
    const oc::RingFrame f = oc::ringFrameAt(now());
    const double th = padAngle(pad) + s / R, rho = R - h;
    const V3 out = f.x * std::sin(th) + f.z * std::cos(th), spin = f.x * std::cos(th) - f.z * std::sin(th);
    g.r = f.c + out * rho + f.y * across;
    g.v = f.vc + spin * (W * rho - u * rho / R) - out * v;
    const double c = std::cos(nose * D2R), sn = std::sin(nose * D2R), turn = W - u / R;
    const V3 fwd = spin * -c - out * sn, top = out * -c + spin * sn;
    g.q = oc::fromAxes(fwd, oc::cross(top * -1.0, fwd), top * -1.0);
    g.w = oc::irot(g.q, f.y * turn);
    g.nozzle = oc::NOZZLE_MAX - nose * D2R * 0.2;
    g.thr = (oc::M_DRY + g.prop) * rho * turn * turn / oc::T_MAX;
    g.gear = 1;
    g.onGround = 0;
    oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0);
    oc_auto(OC_AUTO_OFF);
    oc_sas(OC_SAS_DECK);
    oc_step(1);
}

// ---- the tests ------------------------------------------------------------------------------------------------

// RA13: refused, the call leaves whoever was flying in charge, with their laws' memory, and the flight goes on bit for bit
// as if it had never been asked; the readout says why.
void refusedChangesNothing() {
    struct Case { const char* what; int why; void (*set)(); };
    const Case cases[] = {
        {"roofed, the crew climbing", OC_AL_NO_ROOFED, [] { oc_reset(LAT, LON, HDG); oc_world(OC_WORLD_ROOFED); oc_step(5000); }},
        {"roofed, a pilot in the climb", OC_AL_NO_ROOFED, [] { oc_reset(LAT, LON, HDG); oc_world(OC_WORLD_ROOFED); oc_step(6000); oc_auto(OC_AUTO_OFF); oc_controls(0.1, 0.2, 0, 1, 0, 0, 0, 0, 0); oc_step(100); }},
        {"open, the crew climbing", OC_DECK_NO_LOW, [] { oc_reset(LAT, LON, HDG); oc_world(OC_WORLD_OPEN); oc_step(5000); }},
        {"docked", OC_DECK_NO_DOCKED, [] { if (!toHold(PROP)) return; oc_auto(OC_AUTO_DOCK); for (int i = 0; i < 1500 && !g.dock.held; ++i) oc_step(50); oc_step(200); }},
        {"far off", OC_DECK_NO_FAR, [] { if (!toOrbit(PROP)) return; oc_auto(OC_AUTO_OFF); g.r = g.r + oc::unit(g.v) * -200000.0; oc_step(5); }},
        {"passing too fast", OC_DECK_NO_FAST, [] { if (!toOrbit(PROP)) return; oc_auto(OC_AUTO_OFF); g.v = g.v + oc::unit(g.r) * 400.0; oc_step(5); }},
        {"too little propellant", OC_AL_NO_RESERVE, [] { toHold(OC_AL_RESERVE_KG + 1000); }},
        {"down on the pad", OC_DECK_NO_LANDED, [] { if (!toOrbit(PROP)) return; oc::autolandAtFix(g, 1); fly(); oc_step(100); }},
        {"over the floor, away from the deck", OC_DECK_NO_RIDING, [] { if (!toOrbit(PROP)) return; putOver(1, -9000, 60, 0, 0, 0, 0); oc_step(50); }},
        {"over the deck, too fast to stop", OC_DECK_NO_STOP, [] { if (!toOrbit(PROP)) return; putOver(0, 100, 60, 0, 60, 0, 5); }},   // (over any other pad it is on another's way in)
        {"on the path but 90 m to a side", OC_DECK_NO_RIDING, [] { if (!toOrbit(PROP)) return; putOver(1, 2500, 150, 90, scheduled(2500), -4, 12); }},
        {"crashed", OC_DECK_NO_CRASHED, [] { oc_reset(LAT, LON, HDG); oc_world(OC_WORLD_OPEN); g.crashed = 1; oc_step(1); }},
    };
    for (const Case& c : cases) {
        c.set();
        static oc::State before, was;
        static oc::Controls hands;
        before = g;
        hands = oc::hands;
        const unsigned h = oc_hash();
        for (int i = 0; i < 300; ++i) oc_step(1);   // the flight that never asked
        const unsigned end = oc_hash();
        std::vector<double> out(oc_out(), oc_out() + OC_COUNT);
        g = before;
        oc::hands = hands;
        oc_auto(OC_AUTO_AUTOLAND);
        CHECK((int)al(OC_AL_REFUSED) == c.why && phase() == before.autoland.phase, "%s: it gives %.0f for %d, phase %s", c.what, al(OC_AL_REFUSED), c.why, phaseName(phase()));
        CHECK(g.autoMode == before.autoMode, "%s: who flies changed", c.what);
        was = g;
        was.autoland.refused = before.autoland.refused;
        CHECK(std::memcmp(&was, &before, sizeof was) == 0, "%s: something else of the state changed", c.what);
        if (!before.autoland.flown) CHECK(oc_hash() == h, "%s: the hash moved", c.what);
        g.autoland.refused = before.autoland.refused;   // (it is in the hash of a flight the autoland has flown in)
        for (int i = 0; i < 300; ++i) oc_step(1);
        CHECK(oc_hash() == end && std::memcmp(out.data(), oc_out(), sizeof(double) * OC_COUNT) == 0, "%s: another flight for having asked", c.what);
    }
    std::printf("  refused %d ways, each with its reason, and each flight goes on bit for bit\n", (int)(sizeof cases / sizeof cases[0]));
}

// Places drawn at random, from a seed.
struct Draws {
    unsigned long long x;
    double operator()() { x += 0x9e3779b97f4a7c15ULL; unsigned long long z = x; z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL; z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL; z ^= z >> 31; return ((z >> 11) + 0.5) / 9007199254740992.0; }
};
V3 inWheel(double rho, double deg, double y) { return {rho * std::sin(deg * D2R), y, rho * std::cos(deg * D2R)}; }   // m from the axis, degrees round it as the spokes', m along it
// The craft at rest among the stars at a place in the Ring's frame, and the autoland asked for. False if it did not take it.
bool adriftAndAsked(V3 at) {
    const oc::RingFrame f = oc::ringFrameAt(now());
    g.r = f.c + f.x * at.x + f.y * at.y + f.z * at.z;
    g.v = f.vc;
    oc_step(1);
    oc_auto(OC_AUTO_AUTOLAND);
    return g.autoMode == OC_AUTO_AUTOLAND;
}

// It is refused if it would land with less than OC_AL_RESERVE_KG, and so, taken with as little as it is taken with, it
// lands with that much: found by halving, to a kilogram, from the hold point, where what it reckons before it has a plan is
// enough, and from a place among the spokes whose plan costs more than that, which only the second look can know.
void keepsTheReserve() {
    if (!toHold(PROP)) return;
    static oc::State hold;
    hold = g;
    for (int spokes = 0; spokes < 2; ++spokes) {
        auto ask = [&](double prop) {
            g = hold;
            g.prop = prop;
            oc_autoland_pad(1);
            if (spokes) adriftAndAsked(inWheel(2749, 58, 27));
            else oc_auto(OC_AUTO_AUTOLAND);
            oc_step(50);   // its plan made, which is asked again
            return g.autoMode == OC_AUTO_AUTOLAND;
        };
        double no = 1000, yes = 6000;
        while (yes - no > 1) { const double mid = 0.5 * (no + yes); (ask(mid) ? yes : no) = mid; }
        ask(no);
        CHECK((int)al(OC_AL_REFUSED) == OC_AL_NO_RESERVE, "with %.0f kg it gives %.0f", no, al(OC_AL_REFUSED));
        ask(yes);
        const double cost = g.autoland.plan.cost;
        const Flight F = fly();
        std::printf("  from %s, by a plan of %.0f m/s: taken with %.0f kg and no less, it lands with %.0f\n", spokes ? "among the spokes" : "the hold point", cost, yes, g.prop);
        CHECK(F.landed, "it did not land");
        CHECK(g.prop >= OC_AL_RESERVE_KG && g.prop < OC_AL_RESERVE_KG + 100, "it lands with %.0f kg", g.prop);
    }
    // Joined over the deck, aside of the pad, or on the path, it flies the way ahead first, and so knows.
    if (!toOrbit(PROP)) return;
    static oc::State orbit;
    orbit = g;
    const double from[][4] = {{300, 60, 200, 0}, {400, 40, 0, 0}, {1200, 20 + SLOPE * 1200, 0, 1}};
    for (const double* p : from) {
        auto ask = [&](double prop) {
            g = orbit;
            g.prop = prop;
            const double u = p[3] > 0 ? scheduled(p[0]) : 0;
            putOver(1, p[0], p[1], p[2], u, -SLOPE * u, p[3] > 0 ? 15 : 0);
            oc_auto(OC_AUTO_AUTOLAND);
            return g.autoMode == OC_AUTO_AUTOLAND;
        };
        double no = 1000, yes = 6000;
        while (yes - no > 4) { const double mid = 0.5 * (no + yes); (ask(mid) ? yes : no) = mid; }
        ask(no);
        CHECK((int)al(OC_AL_REFUSED) == OC_AL_NO_RESERVE, "with %.0f kg it gives %.0f", no, al(OC_AL_REFUSED));
        ask(yes);
        const Flight F = fly();
        std::printf("  joined %.0f m out, %.0f up, %.0f across: taken with %.0f kg and no less, it lands with %.0f\n", p[0], p[1], p[2], yes, g.prop);
        CHECK(F.landed && g.prop >= OC_AL_RESERVE_KG && g.prop < OC_AL_RESERVE_KG + 10, "it lands with %.0f kg", g.prop);
    }
}

// The schedule down the path, as motion among the stars: a point that keeps to it, over a floor turning with the Ring, has
// the acceleration a thrust leaning back 13 degrees from the vertical gives and no other, from the fix to the last eight
// seconds, and never more jerk than half a metre a second cubed. (The path's place at each moment, differenced twice; the
// code has it in the turning frame, from the centrifugal and Coriolis terms.) And it passes the header's points.
void theScheduleHoldsTheLean() {
    const double fix = oc::autolandFixOut(), tau0 = oc::autolandToGo(fix);
    CHECK(std::fabs(OC_DECK_HOVER_M + fix * SLOPE - OC_AL_FIX_M) < 1e-9, "the fix at %.3f m", OC_DECK_HOVER_M + fix * SLOPE);
    struct P { double x, z; };
    auto at = [&](double tau) {   // among the stars, from the Ring's centre, tau s to go
        const double s = oc::autolandSchedule(tau).s, rho = R - (OC_DECK_HOVER_M + SLOPE * s), th = s / R - W * tau;
        return P{rho * std::sin(th), rho * std::cos(th)};
    };
    auto thrust = [&](double tau, double* lean, V3* f) {
        const double e = 0.05;
        const P a = at(tau - e), b = at(tau), c = at(tau + e);
        const double ax = (a.x - 2 * b.x + c.x) / (e * e), az = (a.z - 2 * b.z + c.z) / (e * e), rho = std::hypot(b.x, b.z);
        const double up = -(ax * b.x + az * b.z) / rho, back = (ax * b.z - az * b.x) / rho;   // toward the axis; spinward
        *lean = std::atan2(back, up) * R2D;
        *f = {back, 0, up};
        return std::hypot(up, back);
    };
    double least = 1e9, most = -1e9, jerk = 0, lean;
    V3 last{}, f{};
    for (double tau = tau0; tau > 0.2; tau -= 0.1) {
        thrust(tau, &lean, &f);
        if (tau > 8.1) { least = std::fmin(least, lean); most = std::fmax(most, lean); }
        if (tau < tau0) jerk = std::fmax(jerk, oc::norm(f - last) / 0.1);
        last = f;
    }
    std::printf("  from the fix, %.0f m out and %.1f s from the hover, the thrust leans back %.3f to %.3f deg; its jerk is at most %.2f m/s3\n", fix, tau0, least, most, jerk);
    CHECK(std::fabs(least - 13) < 0.02 && std::fabs(most - 13) < 0.02, "the lean goes from %.3f to %.3f", least, most);
    CHECK(jerk < 0.5, "%.2f m/s3", jerk);
    const double sDecide = (OC_AL_DECIDE_M - OC_DECK_HOVER_M) / SLOPE;
    auto speed = [&](double s) { const double u = scheduled(s); return std::hypot(u * (R - OC_DECK_HOVER_M - SLOPE * s) / R, SLOPE * u); };   // along the path
    CHECK(std::fabs(speed(fix) - OC_AL_FIX_SPEED) < 0.1, "%.2f m/s at the fix", speed(fix));
    CHECK(std::fabs(speed(sDecide) - OC_AL_DECIDE_SPEED) < 0.1, "%.2f m/s at the decision point", speed(sDecide));
    CHECK(scheduled(0) == 0 && oc::autolandToGo(oc::autolandSchedule(30).s) - 30 < 1e-6, "the clock and the place do not go round");
}

// A capture's plan is the motion its forces give: carried forward from its first node under them, in the Ring's turning
// frame with the Earth's tide, by an integration of this test's own, it goes through every node to the fix; the force
// never changes faster than its bounds, turns no faster than the cabin may, and does not sag before the fix.
void theRampedPlanIsTheMotion() {
    if (!toHold(PROP)) return;
    oc_auto(OC_AUTO_AUTOLAND);
    oc_step(20);
    const oc::Flown& p = g.autoland.plan;
    CHECK(g.autoland.search == 0 && p.n > 10, "no plan: %d to make, %d nodes", g.autoland.search, p.n);
    auto force = [&](double t) { int k = 0; while (k < p.n - 1 && p.t[k + 1] <= t) ++k; const double x = (t - p.t[k]) / (p.t[k + 1] - p.t[k]);
        return V3{p.u[k][0] + (p.u[k + 1][0] - p.u[k][0]) * x, p.u[k][1] + (p.u[k + 1][1] - p.u[k][1]) * x, p.u[k][2] + (p.u[k + 1][2] - p.u[k][2]) * x}; };
    auto pullTo = [&](V3 at, double t) {   // the Earth's pull there less its pull at the Ring's centre, in the Ring's frame
        const oc::RingFrame f = oc::ringFrameAt(t);
        auto fall = [](V3 q) { const double m = oc::norm(q); return q * (-oc::MU / (m * m * m)); };
        const V3 d = fall(f.c + f.x * at.x + f.y * at.y + f.z * at.z) - fall(f.c);
        return V3{oc::dot(d, f.x), oc::dot(d, f.y), oc::dot(d, f.z)};
    };
    V3 r{p.r[0][0], p.r[0][1], p.r[0][2]}, v{p.v[0][0], p.v[0][1], p.v[0][2]};
    double worstR = 0, worstV = 0;
    for (int k = 0; k < p.n; ++k) {
        const int m = 200;
        const double h = (p.t[k + 1] - p.t[k]) / m;
        for (int i = 0; i < m; ++i) {
            const double t = p.t[k] + i * h;
            auto acc = [&](V3 q, V3 w, double at) { return force(at) + V3{W * W * q.x - 2 * W * w.z, 0, W * W * q.z + 2 * W * w.x} + pullTo(q, at); };
            const V3 a1 = acc(r, v, t), v2 = v + a1 * (h / 2), a2 = acc(r + v * (h / 2), v2, t + h / 2), v3 = v + a2 * (h / 2), a3 = acc(r + v2 * (h / 2), v3, t + h / 2),
                     v4 = v + a3 * h, a4 = acc(r + v3 * h, v4, t + h - 1e-9);
            r = r + (v + v2 * 2 + v3 * 2 + v4) * (h / 6);
            v = v + (a1 + a2 * 2 + a3 * 2 + a4) * (h / 6);
        }
        worstR = std::fmax(worstR, oc::norm(r - V3{p.r[k + 1][0], p.r[k + 1][1], p.r[k + 1][2]}));
        worstV = std::fmax(worstV, oc::norm(v - V3{p.v[k + 1][0], p.v[k + 1][1], p.v[k + 1][2]}));
    }
    double jerk = 0, turn = 0, most = 0, sag = 1e9;
    for (double t = p.t[0]; t < p.t[p.n] - 0.05; t += 0.05) {
        const V3 a = force(t), b = force(t + 0.05);
        const double c = std::cos(W * 0.05), s = std::sin(W * 0.05);
        const V3 on{c * b.x + s * b.z, b.y, c * b.z - s * b.x};   // the next as this moment's axes see it, among the stars
        jerk = std::fmax(jerk, oc::norm(b - a) / 0.05);
        most = std::fmax(most, oc::norm(a));
        if (oc::norm(a) > 2 && oc::norm(b) > 2) turn = std::fmax(turn, std::acos(oc::clampd(oc::dot(oc::unit(a), oc::unit(on)), -1, 1)) / 0.05 * R2D);
        if (t > p.t[p.n] - 15) sag = std::fmin(sag, oc::norm(a));
    }
    std::printf("  %d nodes over %.0f s: flown out by an integration apart, %.1e m and %.1e m/s off at worst; a jerk of %.2f m/s3, a turn of %.1f deg/s, %.2f m/s2 and in the last 15 s no less than %.2f\n",
                p.n + 1, p.tf, worstR, worstV, jerk, turn, most, sag);
    CHECK(worstR < 0.5 && worstV < 0.03, "%.3g m, %.3g m/s", worstR, worstV);   // the tide to first order, and as it is in the middle of each piece (deck_plan.h)
    CHECK(jerk < 1.01, "%.3f m/s3", jerk);
    CHECK(turn < 6, "%.2f deg/s", turn);   // four, about the ways of the plan before
    CHECK(most < 9.2 && sag > 2.8, "%.2f and %.2f m/s2", most, sag);
}

// RA8, nominal: from the hold point it lands on each of the three pads inside every tolerance of the touchdown's.
void landsOnEachPad() {
    for (int pad = 0; pad < OC_DECK_PADS; ++pad) {
        if (!toHold(PROP)) return;
        CHECK(oc_autoland_pad(pad) == pad, "pad %d not taken", pad);
        oc_auto(OC_AUTO_AUTOLAND);
        CHECK(g.autoMode == OC_AUTO_AUTOLAND, "refused: %.0f", al(OC_AL_REFUSED));
        const Flight F = fly();
        say("from the hold point", F);
        std::printf("    out at %.0f s, the coast at %.0f, the fix at %.0f, the decision point at %.0f, the hover at %.0f, down from it at %.0f\n", F.at[OC_AL_PH_DEPART], F.at[OC_AL_PH_CAPTURE],
                    F.at[OC_AL_PH_FINAL], F.at[OC_AL_PH_CONVERT], F.at[OC_AL_PH_HOVER], F.at[OC_AL_PH_DESCEND]);
        CHECK(F.landed && F.pad == pad && F.waved == 0, "pad %d: verdict %d, waved off %d", pad, F.verdict, F.waved);
        CHECK(F.sink < 0.35 && F.drift < 0.05 && F.off < 0.5 && F.tilt < 0.5, "sink %.3f, drift %.3f, %.2f m off, %.2f deg", F.sink, F.drift, F.off, F.tilt);
        CHECK(F.prop < 1500 && F.took < 260, "%.0f kg in %.0f s", F.prop, F.took);
        CHECK(g.gear == 1 && g.sas == OC_SAS_DECK, "the pilot does not have it on the deck");
    }
}

// RA9, nominal: from the fix to the decision point it is on the path to 3 m, on the pad's line to 3 m, and at the
// schedule's speed to 3 m/s; and at the fix within 10 m and 2 m/s.
void tracksThePath() {
    for (int pad = 0; pad < OC_DECK_PADS; ++pad) {
        if (!toHold(PROP)) return;
        oc_autoland_pad(pad);
        oc_auto(OC_AUTO_AUTOLAND);
        const Flight F = fly();
        std::printf("  pad %d: at the fix %+.2f m up, %+.2f across, %+.2f m/s fast; on the final at most %.2f m, %.2f m, %.2f m/s off\n", pad, F.fixUp, F.fixSide, F.fixFast, F.up, F.side, F.fast);
        CHECK(std::hypot(F.fixUp, F.fixSide) < 10 && std::fabs(F.fixFast) < 2, "the fix is missed");
        CHECK(F.up < 3 && F.side < 3 && F.fast < 3, "%.2f m, %.2f m, %.2f m/s", F.up, F.side, F.fast);
        CHECK(F.landed, "not landed");
    }
}

// RA10: from the hold point to the deck every part of the Ring but the floor it lands on stays 30 m from every part of the
// craft: by the core's own contact, asked with a sphere of 30 m at each of the craft's extremities, twenty-five times a second.
void clearsTheRing() {
    const V3 POINTS[] = {{17.5, 0, 0}, {13, 0, 0.2}, {0, 0, 1.25}, {-12, 0, 1.25}, {-2, 0, -2.1}, {-17.8, 0, 1.05}, {-14, -9, 0.6}, {-14, 9, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}, {10, 0, 3}};
    for (int pad = 0; pad < OC_DECK_PADS; ++pad) {
        if (!toHold(PROP)) return;
        oc_autoland_pad(pad);
        oc_auto(OC_AUTO_AUTOLAND);
        double least = 200, at = 0, yoke = 1e9;
        int near = 0;
        const double t0 = now();
        while (now() - t0 < 600 && !g.crashed && g.autoMode == OC_AUTO_AUTOLAND) {
            oc_step(2);
            const oc::RingFrame f = oc::ringFrameAt(now());
            for (const V3& b : POINTS) {
                const V3 d = g.r + oc::rot(g.q, b) - f.c, p{oc::dot(d, f.x), oc::dot(d, f.y), oc::dot(d, f.z)};
                near += oc::dockTouches(g, p, 30) != 0;
                while (least > 0 && oc::dockTouches(g, p, least) != 0) { least -= 1; at = now() - t0; }
            }
            const Where w = where();
            if (std::fabs(w.arc - PI / 6 * R) < 40) yoke = std::fmin(yoke, R - OC_YOKE_R1_M - w.h);   // under the yoke spinward of the deck
        }
        std::printf("  pad %d: no nearer anything but the floor than %.0f m, at %.0f s; under the yoke by %.0f m\n", pad, least, at, yoke);
        CHECK(near == 0 && least >= 30, "nearer than 30 m %d times", near);
        CHECK(yoke > 100 && yoke < 200, "the yoke %.0f m overhead", yoke);
        CHECK((int)dk(OC_DECK_TD_VERDICT) == OC_DECK_V_LANDED, "not landed");
    }
}

// RA11: the air at the craft is none, exactly, until it is under 50 m; and the thrust in the conversion is never over nine
// tenths of the drive's.
void theAirComesAtFiftyMetres() {
    if (!toHold(PROP)) return;
    oc_auto(OC_AUTO_AUTOLAND);
    int early = 0, seen = 0;
    double thrust = 0, first = -1;
    const double t0 = now();
    while (now() - t0 < 600 && !g.crashed && g.autoMode == OC_AUTO_AUTOLAND) {
        oc_step(1);
        const double h = where().h, sigma = oc_ring_air_out()[OC_RA_SIGMA];
        early += h >= OC_AIR_TOP_M && sigma != 0;
        if (sigma > 0) { ++seen; if (first < 0) first = h; }
        if (phase() == OC_AL_PH_CONVERT) thrust = std::fmax(thrust, g.thr);
    }
    std::printf("  the air first at %.3f m; %.2f of the drive at most in the conversion\n", first, thrust);
    CHECK(early == 0 && seen > 1000 && first < OC_AIR_TOP_M && first > OC_AIR_TOP_M - 0.2, "early %d, seen %d, first at %.3f m", early, seen, first);
    CHECK(thrust < 0.9 && thrust > 0.3, "%.2f of the drive", thrust);
}

// What a passenger is asked to take, from the hold point to the deck: no more than a little over their own weight; it comes
// always through the seats; it changes no faster than a lift's does, at a phase's change as in its middle; the cabin turns
// gently; and from the fix to the hover the wings are level to the floor. The limits are chosen: a lift's jerk is 1 to
// 2 m/s3, an airliner turns on to its final at about 3 degrees a second.
void comfort() {
    if (!toHold(PROP)) return;
    oc_auto(OC_AUTO_AUTOLAND);
    const Flight F = fly();
    for (int p = OC_AL_PH_DEPART; p <= OC_AL_PH_DESCEND; ++p) std::printf("  %-8s at most %.2f m/s3 and %.1f deg/s\n", phaseName(p), F.jerk[p], F.turn[p]);
    std::printf("  at most %.2f g, the push %.1f deg off the seats, the wings %.2f deg off level from the fix to the hover\n", F.push, F.seat, F.bank);
    CHECK(F.landed, "not landed");
    for (int p = OC_AL_PH_DEPART; p <= OC_AL_PH_DESCEND; ++p) CHECK(F.jerk[p] < 1.25 && F.turn[p] < 6, "%s: %.2f m/s3, %.1f deg/s", phaseName(p), F.jerk[p], F.turn[p]);
    // on the path less than half of that: the final's is the capture's last, 0.6 at most by its plan, felt across the fix
    CHECK(F.jerk[OC_AL_PH_FINAL] < 0.65 && F.jerk[OC_AL_PH_CONVERT] < 0.3, "on the path %.2f and %.2f m/s3", F.jerk[OC_AL_PH_FINAL], F.jerk[OC_AL_PH_CONVERT]);
    CHECK(F.push < 1.1, "%.2f g", F.push);
    CHECK(F.seat < 6, "the push %.1f deg off the seats", F.seat);
    CHECK(F.bank < 0.5, "the wings %.2f deg off level", F.bank);
}

// RA12: stopped and taken up again, in the coast, on the final, in the conversion while in the air's skin, and in the hover in
// the air, it is the same flight, hash for hash to the deck; and the same after another flight in between.
void replaysBitForBit() {
    if (!toHold(PROP)) return;
    oc_deck_disturb(0.01, -0.01, 0.1, 0.3, 0.05, 7);   // with the navigation's noise, whose generator is state too
    oc_auto(OC_AUTO_AUTOLAND);
    struct Stop { const char* where; oc::State s; oc::Controls hands; size_t at; };
    static Stop stops[5];
    int n = 0;
    std::vector<unsigned> hashes;
    const double t0 = now();
    auto stop = [&](const char* what) { stops[n].where = what; stops[n].s = g; stops[n].hands = oc::hands; stops[n].at = hashes.size(); ++n; };
    bool did[5] = {};
    while (now() - t0 < 600 && !g.crashed && g.autoMode == OC_AUTO_AUTOLAND) {
        const double h = where().h;
        const int p = phase();
        const bool is[5] = {g.autoland.search > 0 && now() - t0 > 0.05, p == OC_AL_PH_CAPTURE && now() - t0 > 60, p == OC_AL_PH_FINAL && h < 150, p == OC_AL_PH_CONVERT && h < 42 && h > 30, p == OC_AL_PH_HOVER};
        static const char* names[5] = {"choosing its plan", "in the coast", "on the final", "in the skin", "in the hover"};
        for (int i = 0; i < 5; ++i) if (is[i] && !did[i]) { did[i] = true; stop(names[i]); }
        oc_step(1);
        hashes.push_back(oc_hash());
    }
    CHECK(n == 5 && phase() == OC_AL_PH_LANDED, "%d stops, %s", n, phaseName(phase()));
    for (int i = 0; i < n; ++i) {
        oc_reset(LAT, LON, HDG);   // another flight in between
        oc_step(3000 + 500 * i);
        g = stops[i].s;
        oc::hands = stops[i].hands;
        size_t same = 0, k = stops[i].at;
        for (; k < hashes.size(); ++k) { oc_step(1); if (oc_hash() != hashes[k]) break; ++same; }
        std::printf("  taken up %s, %zu of %zu steps the same\n", stops[i].where, same, hashes.size() - stops[i].at);
        CHECK(k == hashes.size(), "taken up %s it parts from the flight after %zu steps", stops[i].where, same);
    }
}

// RA15: forced off the path on the final and in the conversion, it waves off and says why, comes to a hover over the pad above
// the air, and lands from there; and so it does when it is called.
void wavesOffAndLands() {
    struct Shove { const char* what; double at, up, side, along, sink; int why; };
    const Shove shoves[] = {
        {"on the final, 18 m low", 10, -18, 0, 0, 0, OC_AL_WO_PATH}, {"on the final, 18 m high", 20, 18, 0, 0, 0, OC_AL_WO_PATH}, {"on the final, 25 m aside", 15, 0, 25, 0, 0, OC_AL_WO_LINE},
        {"on the final, 12 m/s fast", 10, 0, 0, 12, 0, OC_AL_WO_SPEED}, {"late on it, 12 m/s fast", 30, 0, 0, 12, 0, OC_AL_WO_SPEED}, {"converting, 18 m low", 45, -18, 0, 0, 0, OC_AL_WO_PATH},
        {"converting, 22 m aside", 45, 0, -22, 0, 0, OC_AL_WO_LINE}, {"converting, 11 m/s fast", 45, 0, 0, 11, 0, OC_AL_WO_SPEED}, {"converting, 11 m/s slow", 45, 0, 0, -11, 0, OC_AL_WO_SPEED},
        {"nearly there, sinking 6 m/s more", 58, 0, 0, 0, 6, OC_AL_WO_PATH}, {"at the decision point, 7 m low", 39, -7, 0, 0, 0, OC_AL_WO_PATH}, {"called, on the final", 20, 0, 0, 0, 0, OC_AL_WO_PAD},
        {"called, converting", 55, 0, 0, 0, 0, OC_AL_WO_PAD},
    };
    int i = 0;
    for (const Shove& s : shoves) {
        if (!toOrbit(PROP)) return;
        const int pad = i++ % OC_DECK_PADS;
        CHECK(oc::autolandAtFix(g, pad), "not at the fix");
        oc_step((int)(s.at / OC_DT));
        const Where w = where();
        if (s.why == OC_AL_WO_PAD) CHECK(oc_autoland_waveoff() == 1, "%s: not taken", s.what);
        else {
            g.r = g.r - w.out * s.up + oc::ring.axis * s.side;
            g.v = g.v - w.spin * s.along + w.out * s.sink;
        }
        double low = 1e9;
        bool waved = false;
        const double t0 = now();
        while (now() - t0 < 60 && !g.crashed && phase() != OC_AL_PH_HOVER) { oc_step(1); waved |= phase() == OC_AL_PH_WAVEOFF; low = std::fmin(low, where().h); }
        const double hover = where().h;
        const Flight F = fly();
        std::printf("  %-34s waved off for %d, no lower than %.0f m, a hover at %.0f m; %s, sink %.2f m/s, %.2f m off, %.0f kg from the fix\n", s.what, F.waved, low, hover, F.landed ? "down" : "NOT DOWN", F.sink, F.off, PROP - g.prop);
        CHECK(waved && F.waved == s.why, "%s: waved off for %d, not %d", s.what, F.waved, s.why);
        CHECK(hover > OC_AIR_TOP_M, "%s: the hover is in the air, at %.1f m", s.what, hover);
        CHECK(low > 15, "%s: it goes down to %.1f m", s.what, low);
        CHECK(F.landed, "%s: verdict %d", s.what, F.verdict);
    }
    if (!toHold(PROP)) return;
    oc_auto(OC_AUTO_AUTOLAND);
    oc_step(3000);
    const unsigned h = oc_hash();
    CHECK(oc_autoland_waveoff() == 0 && oc_hash() == h, "called in the coast it does something");
}

// Asked for from wherever the deck's crew can be (OC_AUTO_DECK), it lands: from orbit, 25 km off; from the hub's port, let go; from
// inside the wheel; and over the deck, high and low, moving to the nearest pad.
void fromAnywhere() {
    auto done = [&](const char* what, double jerk) {
        CHECK(g.autoMode == OC_AUTO_AUTOLAND, "%s: refused, %.0f", what, al(OC_AL_REFUSED));
        const Flight F = fly(1500);
        say(what, F);
        CHECK(F.landed && F.waved == 0, "%s: verdict %d, waved off %d", what, F.verdict, F.waved);
        CHECK(*std::max_element(F.jerk, F.jerk + 10) < jerk && *std::max_element(F.turn, F.turn + 10) < 6.5, "%s: %.2f m/s3, %.1f deg/s", what, *std::max_element(F.jerk, F.jerk + 10),
              *std::max_element(F.turn, F.turn + 10));
    };
    if (!toOrbit(PROP)) return;
    oc_auto(OC_AUTO_AUTOLAND);
    done("from orbit, 25 km off", 1.3);
    if (!toHold(PROP)) return;
    oc_auto(OC_AUTO_DOCK);
    for (int i = 0; i < 1500 && !g.dock.held; ++i) oc_step(50);
    oc_step(500);
    CHECK(g.dock.held == 1, "not docked");
    oc_undock();
    oc_step(100);
    g.prop = PROP;
    oc_auto(OC_AUTO_AUTOLAND);
    CHECK(phase() == OC_AL_PH_TRANSFER, "from beside the port it plans, in %s: it is to back off first", phaseName(phase()));
    done("let go from the port", 1.3);
    const double inside[][3] = {{1200, -300, 900}, {-2000, -120, 1900}, {600, 200, -2600}};
    for (const double* p : inside) {   // at rest among the stars, inside the wheel
        if (!toHold(PROP)) return;
        const oc::RingFrame f = oc::ringFrameAt(now());
        g.r = f.c + f.x * p[0] + f.y * p[1] + f.z * p[2];
        g.v = f.vc;
        oc_step(1);
        oc_auto(OC_AUTO_AUTOLAND);
        done("inside the wheel", 1.3);
    }
    const double over[][3] = {{90, 35, -30}, {-560, 90, 0}, {260, 30, 60}, {90, 180, -30}};
    for (const double* p : over) {
        if (!toOrbit(PROP)) return;
        putOver(1, p[0], p[1], p[2], 0, 0, 0);
        oc_step(250);
        oc_auto(OC_AUTO_AUTOLAND);
        done("hovering over the deck", 1.5);
    }
}

// Adrift inside the wheel, at rest among the stars while it turns round the craft, anywhere the deck's crew plans from: it is taken
// and lands, as gently as from the hold point, or it is refused; a spoke, a yoke, a wall or the hub is never struck. Forty places,
// a third of them in or near the spokes' own plane, where one comes by every 23 s.
void fromAllOverTheWheel() {
    if (!toHold(PROP)) return;
    static oc::State hold;
    hold = g;
    int asked = 0, refused = 0, landed = 0, struck = 0, failed = 0, plans = 0;
    double jerk = 0, turn = 0, left = 0;
    Draws u{20261223};
    for (int i = 0; i < 40; ++i) {
        g = hold;
        const double rho = 500 + 3700 * u(), th = 2 * PI * u(), y = (2 * u() - 1) * (i % 3 ? 430 : 60);
        const V3 at{rho * std::sin(th), y, rho * std::cos(th)};
        if (oc::dockTouches(g, at, 60)) continue;   // in a spoke or the hub, or as good as
        if (!adriftAndAsked(at)) { ++refused; CHECK((int)al(OC_AL_REFUSED) == OC_DECK_NO_PLAN, "refused for %.0f", al(OC_AL_REFUSED)); continue; }
        ++asked;
        // Its plan made, the coast is one from its first node on: nothing there but what the small thrusters can give, for a push left
        // there has the drive burn on, a little and the wrong way, for half the coast.
        oc_step(60);
        const oc::AutolandState& k = g.autoland;
        if (k.phase == OC_AL_PH_DEPART && k.search == 0) {
            int i = 0;
            while (i < k.plan.n && k.plan.t[i] < k.plan.t0 + k.quiet + 16 - 1e-6) ++i;   // its first push has 16 s
            ++plans;
            left = std::fmax(left, k.plan.sigma[i]);
        }
        const Flight F = fly(1500);
        landed += F.landed;
        struck += g.crashed != 0;
        failed += g.autoland.planFails;
        if (!F.landed) std::printf("  from %.0f m out, %.0f deg, %.0f m off the plane: not down, in %s, crashed %d on %.0f\n", rho, th * R2D, y, phaseName(phase()), g.crashed, oc_dock_out()[OC_DOCK_HIT]);
        for (int p = 0; p < 10; ++p) if (F.landed && p != OC_AL_PH_LANDED) jerk = std::fmax(jerk, F.jerk[p]), turn = std::fmax(turn, F.turn[p]);
    }
    std::printf("  %d taken, %d refused, %d landed, %d struck; at most %.2f m/s3 and %.1f deg/s; %d plans made again failed\n", asked, refused, landed, struck, jerk, turn, failed);
    std::printf("  in %d plans no more than %.2f m/s2 where the coast begins\n", plans, left);
    CHECK(plans >= 25 && left < 0.3, "%d plans, %.2f m/s2 left", plans, left);
    // In and near the spokes' plane, where how long the craft needs to turn and which way it then goes hang on each other: each is
    // planned from where it is, by a plan the cabin can follow and that can be made again on the way.
    const double plane[][4] = {{451, 287, -46, 2}, {2493, 287, 15, 2}, {4011, 316, -294, 1}, {500, 345, -50, 1}, {1772, 296, 3, 1}};
    double swing = 0;
    int bad = 0;
    for (const double* p : plane) {
        g = hold;
        oc_autoland_pad((int)p[3]);
        const bool taken = adriftAndAsked(inWheel(p[0], p[1], p[2]));
        oc_step(30);
        const bool planned = taken && phase() == OC_AL_PH_DEPART;
        const Flight F = fly(1500);
        bad += !planned || !F.landed || g.autoland.planFails > 0;
        for (int q = 0; q < 10; ++q) if (q != OC_AL_PH_LANDED) swing = std::fmax(swing, F.turn[q]);
    }
    std::printf("  in and near the spokes' plane, 5 places: %d not planned from there, or its plan not made again, or not landed; at most %.1f deg/s\n", bad, swing);
    CHECK(bad == 0 && swing < 7, "%d of 5, %.1f deg/s", bad, swing);
    CHECK(asked >= 25 && landed == asked && struck == 0, "%d of %d", landed, asked);
    CHECK(jerk < 1.3 && turn < 12, "%.2f m/s3 and %.1f deg/s", jerk, turn);
}

// Beside the hub, among its radiators and its solar arrays, all of which turn round the craft or stand in its way, and of which a
// plan knows nothing: every way is looked at whole before it is flown. So from any place there the craft is refused, or given back
// within a second without having moved, or flown out with nothing nearer to its middle than its own length.
void lookedAtBeforeItIsFlown() {
    if (!toHold(PROP)) return;
    static oc::State hold;
    hold = g;
    int refused = 0, back = 0, flown = 0, struck = 0;
    double near = 1e9;
    Draws u{20261224};
    for (int i = 0; i < 120; ++i) {
        g = hold;
        const double rho = 60 + 600 * u(), th = 2 * PI * u(), y = -250 + 800 * u();
        const V3 at{rho * std::sin(th), y, rho * std::cos(th)};
        if (oc::dockTouches(g, at, 30)) continue;
        if (!adriftAndAsked(at)) { ++refused; CHECK((int)al(OC_AL_REFUSED) == OC_DECK_NO_PLAN, "refused for %.0f", al(OC_AL_REFUSED)); continue; }
        const double t0 = now();
        oc_step(50);
        if (g.autoMode != OC_AUTO_AUTOLAND) {
            ++back;
            CHECK((int)al(OC_AL_REFUSED) == OC_DECK_NO_PLAN && g.autoMode == OC_AUTO_OFF && oc::norm(g.v - oc::ringVel(now())) < 0.1, "given back to %d for %.0f, moving", g.autoMode, al(OC_AL_REFUSED));
            continue;
        }
        ++flown;
        double least = 60;
        while (now() - t0 < 90 && !g.crashed && g.autoMode == OC_AUTO_AUTOLAND) {
            oc_step(5);
            const oc::RingFrame f = oc::ringFrameAt(now());
            const V3 d = g.r - f.c, p{oc::dot(d, f.x), oc::dot(d, f.y), oc::dot(d, f.z)};
            while (least > 0 && oc::dockTouches(g, p, least)) least -= 1;
        }
        if (g.crashed) std::printf("  from %.0f m out, %.0f deg, %.0f m along the axis: struck %.0f\n", rho, th * R2D, y, oc_dock_out()[OC_DOCK_HIT]);
        struck += g.crashed != 0;
        near = std::fmin(near, least);
    }
    std::printf("  %d refused, %d given back, %d flown, %d struck; nothing nearer than %.0f m to the craft's middle\n", refused, back, flown, struck, near);
    CHECK(flown >= 40 && refused + back > 0 && struck == 0 && near > 18, "%d flown, %d struck, %.0f m", flown, struck, near);
}

// Asked for part way down by a pilot who is off the path, it takes the craft from where it is and as it goes, without a jolt, and
// is on the path by the decision point; or, with no time for that, goes to the hover over the air and lands from there.
void joinedPartWay() {
    struct Join { double s, up, side, fast; bool direct; };
    const Join joins[] = {{3400, 0, 0, 0, true}, {4200, 60, -60, 12, true}, {3000, -30, -40, -8, true}, {2500, 60, 0, 10, true}, {600, 0, 0, 0, true}, {1200, 30, 15, 6, false}, {800, 20, -20, 10, false}, {400, 30, 0, 5, false}};
    for (const Join& j : joins) {
        if (!toOrbit(PROP)) return;
        oc_autoland_pad(1);
        const double h = OC_DECK_HOVER_M + SLOPE * j.s, u = scheduled(j.s) + j.fast;
        putOver(1, j.s, h + j.up, j.side, u, -SLOPE * scheduled(j.s), 12);
        oc_auto(OC_AUTO_AUTOLAND);
        CHECK(g.autoMode == OC_AUTO_AUTOLAND, "refused, %.0f", al(OC_AL_REFUSED));
        const Flight F = fly();
        char what[80];
        std::snprintf(what, sizeof what, "%.0f m out, %+.0f m up, %+.0f across, %+.0f m/s%s", j.s, j.up, j.side, j.fast, F.waved ? ", by the hover" : "");
        say(what, F);
        CHECK(F.landed && (F.waved == 0) == j.direct, "verdict %d, waved off %d", F.verdict, F.waved);
        CHECK(*std::max_element(F.jerk, F.jerk + 10) < 1.3, "a jolt of %.2f m/s3", *std::max_element(F.jerk, F.jerk + 10));
    }
}

// Asked for as the craft is now, whatever it is doing. Refused, nothing has changed but the reason, and it is still whoever's it
// was; taken, it lands, whole and on a pad, with the reserve there.
struct Calls { int asked = 0, taken = 0, wrecked = 0, bad = 0; double rose = 0, least = 1e9, spin = 0; };
void call(Calls& C, const char* what) {
    ++C.asked;
    const int had = g.autoland.refused, mode = g.autoMode;
    const unsigned before = oc_hash();
    oc_auto(OC_AUTO_AUTOLAND);
    if (g.autoMode != OC_AUTO_AUTOLAND) {
        const int why = (int)al(OC_AL_REFUSED);
        g.autoland.refused = had;
        CHECK(why != OC_AL_NO_NONE && g.autoMode == mode && oc_hash() == before, "%s: refused for %d, and something else changed", what, why);
        return;
    }
    ++C.taken;
    C.spin = std::fmax(C.spin, oc::norm(g.w) * R2D);
    const double h0 = where().h, t0 = now();
    double top = h0;
    while (now() - t0 < 600 && !g.crashed && g.autoMode == OC_AUTO_AUTOLAND) { oc_step(10); if (!g.crashed) top = std::fmax(top, where().h); }
    if (g.crashed) { ++C.wrecked; std::printf("  WRECKED %.0f s on: %s\n", now() - t0, what); return; }
    if (phase() != OC_AL_PH_LANDED || (int)dk(OC_DECK_TD_VERDICT) != OC_DECK_V_LANDED) { ++C.bad; std::printf("  not down %.0f s on, in %s: %s\n", now() - t0, phaseName(phase()), what); return; }
    C.rose = std::fmax(C.rose, top - h0);
    C.least = std::fmin(C.least, g.prop);
}
void said(const Calls& C, const char* where_) {
    std::printf("  %-34s %3d calls, %3d taken, turning at up to %.0f deg/s: %d wrecked, %d not landed; none went up more than %.0f m; %.0f kg left at the least\n", where_, C.asked, C.taken, C.spin, C.wrecked, C.bad, C.rose, C.least);
    CHECK(C.wrecked == 0 && C.bad == 0, "%s: %d wrecked, %d not landed", where_, C.wrecked, C.bad);
    CHECK(C.rose < 80 && C.least >= OC_AL_RESERVE_KG, "%s: up %.0f m, %.0f kg left", where_, C.rose, C.least);
}

// Called while the craft is in the middle of something, it steadies it first and then flies it, if the way from there, flown ahead to
// the deck, is a landing; else it is refused, untouched. On the way in, the controls taken and moved, and given back; over the deck,
// the stick held over, on either hold, sliding, sinking, or turned round. (Before it did: 36 calls of 39 with the craft banking over
// the pad ended in a wreck, and 8 of 38 on the way in.)
void calledInTheMiddleOfSomething() {
    if (!toOrbit(PROP)) return;
    static oc::State orbit, there;
    orbit = g;
    char what[120];
    Calls way, stick, slide, round;
    for (const double at : {0.1, 12.0, 30.0, 48.0, 62.0}) {
        g = orbit;
        oc::autolandAtFix(g, 1);
        oc_step((int)(at / OC_DT));
        there = g;
        for (const double held : {1.0, 3.0}) for (int k = 0; k < 5; ++k) {   // nothing; the stick right, right and forward, back; a pedal
            g = there;
            const double thr = g.thr, p = k == 2 ? -1 : k == 3 ? 1 : 0, r = k == 1 || k == 2 ? 1 : 0, y = k == 4 ? 1 : 0;
            oc_auto(OC_AUTO_OFF);
            oc_controls(p, r, y, thr, 0, 0, 0, 1, 0);
            oc_step((int)(held / OC_DT));
            oc_controls(0, 0, 0, thr, 0, 0, 0, 1, 0);
            std::snprintf(what, sizeof what, "%.0f s past the fix, hands %d for %.0f s", at, k, held);
            if (!g.crashed && !g.deck.onDeck) call(way, what);
        }
    }
    said(way, "on the way in, from the hands:");
    CHECK(way.asked >= 48 && way.taken >= 40, "%d of %d taken", way.taken, way.asked);
    for (const double h : {30.0, 60.0}) for (const int hold : {(int)OC_SAS_DECK, (int)OC_SAS_HOLD}) for (int k = 0; k < 4; ++k) for (const double held : {0.6, 1.4, 2.2}) {
        g = orbit;
        putOver(1, 0, h, 0, 0, 0, 0);
        oc_sas(hold);
        oc_controls(k == 1 ? 1 : k == 2 ? -1 : 0, k == 3 ? 0 : k == 1 ? 0 : 1, k == 3 ? 1 : 0, hold == OC_SAS_DECK ? 0.5 : g.thr, 0, 0, 0, 1, 0);
        oc_step((int)(held / OC_DT));
        std::snprintf(what, sizeof what, "%.0f m up, hold %d, stick %d for %.1f s, turning %.0f deg/s", h, hold, k, held, oc::norm(g.w) * R2D);
        if (!g.crashed) call(stick, what);
    }
    said(stick, "over the pad, the stick held over:");
    CHECK(stick.asked >= 48 && stick.taken >= 42, "%d of %d taken", stick.taken, stick.asked);
    for (const double h : {30.0, 150.0}) for (int dir = 0; dir < 5; ++dir) for (const double v : {9.0, 16.0, 24.0}) {
        g = orbit;
        putOver(1, 0, h, dir == 4 ? -350 : 0, dir == 0 ? v : dir == 1 ? -v : 0, dir == 2 ? -v : dir == 3 ? v : 0, 0);
        if (dir == 4) g.v = g.v - oc::ringFrameAt(now()).y * v;
        std::snprintf(what, sizeof what, "%.0f m up, going %.0f m/s, way %d", h, v, dir);
        call(slide, what);
    }
    said(slide, "over the deck, going fast:");
    CHECK(slide.asked == 30 && slide.taken >= 26, "%d of %d taken", slide.taken, slide.asked);
    // And with the guard on, which brings such a craft to order before any crew has it: called on its side, it is taken, waits for that,
    // and only then is what lies ahead looked at. So what is refused with the guard off lands with it on.
    int sides = 0, off = 0, on = 0, lost = 0;
    for (const double h : {30.0, 60.0}) for (int k = 0; k < 3; ++k) for (const double held : {2.2, 3.0, 3.8}) for (int guard = 0; guard < 2; ++guard) {
        g = orbit;
        putOver(1, 0, h, 0, 0, 0, 0);
        oc_sas(OC_SAS_HOLD);
        oc_guard(guard);
        oc_controls(k == 1 ? 1 : k == 2 ? -1 : 0, 1, 0, g.thr, 0, 0, 0, 1, 0);
        oc_step((int)(held / OC_DT));
        if (g.crashed) continue;
        sides += guard;
        oc_auto(OC_AUTO_AUTOLAND);
        if (g.autoMode != OC_AUTO_AUTOLAND) { CHECK(!guard, "refused with the guard on, for %.0f", al(OC_AL_REFUSED)); continue; }
        for (const double t0 = now(); now() - t0 < 600 && !g.crashed && g.autoMode == OC_AUTO_AUTOLAND;) oc_step(10);
        (guard ? on : off) += !g.crashed && phase() == OC_AL_PH_LANDED;
        lost += g.crashed != 0;
    }
    std::printf("  on its side over the pad, %d times: %d land with the guard off, %d with it on, %d wrecked\n", sides, off, on, lost);
    CHECK(sides == 18 && on == sides && off < sides - 4 && lost == 0, "%d and %d of %d, %d wrecked", off, on, sides, lost);
    double far = 0;
    for (double turned = 30; turned < 360; turned += 60) {   // hovering, the nose anywhere: it comes round over the pad, and the craft no further from it
        g = orbit;
        putOver(1, 0, 40, 0, 0, 0, 0);
        const V3 up = where().out * -1.0;
        g.q = oc::fromAxes(oc::rotateAbout(oc::rot(g.q, {1, 0, 0}), up, turned * D2R), oc::rotateAbout(oc::rot(g.q, {0, 1, 0}), up, turned * D2R), oc::rot(g.q, {0, 0, 1}));
        std::snprintf(what, sizeof what, "hovering, the nose %.0f degrees round", turned);
        there = g;
        call(round, what);
        g = there;
        oc_auto(OC_AUTO_AUTOLAND);
        for (int i = 0; i < 150 && !g.crashed; ++i) { oc_step(10); const Where w = where(); far = std::fmax(far, std::hypot(toGo(w, 1), w.c)); }
    }
    said(round, "hovering, turned round:");
    std::printf("  and turned round it stays within %.1f m of the pad's middle\n", far);
    CHECK(round.taken == 6 && far < 3, "%d of 6 taken, %.1f m off", round.taken, far);
}

// Thrown while it flies, harder than any wind throws it, and set turning, it is steadied and lands: on the final and near its end, and
// in the hover.
void thrownAboutItIsSteadied() {
    if (!toOrbit(PROP)) return;
    static oc::State orbit, there;
    orbit = g;
    int landed = 0, all = 0, swung = 0;
    double rose = 0, aside = 0;
    for (const double at : {20.0, 45.0, 60.0, 70.0}) {
        g = orbit;
        oc::autolandAtFix(g, 1);
        oc_step((int)(at / OC_DT));
        there = g;
        for (int dir = 0; dir < 6; ++dir) for (const double v : {5.0, 8.0}) {
            g = there;
            const Where w = where();
            const V3 to = (dir < 2 ? w.out : dir < 4 ? w.spin : oc::ringFrameAt(now()).y) * (dir % 2 ? -1.0 : 1.0);
            g.v = g.v + to * v;
            if (v > 6) g.w = g.w + oc::irot(g.q, to) * (20 * D2R);
            ++all;
            double top = w.h, off = 0;
            const double t0 = now();
            while (now() - t0 < 600 && !g.crashed && g.autoMode == OC_AUTO_AUTOLAND) { oc_step(10); if (g.crashed) break; const Where q = where(); top = std::fmax(top, q.h); off = std::fmax(off, std::fabs(q.c)); }
            const bool down = !g.crashed && phase() == OC_AL_PH_LANDED && (int)dk(OC_DECK_TD_VERDICT) == OC_DECK_V_LANDED;
            if (!down) std::printf("  %.0f s past the fix, thrown %d at %.0f m/s: %s\n", at, dir, v, g.crashed ? "WRECKED" : "not down");
            landed += down;
            swung += off > 60;
            rose = std::fmax(rose, top - w.h);
            aside = std::fmax(aside, off);
        }
    }
    std::printf("  thrown %d times at 5 and 8 m/s, half of them set turning at 20 deg/s: %d land; at most %.0f m up and %.0f m aside\n", all, landed, rose, aside);
    CHECK(all == 48 && landed == all && swung == 0 && rose < 60, "%d of %d, %.0f m up, %.0f aside", landed, all, rose, aside);
}

// From outside the wheel, or low inside it, going toward it: the way to the hold point is flown ahead to its end as the craft goes now,
// so that one that the small thrusters cannot stop in time is refused, and none that is taken strikes.
void lookedAtToTheHoldPoint() {
    if (!toHold(PROP)) return;
    static oc::State hold;
    hold = g;
    int asked = 0, refused = 0, struck = 0;
    auto from = [&](V3 at, V3 going) {
        g = hold;
        const oc::RingFrame f = oc::ringFrameAt(now());
        g.r = f.c + f.x * at.x + f.y * at.y + f.z * at.z;
        g.v = f.vc + f.x * going.x + f.y * going.y + f.z * going.z;
        oc_step(1);
        ++asked;
        oc_auto(OC_AUTO_AUTOLAND);
        if (g.autoMode != OC_AUTO_AUTOLAND) { ++refused; CHECK((int)al(OC_AL_REFUSED) == OC_DECK_NO_PLAN, "refused for %.0f", al(OC_AL_REFUSED)); return; }
        for (const double t0 = now(); now() - t0 < 200 && !g.crashed && g.autoMode == OC_AUTO_AUTOLAND;) oc_step(10);
        if (g.crashed) std::printf("  from %.0f, %.0f, %.0f at %.0f m/s: struck %.0f\n", at.x, at.y, at.z, oc::norm(going), oc_dock_out()[OC_DOCK_HIT]);
        struck += g.crashed != 0;
    };
    for (const double y : {-620.0, -1100.0, 1500.0}) for (const double rho : {700.0, 3000.0, 4800.0}) for (const double v : {10.0, 30.0, 55.0}) from({rho * std::sin(0.35), y, rho * std::cos(0.35)}, {0, y < 0 ? v : -v, 0});
    const int out = refused;
    for (const double v : {0.0, 5.0, 25.0, 40.0}) from({4540 * std::sin(0.8), 100, 4540 * std::cos(0.8)}, {v * std::sin(0.8), 0, v * std::cos(0.8)});   // 460 m over the floor, falling to it
    std::printf("  %d places and speeds: %d refused, %d of them over the floor; %d of the others strike anything\n", asked, refused, refused - out, struck);
    CHECK(asked == 31 && struck == 0 && out >= 5 && out <= 12 && refused - out == 2, "%d refused, %d over the floor, %d struck", refused, refused - out, struck);
}

// A wind over the floor (oc_ring_wind), which the craft comes into at 50 m going 43 m/s: it is held to its path and its pad through
// it, whatever the day, and lands as in still air; in a breeze and in twice that nobody on board is thrown about.
void landsInAWind() {
    for (const double strength : {1.0, 2.0, OC_RING_WIND_MAX}) {
        int landed = 0, waved = 0;
        double sink = 0, off = 0, path = 0, jerk = 0, bank = 0, most = 0;
        const int days = 12;
        for (int day = 0; day < days; ++day) {
            if (!toOrbit(PROP)) return;
            oc_step(200 * day);
            oc_ring_wind(100 + day, strength);
            const int pad = day % OC_DECK_PADS;
            CHECK(oc::autolandAtFix(g, pad), "not at the fix");
            Cabin C;
            for (const double t0 = now(); now() - t0 < 300 && !g.crashed && g.autoMode == OC_AUTO_AUTOLAND;) {
                oc_step(1);
                C.see();
                if (g.deck.onDeck || now() - t0 < 0.5) continue;
                const Where w = where();
                const double s = toGo(w, pad);
                if (phase() == OC_AL_PH_CONVERT && s > 1) path = std::fmax(path, std::hypot(w.h - OC_DECK_HOVER_M - SLOPE * s, w.c));
                if (phase() < OC_AL_PH_DESCEND) jerk = std::fmax(jerk, C.jerk), bank = std::fmax(bank, std::fabs(C.bank));
                most = std::fmax(most, std::hypot(oc_ring_air_out()[OC_RA_WIND_ALONG], oc_ring_air_out()[OC_RA_WIND_ACROSS]));
            }
            landed += !g.crashed && (int)dk(OC_DECK_TD_VERDICT) == OC_DECK_V_LANDED && (int)dk(OC_DECK_TD_PAD) == pad;
            waved += g.autoland.waved != 0;
            sink = std::fmax(sink, dk(OC_DECK_TD_SINK));
            off = std::fmax(off, dk(OC_DECK_TD_OFF));
        }
        std::printf("  strength %.0f, %.1f m/s at the most it met: %d of %d days land, %d waved off; %.2f m off the path converting, the touch at %.2f m/s, %.2f m off; %.2f m/s3, the wings %.1f deg off level\n",
                    strength, most, landed, days, waved, path, sink, off, jerk, bank);
        CHECK(landed == days && waved == 0 && most > strength, "%d of %d, %d waved off, a wind of %.1f m/s", landed, days, waved, most);
        CHECK(path < 1 && sink < 0.35 && off < 0.5, "%.2f m off the path, %.2f m/s, %.2f m off", path, sink, off);
        if (strength < 2.5) CHECK(jerk < 1.6 && bank < 2, "%.2f m/s3, %.1f deg", jerk, bank);
    }
}

// The roof can be put back on while the craft is still far off (oc_world). There is no way in then: the autoland says so and
// leaves the craft to the approach's crew, which takes it to the hold point; it does not go on to fly into the roof.
void aRoofPutBackEndsIt() {
    if (!toOrbit(PROP)) return;
    oc_auto(OC_AUTO_AUTOLAND);
    oc_step(3000);
    const double range = get(OC_PORT_RANGE);
    CHECK(phase() == OC_AL_PH_TRANSFER && oc_world(OC_WORLD_ROOFED) == OC_WORLD_ROOFED, "in %s, the world %d", phaseName(phase()), oc_world(-1));
    oc_step(1);
    CHECK(g.autoMode == OC_AUTO_APPROACH && phase() == OC_AL_PH_NONE && (int)al(OC_AL_REFUSED) == OC_AL_NO_ROOFED, "flown by %d, in %s, for %.0f", g.autoMode, phaseName(phase()), al(OC_AL_REFUSED));
    for (const double t0 = now(); now() - t0 < 1500 && !g.crashed && get(OC_PORT_RANGE) > 5;) oc_step(50);
    CHECK(!g.crashed && get(OC_PORT_RANGE) < 5, "%.0f m off the hold point, crashed %d", get(OC_PORT_RANGE), g.crashed);
    std::printf("  roofed %.1f km off, the approach's crew has it, and holds it %.1f m off the hold point\n", range / 1000, get(OC_PORT_RANGE));
}

// The pad asked for is the pad it lands on; changed in the coast it flies to the new one; and once the push is near the change
// is refused, and says so by giving the pad it keeps.
void aPadByChoice() {
    if (!toHold(PROP)) return;
    CHECK(oc_autoland_pad(-1) == -1 && oc_autoland_pad(7) == -1 && oc_autoland_pad(2) == 2 && oc_autoland_pad(9) == 2, "a pad there is not is taken, or one there is not");
    oc_auto(OC_AUTO_AUTOLAND);
    oc_step(2500);   // 50 s: in the coast
    CHECK(phase() == OC_AL_PH_CAPTURE && oc_autoland_pad(0) == 0, "not changed in the coast, in %s", phaseName(phase()));
    while (phase() == OC_AL_PH_CAPTURE && g.thr < 0.2 && !g.crashed) oc_step(1);
    const unsigned h = oc_hash();
    CHECK(oc_autoland_pad(1) == 0 && oc_hash() == h, "changed with the push under way");
    const Flight F = fly();
    say("pad 2 asked for, then 0 in the coast", F);
    CHECK(F.landed && F.pad == 0 && F.waved == 0, "pad %d, verdict %d", F.pad, F.verdict);
}

// What the readouts say comes true: from the plan on, the time they give to the touchdown and the propellant still to go are what
// it then takes, to 3 s and to 5 %; its own account of the path is the flight's.
void whatItSaysComesTrue() {
    if (!toHold(PROP)) return;
    oc_auto(OC_AUTO_AUTOLAND);
    struct Said { double t, time, need, prop; };
    std::vector<Said> said;
    const double t0 = now();
    double off = 0;
    while (now() - t0 < 600 && !g.crashed && g.autoMode == OC_AUTO_AUTOLAND) {
        oc_step(25);
        if (g.autoland.search == 0 && !g.deck.onDeck && g.autoMode == OC_AUTO_AUTOLAND) said.push_back({now(), al(OC_AL_TIME), al(OC_AL_PROP_NEED), g.prop});
        if (phase() == OC_AL_PH_FINAL || phase() == OC_AL_PH_CONVERT) {
            const Where w = where();
            const double s = toGo(w, g.autoland.pad), c = std::cos(OC_AL_GLIDE_DEG * D2R), sn = std::sin(OC_AL_GLIDE_DEG * D2R);
            off = std::fmax(off, std::fabs(al(OC_AL_TO_GO) - s) + std::fabs(al(OC_AL_HEIGHT) - w.h) + std::fabs(al(OC_AL_GS_M) - (w.h - OC_DECK_HOVER_M - SLOPE * std::fmax(s, 0.0))) +
                                 std::fabs(al(OC_AL_LOC_M) - w.c) + std::fabs(al(OC_AL_SINK) - w.sink) + std::fabs(al(OC_AL_SPEED) - (-w.along * c + w.sink * sn)) +
                                 std::fabs(al(OC_AL_PULL) - w.turn * w.turn * (R - w.h) / G0));
        }
    }
    const double td = dk(OC_DECK_TD_T), left = g.prop;
    double worstT = 0, worstK = 0, lastK = 0;
    for (const Said& s : said) {
        worstT = std::fmax(worstT, std::fabs(s.t + s.time - td));
        double& worst = td - s.t > 20 ? worstK : lastK;
        if (td - s.t > 5) worst = std::fmax(worst, std::fabs(s.need / (s.prop - left) - 1));
    }
    std::printf("  over %zu looks the time to the touchdown is off by %.1f s at most, the propellant to come by %.1f %%; the path's account by %.1e in all\n", said.size(), worstT, worstK * 100, off);
    CHECK(said.size() > 300 && worstT < 3 && worstK < 0.05, "%.1f s, %.3f", worstT, worstK);
    CHECK(off < 1e-6, "the readouts are not the flight's: %.3g", off);
    CHECK(std::fabs(al(OC_AL_PROP_USED) - (PROP - g.prop)) < 1e-9, "used %.1f", al(OC_AL_PROP_USED));
    std::printf("  in its last 20 s, but the last 5, the propellant to come by %.0f %%\n", lastK * 100);
    CHECK(lastK < 0.15, "%.3f", lastK);
    // Off the usual way in it reckons how long the craft takes to ease back, and is less near: waved off, and taken high over the deck
    // and aside of the pad.
    double offT = 0, offK = 0;
    for (int k = 0; k < 5; ++k) {
        if (!toOrbit(PROP)) return;
        if (k < 2) { oc::autolandAtFix(g, 1); oc_step(k ? 3000 : 1250); CHECK(oc_autoland_waveoff() == 1, "not waved off"); }
        else { putOver(1, k == 4 ? 300 : 0, k == 2 ? 60 : k == 3 ? 300 : 60, k == 4 ? 200 : 0, 0, 0, 0); oc_auto(OC_AUTO_AUTOLAND); }
        said.clear();
        while (now() - t0 < 1e9 && !g.crashed && g.autoMode == OC_AUTO_AUTOLAND) { oc_step(25); if (!g.deck.onDeck && g.autoMode == OC_AUTO_AUTOLAND) said.push_back({now(), al(OC_AL_TIME), al(OC_AL_PROP_NEED), g.prop}); }
        for (const Said& s : said) {
            if (dk(OC_DECK_TD_T) - s.t < 20) continue;
            offT = std::fmax(offT, std::fabs(s.t + s.time - dk(OC_DECK_TD_T)));
            offK = std::fmax(offK, std::fabs(s.need / (s.prop - g.prop) - 1));
        }
        CHECK(!g.crashed && said.size() > 40, "%d: not flown", k);
    }
    std::printf("  waved off, or taken high over the deck or aside of the pad: by %.1f s and %.0f %%\n", offT, offK * 100);
    CHECK(offT < 10 && offK < 0.2, "%.1f s, %.3f", offT, offK);
}

// A person can fly it on the display: taken from the autoland anywhere from the fix to the last seconds, on the deck's hold, a hand
// that looks at the wanted velocity five times a second and moves the stick and the throttle toward it, and nothing else, stays on
// the path and lands inside the tolerances.
void flownByHandOnTheCues() {
    for (const double at : {2.0, 20.0, 38.0, 52.0, 62.0}) {
        if (!toOrbit(PROP)) return;
        const int pad = (int)at % OC_DECK_PADS;
        oc::autolandAtFix(g, pad);
        oc_step((int)(at / OC_DT));
        oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0);
        oc_auto(OC_AUTO_OFF);
        oc_sas(OC_SAS_DECK);
        const double t0 = now();
        double look = 0, off = 0;
        int blind = 0;
        while (now() - t0 < 300 && !g.crashed && !g.deck.onDeck) {
            if (now() >= look) {
                look = now() + 0.2;
                blind += al(OC_AL_FD_VALID) < 1;
                const double slow = al(OC_AL_FD_ALONG) - dk(OC_DECK_ALONG), climb = oc::clampd(al(OC_AL_FD_VERTICAL), -7, 7), aside = al(OC_AL_FD_ACROSS) - dk(OC_DECK_ACROSS);
                const double stick = slow > 0 ? oc::clampd(0.12 * slow, 0, 0.85) : oc::clampd(0.5 * slow, -1, 0);   // forward for speed, let go or back to slow
                const double lever = std::fabs(climb) < 0.05 ? 0.5 : 0.5 + 0.5 * (std::copysign(0.12, climb) + climb / 8 * 0.88);
                oc_controls(stick, oc::clampd(-0.1 * aside, -0.5, 0.5), 0, lever, 0, 0, 0, 1, 0);
            }
            oc_step(1);
            const Where w = where();
            const double s = toGo(w, pad);
            if (s > 5) off = std::fmax(off, std::fabs(w.h - OC_DECK_HOVER_M - SLOPE * s));
        }
        oc_step(200);
        std::printf("  taken %2.0f s past the fix: verdict %.0f on pad %.0f, sink %.2f m/s, %.2f m off; %.2f m off the path at most\n", at, dk(OC_DECK_TD_VERDICT), dk(OC_DECK_TD_PAD), dk(OC_DECK_TD_SINK), dk(OC_DECK_TD_OFF), off);
        CHECK(!g.crashed && (int)dk(OC_DECK_TD_VERDICT) == OC_DECK_V_LANDED && (int)dk(OC_DECK_TD_PAD) == pad, "verdict %.0f on pad %.0f", dk(OC_DECK_TD_VERDICT), dk(OC_DECK_TD_PAD));
        CHECK(blind == 0 && off < 5, "blind %d times, %.1f m off the path", blind, off);
    }
}

// Taken from the autoland in the coast, the director flies its capture on: what it asks for is what the autoland would have, the same
// attitude and throttle, so long as the craft is where the autoland would have it; it hands over to the path at the fix. With the director on or
// off the flight is the same.
void theDirectorFliesTheCaptureOn() {
    if (!toHold(PROP)) return;
    oc_auto(OC_AUTO_AUTOLAND);
    while (g.autoland.search > 0 || phase() != OC_AL_PH_CAPTURE) oc_step(1);
    oc_step(1500);
    // the autoland's own commands from here on, step by step
    static oc::State at;
    at = g;
    oc_auto(OC_AUTO_OFF);
    oc_step(1);
    CHECK((int)get(OC_FD_VALID) == 1 && (int)get(OC_FD_PHASE) == OC_FD_PH_AL_CAPTURE, "taken over in the coast, the director says %.0f, phase %.0f", get(OC_FD_VALID), get(OC_FD_PHASE));
    // The person flies as told: each step the craft is put where the autoland, flying from the same moment, has it, and the director is asked.
    static oc::State crew, pilot;
    crew = at;
    pilot = g;
    double worst = 0;
    int asked = 0, silent = 0, atFix = -1;
    for (int i = 0; i < 6000; ++i) {
        g = crew;
        oc_step(1);
        crew = g;
        const double thr = g.thr;
        const oc::Q q = g.autoland.att;
        if (crew.autoMode != OC_AUTO_AUTOLAND || phase() == OC_AL_PH_CONVERT) break;
        const int crewPhase = phase();
        g = pilot;
        g.r = crew.r; g.v = crew.v; g.q = crew.q; g.w = crew.w; g.thr = thr; g.nozzle = crew.nozzle; g.prop = crew.prop; g.n = crew.n;
        g.deck.kT = crew.deck.kT;
        oc_step(1);
        pilot = g;
        ++asked;
        if (get(OC_FD_VALID) < 1) { ++silent; continue; }
        if ((int)get(OC_FD_PHASE) == OC_FD_PH_AL_FINAL && atFix < 0) atFix = i;
        if (crewPhase == OC_AL_PH_CAPTURE && (int)get(OC_FD_PHASE) == OC_FD_PH_AL_CAPTURE) {
            const oc::Q e = oc::qmul(oc::qconj(q), g.fd.land.att);
            worst = std::fmax(worst, 2 * std::asin(std::fmin(1.0, std::sqrt(e.x * e.x + e.y * e.y + e.z * e.z))) * R2D);
        }
    }
    std::printf("  over %d steps the director is silent %d times and its attitude within %.2f deg of the crew's; the path's from step %d\n", asked, silent, worst, atFix);
    CHECK(asked > 3000 && silent == 0 && worst < 3 && atFix > 0, "silent %d, %.2f deg, the fix at %d", silent, worst, atFix);
    // and it never touches the flight
    unsigned h[2];
    for (int on = 0; on < 2; ++on) {
        if (!toOrbit(PROP)) return;
        oc::autolandAtFix(g, 1);
        oc_step(500);
        oc_fd(on);
        oc_auto(OC_AUTO_OFF);
        oc_sas(OC_SAS_DECK);
        for (int i = 0; i < 40; ++i) { oc_controls(0.3 * std::sin(i), 0.1 * std::cos(i), 0, 0.4, 0, 0, 0, 1, 0); oc_step(25); }
        h[on] = oc_flight_hash();
    }
    CHECK(h[0] == h[1], "the flight is another with the director on");
}

// ---- the way out --------------------------------------------------------------------------------------------------

struct Leave {
    bool there = false;   // at the hold point, still, the approach's crew holding it
    double took = 0, prop = 0, off = 0, speed = 0;
    double at[OC_AL_PH_AWAY + 1], jerk[OC_AL_PH_AWAY + 1], turn[OC_AL_PH_AWAY + 1];
    double push = 0, path = 0, fast = 0, sank = 0, clear = 200, least = 1e9;   // g; m and m/s off the path, the lift's easing over; m/s it sinks at the most once off; m; g
    double fixUp = 0, fixFast = 0;   // at the path's end, off 200 m and 80 m/s
};
// From the deck to the hold point, watched as a landing is.
Leave leave(double limit = 600) {
    const V3 POINTS[] = {{17.5, 0, 0}, {0, 0, 1.25}, {-2, 0, -2.1}, {-17.8, 0, 1.05}, {-14, -9, 0.6}, {-14, 9, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}, {10, 0, 3}};
    Leave F;
    for (int i = 0; i <= OC_AL_PH_AWAY; ++i) F.at[i] = -1, F.jerk[i] = F.turn[i] = 0;
    const double t0 = now(), prop0 = g.prop, arc0 = where().arc;
    int last = -1, n = 0;
    Cabin C;
    C.see();
    while (now() - t0 < limit && !g.crashed && g.autoMode == OC_AUTO_AUTOLAND) {
        const int p = phase();
        if (p != last) {
            F.at[p] = now() - t0;
            if (p == OC_AL_PH_AWAY) { const Where w = where(); F.fixUp = w.h - OC_AL_FIX_M; F.fixFast = std::hypot(w.along * R / (R - w.h) * (R - w.h) / R, w.sink) - OC_AL_FIX_SPEED; }
            last = p;
        }
        oc_step(1);
        C.see();
        const Where w = where();
        const double gone = arc0 - w.arc, el = now() - t0;
        if (p == OC_AL_PH_CLIMB && now() - t0 - F.at[p] > 20) {
            F.path = std::fmax(F.path, std::hypot(w.h - OC_DECK_HOVER_M - SLOPE * gone, w.c));
            F.fast = std::fmax(F.fast, std::fabs(-w.along * R / (R - w.h) - scheduled(gone)));
        }
        if (!g.deck.onDeck) F.sank = std::fmax(F.sank, w.sink);
        if (el < 0.5) continue;
        F.jerk[p] = std::fmax(F.jerk[p], C.jerk);
        F.turn[p] = std::fmax(F.turn[p], C.turn);
        F.push = std::fmax(F.push, C.push / G0);
        if (++n % 5 == 0 && w.h > 45) {
            const oc::RingFrame f = oc::ringFrameAt(now());
            for (const V3& b : POINTS) {
                const V3 d = g.r + oc::rot(g.q, b) - f.c, q{oc::dot(d, f.x), oc::dot(d, f.y), oc::dot(d, f.z)};
                while (F.clear > 0 && oc::dockTouches(g, q, F.clear) != 0) F.clear -= 1;
            }
        }
    }
    F.took = now() - t0;
    F.prop = prop0 - g.prop;
    F.off = get(OC_PORT_RANGE);
    F.speed = oc::norm(g.v - oc::ringVel(now()));
    F.there = !g.crashed && g.autoMode == OC_AUTO_APPROACH && (int)al(OC_AL_REFUSED) == 0 && phase() == OC_AL_PH_NONE && F.off < 5 && F.speed < 0.2;
    return F;
}
void say(const char* what, const Leave& F) {
    std::printf("  %s: %s in %.0f s for %.0f kg, %.2f m off it at %.3f m/s; out along the path at %.0f s, away from its end at %.0f; at most %.2f m/s3, %.1f deg/s, %.2f g; %.0f m clear\n", what, F.there ? "at the hold point" : "NOT THERE",
                F.took, F.prop, F.off, F.speed, F.at[OC_AL_PH_CLIMB], F.at[OC_AL_PH_AWAY], *std::max_element(F.jerk, F.jerk + OC_AL_PH_AWAY + 1), *std::max_element(F.turn, F.turn + OC_AL_PH_AWAY + 1), F.push, F.clear);
}
bool landedAt(int pad) {   // brought down by the autoland from the fix, and at rest
    if (!toOrbit(PROP)) return false;
    oc::autolandAtFix(g, pad);
    fly();
    oc_step(100);
    CHECK(g.deck.onDeck && g.autoMode == OC_AUTO_OFF, "not down on pad %d", pad);
    return g.deck.onDeck;
}

// The way out that matches the way in: off each pad and out along the approach's path in the mirror, the same height and speed at
// its end, away from there to the hold point, and still there, the approach's crew holding it; as gently as it came, clear of
// everything by 30 m, and never sinking on the way.
void departsFromEachPad() {
    for (int pad = 0; pad < OC_DECK_PADS; ++pad) {
        if (!landedAt(pad)) return;
        CHECK(oc_autoland_depart() == 1 && phase() == OC_AL_PH_LIFT && (int)al(OC_AL_PAD) == pad, "not taken: %.0f, in %s", al(OC_AL_REFUSED), phaseName(phase()));
        const Leave F = leave();
        char what[24];
        std::snprintf(what, sizeof what, "from pad %d", pad);
        say(what, F);
        CHECK(F.there, "%.1f m off at %.2f m/s, mode %d, refused %.0f", F.off, F.speed, g.autoMode, al(OC_AL_REFUSED));
        CHECK(F.path < 0.5 && F.fast < 0.5 && std::fabs(F.fixUp) < 1 && std::fabs(F.fixFast) < 0.5, "%.2f m and %.2f m/s off the path; at its end %+.2f m, %+.2f m/s", F.path, F.fast, F.fixUp, F.fixFast);
        for (int p = OC_AL_PH_LIFT; p <= OC_AL_PH_AWAY; ++p) CHECK(F.at[p] >= 0 && F.jerk[p] < 1.25 && F.turn[p] < 6, "%s: at %.0f, %.2f m/s3, %.1f deg/s", phaseName(p), F.at[p], F.jerk[p], F.turn[p]);
        CHECK(F.push < 1.15 && F.sank < 0.1, "%.2f g, sinking %.2f m/s", F.push, F.sank);
        CHECK(F.clear >= 30, "%.0f m clear", F.clear);
        CHECK(F.prop < 1400 && F.took < 220, "%.0f kg in %.0f s", F.prop, F.took);
        oc_step(500);
        CHECK(get(OC_PORT_RANGE) < 5 && g.autoMode == OC_AUTO_APPROACH, "not held there: %.1f m off", get(OC_PORT_RANGE));
    }
}

// However it stands: landed by the deck's crew, its nose with the spin, it is turned about first, 20 m up; set down off the pads and
// askew, or hovering over the deck, it goes from there. In a wind too.
void departsHoweverItStands() {
    if (!toHold(PROP)) return;
    oc_auto(OC_AUTO_DECK);
    for (int i = 0; i < 400 && g.autoMode == OC_AUTO_DECK && !g.crashed; ++i) oc_step(50);
    CHECK(g.deck.onDeck, "the deck's crew is not down");
    const oc::State down = g;
    CHECK(oc_autoland_depart() == 1, "not taken: %.0f", al(OC_AL_REFUSED));
    Leave F = leave();
    say("landed by the deck's crew, nose with the spin", F);
    CHECK(F.there && F.turn[OC_AL_PH_LIFT] < 11 && F.jerk[OC_AL_PH_LIFT] < 1.25, "%.1f m off, %.1f deg/s", F.off, F.turn[OC_AL_PH_LIFT]);
    g = down;
    oc_ring_wind(5, OC_RING_WIND_MAX);
    CHECK(oc_autoland_depart() == 1, "in a wind, not taken: %.0f", al(OC_AL_REFUSED));
    F = leave();
    say("the same in the strongest wind", F);
    CHECK(F.there, "%.1f m off", F.off);
    const double at[][5] = {{-600, 30, 40, 0, 0}, {500, 18, -60, 0, 0}, {60, 60, 20, 4, 0}};   // from pad 1: along, up, across, going
    for (const double* p : at) {
        if (!toOrbit(3000)) return;
        putOver(1, p[0], p[1], p[2], p[3], 0, 0);
        oc_step(200);
        CHECK(oc_autoland_depart() == 1, "hovering, not taken: %.0f", al(OC_AL_REFUSED));
        F = leave();
        say("from a hover over the deck", F);
        CHECK(F.there && F.clear >= 30, "%.1f m off, %.0f m clear", F.off, F.clear);
        CHECK(*std::max_element(F.jerk, F.jerk + OC_AL_PH_AWAY + 1) < 1.5, "%.2f m/s3", *std::max_element(F.jerk, F.jerk + OC_AL_PH_AWAY + 1));
    }
}

// Refused, it changes nothing but the reason it gives, and the flight goes on bit for bit.
void refusedToLeaveChangesNothing() {
    struct Case { const char* what; int why; void (*set)(); };
    const Case cases[] = {
        {"on a pad of the roofed Ring", OC_AL_NO_ROOFED, [] { oc_reset(LAT, LON, HDG); oc_world(OC_WORLD_ROOFED); while (get(OC_PHASE) != OC_PH_ORBIT) oc_step(10); oc_step(250); oc_auto(OC_AUTO_DECK); for (int i = 0; i < 1500 && !g.deck.onDeck; ++i) oc_step(50); oc_step(200); }},
        {"in orbit", OC_DECK_NO_NOT_DOWN, [] { toOrbit(PROP); }},
        {"on the final", OC_DECK_NO_NOT_DOWN, [] { if (!toOrbit(PROP)) return; oc::autolandAtFix(g, 1); oc_step(500); }},
        {"docked", OC_DECK_NO_DOCKED, [] { if (!toHold(PROP)) return; oc_auto(OC_AUTO_DOCK); for (int i = 0; i < 1500 && !g.dock.held; ++i) oc_step(50); oc_step(200); }},
        {"hovering, but turning", OC_DECK_NO_NOT_DOWN, [] { if (!toOrbit(PROP)) return; putOver(1, 0, 40, 0, 0, 0, 0); g.w.x += 0.2; }},
        {"on a pad with too little left", OC_AL_NO_RESERVE, [] { if (landedAt(1)) g.prop = 1500; }},
        {"crashed", OC_DECK_NO_CRASHED, [] { oc_reset(LAT, LON, HDG); oc_world(OC_WORLD_OPEN); g.crashed = 1; oc_step(1); }},
    };
    for (const Case& c : cases) {
        c.set();
        static oc::State before, was;
        static oc::Controls hands;
        before = g;
        hands = oc::hands;
        for (int i = 0; i < 300; ++i) oc_step(1);
        const unsigned end = oc_hash();
        g = before;
        oc::hands = hands;
        CHECK(oc_autoland_depart() == 0 && (int)al(OC_AL_REFUSED) == c.why, "%s: taken, or for %.0f and not %d", c.what, al(OC_AL_REFUSED), c.why);
        was = g;
        was.autoland.refused = before.autoland.refused;
        CHECK(std::memcmp(&was, &before, sizeof was) == 0, "%s: something else of the state changed", c.what);
        g.autoland.refused = before.autoland.refused;
        for (int i = 0; i < 300; ++i) oc_step(1);
        CHECK(oc_hash() == end, "%s: another flight for having asked", c.what);
    }
    std::printf("  refused %d ways, each with its reason, and each flight goes on bit for bit\n", (int)(sizeof cases / sizeof cases[0]));
}

// Stopped and taken up again on its legs, on the path, choosing its plan, in the coast and stopping, it is the same flight.
void theWayOutReplays() {
    if (!landedAt(2)) return;
    oc_deck_disturb(-0.01, 0.01, 0.1, 0.3, 0.05, 11);
    CHECK(oc_autoland_depart() == 1, "not taken");
    static oc::State stops[5];
    size_t at[5];
    const char* names[5] = {"on its legs", "on the path", "choosing its plan", "in the coast", "coming to its stop"};
    bool did[5] = {};
    std::vector<unsigned> hashes;
    const double t0 = now();
    while (now() - t0 < 600 && !g.crashed && g.autoMode == OC_AUTO_AUTOLAND) {
        const int p = phase();
        const bool is[5] = {p == OC_AL_PH_LIFT && g.deck.onDeck && now() - t0 > 1, p == OC_AL_PH_CLIMB && now() - t0 > 40, g.autoland.search > 3 && g.autoland.search < 9, p == OC_AL_PH_AWAY && g.autoland.coasted == 1,
                            p == OC_AL_PH_AWAY && g.autoland.coasted == 1 && g.thr > 0.05};
        for (int i = 0; i < 5; ++i) if (is[i] && !did[i]) { did[i] = true; stops[i] = g; at[i] = hashes.size(); }
        oc_step(1);
        hashes.push_back(oc_hash());
    }
    const oc::Controls hands = oc::hands;
    for (int i = 0; i < 5; ++i) {
        CHECK(did[i], "never %s", names[i]);
        if (!did[i]) continue;
        oc_reset(LAT, LON, HDG);
        oc_step(2000 + 700 * i);
        g = stops[i];
        oc::hands = hands;
        size_t same = 0;
        for (size_t k = at[i]; k < hashes.size(); ++k) { oc_step(1); if (oc_hash() != hashes[k]) break; ++same; }
        std::printf("  taken up %s, %zu of %zu steps the same\n", names[i], same, hashes.size() - at[i]);
        CHECK(same == hashes.size() - at[i], "taken up %s it parts from the flight after %zu steps", names[i], same);
    }
}

// Asked for as onto a carrier it comes down the same path tighter and faster, for a crew strapped in: to each pad inside every
// tolerance, a minute sooner than an airliner and on three quarters of the propellant, under a g and a half; it waves off as the
// other does and lands from there; taken over by hand its pilot is given the airliner's cues; and it is kept until it is changed,
// which it cannot be on the way.
void ontoACarrier() {
    if (!toHold(PROP)) return;
    static oc::State hold;
    hold = g;
    oc_auto(OC_AUTO_AUTOLAND);
    const Flight slow = fly();
    for (int pad = 0; pad < OC_DECK_PADS; ++pad) {
        g = hold;
        oc_autoland_pad(pad);
        CHECK(oc_autoland_manner(OC_AL_CARRIER) == OC_AL_CARRIER && oc_autoland_manner(7) == OC_AL_CARRIER, "not taken");
        oc_auto(OC_AUTO_AUTOLAND);
        oc_step(100);
        CHECK(oc_autoland_manner(OC_AL_AIRLINER) == OC_AL_CARRIER, "changed on the way");
        const double said = 2 + al(OC_AL_TIME), need = al(OC_AL_PROP_NEED), had = g.prop;
        const Flight F = fly();
        const double jerk = *std::max_element(F.jerk, F.jerk + 10), turn = *std::max_element(F.turn, F.turn + 10);
        say("as onto a carrier", F);
        std::printf("    at the fix after %.0f s, %.2f m and %.2f m/s off it; on the final within %.2f m, %.2f m/s; it said %.0f s and %.0f kg\n", 2 + F.at[OC_AL_PH_FINAL], std::hypot(F.fixUp, F.fixSide), F.fixFast, F.up, F.fast, said, need);
        CHECK(F.landed && F.pad == pad && F.waved == 0, "pad %d: verdict %d, waved off %d", pad, F.verdict, F.waved);
        CHECK(F.took + 2 < slow.took - 50 && F.prop < 0.8 * slow.prop, "%.0f s and %.0f kg against %.0f and %.0f", F.took + 2, F.prop, slow.took, slow.prop);
        CHECK(F.push < 1.5 && jerk < 3 && turn < 13 && F.seat < 8 && F.bank < 1.5, "%.2f g, %.2f m/s3, %.1f deg/s, %.1f deg off the seats, the wings %.2f", F.push, jerk, turn, F.seat, F.bank);
        CHECK(F.up < 3 && F.side < 3 && F.fast < 3, "off the path by %.2f m, %.2f m, %.2f m/s", F.up, F.side, F.fast);
        CHECK(std::fabs(said - (F.took + 2)) < 4 && std::fabs(need / (had - g.prop) - 1) < 0.05, "it said %.1f s and %.0f kg, and took %.1f and %.0f", said, need, F.took + 2, had - g.prop);
        CHECK(oc_autoland_manner(-1) == OC_AL_CARRIER, "not kept");
    }
    // off the path, and by hand
    const struct { double at, up, side, sink; int why; } shoves[] = {{8, -18, 0, 0, OC_AL_WO_PATH}, {30, 0, 25, 0, OC_AL_WO_LINE}, {36, -16, 0, 2, OC_AL_WO_PATH}};
    for (const auto& s : shoves) {
        if (!toOrbit(PROP)) return;
        oc_autoland_manner(OC_AL_CARRIER);
        CHECK(oc::autolandAtFix(g, 1), "not at the fix");
        oc_step((int)(s.at / OC_DT));
        const Where w = where();
        g.r = g.r - w.out * s.up + oc::ring.axis * s.side;
        g.v = g.v + w.out * s.sink;
        double low = 1e9;
        while (phase() != OC_AL_PH_HOVER && !g.crashed && g.autoMode == OC_AUTO_AUTOLAND) { oc_step(1); low = std::fmin(low, where().h); }
        const Flight F = fly();
        std::printf("  shoved off it %2.0f s past the fix: waved off for %d, no lower than %.0f m, %s\n", s.at, F.waved, low, F.landed ? "down" : "NOT DOWN");
        CHECK(F.waved == s.why && F.landed && low > 15, "waved off for %d, down to %.0f m, verdict %d", F.waved, low, F.verdict);
    }
    if (!toOrbit(PROP)) return;
    oc_autoland_manner(OC_AL_CARRIER);
    oc::autolandAtFix(g, 1);
    oc_step(500);
    const double ref = al(OC_AL_SPEED_REF);
    oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0);
    oc_auto(OC_AUTO_OFF);
    oc_sas(OC_SAS_DECK);
    oc_step(1);
    CHECK(al(OC_AL_FD_VALID) == 1 && al(OC_AL_SPEED_REF) < ref - 10 && -al(OC_AL_FD_ALONG) < ref - 10, "by hand it is asked for %.1f m/s, the carrier's being %.1f", al(OC_AL_SPEED_REF), ref);
}

// Every field of the autoland's state is in the hash (autoland_state.h), and so in the replay: changed alone by the least that
// changes it, the hash moves. And of the director's copy of it, while it flies the capture on.
struct Field { const char* name; double* d; int* i; };
void fieldsOf(oc::AutolandState& k, std::vector<Field>& f) {
    auto D = [&](const char* n, double* p) { f.push_back({n, p, nullptr}); };
    auto I = [&](const char* n, int* p) { f.push_back({n, nullptr, p}); };
    I("phase", &k.phase); I("refused", &k.refused); I("pad", &k.pad); I("chosen", &k.chosen); I("waved", &k.waved); I("calm", &k.calm); I("wild", &k.wild); I("out", &k.out); I("leaving", &k.leaving); I("manner", &k.manner); D("from", &k.from); D("prop0", &k.prop0); D("tau", &k.tau); D("level", &k.level);
    for (int j = 0; j < 3; ++j) { D("off", &k.off[j]); D("offV", &k.offV[j]); D("offA", &k.offA[j]); D("fb", &k.fb[j]); }
    D("last.x", &k.last.x); D("last.y", &k.last.y); D("last.z", &k.last.z); D("att.w", &k.att.w); D("att.x", &k.att.x); D("att.y", &k.att.y); D("att.z", &k.att.z);
    D("turn.x", &k.turn.x); D("turn.y", &k.turn.y); D("turn.z", &k.turn.z); I("turning", &k.turning);
    I("plan.n", &k.plan.n); D("plan.t0", &k.plan.t0); D("plan.tf", &k.plan.tf); D("plan.cost", &k.plan.cost); D("planEnd", &k.planEnd); D("planNext", &k.planNext); D("quiet", &k.quiet);
    I("side", &k.side); I("coasted", &k.coasted); I("planSolves", &k.planSolves); I("planFails", &k.planFails); I("planStatus", &k.planStatus);
    I("search", &k.search); I("tries", &k.tries); D("gsA", &k.gsA); D("gsB", &k.gsB); D("gsC", &k.gsC); D("gsD", &k.gsD); D("gsJc", &k.gsJc); D("gsJd", &k.gsJd); D("gsBest", &k.gsBest); D("gsAt", &k.gsAt);
    D("st0", &k.st0); D("sm0", &k.sm0); D("sr0.x", &k.sr0.x); D("sr0.y", &k.sr0.y); D("sr0.z", &k.sr0.z); D("sv0.x", &k.sv0.x); D("sv0.y", &k.sv0.y); D("sv0.z", &k.sv0.z);
    for (int j = 0; j <= oc::PLAN_MAX; ++j) {
        D("plan.t", &k.plan.t[j]); D("plan.z", &k.plan.z[j]);
        if (j < oc::PLAN_MAX) D("plan.sigma", &k.plan.sigma[j]);
        for (int i = 0; i < 3; ++i) { D("plan.r", &k.plan.r[j][i]); D("plan.v", &k.plan.v[j][i]); if (j < oc::PLAN_MAX) D("plan.u", &k.plan.u[j][i]); }
    }
}
void hashCoversTheAutoland() {
    static_assert(sizeof(oc::AutolandState) == 4384, "autoland_state.h has changed: list its fields in fieldsOf");
    if (!toHold(PROP)) return;
    oc_auto(OC_AUTO_AUTOLAND);
    oc_step(3000);
    CHECK(phase() == OC_AL_PH_CAPTURE, "not in the coast");
    for (int copy = 0; copy < 2; ++copy) {
        if (copy) { oc_auto(OC_AUTO_OFF); oc_step(50); CHECK(g.fd.land.flown == 1 && g.fd.source == 3, "the director is not flying the capture on"); }
        std::vector<Field> fields;
        fieldsOf(copy ? g.fd.land : g.autoland, fields);
        const unsigned h0 = oc_hash();
        int missed = 0;
        for (const Field& f : fields) {
            unsigned h;
            if (f.d) { const double v = *f.d; *f.d = std::nextafter(v, 1e300); h = oc_hash(); *f.d = v; }
            else { const int v = *f.i; *f.i = v ^ 1; h = oc_hash(); *f.i = v; }
            if (h == h0) { std::printf("  %s is not in the hash\n", f.name); ++missed; }
        }
        std::printf("  %zu fields of %s changed alone: %d left the hash as it was\n", fields.size(), copy ? "the director's copy" : "the autoland's", missed);
        CHECK(missed == 0 && oc_hash() == h0, "%d missed", missed);
    }
}

// ---- the pools ------------------------------------------------------------------------------------------------

// Draws as the deck's pools have them (test_deck.cpp): the drive's thrust and the mass each wrong by 2 % (held to three
// sigma), the swivel behind by up to 0.3 s, the navigation 0.3 m and 0.05 m/s wrong; the craft up to 50 m and 0.5 m/s off the
// hold point on each axis; and besides, any moment of the Ring's turn, any pad, 300 kg more or less propellant.
struct Mix {
    unsigned long long x;
    double u() { x += 0x9e3779b97f4a7c15ULL; unsigned long long z = x; z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL; z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL; z ^= z >> 31; return ((z >> 11) + 0.5) / 9007199254740992.0; }
    double in(double a) { return (2 * u() - 1) * a; }
    double normal(double s) { const double a = u(), b = u(); return oc::clampd(std::sqrt(-2 * std::log(a)) * std::cos(2 * PI * b), -3, 3) * s; }
};
struct Pool { int n = 0, landed = 0, waved = 0, crashed = 0, fails = 0; double kg = 0, kgMost = 0, s = 0, sMost = 0, up = 0, side = 0, fast = 0, sink = 0, drift = 0, off = 0, tilt = 0, jerk = 0, turn = 0, push = 0, fix = 0, fixV = 0; };

// Wilson's interval for k of n at 95 %.
void wilson(int k, int n, double* lo, double* hi) {
    const double z = 1.959964, p = (double)k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), w = z * std::sqrt(p * (1 - p) / n + z * z / (4.0 * n * n));
    *lo = (c - w) / d;
    *hi = (c + w) / d;
}

Pool flyPool(int from, int n) {
    Pool P;
    if (!toHold(PROP)) return P;
    static oc::State hold;
    hold = g;
    for (int id = from; id < from + n; ++id) {
        g = hold;
        Mix m{(unsigned long long)id * 7919u + 13};
        oc_step((int)(m.u() * 7100));   // some way into the Ring's turn of 142 s
        const double thrust = m.normal(0.02), mass = m.normal(0.02), lag = 0.3 * m.u();
        g.r = g.r + V3{m.in(50), m.in(50), m.in(50)};
        g.v = g.v + V3{m.in(0.5), m.in(0.5), m.in(0.5)};
        g.prop = PROP + m.in(300);
        oc_autoland_pad(id % OC_DECK_PADS);
        oc_deck_disturb(thrust, mass, lag, 0.3, 0.05, (unsigned)id);
        oc_auto(OC_AUTO_AUTOLAND);
        if (g.autoMode != OC_AUTO_AUTOLAND) { std::printf("  draw %d refused, %.0f\n", id, al(OC_AL_REFUSED)); ++P.n; continue; }
        const Flight F = fly();
        ++P.n;
        P.landed += F.landed;
        P.crashed += g.crashed != 0;
        P.waved += F.waved != 0;
        P.fails += g.autoland.planFails;
        P.kg += F.prop; P.kgMost = std::fmax(P.kgMost, F.prop);
        P.s += F.took; P.sMost = std::fmax(P.sMost, F.took);
        P.up = std::fmax(P.up, F.up); P.side = std::fmax(P.side, F.side); P.fast = std::fmax(P.fast, F.fast);
        P.fix = std::fmax(P.fix, std::hypot(F.fixUp, F.fixSide)); P.fixV = std::fmax(P.fixV, std::fabs(F.fixFast));
        P.sink = std::fmax(P.sink, F.sink); P.drift = std::fmax(P.drift, F.drift); P.off = std::fmax(P.off, F.off); P.tilt = std::fmax(P.tilt, F.tilt);
        P.jerk = std::fmax(P.jerk, *std::max_element(F.jerk, F.jerk + 10)); P.turn = std::fmax(P.turn, *std::max_element(F.turn, F.turn + 10)); P.push = std::fmax(P.push, F.push);
        if (!F.landed) std::printf("  draw %d NOT LANDED: verdict %d, crashed %d, waved off %d, sink %.2f, drift %.2f, %.2f m off, %.2f deg, in %s\n", id, F.verdict, g.crashed, F.waved, F.sink, F.drift, F.off, F.tilt, phaseName(phase()));
    }
    double lo, hi;
    wilson(P.landed, P.n, &lo, &hi);
    std::printf("  draws %d to %d: %d of %d land (%.1f to %.1f %% at 95), %d wave off, %d crash, %d plans fail; %.0f kg on the mean and %.0f at most, %.0f s and %.0f\n", from, from + n - 1, P.landed, P.n, lo * 100, hi * 100,
                P.waved, P.crashed, P.fails, P.kg / P.n, P.kgMost, P.s / P.n, P.sMost);
    std::printf("  the worst of all: at the fix %.1f m and %.2f m/s; on the final %.2f m, %.2f m across, %.2f m/s; the touch %.2f m/s, drift %.2f, %.2f m off, %.2f deg; %.2f m/s3, %.1f deg/s, %.2f g\n", P.fix, P.fixV, P.up, P.side,
                P.fast, P.sink, P.drift, P.off, P.tilt, P.jerk, P.turn, P.push);
    return P;
}
void judge(const Pool& P) {
    CHECK(P.n > 0 && P.landed == P.n, "%d of %d", P.landed, P.n);
    CHECK(P.up < 6 && P.side < 6 && P.fast < 6, "RA9 in the pools: %.2f m, %.2f m, %.2f m/s", P.up, P.side, P.fast);
    CHECK(P.jerk < 2 && P.turn < 7 && P.push < 1.25, "comfort in the pools: %.2f m/s3, %.1f deg/s, %.2f g", P.jerk, P.turn, P.push);
}

// The way out with the drive, the mass, the swivel and the navigation wrong as in the pools, and a wind of any strength.
void departsWithEverythingWrong() {
    if (!landedAt(1)) return;
    static oc::State down;
    down = g;
    int there = 0;
    const int n = 40;
    double off = 0, path = 0, jerk = 0, turn = 0, clear = 200, kg = 0, kgMost = 0, sank = 0;
    for (int id = 1; id <= n; ++id) {
        g = down;
        Mix m{(unsigned long long)id * 7919u + 13};
        oc_step((int)(m.u() * 7100));
        const double thrust = m.normal(0.02), mass = m.normal(0.02), lag = 0.3 * m.u();
        g.prop = 2600 + m.in(300);
        oc_deck_disturb(thrust, mass, lag, 0.3, 0.05, (unsigned)id);
        oc_ring_wind((unsigned)id, OC_RING_WIND_MAX * m.u());
        if (oc_autoland_depart() != 1) { std::printf("  draw %d refused, %.0f\n", id, al(OC_AL_REFUSED)); continue; }
        const Leave F = leave();
        there += F.there;
        if (!F.there) std::printf("  draw %d NOT THERE: %.1f m off at %.2f m/s, mode %d, refused %.0f, crashed %d\n", id, F.off, F.speed, g.autoMode, al(OC_AL_REFUSED), g.crashed);
        off = std::fmax(off, F.off); path = std::fmax(path, F.path); clear = std::fmin(clear, F.clear); kg += F.prop; kgMost = std::fmax(kgMost, F.prop); sank = std::fmax(sank, F.sank);
        for (int p = OC_AL_PH_LIFT; p <= OC_AL_PH_AWAY; ++p) jerk = std::fmax(jerk, F.jerk[p]), turn = std::fmax(turn, F.turn[p]);
    }
    std::printf("  %d of %d reach the hold point: %.1f m off it at the worst, %.2f m off the path, %.0f m clear, sinking %.2f m/s, %.2f m/s3, %.1f deg/s; %.0f kg on the mean and %.0f at most\n", there, n, off, path, clear, sank, jerk, turn, kg / n, kgMost);
    CHECK(there == n && clear >= 30 && path < 6 && jerk < 2 && turn < 7, "%d of %d", there, n);
}

// The carrier's way in with the pools' errors, and a wind of any strength besides.
void ontoACarrierWithEverythingWrong() {
    if (!toHold(PROP)) return;
    static oc::State hold;
    hold = g;
    Pool P;
    for (int id = 1; id <= 40; ++id) {
        g = hold;
        Mix m{(unsigned long long)id * 7919u + 13};
        oc_step((int)(m.u() * 7100));
        const double thrust = m.normal(0.02), mass = m.normal(0.02), lag = 0.3 * m.u();
        g.r = g.r + V3{m.in(50), m.in(50), m.in(50)};
        g.v = g.v + V3{m.in(0.5), m.in(0.5), m.in(0.5)};
        g.prop = PROP + m.in(300);
        oc_autoland_pad(id % OC_DECK_PADS);
        oc_autoland_manner(OC_AL_CARRIER);
        oc_deck_disturb(thrust, mass, lag, 0.3, 0.05, (unsigned)id);
        oc_ring_wind((unsigned)id, OC_RING_WIND_MAX * m.u());
        oc_auto(OC_AUTO_AUTOLAND);
        const Flight F = fly();
        ++P.n;
        P.landed += F.landed;
        P.crashed += g.crashed != 0;
        P.waved += F.waved != 0;
        P.kg += F.prop; P.s += F.took; P.sMost = std::fmax(P.sMost, F.took);
        P.up = std::fmax(P.up, F.up); P.side = std::fmax(P.side, F.side); P.fast = std::fmax(P.fast, F.fast); P.sink = std::fmax(P.sink, F.sink); P.off = std::fmax(P.off, F.off);
        P.push = std::fmax(P.push, F.push); P.jerk = std::fmax(P.jerk, *std::max_element(F.jerk, F.jerk + 10)); P.turn = std::fmax(P.turn, *std::max_element(F.turn, F.turn + 10));
        if (!F.landed) std::printf("  draw %d NOT LANDED: verdict %d, crashed %d, waved off %d, sink %.2f, %.2f m off, in %s\n", id, F.verdict, g.crashed, F.waved, F.sink, F.off, phaseName(phase()));
    }
    std::printf("  %d of %d land, %d wave off; %.0f kg and %.0f s on the mean, %.0f s at most; on the final %.2f m, %.2f m across, %.2f m/s off; the touch at %.2f m/s, %.2f m off; %.2f m/s3, %.1f deg/s, %.2f g\n", P.landed, P.n, P.waved, P.kg / P.n, P.s / P.n, P.sMost,
                P.up, P.side, P.fast, P.sink, P.off, P.jerk, P.turn, P.push);
    CHECK(P.landed == P.n && P.crashed == 0, "%d of %d", P.landed, P.n);
    CHECK(P.up < 6 && P.side < 6 && P.fast < 6 && P.push < 1.7, "%.2f m, %.2f m, %.2f m/s, %.2f g", P.up, P.side, P.fast, P.push);
}

// RA8 in the pools: the development pool, which the autoland was tuned on.
void monteCarloDevelopment() { judge(flyPool(1, 100)); }
// And one held out: draws no pool of the sketch's had flown, flown once, with the autoland settled, and reported as they came
// (README.md).
void monteCarloHeldOut() { judge(flyPool(40001, 100)); }

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"refused_changes_nothing", refusedChangesNothing},
    {"keeps_the_reserve", keepsTheReserve},
    {"the_schedule_holds_the_lean", theScheduleHoldsTheLean},
    {"the_ramped_plan_is_the_motion", theRampedPlanIsTheMotion},
    {"lands_on_each_pad", landsOnEachPad},
    {"tracks_the_path", tracksThePath},
    {"clears_the_ring", clearsTheRing},
    {"the_air_comes_at_fifty_metres", theAirComesAtFiftyMetres},
    {"comfort", comfort},
    {"replays_bit_for_bit", replaysBitForBit},
    {"waves_off_and_lands", wavesOffAndLands},
    {"from_anywhere", fromAnywhere},
    {"from_all_over_the_wheel", fromAllOverTheWheel},
    {"looked_at_before_it_is_flown", lookedAtBeforeItIsFlown},
    {"joined_part_way", joinedPartWay},
    {"called_in_the_middle_of_something", calledInTheMiddleOfSomething},
    {"thrown_about_it_is_steadied", thrownAboutItIsSteadied},
    {"looked_at_to_the_hold_point", lookedAtToTheHoldPoint},
    {"lands_in_a_wind", landsInAWind},
    {"a_roof_put_back_ends_it", aRoofPutBackEndsIt},
    {"a_pad_by_choice", aPadByChoice},
    {"what_it_says_comes_true", whatItSaysComesTrue},
    {"flown_by_hand_on_the_cues", flownByHandOnTheCues},
    {"the_director_flies_the_capture_on", theDirectorFliesTheCaptureOn},
    {"departs_from_each_pad", departsFromEachPad},
    {"departs_however_it_stands", departsHoweverItStands},
    {"refused_to_leave_changes_nothing", refusedToLeaveChangesNothing},
    {"the_way_out_replays", theWayOutReplays},
    {"departs_with_everything_wrong", departsWithEverythingWrong},
    {"onto_a_carrier", ontoACarrier},
    {"onto_a_carrier_with_everything_wrong", ontoACarrierWithEverythingWrong},
    {"hash_covers_the_autoland", hashCoversTheAutoland},
    {"monte_carlo_development", monteCarloDevelopment},
    {"monte_carlo_held_out", monteCarloHeldOut},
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
