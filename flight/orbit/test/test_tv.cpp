// Thrust vectoring's tests (orbit_tv.h), and the air's past the burst, which every flight has (orbit_core.cpp). The
// figures are flown by a script that looks where the nose points and moves the stick as a person on a keyboard would, all
// the way or not at all; and each is flown again with the same stick under the normal law, which refuses it. Run one by
// name or all; ctest runs each line below that reads "// TEST: <name>". MIT.
//
// TEST: off_changes_nothing
// TEST: the_crew_flies_on
// TEST: attack_past_the_stall
// TEST: below_the_burst_the_old_air
// TEST: the_air_past_the_burst
// TEST: the_bells_push_on_their_arm
// TEST: each_stick_its_own_axis
// TEST: the_nose_to_ninety_and_back
// TEST: turned_back_in_less_room
// TEST: right_round_on_the_level
// TEST: stands_on_its_thrust
// TEST: left_climbing_it_stands
// TEST: stands_however_it_is_left
// TEST: into_a_flat_spin_and_out
// TEST: the_wing_bears_no_more
// TEST: lets_go_and_says_why
// TEST: back_from_anywhere
// TEST: back_from_any_height
// TEST: a_crew_called_in_a_figure
// TEST: the_crew_home_called_in_a_figure
// TEST: turned_by_its_bells_in_space
// TEST: in_the_rings_air
// TEST: too_low_to_stand
// TEST: hash_covers_the_mode
// TEST: the_same_twice_and_resumed
// TEST: any_stick_at_all

#include "../core/orbit_core.h"
#include "../core/orbit_return.h"
#include "../core/orbit_ring_air.h"
#include "../core/orbit_tv.h"
#include "../core/internal.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <functional>
#include <limits>
#include <utility>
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

double tv(int i) { return oc_tv_out()[i]; }

// A pilot's climb by hand, with the mode never touched, or switched on and off again before it: one flight, one hash.
void offChangesNothing() {
    unsigned hash[2];
    double flown[2][OC_COUNT];
    for (int touched = 0; touched < 2; ++touched) {
        oc_reset(LAT, LON, HDG);
        if (touched) { oc_tv(1); CHECK(tv(OC_TV_ON) == 1, "not on"); oc_tv(0); }
        oc_auto(OC_AUTO_OFF);
        for (int k = 0; k < 90; ++k) {   // 90 s: the roll, a climbing turn
            oc_controls(k < 25 ? 0 : 0.35, k > 50 ? 0.2 : 0, 0, 1, 0, 0, 0, k < 40, 0);
            oc_step(50);
        }
        hash[touched] = oc_hash();
        std::memcpy(flown[touched], oc_out(), sizeof flown[touched]);
    }
    CHECK(get(OC_ALT) > 500 && get(OC_CRASHED) == 0, "not flying: %g m", get(OC_ALT));
    CHECK(hash[0] == hash[1] && std::memcmp(flown[0], flown[1], sizeof flown[0]) == 0, "%08x against %08x", hash[0], hash[1]);
    unsigned h = 1998;
    oc::tvHash(oc::g, h);
    CHECK(h == 1998, "off, it still puts something in the hash");
}

// On, with the crew flying: the mode is the pilot's, so the crew's flight is the same, and the readout says who flies.
void theCrewFliesOn() {
    double flown[2][OC_COUNT];
    for (int on = 0; on < 2; ++on) {
        oc_reset(LAT, LON, HDG);
        oc_tv(on);
        oc_step(10000);
        std::memcpy(flown[on], oc_out(), sizeof flown[on]);
        if (on) CHECK(tv(OC_TV_ON) == 1 && tv(OC_TV_FLYING) == 0 && tv(OC_TV_WHY) == OC_TV_NO_CREW, "on %g, flying %g, why %g", tv(OC_TV_ON), tv(OC_TV_FLYING), tv(OC_TV_WHY));
    }
    CHECK(std::memcmp(flown[0], flown[1], sizeof flown[0]) == 0, "the crew's flight is another with the mode on");
    oc_reset(LAT, LON, HDG);
    CHECK(tv(OC_TV_ON) == 0, "a new flight starts with the mode on");
}

// The attack it reads out is the whole angle between the nose and the way through the air, any way round: the core's
// own alpha while the nose is ahead, and on past 90 degrees to a craft flying backward.
void attackPastTheStall() {
    oc_reset(LAT, LON, HDG);
    oc_step(5000);
    const double alpha = get(OC_ALPHA_DEG), beta = get(OC_BETA_DEG), D2R = oc::D2R;
    const double want = std::acos(std::cos(alpha * D2R) * std::cos(beta * D2R)) / D2R;
    CHECK(std::fabs(tv(OC_TV_ATTACK_DEG) - want) < 1e-6, "%.9f against %.9f", tv(OC_TV_ATTACK_DEG), want);
    const oc::Local L = oc::localOf(oc::g);
    const V3 air = oc::rot(oc::g.q, L.vAirBody);
    for (double turn : {30.0, 90.0, 135.0, 180.0}) {   // the craft turned about its wings until the nose is that far off its way
        const V3 x = oc::unit(air), y = oc::unit(oc::cross(x, L.up)), nose = oc::rotateAbout(x, y, turn * D2R);
        const oc::Q was = oc::g.q;
        oc::g.q = oc::fromAxes(nose, y, oc::cross(nose, y));
        oc::writeOut();
        CHECK(std::fabs(tv(OC_TV_ATTACK_DEG) - turn) < 1e-5, "turned %g degrees it reads %.7f", turn, tv(OC_TV_ATTACK_DEG));
        oc::g.q = was;
    }
}

// ---- the air ------------------------------------------------------------------------------------

using oc::D2R;
using oc::R2D;

// The unit way through the air at an attack and a sideslip, body axes.
V3 wayAt(double alpha, double beta) { return {std::cos(alpha) * std::cos(beta), std::sin(beta), std::sin(alpha) * std::cos(beta)}; }

// Up to the burst the air is what it was before there was one, to the last bit: so is every flight that stays there. The
// old expressions are written out here, from Polhamus's and the impact flow's as the core had them.
void belowTheBurstTheOldAir() {
    long looked = 0, off = 0;
    const V3 w{0.7, -0.4, 0.3};
    for (double mach : {0.05, 0.3, 0.9, 1.2, 1.49, 1.5, 2.0, 3.3, 4.6, 6.0})
        for (double deg = -180; deg <= 180; deg += 0.5) {
            if (std::fabs(deg) > (mach < 4.5 ? 34 : 45)) continue;   // the flight home holds forty degrees from Mach 4.75 up, and there the old air holds further
            for (double slip : {-90.0, -45.0, -20.0, -7.0, 0.0, 3.0, 20.0, 60.0}) {
                if (std::fabs(slip) > 20) continue;
                const double a = deg * D2R, b = slip * D2R, sa = std::sin(a), ca = std::cos(a);
                double cl0, cd0;
                oc::liftDrag(0, mach, &cl0, &cd0);
                const double cls = oc::KP_LIFT * sa * ca * std::fabs(ca) + oc::KV_LIFT * std::fabs(sa) * sa * ca;
                const double cds = oc::KP_LIFT * sa * sa * std::fabs(ca) + oc::KV_LIFT * std::fabs(sa * sa * sa);
                const double cn = 2 * sa * std::fabs(sa), hyper = oc::clampd((mach - 1.5) / 3.5, 0, 1);
                const double wantL = (1 - hyper) * cls + hyper * cn * ca, wantD = cd0 + (1 - hyper) * cds + hyper * std::fabs(cn * sa);
                double cl, cd;
                oc::liftDrag(a, mach, &cl, &cd);
                const V3 way = wayAt(a, b), across = oc::unit(oc::cross(V3{0, 1, 0}, way));
                const V3 wantF = way * (-wantD) + across * wantL + V3{0, oc::CY_BETA * b, 0}, f = oc::airForce(a, b, mach, way);
                const double q = 5000, v = 130, k = 1.0 / (2 * v);
                const V3 wantM{q * oc::S_REF * oc::SPAN * (oc::CL_BETA * b + oc::CL_P * w.x * oc::SPAN * k),
                               q * oc::S_REF * oc::CHORD * (oc::CM_ALPHA * std::sin(a) + oc::CM_Q * w.y * oc::CHORD * k),
                               q * oc::S_REF * oc::SPAN * (oc::CN_BETA * b + oc::CN_R * w.z * oc::SPAN * k)};
                const V3 m = oc::airMoment(q, v, a, b, mach, w), grip = oc::surfaceGrip(a, b, mach);
                const bool same = cl == wantL && cd == wantD && std::memcmp(&f, &wantF, sizeof f) == 0 && std::memcmp(&m, &wantM, sizeof m) == 0 && grip.x == 1 && grip.y == 1 && grip.z == 1;
                ++looked;
                if (!same && ++off <= 3) std::printf("  Mach %.2f attack %.1f slip %.0f: lift %.17g against %.17g\n", mach, deg, slip, cl, wantL);
            }
        }
    std::printf("  %ld directions and speeds, %ld not the old air's\n", looked, off);
    CHECK(looked > 7000 && off == 0, "%ld of %ld", off, looked);
}

// Past it, all the way round: the lift stops growing in the thirties and falls to a plate's; the air never drives the craft
// along and never spins it up; its moment always turns the nose to the wind, so there is no attack to be locked in; the
// left is the right's mirror; and nothing jumps as the wind goes round.
void theAirPastTheBurst() {
    double best = 0, at = 0, cl, cd, cl0, cd0;
    for (double deg = 0; deg <= 90; deg += 0.25) { oc::liftDrag(deg * D2R, 0.3, &cl, &cd); if (cl > best) { best = cl; at = deg; } }
    oc::liftDrag(0, 0.3, &cl0, &cd0);
    double cl60, cl90, cd60, cd90;
    oc::liftDrag(60 * D2R, 0.3, &cl60, &cd60);
    oc::liftDrag(90 * D2R, 0.3, &cl90, &cd90);
    std::printf("  the most lift %.2f at %.1f degrees; at 60, %.2f; broadside a drag of %.2f\n", best, at, cl60, cd90);
    CHECK(at > 30 && at < 40 && best > 1.3 && best < 1.9, "%.2f at %.1f", best, at);
    CHECK(cl60 < 0.5 * best && std::fabs(cl90) < 1e-9, "%.2f, %.2f", cl60, cl90);
    CHECK(cd90 > 1.05 && cd90 < 1.25, "a plate of the wing's proportions has 1.1 to 1.2 (docs/provenance.md, 1h), not %.3f", cd90);
    long looked = 0, driven = 0, away = 0, spun = 0, lopsided = 0, gripped = 0;
    double worstJump = 0, jumpA = 0, jumpB = 0;
    for (double mach : {0.2, 0.8, 1.2, 1.4, 2.5})
        for (double deg = -180; deg < 180; deg += 1)
            for (double slip = -89.5; slip < 90; slip += 3) {
                const double a = deg * D2R, b = slip * D2R;
                const V3 way = wayAt(a, b), f = oc::airForce(a, b, mach, way), m = oc::airMoment(1, 100, a, b, mach, V3{0, 0, 0}), g = oc::surfaceGrip(a, b, mach);
                ++looked;
                if (oc::dot(f, way) >= 0) ++driven;
                const V3 toWind = oc::cross(V3{1, 0, 0}, way);   // the turn that brings the nose to the way the craft goes
                if (oc::norm(toWind) > 0.03 && oc::dot(m, toWind) <= 0) ++away;
                const V3 mf = oc::airForce(a, -b, mach, V3{way.x, -way.y, way.z}), mm = oc::airMoment(1, 100, a, -b, mach, V3{0, 0, 0});
                if (std::fabs(mf.x - f.x) + std::fabs(mf.y + f.y) + std::fabs(mf.z - f.z) > 1e-9 || std::fabs(mm.x + m.x) + std::fabs(mm.y - m.y) + std::fabs(mm.z + m.z) > 1e-6) ++lopsided;
                if (!(g.x > 0.05 && g.x <= 1 && g.y > 0.05 && g.y <= 1 && g.z > 0.05 && g.z <= 1)) ++gripped;
                for (const V3 w : {V3{2, 0, 0}, V3{0, 1, 0}, V3{0, 0, 1}, V3{-1, 0.5, -0.7}})
                    if (oc::dot(oc::airMoment(1, 100, a, b, mach, w) - m, w) >= 0) ++spun;
                const V3 fa = oc::airForce(a + 0.1 * D2R, b, mach, wayAt(a + 0.1 * D2R, b)), fb = oc::airForce(a, b + 0.1 * D2R, mach, wayAt(a, b + 0.1 * D2R));
                const V3 ma = oc::airMoment(1, 100, a + 0.1 * D2R, b, mach, V3{0, 0, 0}) - m;
                const double jump = std::fmax(std::fmax(oc::norm(fa - f), oc::norm(fb - f)), oc::norm(ma) / (oc::S_REF * oc::SPAN));
                if (jump > worstJump) { worstJump = jump; jumpA = deg; jumpB = slip; }
            }
    std::printf("  %ld directions: driven along %ld, turned from the wind %ld, spun up %ld, not mirrored %ld, no grip %ld; most change in a tenth of a degree %.4f at %.0f, %.0f\n", looked, driven, away, spun, lopsided, gripped, worstJump, jumpA, jumpB);
    CHECK(driven == 0, "the air pushes the craft along in %ld directions", driven);
    CHECK(away == 0, "it turns the nose away from the wind in %ld", away);
    CHECK(spun == 0, "it adds to a turn in %ld", spun);
    CHECK(lopsided == 0 && gripped == 0, "%ld, %ld", lopsided, gripped);
    CHECK(worstJump < 0.02, "a jump of %.4f at %.0f, %.0f", worstJump, jumpA, jumpB);
    CHECK(oc::surfaceGrip(90 * D2R, 0, 0.3).y < 0.4 && oc::surfaceGrip(90 * D2R, 0, 0.3).x < 0.3 && oc::surfaceGrip(90 * D2R, 0, 0.3).z < 0.2, "the surfaces still hold broadside");
}

// ---- a craft in the air, and a pilot ------------------------------------------------------------

// Level at a speed, heading east, everything still, 2,000 m up or as asked; prop kg of propellant in it.
void aloft(double speed, double throttle, double alt = 2000, double prop = 15000, double pitch = 8) {
    static oc::State fresh;
    static bool have = false;
    if (!have) { oc_reset(LAT, LON, HDG); fresh = oc::g; have = true; }
    oc_tv(0);
    oc::g = fresh;
    oc::hands = oc::Controls{};
    oc::State& s = oc::g;
    s.autoMode = OC_AUTO_OFF;
    s.onGround = s.gear = 0;
    s.prop = prop;
    s.thr = throttle;
    const V3 up = oc::site.u, east = oc::site.e, x = east * std::cos(pitch * D2R) + up * std::sin(pitch * D2R), y = oc::cross(up * -1.0, east);
    s.r = up * (oc::RE + alt);
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + east * speed;
    s.q = oc::fromAxes(x, y, oc::cross(x, y));
    s.w = {0, 0, 0};
    oc_controls(0, 0, 0, throttle, 0, 0, 0, 0, 0);
    oc::writeOut();
}

// What the pilot sees: the nose's height over the horizon and its bearing against the east it set out for, degrees.
double noseUp() { return std::asin(oc::clampd(oc::dot(oc::rot(oc::g.q, {1, 0, 0}), oc::localOf(oc::g).up), -1, 1)) * R2D; }
double noseOff() { return std::acos(oc::clampd(oc::dot(oc::rot(oc::g.q, {1, 0, 0}), oc::localOf(oc::g).east), -1, 1)) * R2D; }
double attack() { return tv(OC_TV_ATTACK_DEG); }

struct Stick { double pitch, roll, yaw; };

// One step with the stick and the throttle there.
void step(Stick k, double throttle) {
    oc_controls(k.pitch, k.roll, k.yaw, throttle, 0, 0, 0, 0, 0);
    oc_step(1);
}

// Held there for so long, or until something is seen. True if it was.
bool hold(Stick k, double throttle, double secs, const std::function<bool()>& until = nullptr, const std::function<void()>& each = nullptr) {
    for (int i = 0; i < (int)std::lround(secs / OC_DT); ++i) {
        step(k, throttle);
        if (each) each();
        if (until && until()) return true;
        if (get(OC_CRASHED)) return false;
    }
    return !until;
}

// Numbers from a seed, and a pilot who presses keys at random: each axis left alone or all the way over, for a tenth of a
// second to two and a half, as a hand on a keyboard has them.
struct Dice {
    std::uint32_t seed;
    double u(double lo, double hi) { seed = seed * 1664525u + 1013904223u; return lo + (hi - lo) * ((seed >> 8) / 16777216.0); }
    double key() { const double x = u(0, 1); return x < 0.45 ? 0 : x < 0.8 ? 1 : -1; }
};
void playedAtRandom(Dice& d, double throttle, double secs, const std::function<void()>& each = nullptr) {
    Stick k{0, 0, 0};
    for (int i = 0, next = 0; i < secs * 50 && !get(OC_CRASHED); ++i) {
        if (i >= next) { next = i + (int)(d.u(0.1, 2.5) * 50); k.pitch = d.key(); k.roll = d.key(); k.yaw = d.key(); }
        step(k, throttle);
        if (each) each();
    }
}

// ---- the drive ----------------------------------------------------------------------------------

// The bells' push is the thrust turned, no more of it and no less, and what it turns the craft with is that push on the
// arm the bells stand at: 16.3 m behind the centre of mass and 1.35 m to each side. In the vacuum of an orbit nothing else
// but the small thrusters turns the craft, so what it does there is what the bells said, step by step.
void theBellsPushOnTheirArm() {
    oc::State s{};
    s.prop = 15000;
    const double T = oc::T_MAX;
    V3 push, turn;
    for (double n : {0.0, 20.0, 45.0, 60.0}) {   // centred, at any swivel: the whole thrust along the swivel's axis, and no turn
        s.nozzle = n * D2R;
        oc::tvDrive(s, T, &push, &turn);
        CHECK(oc::norm(push - oc::thrustAxis(s.nozzle) * T) < 1e-6 * T && oc::norm(turn) < 1e-6 * T, "swivel %.0f: off by %.3g N, %.3g N m", n, oc::norm(push - oc::thrustAxis(s.nozzle) * T), oc::norm(turn));
    }
    s.nozzle = 0;
    s.tv.up = 20 * D2R;
    oc::tvDrive(s, T, &push, &turn);
    const double pitch = turn.y / oc::IYY;
    CHECK(std::fabs(oc::norm(push) - T) < 1e-6 * T && push.z > 0, "the tail is pushed down to lift the nose: %.3g N of %.3g", push.z, T);
    s.tv.up = 0;
    s.tv.side = 20 * D2R;
    oc::tvDrive(s, T, &push, &turn);
    const double yaw = turn.z / oc::IZZ;
    CHECK(std::fabs(oc::norm(push) - T) < 1e-6 * T && push.y < 0, "the tail is pushed left to turn the nose right");
    s.tv.side = 0;
    s.tv.twist = 20 * D2R;
    oc::tvDrive(s, T, &push, &turn);
    const double roll = turn.x / oc::IXX;
    std::printf("  at full thrust, 20 degrees: %.2f rad/s2 in pitch, %.2f in yaw, %.2f in roll\n", pitch, yaw, roll);
    CHECK(std::fabs(pitch - T * std::sin(20 * D2R) * 16.3 / oc::IYY) < 1e-9 && std::fabs(yaw - T * std::sin(20 * D2R) * 16.3 / oc::IZZ) < 1e-9 && std::fabs(roll - T * std::sin(20 * D2R) * 1.35 / oc::IXX) < 1e-9, "%.4f, %.4f, %.4f", pitch, yaw, roll);

    // in orbit, a stick thrown about: the spin and the speed the craft gains are the bells' push and turn, and the bells
    // stay inside 20 degrees and move no faster than 80 degrees a second
    aloft(7600, 0.8, 500000);
    oc_tv(1);
    double worstTurn = 0, worstPush = 0, most = 0, fastest = 0;
    auto bell = [](const oc::TvState& t, int i) { const double a = t.up + i * t.twist; return V3{std::cos(a) * std::cos(t.side), -std::sin(t.side), std::sin(a) * std::cos(t.side)}; };   // where one points: -1 the left, 1 the right
    auto between = [](V3 a, V3 b) { return std::atan2(oc::norm(oc::cross(a, b)), oc::dot(a, b)); };
    std::uint32_t seed = 7;
    Stick k{0, 0, 0};
    for (int i = 0; i < 3000; ++i) {
        if (i % 20 == 0) { auto third = [&] { seed = seed * 1664525u + 1013904223u; return (double)((seed >> 16) % 3) - 1; }; k = {third(), third(), third()}; }
        const oc::State was = oc::g;
        step(k, 0.8);
        const oc::State& is = oc::g;
        oc::State mid = is;
        mid.q = was.q;
        const double thrust = is.thr * oc::T_MAX;
        oc::tvDrive(is, thrust, &push, &turn);
        const V3 w = (was.w + is.w) * 0.5, dw = (is.w - was.w) * (1 / OC_DT);
        const V3 made{oc::IXX * dw.x + (oc::IZZ - oc::IYY) * w.y * w.z, oc::IYY * dw.y + (oc::IXX - oc::IZZ) * w.z * w.x, oc::IZZ * dw.z + (oc::IYY - oc::IXX) * w.x * w.y};
        worstTurn = std::fmax(worstTurn, oc::norm(made - turn - is.torque));
        const double rm = oc::norm(was.r);
        const V3 dv = (is.v - was.v) * (1 / OC_DT) + was.r * (oc::MU / (rm * rm * rm)), body = oc::irot(oc::qunit(oc::Q{was.q.w + is.q.w, was.q.x + is.q.x, was.q.y + is.q.y, was.q.z + is.q.z}), dv);
        worstPush = std::fmax(worstPush, oc::norm(body - push * (1 / (oc::M_DRY + is.prop))));
        for (int j = -1; j <= 1; j += 2) {   // whichever way it goes, all of what the pitch, the yaw and the roll ask of it together
            most = std::fmax(most, between(bell(is.tv, j), {1, 0, 0}));
            fastest = std::fmax(fastest, between(bell(is.tv, j), bell(was.tv, j)) / OC_DT);
        }
    }
    std::printf("  a minute of stick in orbit: the turn is the bells' to %.0f N m of %.0f, the push to %.4f m/s2; a bell at %.1f degrees at most, moving at %.1f a second\n", worstTurn, T * std::sin(20 * D2R) * 16.3, worstPush, most * R2D, fastest * R2D);
    CHECK(worstTurn < 2e-3 * T * std::sin(20 * D2R) * 16.3, "%.0f N m that nothing made", worstTurn);
    CHECK(worstPush < 0.02, "%.4f m/s2 that nothing made", worstPush);
    CHECK(most < 20.001 * D2R && fastest < 80.001 * D2R, "%.2f degrees, %.2f a second", most * R2D, fastest * R2D);
    CHECK(most > 15 * D2R && fastest > 70 * D2R, "the stick never worked the bells: %.1f, %.1f", most * R2D, fastest * R2D);
}

// The stick's three ways turn the craft its three ways, at the rates promised where the air helps, and two of them held
// together do not make the third: a fast roll and a pull at once throw a heavy craft sideways if the law does not answer
// for it. A key tapped for a tenth of a second is a few degrees and no more; let go of at full rate, the craft has stopped
// inside 30 degrees.
void eachStickItsOwnAxis() {
    double rate[3] = {0, 0, 0}, stray = 0, ran = 0;
    for (double speed : {100.0, 160.0, 240.0}) for (double throttle : {0.3, 0.6, 1.0}) for (int two = 0; two < 2; ++two) {
        aloft(speed, throttle, 4000);
        oc_tv(1);
        hold({two ? 0.0 : 1.0, 1, two ? 1.0 : 0.0}, throttle, 3, nullptr, [&] {
            rate[0] = std::fmax(rate[0], tv(OC_TV_ROLL_RATE_DEG));
            rate[1] = std::fmax(rate[1], tv(OC_TV_PITCH_RATE_DEG));
            rate[2] = std::fmax(rate[2], tv(OC_TV_YAW_RATE_DEG));
            stray = std::fmax(stray, std::fabs(tv(two ? OC_TV_PITCH_RATE_DEG : OC_TV_YAW_RATE_DEG)));
        });
    }
    std::printf("  roll to %.0f degrees a second, pitch to %.0f, yaw to %.0f; with two held together, the third to %.1f\n", rate[0], rate[1], rate[2], stray);
    CHECK(rate[0] > 170 && rate[0] < 190 && rate[1] > 57 && rate[1] < 63 && rate[2] > 55 && rate[2] < 63, "%.0f, %.0f, %.0f", rate[0], rate[1], rate[2]);
    CHECK(stray < 12, "%.1f degrees a second that nobody asked for", stray);
    // and any two, either way, from a quarter of the throttle up, light and heavy, low and high, slow and fast
    int flights = 0, unasked = 0, stops = 0, far = 0;
    double worst = 0, rolled = 0, furthest = 0, lit = 0;
    for (double alt : {1000.0, 4000.0, 9000.0, 15000.0}) for (double speed : {110.0, 140.0, 180.0, 300.0}) for (double throttle : {0.25, 0.4, 0.6, 1.0}) for (double prop : {1500.0, 29000.0}) {
        for (const Stick k : {Stick{1, 1, 0}, {-1, 1, 0}, {1, 0, 1}, {-1, 0, 1}, {0, 1, 1}, {0, 1, -1}}) {
            aloft(speed, throttle, alt, prop, 4);
            oc_tv(1);
            double most = 0;
            hold(k, throttle, 5, [] { return get(OC_TAS) < 100; }, [&] { most = std::fmax(most, std::fabs(tv(k.roll == 0 ? OC_TV_ROLL_RATE_DEG : k.pitch == 0 ? OC_TV_PITCH_RATE_DEG : OC_TV_YAW_RATE_DEG))); });
            ++flights;
            if (most > 12) ++unasked;
            worst = std::fmax(worst, most);
            if (k.roll == 0) rolled = std::fmax(rolled, most);   // a pitch and a yaw, which between them could use up the bells
        }
        for (const Stick k : {Stick{1, 0, 0}, {-1, 0, 0}, {0, 0, 1}}) for (double secs : {1.0, 2.5, 6.0}) {
            aloft(speed, throttle, alt, prop, 8);
            oc_tv(1);
            hold(k, throttle, secs);
            const V3 nose = oc::rot(oc::g.q, {1, 0, 0});
            double on = 0;
            hold({0, 0, 0}, throttle, 4, [] { return tv(OC_TV_HANG) > 0; }, [&] { on = std::fmax(on, std::acos(oc::clampd(oc::dot(oc::rot(oc::g.q, {1, 0, 0}), nose), -1, 1)) * R2D); });
            ++stops;
            if (on > 25) ++far;
            if (throttle == 1) lit = std::fmax(lit, on);
            furthest = std::fmax(furthest, on);
        }
    }
    std::printf("  two keys, %d flights: the third axis over 12 degrees a second in %d, %.0f at most, a roll %.0f; let go, %d: past 25 degrees more in %d, %.0f at most, at full throttle %.0f\n", flights, unasked, worst, rolled, stops, far, furthest, lit);
    CHECK(unasked * 40 < flights && worst < 25 && rolled < 13, "%d of %d, to %.0f degrees a second; a roll of %.0f", unasked, flights, worst, rolled);
    CHECK(far * 25 < stops && lit < 30, "%d of %d run on, %.0f degrees at full throttle", far, stops, lit);   // at a low throttle the air may have the nose where it likes
    for (int axis = 0; axis < 3; ++axis) for (double speed : {100.0, 7600.0}) {
        const Stick k{axis == 1 ? 1.0 : 0, axis == 0 ? 1.0 : 0, axis == 2 ? 1.0 : 0};
        const int out = OC_TV_ROLL_RATE_DEG + axis;
        auto turnedBy = [&](double secs, double after) {   // degrees about the axis: while it is held, and from letting go
            double sum = 0, run = 0;
            aloft(speed, 0.8, speed > 1000 ? 500000 : 3000);
            oc_tv(1);
            hold(k, 0.8, secs, nullptr, [&] { sum += tv(out) * OC_DT; });
            hold({0, 0, 0}, 0.8, after, nullptr, [&] { run += tv(out) * OC_DT; });
            return std::pair<double, double>{sum, run};
        };
        const auto tap = turnedBy(0.1, 2), again = turnedBy(0.1, 6), turn = turnedBy(1.5, 2);
        const double nudge = tap.first + tap.second;
        ran = std::fmax(ran, axis == 0 ? 0 : turn.second);
        std::printf("  %s at %.0f m/s: a tap turns it %.1f degrees; let go at full rate it runs on %.0f\n", axis == 0 ? "roll" : axis == 1 ? "pitch" : "yaw", speed, nudge, turn.second);
        CHECK(nudge > 1.5 && nudge < 10 && std::fabs(again.first + again.second - nudge) < 0.6, "a tap: %.1f degrees, %.1f in the end", nudge, again.first + again.second);
        CHECK(turn.second < (axis == 0 ? 40 : 25), "it runs on %.0f degrees", turn.second);
    }
    CHECK(ran > 5, "it stops dead: %.1f degrees", ran);   // it has a mass
}

// ---- the figures --------------------------------------------------------------------------------

// From 100 m/s, the nose pulled up past square to the wind, held there while the craft slides on, and put back. The speed
// goes, the height hardly, and the craft flies away. The normal law, given the same stick, never leaves the wing's own lift.
void theNoseToNinetyAndBack() {
    double most[2] = {0, 0}, reached = 99;
    for (int on = 0; on < 2; ++on) {
        aloft(100, 0.75);
        oc_tv(on);
        const double h0 = get(OC_ALT);
        double t0 = get(OC_T), broadside = 0, low = 0, high = 0, slow = 1e9, bears = 0;
        auto see = [&] {
            most[on] = std::fmax(most[on], attack());
            if (attack() > 85) { broadside += OC_DT; if (reached > 98) reached = get(OC_T) - t0; }
            low = std::fmin(low, get(OC_ALT) - h0);
            high = std::fmax(high, get(OC_ALT) - h0);
            slow = std::fmin(slow, get(OC_TAS));
            bears = std::fmax(bears, tv(OC_TV_LOAD));
        };
        hold({1, 0, 0}, 0.75, 2.5, [] { return attack() > 80; }, see);
        hold({0, 0, 0}, 0.75, 1.6, nullptr, see);
        hold({-1, 0, 0}, 0.75, 3, [] { return noseUp() < 25 && noseOff() < 90; }, see);
        hold({0, 0, 0}, 0.75, 6, nullptr, see);
        std::printf("  %s: %.0f degrees of attack at most%s; the speed 100 to %.0f m/s, the height %+.0f to %+.0f m, %.1f g on the wing; at the end %.0f degrees at %.0f m/s\n", on ? "vectoring" : "the normal law", most[on], on ? "" : ", with the same stick", slow, low, high, bears, attack(), get(OC_TAS));
        if (!on) { reached = 99; continue; }
        std::printf("  85 degrees %.1f s after the stick, and past them for %.1f s\n", reached, broadside);
        CHECK(most[1] > 90 && reached < 2.2 && broadside > 1, "%.0f degrees, in %.1f s, for %.1f s", most[1], reached, broadside);
        CHECK(slow < 65 && low > -30 && high < 120, "slowest %.0f m/s, %+.0f to %+.0f m", slow, low, high);
        CHECK(attack() < 20 && get(OC_TAS) > slow && !get(OC_CRASHED), "it does not fly away: %.0f degrees at %.0f m/s", attack(), get(OC_TAS));
        CHECK(bears < 9.3, "%.1f g", bears);
    }
    CHECK(most[0] < 34, "the normal law reached %.0f degrees: it has not refused", most[0]);
}

// Turned back the way it came. Over the top and rolled upright, against the best of the ways the normal law has of doing
// it, looked for over its banks, its pitches and its throttle: the nose comes round in under half the time and half the
// room. What it does not do is bring the path round sooner: the craft has to stop on its thrust and start again.
void turnedBackInLessRoom() {
    struct Turn { double nose, room, wide; };
    auto fly = [](int on, double throttle, const std::function<Stick(double)>& stick) {
        aloft(100, throttle, 3000);
        oc_tv(on);
        Turn r{99, 0, 1e9};
        const V3 p0 = oc::g.r;
        const double t0 = get(OC_T);
        double far = 0;
        for (int i = 0; i < 20 * 50 && !get(OC_CRASHED); ++i) {
            const double t = get(OC_T) - t0;
            step(stick(t), throttle);
            const oc::Local L = oc::localOf(oc::g);
            const V3 d = oc::g.r - p0 - oc::cross(V3{0, 0, oc::WE}, p0) * (get(OC_T) - t0);   // over the ground
            far = std::fmax(far, std::hypot(oc::dot(d, L.east), oc::dot(d, L.north)));
            if (r.nose > 98 && noseOff() > 160) { r.nose = get(OC_T) - t0; r.room = far; }
            if (r.wide > 1e8 && oc::dot(oc::rot(oc::g.q, L.vAirBody), L.east) < -30) r.wide = far;
        }
        return r;
    };
    Turn best{99, 1e9, 1e9};
    int ways = 0;
    for (double throttle : {0.3, 0.6, 1.0}) for (double pull : {0.0, 2.0, 3.0, 4.0, 6.0}) for (double from : {0.0, 2.0}) for (double after : {0.0, -0.7}) {
        const Turn r = fly(0, throttle, [&](double t) { return Stick{t < pull ? 1 : t > pull + 1 ? after : 0, t >= from ? 1.0 : 0, 0}; });
        best = {std::fmin(best.nose, r.nose), std::fmin(best.room, r.nose < 98 ? r.room : 1e9), std::fmin(best.wide, r.wide)};
        ++ways;
    }
    int part = 0;
    const Turn v = fly(1, 1, [&](double) {
        if (part == 0 && noseOff() > 90 && noseUp() < 30) part = 1;
        if (part == 1 && std::fabs(get(OC_ROLL_DEG)) < 35) part = 2;
        return Stick{part == 0 ? 1.0 : 0, part == 1 ? 1.0 : 0, 0};
    });
    std::printf("  the nose back the way it came: %.1f s and %.0f m, against the normal law's best of %d ways %.1f s, %.0f m\n  the path turned back inside %.0f m, against %.0f\n", v.nose, v.room, ways, best.nose, best.room, v.wide, best.wide);
    CHECK(best.nose < 90 && best.wide < 1e8, "the normal law never turned: nothing to compare with");
    CHECK(v.nose < 0.5 * best.nose && v.room < 0.5 * best.room, "%.1f s, %.0f m against %.1f, %.0f", v.nose, v.room, best.nose, best.room);
    CHECK(v.wide < 0.8 * best.wide, "%.0f m against %.0f", v.wide, best.wide);
}

// The yaw alone, at 100 m/s on the level: the nose goes right round the horizon with the wings held level, while the craft
// goes on the way it was going, a little lower. The normal law's yaw skids it a few degrees.
void rightRoundOnTheLevel() {
    for (int on = 1; on >= 0; --on) {
        aloft(100, 1);
        oc_tv(on);
        const double h0 = get(OC_ALT);
        const V3 way0 = oc::unit(oc::rot(oc::g.q, oc::localOf(oc::g).vAirBody));
        double turned = 0, last = get(OC_HDG_DEG), bank = 0, pitch = 0, bent = 0, at = 99, slip = 0;
        const double t0 = get(OC_T);
        hold({0, 0, 1}, 1, 9, [&] { return turned > 360; }, [&] {
            double d = get(OC_HDG_DEG) - last;
            d -= 360 * std::round(d / 360);
            turned += d;
            last = get(OC_HDG_DEG);
            bank = std::fmax(bank, std::fabs(get(OC_ROLL_DEG)));
            pitch = std::fmax(pitch, std::fabs(get(OC_PITCH_DEG)));
            slip = std::fmax(slip, std::fabs(get(OC_BETA_DEG)));
            if (turned > 180 && at > 98) {   // when the nose looks back, how far has the way it goes turned?
                at = get(OC_T) - t0;
                bent = std::acos(oc::clampd(oc::dot(oc::unit(oc::rot(oc::g.q, oc::localOf(oc::g).vAirBody)), way0), -1, 1)) * R2D;
            }
        });
        const double took = get(OC_T) - t0;
        std::printf("  %s: turned %.0f degrees in %.1f s; the wings within %.0f of level, the nose within %.0f; %.0f of sideslip; %+.0f m\n", on ? "vectoring" : "the normal law", turned, took, bank, pitch, slip, get(OC_ALT) - h0);
        if (on) {
            std::printf("  the nose looks back after %.1f s, and the craft has turned its way by %.0f degrees\n", at, bent);
            CHECK(turned > 360 && took < 8, "%.0f degrees in %.1f s", turned, took);
            CHECK(bank < 5 && pitch < 12, "the wings %.0f off level, the nose %.0f", bank, pitch);
            CHECK(bent < 30 && get(OC_ALT) - h0 > -80, "%.0f degrees, %+.0f m", bent, get(OC_ALT) - h0);
        } else CHECK(slip < 34 && turned < 150, "the normal law slipped %.0f degrees and turned %.0f: it has not refused", slip, turned);
    }
}

// Standing on the thrust: the nose straight up, no airspeed, the height kept for ten seconds with nobody's hands on it; and
// then the nose let down to look at the ground's edge and swung about, still standing. Under the normal law the same
// throttle and the same stick leave the craft falling or flying, for its nose stops at 80 degrees and nothing keeps its height.
void standsOnItsThrust() {
    for (int on = 1; on >= 0; --on) {
        aloft(90, 0.64);
        oc_tv(on);
        const double hover = tv(OC_TV_HOVER);
        CHECK(std::fabs(hover - (oc::M_DRY + oc::g.prop) * 9.8 / oc::T_MAX) < 0.01, "a hover at %.3f of the throttle", hover);
        hold({1, 0, 0}, hover, 3, [] { return noseUp() > 72; });
        hold({0, 0, 0}, hover, 22);
        double top = -1e9, low = 1e9, fast = 0, least = 90;
        const double x0 = get(OC_SITE_E), y0 = get(OC_SITE_N);
        hold({0, 0, 0}, hover, 10, nullptr, [&] {
            top = std::fmax(top, get(OC_ALT));
            low = std::fmin(low, get(OC_ALT));
            fast = std::fmax(fast, get(OC_TAS));
            least = std::fmin(least, noseUp());
        });
        const double strayed = std::hypot(get(OC_SITE_E) - x0, get(OC_SITE_N) - y0);
        std::printf("  %s, ten seconds: the height within %.2f m, the airspeed under %.2f m/s, the nose over %.0f degrees up, %.1f m astray\n", on ? "vectoring" : "the normal law", top - low, fast, least, strayed);
        if (!on) { CHECK(fast > 5 || top - low > 20, "the normal law stood the craft on its thrust: %.1f m/s, %.1f m", fast, top - low); continue; }
        CHECK(tv(OC_TV_HANG) == 1 && top - low < 1 && fast < 1.5 && least > 75 && strayed < 5, "%.2f m, %.2f m/s, %.0f degrees, %.1f m", top - low, fast, least, strayed);
        const double h0 = get(OC_ALT);
        hold({-1, 0, 0}, hover, 4, [] { return noseUp() < 50; });
        hold({0, 0, 0}, hover, 6);
        const double up = noseUp(), from = get(OC_HDG_DEG);
        double turned = 0, last = from, wob = 0;
        hold({0, 0, 1}, hover, 14, [&] { return turned > 360; }, [&] {
            double d = get(OC_HDG_DEG) - last;
            d -= 360 * std::round(d / 360);
            turned += d;
            last = get(OC_HDG_DEG);
            wob = std::fmax(wob, std::fabs(noseUp() - up));
        });
        std::printf("  then, the nose %.0f degrees up: right round on the spot, %.0f degrees, the nose keeping its height within %.1f, the craft its own within %.1f m\n", up, turned, wob, std::fabs(get(OC_ALT) - h0));
        CHECK(tv(OC_TV_HANG) == 1 && up > 28 && up < 60 && turned > 360 && wob < 3 && std::fabs(get(OC_ALT) - h0) < 6 && get(OC_TAS) < 6, "hang %.0f, nose %.0f, %.0f degrees, %.1f, %.1f m, %.1f m/s", tv(OC_TV_HANG), up, turned, wob, get(OC_ALT) - h0, get(OC_TAS));
    }
}

// Left climbing straight up with the throttle on the weight, where nothing would ever slow it, the craft comes to a stand
// and keeps the height it stops at; the throttle a fifth up, it goes on climbing as it was.
void leftClimbingItStands() {
    for (double more : {0.0, 0.2}) {
        aloft(120, 0.64);
        oc_tv(1);
        const double hover = tv(OC_TV_HOVER) + more;
        hold({1, 0, 0}, hover, 3, [] { return noseUp() > 70; });
        hold({0, 0, 0}, hover, 1);
        // the nose is up: now the way it goes, straight up at 110 m/s
        oc::g.v = oc::cross(V3{0, 0, oc::WE}, oc::g.r) + oc::localOf(oc::g).up * 110;
        const double t0 = get(OC_T), h0 = get(OC_ALT);
        const bool stood = hold({0, 0, 0}, hover, 45, [] { return get(OC_TAS) < 2 && tv(OC_TV_HANG) == 1; });
        const double took = get(OC_T) - t0, h1 = get(OC_ALT);
        if (more > 0) { std::printf("  a fifth over it: after 45 s still climbing at %.0f m/s\n", get(OC_VS)); CHECK(!stood && get(OC_VS) > 60, "%.0f m/s", get(OC_VS)); continue; }
        hold({0, 0, 0}, hover, 10);
        std::printf("  from 110 m/s straight up, hands off: standing after %.0f s and %.0f m, and ten seconds later within %.2f m\n", took, h1 - h0, std::fabs(get(OC_ALT) - h1));
        CHECK(stood && took < 35 && std::fabs(get(OC_ALT) - h1) < 3 && get(OC_TAS) < 1.5, "stood %d after %.0f s, then %.2f m off at %.1f m/s", stood, took, get(OC_ALT) - h1, get(OC_TAS));
    }
}

// Come to by hand in every way there is, the nose anywhere over 35 degrees, turned aside, a little banked: once it stands
// it stands still, and does not let go and take up again as it leans about to stop its drift. Left alone it goes on
// standing while its propellant burns away from under the throttle's mark; and let go with the nose a little too low to
// stand by, it lifts it.
void standsHoweverItIsLeft() {
    Dice d{36};
    int stood = 0, flickers = 0, slides = 0;
    double slowest = 0;
    for (int k = 0; k < 240; ++k) {
        aloft(d.u(60, 115), 0.8, d.u(1500, 4000), d.u(3000, 25000), d.u(2, 12));
        oc_tv(1);
        const double hover = tv(OC_TV_HOVER), over = d.u(35, 85);
        hold({0, 0, 0}, hover, 0.5);
        if (d.u(0, 1) < 0.6) { hold({0, 0, d.u(0, 1) < 0.5 ? 1.0 : -1.0}, hover, d.u(0.3, 3.5)); hold({0, 0, 0}, hover, d.u(0.1, 1)); }
        if (d.u(0, 1) < 0.5) { hold({0, d.u(0, 1) < 0.5 ? 1.0 : -1.0, 0}, hover, d.u(0.05, 0.3)); hold({0, 0, 0}, hover, d.u(0.1, 1)); }
        hold({1, 0, 0}, hover, 4, [&] { return noseUp() > over - 15; });
        int changes = 0, was = (int)tv(OC_TV_HANG);
        const double from = get(OC_T);
        double at = -1;   // since when it has stood without a break
        hold({0, 0, 0}, hover, 60, nullptr, [&] {
            const int is = (int)tv(OC_TV_HANG);
            if (is != was) { ++changes; was = is; at = is ? get(OC_T) : -1; }
        });
        if (!was || (at > 0 && at - from > 25)) continue;   // it flew on, as it may: too fast yet, or its nose too low; or stood only lately
        ++stood;
        if (changes > 3) ++flickers;
        if (get(OC_TAS) > 1) ++slides;
        slowest = std::fmax(slowest, get(OC_TAS));
    }
    std::printf("  of 240 ways in, %d stand: %d of them on and off more than three times; a minute on, none faster than %.2f m/s\n", stood, flickers, slowest);
    CHECK(stood > 100 && flickers * 50 < stood && slides == 0, "%d stood, %d flickered, %d slide", stood, flickers, slides);

    aloft(80, 0.8, 3000, 29000);
    oc_tv(1);
    const double lever = tv(OC_TV_HOVER), prop0 = get(OC_PROP);
    hold({1, 0, 0}, lever, 4, [] { return noseUp() > 72; });
    hold({0, 0, 0}, lever, 30);
    const double h0 = get(OC_ALT);
    double off = 0;
    int away = 0;
    hold({0, 0, 0}, lever, 600, [] { return get(OC_PROP) < 500; }, [&] { off = std::fmax(off, std::fabs(get(OC_ALT) - h0)); if (tv(OC_TV_HANG) == 0) ++away; });
    std::printf("  left alone on the lever at %.2f: standing for %.0f s, %.0f kg burned, the height within %.2f m; the weight's own mark is %.2f by then\n", lever, get(OC_T) - 30, prop0 - get(OC_PROP), off, tv(OC_TV_HOVER));
    CHECK(away == 0 && off < 1 && std::fabs(lever - tv(OC_TV_HOVER)) > 0.2, "let go for %d steps; %.1f m off; the mark %.2f from %.2f", away, off, tv(OC_TV_HOVER), lever);

    for (double low : {45.0, 38.0, 33.0}) {
        aloft(80, 0.8, 3000, 12000);
        oc_tv(1);
        const double mark = tv(OC_TV_HOVER);
        hold({1, 0, 0}, mark, 4, [] { return noseUp() > 72; });
        hold({0, 0, 0}, mark, 30);
        hold({-1, 0, 0}, mark, 5, [&] { return noseUp() < low; });
        hold({0, 0, 0}, mark, 15);
        CHECK(tv(OC_TV_HANG) == 1 && get(OC_TAS) < 1 && noseUp() > 27, "the nose let go at %.0f degrees: hang %.0f, %.1f m/s, the nose at %.0f", low, tv(OC_TV_HANG), get(OC_TAS), noseUp());
    }
}

// Flat, falling, and turning: the nose at the horizon, the belly to the wind and two turns round, the throttle too low to
// carry the craft. Then out of it by hand: the stick let go and the throttle opened, no more. And out of it by the switch
// alone, the way back flying. The normal law's nose is never far enough from its way for a spin to begin.
void intoAFlatSpinAndOut() {
    auto enter = [](int on, double* turned, double* flat, double* sink) {
        aloft(90, 0.6, 3000);
        oc_tv(on);
        hold({1, 0, 0}, 0.6, 3, [] { return noseUp() > 80 || attack() > 75; });
        hold({0, 0, 0}, 0.4, 3.5);
        hold({-1, 0, 0}, 0.4, 3, [] { return noseUp() < 22 && noseOff() < 90; });
        double last = get(OC_HDG_DEG), sum = 0, n = 0;
        *turned = *sink = 0;
        hold({0, 0, 1}, 0.4, 30, [&] { return *turned > 1080; }, [&] {
            double d = get(OC_HDG_DEG) - last;
            d -= 360 * std::round(d / 360);
            *turned += d;
            last = get(OC_HDG_DEG);
            if (*turned > 360) { sum += attack(); ++n; *sink = std::fmin(*sink, get(OC_VS)); }
        });
        *flat = n > 0 ? sum / n : 0;
    };
    double turned, flat, sink;
    enter(0, &turned, &flat, &sink);
    std::printf("  the normal law, the same stick: %.0f degrees round, attack %.0f\n", turned, flat);
    CHECK(flat < 34, "attack %.0f: it has not refused", flat);
    enter(1, &turned, &flat, &sink);
    std::printf("  vectoring: %.0f degrees round, the attack %.0f on the whole, falling at %.0f m/s\n", turned, flat, -sink);
    CHECK(turned > 720 && flat > 45 && sink < -15 && std::fabs(get(OC_PITCH_DEG)) < 25 && std::fabs(get(OC_ROLL_DEG)) < 25, "%.0f degrees, attack %.0f, %.0f m/s, pitch %.0f, bank %.0f", turned, flat, sink, get(OC_PITCH_DEG), get(OC_ROLL_DEG));
    const oc::State spinning = oc::g;
    const double h0 = get(OC_ALT);
    const double t0 = get(OC_T);
    CHECK(hold({0, 0, 0}, 1, 3, [] { return std::fabs(tv(OC_TV_YAW_RATE_DEG)) < 3; }), "still turning at %.0f a second", tv(OC_TV_YAW_RATE_DEG));
    const double stopped = get(OC_T) - t0;
    double low = get(OC_ALT);
    // flying: its path within five degrees of level, wherever the nose was left
    CHECK(hold({0, 0, 0}, 1, 25, [] { return get(OC_TAS) > 95 && get(OC_VS) > -0.09 * get(OC_TAS) && attack() < 20; }, [&] { low = std::fmin(low, get(OC_ALT)); }), "never flying: %.0f m/s, attack %.0f, sinking %.0f", get(OC_TAS), attack(), -get(OC_VS));
    std::printf("  by hand, the stick let go and the throttle opened: the turn stopped in %.1f s, flying in %.1f, %.0f m lower\n", stopped, get(OC_T) - t0, h0 - low);
    CHECK(h0 - low < 300 && !get(OC_CRASHED), "%.0f m lower", h0 - low);
    oc::g = spinning;
    oc_tv(0);
    CHECK(tv(OC_TV_ON) == 0, "still on");
    CHECK(hold({0, 0, 0}, 0.4, 40, [] { return tv(OC_TV_FLYING) == 0; }), "the way back never ends");
    std::printf("  by the switch: level at %.0f m/s, %.0f degrees of attack, %.0f m lower\n", get(OC_TAS), attack(), h0 - get(OC_ALT));
    CHECK(attack() < 25 && std::fabs(get(OC_ROLL_DEG)) < 15 && h0 - get(OC_ALT) < 500 && !get(OC_CRASHED), "attack %.0f, bank %.0f, %.0f m", attack(), get(OC_ROLL_DEG), h0 - get(OC_ALT));
}

// The attack has no limit and the wing's load has: the stick held back at 250 m/s pulls nine g and no more, and as the
// speed goes the nose runs on past the stall by itself.
void theWingBearsNoMore() {
    for (double speed : {180.0, 250.0, 320.0}) {
        aloft(speed, 1, 3000, 15000, 2);
        oc_tv(1);
        double bears = 0, most = 0, when = 0, held = 0;
        const double t0 = get(OC_T);
        hold({1, 0, 0}, 1, 14, [] { return attack() > 80; }, [&] {
            bears = std::fmax(bears, std::fabs(tv(OC_TV_LOAD)));
            if (std::fabs(tv(OC_TV_LOAD)) > 7) held += OC_DT;
            most = std::fmax(most, attack());
            when = get(OC_T) - t0;
        });
        std::printf("  %.0f m/s: %.1f g at most, over 7 for %.1f s; %.0f degrees of attack after %.1f s, at %.0f m/s\n", speed, bears, held, most, when, get(OC_TAS));
        CHECK(bears < 9.5 && held > 0.5, "%.1f g, over 7 for %.1f s", bears, held);
        CHECK(most > 80, "the stick held back never got past %.0f degrees", most);
    }
    // any keys held together, low and fast; held back or forward past Mach 1.5, where no burst takes the push away and it
    // grows on to seventy degrees; and keys at random
    double held = 0, over = 0, random = 0;
    char who[64] = "";
    for (double alt : {1000.0, 4000.0}) for (double speed : {220.0, 280.0, 320.0}) for (int c = 0; c < 27; ++c) {
        const Stick k{c % 3 - 1.0, c / 3 % 3 - 1.0, c / 9 - 1.0};
        aloft(speed, 1, alt, 15000, 2);
        oc_tv(1);
        hold(k, 1, 10, nullptr, [&] { const double g = std::fabs(tv(OC_TV_LOAD)); if (g > held) { held = g; std::snprintf(who, sizeof who, "pitch %.0f roll %.0f yaw %.0f at %.0f m/s", k.pitch, k.roll, k.yaw, speed); } });
    }
    for (double mach : {1.6, 2.5, 3.5}) for (double alt : {15000.0, 18000.0, 22000.0, 26000.0}) for (double prop : {2000.0, 28000.0}) for (double pitch : {1.0, -1.0}) {
        aloft(mach * oc::atmosphere(alt).sound, 1, alt, prop, 1);
        oc_tv(1);
        hold({pitch, 0, 0}, 1, 10, nullptr, [&] { over = std::fmax(over, std::fabs(tv(OC_TV_LOAD))); });
    }
    Dice d{9};
    for (int k = 0; k < 200; ++k) {
        aloft(d.u(200, 400), 1, d.u(3000, 14000), d.u(500, 30000), 2);
        oc_tv(1);
        playedAtRandom(d, d.u(0.3, 1), 12, [&] { random = std::fmax(random, std::fabs(tv(OC_TV_LOAD))); });
    }
    std::printf("  any keys held, 220 to 320 m/s: %.1f g at most (%s); Mach 1.6 to 3.5: %.1f g; 200 flights of keys at random, 200 to 400 m/s: %.1f g\n", held, who, over, random);
    CHECK(held < 9.5 && over < 9.5 && random < 9.55, "%.1f, %.1f and %.1f g", held, over, random);
}

// ---- who flies, and when ------------------------------------------------------------------------

// It lets go under a fifth of the throttle, on the ground, with no propellant left and to a crew, says why each time, and
// takes up again when the reason has gone.
void letsGoAndSaysWhy() {
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_OFF);
    oc_tv(1);
    hold({0, 0, 0}, 1, 1);
    CHECK(tv(OC_TV_FLYING) == 0 && tv(OC_TV_WHY) == OC_TV_NO_GROUND, "on the runway: flying %.0f, why %.0f", tv(OC_TV_FLYING), tv(OC_TV_WHY));
    CHECK(hold({0, 0, 0}, 1, 60, [] { return get(OC_TAS) > 105; }), "never up to speed");
    double wheels = 0, taken = 0;
    CHECK(hold({0.5, 0, 0}, 1, 30, [&] { taken = get(OC_ALT); return tv(OC_TV_FLYING) == 1; }, [&] { if (get(OC_ON_GROUND)) wheels = get(OC_ALT); }), "it never takes up after a take-off");
    std::printf("  taken up %.0f m over the runway (the wheels left it at %.1f)\n", taken, wheels);
    CHECK(taken > 12 && taken < 60, "%.1f m", taken);

    aloft(120, 0.7);
    oc_tv(1);
    hold({0, 0, 0}, 0.7, 1);
    CHECK(tv(OC_TV_FLYING) == 1 && tv(OC_TV_WHY) == OC_TV_NO_NONE, "in the air: flying %.0f, why %.0f", tv(OC_TV_FLYING), tv(OC_TV_WHY));
    hold({0, 0, 0}, 0.21, 1);
    CHECK(tv(OC_TV_FLYING) == 1, "it let go at 0.21");
    hold({0, 0, 0}, 0.19, 0.1);
    CHECK(tv(OC_TV_ON) == 1 && tv(OC_TV_WHY) == OC_TV_NO_THRUST, "at 0.19: why %.0f", tv(OC_TV_WHY));
    CHECK(hold({0, 0, 0}, 0.19, 20, [] { return tv(OC_TV_FLYING) == 0; }) && get(OC_AIR_LAW) == 1, "the normal law never has it");
    hold({0, 0, 0}, 0.24, 1);
    CHECK(tv(OC_TV_FLYING) == 0, "taken up again at 0.24: it would flicker at the edge");
    hold({0, 0, 0}, 0.26, 0.1);
    CHECK(tv(OC_TV_FLYING) == 1, "not taken up again at 0.26");
    oc_auto(OC_AUTO_CREW);
    oc_step(100);
    CHECK(tv(OC_TV_ON) == 1 && tv(OC_TV_FLYING) == 0 && tv(OC_TV_WHY) == OC_TV_NO_CREW, "with the crew: flying %.0f, why %.0f", tv(OC_TV_FLYING), tv(OC_TV_WHY));
    oc_auto(OC_AUTO_OFF);
    hold({0, 0, 0}, 0.7, 0.1);
    CHECK(tv(OC_TV_FLYING) == 1, "the pilot has it back, and the mode does not");
    oc::g.prop = 5;
    hold({0, 0, 0}, 1, 2);
    CHECK(get(OC_PROP) == 0 && tv(OC_TV_WHY) == OC_TV_NO_PROP, "dry, %.1f kg: why %.0f", get(OC_PROP), tv(OC_TV_WHY));
}

// The craft thrown into the air at any attitude, tumbling, at any speed to the fastest and any way, light or heavy; or
// climbing: light, fast and going steeply up. The mode switched off, the lever kept there, it is brought back; and then
// hands off for a minute more, for what is handed over must fly, not only be level.
struct Upset { double metres, secs, load; bool done, flown; };
Upset upset(Dice& U, double alt, double lever, double fastest, bool climbing) {
    aloft(100, 1, alt, climbing ? U.u(2000, 9000) : U.u(alt > 5000 ? 5000 : 2000, 30000));
    oc_tv(1);
    step({0, 0, 0}, 1);
    oc::State& s = oc::g;
    V3 d;
    do d = {U.u(-1, 1), U.u(-1, 1), U.u(-1, 1)}; while (oc::norm(d) > 1 || oc::norm(d) < 0.1);
    if (climbing) d = oc::localOf(s).up + oc::unit(d) * 0.4;
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + oc::unit(d) * (climbing ? U.u(100, 260) : U.u(0, fastest));
    s.q = oc::qunit(oc::Q{U.u(-1, 1), U.u(-1, 1), U.u(-1, 1), U.u(-1, 1)});
    s.w = {U.u(-3, 3), U.u(-1.2, 1.2), U.u(-1.2, 1.2)};
    if (climbing) { const V3 x = oc::unit(d), y = oc::unit(oc::cross(x, V3{0.3, 0.5, 0.8})); s.q = oc::fromAxes(x, y, oc::cross(x, y)); s.w = {0, 0, 0}; }
    const double h0 = get(OC_ALT), t0 = get(OC_T);
    double low = h0;
    Upset r{0, 0, 0, false, true};
    oc_tv(0);
    r.done = hold({0, 0, 0}, lever, 200, [] { return tv(OC_TV_FLYING) == 0; }, [&] { low = std::fmin(low, get(OC_ALT)); r.load = std::fmax(r.load, std::fabs(tv(OC_TV_LOAD))); });
    r.metres = h0 - low;
    r.secs = get(OC_T) - t0;
    r.flown = r.done && attack() < 25 && std::fabs(get(OC_ROLL_DEG)) < 15 && get(OC_VS) > (lever > 0 ? -0.1 : -0.35) * get(OC_TAS);
    hold({0, 0, 0}, lever, 60, nullptr, [&] { if (attack() > 30 && get(OC_QBAR) > 100) r.flown = false; });
    if (get(OC_CRASHED)) r.done = false;
    return r;
}

// Wherever the mode leaves the craft, it brings it back, with the throttle open and with it shut, in less height than there
// is under most figures.
void backFromAnywhere() {
    for (double throttle : {1.0, 0.0}) {
        std::vector<Upset> all;
        Dice U{1998};
        for (int k = 0; k < 80; ++k) all.push_back(upset(U, 4000, throttle, 160, k >= 60));   // the last twenty climbing, where thrust to spare could carry them off, or none leave them to stall
        int wrecked = 0, unflown = 0;
        double longest = 0, bears = 0;
        for (const Upset& r : all) { wrecked += !r.done; unflown += r.done && !r.flown; longest = std::fmax(longest, r.secs); bears = std::fmax(bears, r.load); }
        std::sort(all.begin(), all.end(), [](const Upset& a, const Upset& b) { return a.metres < b.metres; });
        std::printf("  %s: %zu upsets; the height it cost %.0f m at most, under %.0f for nine in ten, under %.0f for half; %.0f s at most; %.1f g on the wing\n", throttle > 0 ? "the drive lit" : "the throttle shut", all.size(), all.back().metres, all[all.size() * 9 / 10].metres, all[all.size() / 2].metres, longest, bears);
        CHECK(wrecked == 0 && unflown == 0, "%d never back, %d not flying a minute after", wrecked, unflown);
        CHECK(all.back().metres < (throttle > 0 ? 900 : 2400), "%.0f m", all.back().metres);
    }
}

// So from any height the air has, at any throttle; though from higher up it has further to come down to where the wings can
// carry it.
void backFromAnyHeight() {
    for (double alt : {12000.0, 19000.0, 32000.0, 55000.0}) {
        int n = 0, wrecked = 0, unflown = 0;
        double longest = 0;
        Dice U{2001};
        for (double lever : {1.0, 0.6, 0.25, 0.0}) for (int k = 0; k < 6; ++k) {
            const Upset r = upset(U, alt, lever, 300, false);
            ++n;
            wrecked += !r.done;
            unflown += r.done && !r.flown;
            longest = std::fmax(longest, r.secs);
        }
        std::printf("  from %.0f km, the throttle open, part open and shut: %d upsets, %d never back, %d not flying a minute after; %.0f s at most\n", alt / 1000, n, wrecked, unflown, longest);
        CHECK(wrecked == 0 && unflown == 0, "from %.0f km: %d and %d", alt / 1000, wrecked, unflown);
    }
}

// Space, in the middle of a figure: the crew to orbit waits while the craft is brought back, takes it from there, and gets
// it to orbit; the mode, still on, does not touch its flight.
void aCrewCalledInAFigure() {
    aloft(100, 1, 1500, 29000);
    oc_tv(1);
    hold({1, 0, 0}, 1, 4, [] { return attack() > 100; });
    hold({0, 1, 0}, 1, 0.6);
    CHECK(attack() > 60, "%.0f degrees: not in a figure", attack());
    oc_auto(OC_AUTO_CREW);
    double low = get(OC_ALT), waited = 0, thrown = 0;
    for (int i = 0; i < 40000 && get(OC_PHASE) != OC_PH_ORBIT && !get(OC_CRASHED); ++i) {
        oc_step(1);
        if (tv(OC_TV_FLYING)) waited = i * OC_DT;
        else if (i * OC_DT < waited + 10) thrown = std::fmax(thrown, std::fabs(tv(OC_TV_PITCH_RATE_DEG)));   // as the crew takes it
        low = std::fmin(low, get(OC_ALT));
    }
    std::printf("  the crew waited %.1f s, never under %.0f m, took it at %.0f degrees a second of pitch at most, and reached an orbit of %.0f by %.0f km with %.0f kg left\n", waited, low, thrown, get(OC_APO) / 1000, get(OC_PERI) / 1000, get(OC_PROP));
    CHECK(thrown < 15, "the crew threw the nose about at %.0f degrees a second as it took the craft", thrown);
    CHECK(waited > 0.5 && waited < 20 && low > 1200, "waited %.1f s, down to %.0f m", waited, low);
    CHECK(get(OC_PHASE) == OC_PH_ORBIT && get(OC_PERI) > 400000 && get(OC_CRASHED) == 0, "phase %.0f, periapsis %.0f m", get(OC_PHASE), get(OC_PERI));
}

// R, in the middle of a figure: the crew that flies home waits for the craft too, and takes it up as it is handed it, not as
// it was when it was called, on its back and backward; and lands it on 17C.
void theCrewHomeCalledInAFigure() {
    Dice d{5000};
    int called = 0, landed = 0;
    for (int k = 0; k < 16; ++k) {
        aloft(d.u(90, 200), 1, d.u(3500, 9000), d.u(8000, 26000), 5);
        const double e = d.u(-9000, 9000), n = d.u(-9000, 9000), h = oc::norm(oc::g.r), v = get(OC_TAS);
        oc::g.r = oc::unit(oc::g.r + oc::site.e * e + oc::site.n * n) * h;
        oc::g.v = oc::cross(V3{0, 0, oc::WE}, oc::g.r) + oc::localOf(oc::g).east * v;
        oc_tv(1);
        playedAtRandom(d, 1, d.u(2, 10));
        if (get(OC_CRASHED)) continue;
        ++called;
        oc_auto(OC_AUTO_RETURN);
        for (int i = 0; i < 1500 * 50 && !get(OC_CRASHED) && oc_return_out()[OC_RET_STOPPED] == 0; i += 25) oc_step(25);
        if (!get(OC_CRASHED) && oc_return_out()[OC_RET_STOPPED] > 0 && std::fabs(oc_return_out()[OC_RET_TD_OFF]) < 23) ++landed;
        else std::printf("  flight %d: crashed %.0f, stopped %.0f, %.0f m off the middle\n", k, get(OC_CRASHED), oc_return_out()[OC_RET_STOPPED], oc_return_out()[OC_RET_TD_OFF]);
    }
    std::printf("  called in %d figures, it landed %d on the runway\n", called, landed);
    CHECK(called >= 15 && landed == called, "%d of %d", landed, called);
}

// Above the air there is nothing but the drive and the small thrusters. With the drive lit the mode turns the craft on its
// bells, three times as fast as the thrusters do; hands off, it stops where it is left and stays, or keeps the nose where
// the hold points, the drive still burning.
void turnedByItsBellsInSpace() {
    double took[2];
    for (int on = 0; on < 2; ++on) {
        aloft(7600, 0.7, 500000, 15000, 0);
        oc_tv(on);
        const V3 nose0 = oc::rot(oc::g.q, {1, 0, 0});
        auto turned = [&] { return std::acos(oc::clampd(oc::dot(oc::rot(oc::g.q, {1, 0, 0}), nose0), -1, 1)) * R2D; };
        const double t0 = get(OC_T);
        CHECK(hold({1, 0, 0}, 0.7, 30, [&] { return turned() > 90; }), "never round");
        took[on] = get(OC_T) - t0;
        hold({0, 0, 0}, 0.7, 3);
        const double left = turned();
        const V3 nose1 = oc::rot(oc::g.q, {1, 0, 0});
        hold({0, 0, 0}, 0.7, 5);
        const double crept = std::acos(oc::clampd(oc::dot(oc::rot(oc::g.q, {1, 0, 0}), nose1), -1, 1)) * R2D;
        std::printf("  %s: 90 degrees in %.1f s, stopped at %.0f, and in 5 s more off by %.2f\n", on ? "on its bells" : "on its thrusters", took[on], left, crept);
        CHECK(left < 125 && crept < 0.5, "stopped at %.0f degrees, then moved %.2f", left, crept);
    }
    CHECK(took[1] < took[0] / 2.5, "%.1f s against %.1f", took[1], took[0]);
    oc_sas(OC_SAS_PROGRADE);
    hold({0, 0, 0}, 0.7, 12);
    const double off = std::acos(oc::clampd(oc::dot(oc::rot(oc::g.q, {1, 0, 0}), oc::unit(oc::g.v)), -1, 1)) * R2D;
    std::printf("  told to hold prograde: %.2f degrees off it, on the bells\n", off);
    CHECK(tv(OC_TV_FLYING) == 1 && off < 1, "flying %.0f, %.2f degrees off", tv(OC_TV_FLYING), off);
}

// In the open Ring's air, whose floor is not the Earth's: the yaw turns the craft about its own upright axis, wherever round
// the Ring it is, and hands off it turns with the floor.
void inTheRingsAir() {
    oc_reset(LAT, LON, HDG);
    CHECK(oc_world(OC_WORLD_OPEN) == OC_WORLD_OPEN, "no open Ring");
    oc::g.autoMode = OC_AUTO_CREW;
    const oc::State base = oc::g;
    const double t = oc::timeOf(base);
    double worst = 0, drift = 0;
    int flown = 0;
    for (double round : {0.0, 60.0, 120.0, 180.0, 240.0, 300.0}) for (double along : {40.0, 150.0}) {
        oc::g = base;
        oc::State& s = oc::g;
        s.autoMode = OC_AUTO_OFF;
        s.onGround = s.gear = 0;
        s.prop = 15000;
        s.phase = OC_PH_ORBIT;
        s.sas = OC_SAS_HOLD;
        s.thr = 0.6;
        const V3 ref = oc::ringRef(t), axis = oc::ring.axis, out = ref * std::sin(round * D2R) + oc::cross(ref, axis) * std::cos(round * D2R), spin = oc::cross(axis, out);
        const double r = OC_RING_FLOOR_M - 25;
        s.r = oc::ringPos(t) + out * r + axis * 100.0;
        s.v = oc::ringVel(t) + oc::cross(axis * oc::RING_SPIN, out * r) + spin * along;
        const V3 x = oc::rotateAbout(spin, oc::unit(oc::cross(spin, out * -1.0)), 10 * D2R), y = oc::unit(oc::cross(out, x));
        s.q = oc::fromAxes(x, y, oc::cross(x, y));
        s.w = oc::irot(s.q, axis * (oc::RING_SPIN + along / OC_RING_FLOOR_M));
        oc_tv(1);
        for (int i = 0; i < 20; ++i) step({0, 0, 1}, 0.6);
        const oc::Local L = oc::localOf(s);
        CHECK(L.inRing && tv(OC_TV_FLYING) == 1, "round %.0f: in its air %d, flying %.0f", round, L.inRing, tv(OC_TV_FLYING));
        const V3 turns = s.w - L.airTurn;
        worst = std::fmax(worst, std::atan2(std::hypot(turns.x, turns.y), std::fabs(turns.z)) * R2D);
        ++flown;
        for (int i = 0; i < 30; ++i) step({0, 0, 0}, 0.6);
        const oc::Local M = oc::localOf(s);
        if (M.inRing) drift = std::fmax(drift, oc::norm(s.w - M.airTurn) * R2D);
    }
    std::printf("  %d places and speeds over the floor: the yaw turns the craft within %.1f degrees of its upright axis; let go, %.1f degrees a second against the floor\n", flown, worst, drift);
    CHECK(flown == 12 && worst < 8 && drift < 6, "%.1f degrees off its axis, %.1f a second", worst, drift);
}

// A craft stands on its thrust with sixteen metres of itself below its middle: let down until they are in the ground, it is
// wrecked. A take-off that dips its tail at the rotation, the crew's or a hard one by hand, is not.
void tooLowToStand() {
    aloft(0, 0.62, 60, 15000, 88);
    oc_tv(1);
    hold({0, 0, 0}, tv(OC_TV_HOVER), 5);
    CHECK(tv(OC_TV_HANG) == 1 && !get(OC_CRASHED), "not standing");
    CHECK(!hold({0, 0, 0}, tv(OC_TV_HOVER) - 0.2, 20, [] { return get(OC_ALT) < 5; }), "it stands with its tail in the ground");
    std::printf("  wrecked %.1f m up, the nose at %.0f degrees\n", get(OC_ALT), noseUp());
    CHECK(get(OC_CRASHED) == 1 && get(OC_ALT) > 8 && get(OC_ALT) < 19, "crashed %.0f at %.1f m", get(OC_CRASHED), get(OC_ALT));
    double tail = 1e9;
    for (int crew = 1; crew >= 0; --crew) {
        oc_reset(LAT, LON, HDG);
        if (!crew) oc_auto(OC_AUTO_OFF);
        for (int i = 0; i < 3500 && !get(OC_CRASHED) && get(OC_ALT) < 60; ++i) {
            if (crew) oc_step(1);
            else step({get(OC_TAS) > 80 ? 1.0 : 0, 0, 0}, 1);
            tail = std::fmin(tail, get(OC_ALT) + oc::dot(oc::rot(oc::g.q, {oc::TAIL_X, 0, 0}), oc::unit(oc::g.r)));
        }
        CHECK(!get(OC_CRASHED) && get(OC_ALT) > 59, "%s: crashed %.0f at %.0f m", crew ? "the crew's take-off" : "a hard one by hand", get(OC_CRASHED), get(OC_ALT));
    }
    std::printf("  a take-off pulled hard by hand puts the bells' mouths %.1f m under and flies on\n", -tail);
    CHECK(tail < -0.5, "the take-offs never put the tail to the ground (%.1f m): nothing is shown", tail);
}

// ---- replay -------------------------------------------------------------------------------------

// Every field of the mode's state is in the hash while the mode is on, and none while it is off.
void hashCoversTheMode() {
    aloft(100, 0.8);
    oc_tv(1);
    hold({1, 0.5, 0}, 0.8, 1);
    hold({0, 0, 0}, 0.8, 3);
    CHECK(sizeof(oc::TvState) == 9 * 4 + 4 + 8 + 3 * 8 + sizeof(V3) + sizeof(oc::Q) + 3 * 8, "tv_state.h has changed (%zu bytes): hash the new field in tvHash and change it here", sizeof(oc::TvState));
    const unsigned h = oc_hash();
    const oc::State was = oc::g;
    int seen = 0, fields = 0;
    auto change = [&](const char* name, const std::function<void(oc::TvState&)>& f) {
        oc::g = was;
        f(oc::g.tv);
        ++fields;
        if (oc_hash() != h) ++seen;
        else std::printf("  %s is not in the hash\n", name);
    };
    change("on", [](oc::TvState& k) { k.on = 2; });
    change("flying", [](oc::TvState& k) { k.flying = 2; });
    change("why", [](oc::TvState& k) { k.why += 1; });
    change("back", [](oc::TvState& k) { k.back += 1; });
    change("hang", [](oc::TvState& k) { k.hang += 1; });
    change("held", [](oc::TvState& k) { k.held += 1; });
    change("free", [](oc::TvState& k) { k.free += 1; });
    change("calm", [](oc::TvState& k) { k.calm += 1; });
    change("leaves", [](oc::TvState& k) { k.leaves += 1; });
    change("pace", [](oc::TvState& k) { k.pace += 1e-9; });
    change("step", [](oc::TvState& k) { k.step += 1; });
    change("up", [](oc::TvState& k) { k.up += 1e-9; });
    change("side", [](oc::TvState& k) { k.side += 1e-9; });
    change("twist", [](oc::TvState& k) { k.twist += 1e-9; });
    change("stick.x", [](oc::TvState& k) { k.stick.x += 1e-9; });
    change("stick.y", [](oc::TvState& k) { k.stick.y += 1e-9; });
    change("stick.z", [](oc::TvState& k) { k.stick.z += 1e-9; });
    change("hold.w", [](oc::TvState& k) { k.hold.w += 1e-9; });
    change("hold.x", [](oc::TvState& k) { k.hold.x += 1e-9; });
    change("hold.y", [](oc::TvState& k) { k.hold.y += 1e-9; });
    change("hold.z", [](oc::TvState& k) { k.hold.z += 1e-9; });
    change("hangAlt", [](oc::TvState& k) { k.hangAlt += 1e-6; });
    change("lever", [](oc::TvState& k) { k.lever += 1e-9; });
    std::printf("  %d of %d fields\n", seen, fields);
    CHECK(seen == fields && fields == 23, "%d of %d", seen, fields);
    oc::g = was;
    oc_tv(0);
    hold({0, 0, 0}, 0.8, 40, [] { return tv(OC_TV_FLYING) == 0; });
    const oc::TvState nil{};
    CHECK(std::memcmp(&oc::g.tv, &nil, sizeof nil) == 0, "something of the mode is left when it is off");
}

// A minute of figures, flown twice, is the same flight to the bit; and stopped anywhere, its state carried over and flown
// on, it ends where the straight one does.
void theSameTwiceAndResumed() {
    auto stick = [](int i) {
        static const Stick parts[] = {{1, 0, 0}, {0, 0, 0}, {-1, 1, 0}, {0, 0, 1}, {1, 0, -1}, {0, -1, 0}, {0, 0, 0}, {0.4, 0.2, -0.6}};
        return parts[(i / 85) % 8];
    };
    auto throttle = [](int i) { return i % 1500 < 1000 ? 0.9 : i % 1500 < 1300 ? 0.62 : 0.1; };   // through letting go and taking up again
    auto run = [&](int from, int to) { for (int i = from; i < to; ++i) { step(stick(i), throttle(i)); } };
    const int N = 3000;
    unsigned end[2];
    double flown[OC_COUNT], shown[OC_TV_COUNT];
    int backs = 0;
    for (int k = 0; k < 2; ++k) {
        aloft(130, 0.9, 6000);
        oc_tv(1);
        for (int i = 0; i < N; ++i) { step(stick(i), throttle(i)); backs += tv(OC_TV_BACK) > 0; }
        end[k] = oc_hash();
    }
    std::memcpy(flown, oc_out(), sizeof flown);
    std::memcpy(shown, oc_tv_out(), sizeof shown);
    CHECK(end[0] == end[1], "%08x and %08x", end[0], end[1]);
    CHECK(!get(OC_CRASHED) && backs > 0, "crashed %.0f; the way back flew %d steps", get(OC_CRASHED), backs);
    // stopped at every half second, another figure flown in between, and flown on for three: as the straight one was
    std::vector<oc::State> kept;
    std::vector<oc::Controls> had;
    std::vector<unsigned> hashes;
    aloft(130, 0.9, 6000);
    oc_tv(1);
    for (int i = 0; i < N; ++i) {
        if (i % 25 == 0) { kept.push_back(oc::g); had.push_back(oc::hands); hashes.push_back(oc_hash()); }
        step(stick(i), throttle(i));
    }
    aloft(60, 0.3);
    oc_tv(1);
    hold({0, 1, 1}, 0.5, 1);
    const oc::State other = oc::g;
    int differ = 0, stops = 0, ends = 0;
    for (int k = 0; k + 6 < (int)kept.size(); ++k) {
        oc::g = other;
        hold({0.5, -1, 1}, 0.6, 1);
        oc::g = kept[k];
        oc::hands = had[k];
        run(25 * k, 25 * k + 150);
        ++stops;
        if (oc_hash() != hashes[k + 6]) ++differ;
        if (k % 17 != 5) continue;
        run(25 * k + 150, N);   // and a few of them to the end
        ++ends;
        if (oc_hash() != end[0] || std::memcmp(flown, oc_out(), sizeof flown) != 0 || std::memcmp(shown, oc_tv_out(), sizeof shown) != 0) ++differ;
    }
    std::printf("  hash %08x; stopped at %d places and flown on, %d of them to the end: %d go elsewhere; the way back flew %d steps of it\n", end[0], stops, ends, differ, backs / 2);
    CHECK(differ == 0 && stops > 100 && ends >= 6, "%d of %d", differ, stops);
}

// Any stick at all, thrown about for ten minutes in the air and above it: nothing that is not a number, no rate past what
// it is given, and no more than the wing is let bear.
void anyStickAtAll() {
    std::uint32_t seed = 42;
    auto U = [&] { seed = seed * 1664525u + 1013904223u; return (seed >> 8) / 16777216.0; };
    long bad = 0, steps = 0;
    double spin = 0, bears = 0;
    for (int flight = 0; flight < 10; ++flight) {
        aloft(20 + 25.0 * flight, 0.8, flight < 8 ? 9000 : 300000);
        oc_tv(1);
        Stick k{0, 0, 0};
        double throttle = 0.8;
        for (int i = 0; i < 3000 && !get(OC_CRASHED); ++i, ++steps) {
            if (i % 15 == 0) k = {2 * U() - 1, 2 * U() - 1, 2 * U() - 1};
            if (i % 40 == 0 && U() < 0.5) k = {std::round(k.pitch), std::round(k.roll), std::round(k.yaw)};
            if (i % 100 == 0) throttle = 0.22 + 0.8 * U();
            if (i % 700 == 350) oc_tv(U() < 0.5);
            if (i % 700 == 500) oc_tv(1);
            if (i % 900 == 10) oc_controls(NAN, 0, 0, 1, 0, 0, 0, 0, 0);
            step(k, throttle);
            for (int j = 0; j < OC_COUNT; ++j) if (!std::isfinite(get(j))) ++bad;
            for (int j = 0; j < OC_TV_COUNT; ++j) if (!std::isfinite(tv(j))) ++bad;
            spin = std::fmax(spin, oc::norm(oc::g.w));
            bears = std::fmax(bears, std::fabs(tv(OC_TV_LOAD)));
        }
    }
    std::printf("  %ld steps: %ld readouts not numbers; the fastest turn %.0f degrees a second; %.1f g at most\n", steps, bad, spin * R2D, bears);
    CHECK(steps > 20000 && bad == 0, "%ld steps, %ld", steps, bad);
    CHECK(spin * R2D < 260 && bears < 10.5, "%.0f degrees a second, %.1f g", spin * R2D, bears);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"off_changes_nothing", offChangesNothing},
    {"the_crew_flies_on", theCrewFliesOn},
    {"attack_past_the_stall", attackPastTheStall},
    {"below_the_burst_the_old_air", belowTheBurstTheOldAir},
    {"the_air_past_the_burst", theAirPastTheBurst},
    {"the_bells_push_on_their_arm", theBellsPushOnTheirArm},
    {"each_stick_its_own_axis", eachStickItsOwnAxis},
    {"the_nose_to_ninety_and_back", theNoseToNinetyAndBack},
    {"turned_back_in_less_room", turnedBackInLessRoom},
    {"right_round_on_the_level", rightRoundOnTheLevel},
    {"stands_on_its_thrust", standsOnItsThrust},
    {"left_climbing_it_stands", leftClimbingItStands},
    {"stands_however_it_is_left", standsHoweverItIsLeft},
    {"into_a_flat_spin_and_out", intoAFlatSpinAndOut},
    {"the_wing_bears_no_more", theWingBearsNoMore},
    {"lets_go_and_says_why", letsGoAndSaysWhy},
    {"back_from_anywhere", backFromAnywhere},
    {"back_from_any_height", backFromAnyHeight},
    {"a_crew_called_in_a_figure", aCrewCalledInAFigure},
    {"the_crew_home_called_in_a_figure", theCrewHomeCalledInAFigure},
    {"turned_by_its_bells_in_space", turnedByItsBellsInSpace},
    {"in_the_rings_air", inTheRingsAir},
    {"too_low_to_stand", tooLowToStand},
    {"hash_covers_the_mode", hashCoversTheMode},
    {"the_same_twice_and_resumed", theSameTwiceAndResumed},
    {"any_stick_at_all", anyStickAtAll},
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
