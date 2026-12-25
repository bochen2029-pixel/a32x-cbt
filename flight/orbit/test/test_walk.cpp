// The walk's tests (orbit_walk.h). Each states a piece of the physics of a turning frame, or a promise of
// the walk's core. Where the frame's two forces are at work, the test works the same motion out again
// from outside the ring, where there are no such forces and a body let go moves in a straight line, and
// holds the two equal. Run one by name (test_walk dropped_ball) or all; ctest runs each line below that
// reads "// TEST: <name>". MIT.
//
// TEST: readouts_block
// TEST: one_g_on_the_floor
// TEST: rest_stays_put
// TEST: spinward_is_heavier
// TEST: push_off_is_bounded
// TEST: jump_is_a_straight_line
// TEST: running_jumps
// TEST: dropped_ball
// TEST: thrown_ball
// TEST: hub_is_nearly_weightless
// TEST: lift_down
// TEST: lift_up
// TEST: call_the_lift
// TEST: walls_hold
// TEST: hatch_to_floor
// TEST: back_aboard
// TEST: plan_is_sound
// TEST: bulkheads_seal_the_deck
// TEST: walk_to_the_bulkhead
// TEST: ball_off_the_bulkhead
// TEST: deterministic
//
// The open world's (RING_AIR_SPEC.md):
// TEST: step_out_refusals
// TEST: step_out_and_board
// TEST: the_flight_goes_on
// TEST: craft_is_solid
// TEST: air_at_the_head
// TEST: the_mast
// TEST: thin_air
// TEST: ball_from_twenty_metres
// TEST: ball_in_the_air
// TEST: the_breeze
// TEST: out_by_the_gate
// TEST: the_hangar
// TEST: told_land
// TEST: shores_and_bridges
// TEST: open_deterministic

#include "../core/internal.h"   // deck.cpp's own account of the band round the flight deck, to hold the walk's to it
#include "../core/orbit_core.h"
#include "../core/orbit_walk.h"

#include <cmath>
#include <cstdio>
#include <cstring>
#include <initializer_list>

namespace {

int failures = 0;

#define CHECK(cond, ...)                                              \
    do {                                                              \
        if (!(cond)) {                                                \
            std::printf("  FAIL %s:%d: %s — ", __FILE__, __LINE__, #cond); \
            std::printf(__VA_ARGS__);                                 \
            std::printf("\n");                                        \
            ++failures;                                               \
        }                                                             \
    } while (0)

const double PI = 3.14159265358979323846, G0 = 9.80665;
const double W = OC_RING_SPIN, R = OC_RING_FLOOR_M, RL = OC_WALK_LOBBY_M;
const double CM = OC_WALK_CM_M, RB = OC_WALK_BALL_M;
const double V_LIFT = OC_WALK_LIFT_PUSH / (2 * W);
const double STREET = 2 * PI * R / OC_WALK_STREETS;
const double SPIN = 0, AXIS = PI / 2, ANTI = PI, BACK = -PI / 2;   // headings
// The flight deck, from orbit_core.h: its middle in the floor's arc from spoke 0, its half-length, and from its
// middle to a bulkhead's face toward the town
const double DECK_MID = OC_DECK_ANGLE_DEG * PI / 180 * R, DECK_HALF = OC_DECK_ARC_M / 2, SEALED = DECK_HALF + OC_DECK_BULKHEAD_M;
// m of floor from the deck's middle to s, either way round
double fromDeck(double s) {
    double d = std::fmod(s - DECK_MID, 2 * PI * R);
    if (d > PI * R) d -= 2 * PI * R;
    if (d < -PI * R) d += 2 * PI * R;
    return std::fabs(d);
}

double get(int i) { return oc_walk_out()[i]; }
bool finite() {
    for (int i = 0; i < oc_walk_out_len(); ++i)
        if (!std::isfinite(get(i))) return false;
    return true;
}

// Hands off, standing.
void still() { oc_walk_controls(0, 0, get(OC_WALK_HEADING), 0, 0, 0, 0); }
void stepFor(double seconds) { oc_walk_step((int)std::lround(seconds / OC_DT)); }

// Walk, or run, straight ahead on a heading for a while.
void go(double heading, double seconds, bool run = false) {
    oc_walk_controls(1, 0, heading, 0, run, 0, 0);
    stepFor(seconds);
}

void press(bool jump, bool use) {   // one press, let go at once
    oc_walk_controls(0, 0, get(OC_WALK_HEADING), get(OC_WALK_PITCH), 0, jump, use);
    oc_walk_controls(0, 0, get(OC_WALK_HEADING), get(OC_WALK_PITCH), 0, 0, 0);
}

// A body let go in the ring, seen from outside: it leaves radius r0 with the velocity (vs, vc, vh) it
// had in the ring's frame (spinward, along the axis, up), keeps the floor's own speed W r0 on top of
// that, and goes straight until it is at radius r1. How long that takes, and where the ring's frame
// finds it then: turned by dth round the ring from where it left, and dc along the axis.
void straightLine(double r0, double vs, double vc, double vh, double r1, double* time, double* dth, double* dc) {
    const double vt = vs + W * r0, vr = -vh;   // across and along the radius, outside
    const double a = vr * vr + vt * vt, b = r0 * vr, c = r0 * r0 - r1 * r1;
    const double t = (-b + std::sqrt(b * b - a * c)) / a;
    *time = t;
    *dth = std::atan2(vt * t, r0 + vr * t) - W * t;   // the ring has turned W t meanwhile
    *dc = vc * t;
}

// ---- the tests ----------------------------------------------------------------------------------

void readoutsBlock() {
    oc_walk_reset(OC_WALK_AT_FLOOR);
    stepFor(1);
    CHECK(oc_walk_out_len() == OC_WALK_COUNT, "%d readouts", oc_walk_out_len());
    CHECK(std::fabs(get(OC_WALK_T) - 1) < 1e-9, "the clock reads %.3f s after a second", get(OC_WALK_T));
    CHECK(finite(), "finite");
    const double t = get(OC_WALK_T);
    oc_walk_reset(7);   // no such place: refused, nothing moves
    CHECK(get(OC_WALK_T) == t, "a reset at no place was not refused");
}

// Standing on the rim floor: omega^2 r, one g.
void oneGOnTheFloor() {
    oc_walk_reset(OC_WALK_AT_FLOOR);
    stepFor(2);
    const double weight = -get(OC_WALK_FELT_H);
    std::printf("  standing on the floor: %.4f m/s2, %.4f g\n", weight, get(OC_WALK_G));
    CHECK(get(OC_WALK_WHERE) == OC_WALK_ON_FLOOR && get(OC_WALK_GROUND) == 1, "on the floor");
    CHECK(std::fabs(get(OC_WALK_G) - 1) < 0.005, "%.4f g", get(OC_WALK_G));
    CHECK(std::fabs(weight - W * W * (R - CM)) < 1e-12, "the floor's push %.6f against omega^2 r %.6f", weight, W * W * (R - CM));
    CHECK(get(OC_WALK_FELT_S) == 0 && get(OC_WALK_FELT_C) == 0, "a sideways pull at rest");
    CHECK(std::fabs(get(OC_WALK_CENTRIFUGAL) - weight) < 1e-12, "the centrifugal readout");
    CHECK(get(OC_WALK_COR_S) == 0 && get(OC_WALK_COR_C) == 0 && get(OC_WALK_COR_H) == 0, "Coriolis at rest");
    CHECK(std::fabs(get(OC_WALK_H)) < 1e-9 && std::fabs(get(OC_WALK_R) - (R - CM)) < 1e-9, "the feet %.2e m off the floor", get(OC_WALK_H));
}

// At rest the walker stays where it is, for minutes: on the floor, in the lobby, in a waiting car.
void restStaysPut() {
    for (int place : {OC_WALK_AT_FLOOR, OC_WALK_AT_HATCH, OC_WALK_AT_LIFT}) {
        oc_walk_reset(place);
        const double x = get(OC_WALK_EYE_X), y = get(OC_WALK_EYE_Y), z = get(OC_WALK_EYE_Z);
        stepFor(300);
        const double moved = std::sqrt(std::pow(get(OC_WALK_EYE_X) - x, 2) + std::pow(get(OC_WALK_EYE_Y) - y, 2) + std::pow(get(OC_WALK_EYE_Z) - z, 2));
        CHECK(moved < 1e-9, "place %d: moved %.3e m in five minutes", place, moved);
        CHECK(get(OC_WALK_SPEED) == 0 && get(OC_WALK_VH) == 0, "place %d: creeping at %.3e m/s", place, get(OC_WALK_SPEED));
        CHECK(get(OC_WALK_GROUND) == 1 && finite(), "place %d: on its feet", place);
    }
}

// Walking spinward the walker turns faster about the axis than the floor does, and weighs more:
// (W r + v)^2 / r, which is omega^2 r and 2 omega v and a little. Antispinward, less. Along the axis, the same.
void spinwardIsHeavier() {
    const double r = R - CM, standing = W * W * r;
    for (const bool run : {false, true}) {
        const double v = run ? OC_WALK_RUN : OC_WALK_PACE;
        double change[2];
        for (int way = 0; way < 2; ++way) {
            oc_walk_reset(OC_WALK_AT_FLOOR);
            CHECK(oc_walk_put(300, OC_WALK_PROMENADE_M) == 1, "the promenade is free");
            go(way == 0 ? SPIN : ANTI, 10, run);
            const double vs = get(OC_WALK_VS), weight = -get(OC_WALK_FELT_H);
            change[way] = weight - standing;
            CHECK(std::fabs(std::fabs(vs) - v) < 1e-9 && std::fabs(get(OC_WALK_VC)) < 1e-9, "walking at %.6f m/s, %.2e along the axis", vs, get(OC_WALK_VC));
            CHECK(std::fabs(weight - std::pow(W * r + vs, 2) / r) < 1e-9, "the floor's push %.6f against (W r + v)^2 / r", weight);
            // the change is 2 omega v, and v^2 / r besides: at a walk a third of a per cent of it, at a run nine tenths
            CHECK(std::fabs(change[way] - (2 * W * vs + vs * vs / r)) < 1e-9, "the change %.9f against 2 omega v + v^2 / r %.9f", change[way], 2 * W * vs + vs * vs / r);
            CHECK(std::fabs(change[way] - 2 * W * vs) < (run ? 0.01 : 0.005) * 2 * W * v, "the change %.5f against 2 omega v %.5f", change[way], 2 * W * vs);
            CHECK(std::fabs(get(OC_WALK_COR_H) + 2 * W * vs) < 1e-12 && std::fabs(get(OC_WALK_COR_S)) < 1e-12, "Coriolis: %.5f up", get(OC_WALK_COR_H));
        }
        std::printf("  %s at %.1f m/s: %+.4f m/s2 spinward (%+.2f %%), %+.4f antispinward (%+.2f %%); 2 omega v is %.4f\n", run ? "running" : "walking", v,
                    change[0], 100 * change[0] / standing, change[1], 100 * change[1] / standing, 2 * W * v);
        CHECK(change[0] > 0 && change[1] < 0, "heavier spinward, lighter antispinward");
    }
    oc_walk_reset(OC_WALK_AT_FLOOR);
    oc_walk_put(300, OC_WALK_PROMENADE_M);
    go(AXIS, 2);
    CHECK(std::fabs(get(OC_WALK_VC) - OC_WALK_PACE) < 1e-3, "walking along the axis at %.3f m/s", get(OC_WALK_VC));
    CHECK(std::fabs(-get(OC_WALK_FELT_H) - standing) < 1e-12, "along the axis the weight changed by %.3e", -get(OC_WALK_FELT_H) - standing);
}

// The legs push no harder than they can, and no harder than the soles hold: mu times the weight. On the
// rim the legs are the limit; where the weight is next to nothing, the soles are.
void pushOffIsBounded() {
    auto hardest = [](double heading) {
        double most = 0, was = 0;
        oc_walk_controls(1, 0, heading, 0, 1, 0, 0);
        for (int i = 0; i < 400; ++i) {
            oc_walk_step(1);
            const double v = get(OC_WALK_SPEED);
            if ((v - was) / OC_DT > most) most = (v - was) / OC_DT;
            was = v;
        }
        return most;
    };
    oc_walk_reset(OC_WALK_AT_FLOOR);
    oc_walk_put(300, OC_WALK_PROMENADE_M);
    const double rim = hardest(AXIS);
    oc_walk_reset(OC_WALK_AT_HATCH);
    const double lobby = hardest(AXIS);
    oc_walk_reset(OC_WALK_AT_LIFT);
    const double car = hardest(BACK);   // along the axis, where walking does not change the weight
    std::printf("  the hardest push off: %.2f m/s2 on the rim, %.3f in the lobby on its grip floor, %.3f in a car at the hub\n", rim, lobby, car);
    CHECK(std::fabs(rim - OC_WALK_PUSH) < 1e-9, "on the rim: %.3f", rim);
    CHECK(std::fabs(lobby - OC_WALK_MU * (W * W * (RL - CM) + OC_WALK_GRIP)) < 1e-9, "in the lobby: %.4f", lobby);
    CHECK(std::fabs(car - OC_WALK_MU * W * W * (RL - CM)) < 1e-9, "in a car at the hub: %.4f", car);
}

// A jump straight up, a metre high. From outside the ring the jumper keeps the floor's speed and adds the
// jump's, inward: a straight chord across the corner of the circle. It lands spinward of where it left.
void jumpIsAStraightLine() {
    oc_walk_reset(OC_WALK_AT_FLOOR);
    oc_walk_put(300, OC_WALK_PROMENADE_M);
    stepFor(1);
    const double r0 = get(OC_WALK_R), th0 = get(OC_WALK_THETA), c0 = get(OC_WALK_C);
    double time, dth, dc;
    straightLine(r0, 0, 0, OC_WALK_JUMP, r0, &time, &dth, &dc);
    press(true, false);
    double worst = 0, weightless = 1;
    // every step of the flight against the chord: the jumper's place outside, turned back into the ring's frame
    for (int i = 1; i <= 200 && get(OC_WALK_JUMPS) == 0; ++i) {
        oc_walk_step(1);
        if (get(OC_WALK_GROUND) == 1) break;
        const double t = i * OC_DT, vt = W * r0, vr = -OC_WALK_JUMP;
        const double x = r0 + vr * t, y = vt * t;   // along and across the radius it left on, outside
        const double radius = std::hypot(x, y), angle = th0 + std::atan2(y, x) - W * t;
        const double err = std::hypot(get(OC_WALK_R) - radius, radius * (get(OC_WALK_THETA) - angle));
        if (err > worst) worst = err;
        if (get(OC_WALK_G) != 0) weightless = 0;
        CHECK(std::fabs(get(OC_WALK_C) - c0) < 1e-12, "it drifted along the axis");
    }
    std::printf("  a %.3f m jump: %.4f s in the air, down %.2f mm spinward; the straight line outside says %.4f s, %.2f mm; apart by %.1e m at most on the way\n",
                get(OC_WALK_JUMP_RISE), get(OC_WALK_JUMP_T), get(OC_WALK_JUMP_DS) * 1000, time, R * dth * 1000, worst);
    CHECK(get(OC_WALK_JUMPS) == 1, "it landed");
    CHECK(std::fabs(get(OC_WALK_JUMP_RISE) - 1.0) < 0.01, "a rise of %.4f m", get(OC_WALK_JUMP_RISE));
    CHECK(worst < 1e-9, "the flight left the straight line by %.3e m", worst);
    CHECK(std::fabs(get(OC_WALK_JUMP_T) - time) < 1e-9, "%.9f s in the air against %.9f", get(OC_WALK_JUMP_T), time);
    CHECK(std::fabs(get(OC_WALK_JUMP_DS) - R * dth) < 1e-9, "down %.9f m spinward against %.9f", get(OC_WALK_JUMP_DS), R * dth);
    CHECK(get(OC_WALK_JUMP_DS) > 0.05 && get(OC_WALK_JUMP_DS) < 0.057, "spinward by %.4f m", get(OC_WALK_JUMP_DS));
    CHECK(std::fabs(get(OC_WALK_JUMP_DC)) < 1e-12, "sideways by %.3e m", get(OC_WALK_JUMP_DC));
    CHECK(weightless == 1, "weight in the air");
    stepFor(1);
    CHECK(get(OC_WALK_GROUND) == 1 && std::fabs(get(OC_WALK_H)) < 1e-9 && get(OC_WALK_SPEED) < 1e-6, "standing again after it");
}

// Jumps on the move: spinward, antispinward, along the axis, at a walk and at a run. Each lands where the
// straight line outside says. Going spinward the jumper is heavier and the jump shorter.
void runningJumps() {
    double times[2] = {0, 0};
    for (const bool run : {false, true}) {
        for (const double heading : {SPIN, ANTI, AXIS, 0.7}) {
            oc_walk_reset(OC_WALK_AT_FLOOR);
            oc_walk_put(300, OC_WALK_PROMENADE_M);
            go(heading, 4, run);
            const double r0 = get(OC_WALK_R), vs = get(OC_WALK_VS), vc = get(OC_WALK_VC);
            double time, dth, dc;
            straightLine(r0, vs, vc, OC_WALK_JUMP, r0, &time, &dth, &dc);
            oc_walk_controls(1, 0, heading, 0, run, 1, 0);
            for (int i = 0; i < 200 && get(OC_WALK_JUMPS) == 0; ++i) oc_walk_step(1);
            CHECK(get(OC_WALK_JUMPS) == 1, "heading %.2f: it landed", heading);
            CHECK(std::fabs(get(OC_WALK_JUMP_T) - time) < 1e-9, "heading %.2f: %.9f s against %.9f", heading, get(OC_WALK_JUMP_T), time);
            CHECK(std::fabs(get(OC_WALK_JUMP_DS) - R * dth) < 1e-8, "heading %.2f: %.9f m round the ring against %.9f", heading, get(OC_WALK_JUMP_DS), R * dth);
            CHECK(std::fabs(get(OC_WALK_JUMP_DC) - dc) < 1e-8, "heading %.2f: %.9f m along the axis against %.9f", heading, get(OC_WALK_JUMP_DC), dc);
            if (run && heading == SPIN) times[0] = get(OC_WALK_JUMP_T);
            if (run && heading == ANTI) times[1] = get(OC_WALK_JUMP_T);
        }
    }
    std::printf("  a running jump: %.4f s in the air spinward, %.4f s antispinward\n", times[0], times[1]);
    CHECK(times[0] < times[1] - 0.05, "the spinward jump is the shorter");
}

// A ball let go two metres up. Outside, it keeps the speed of the place it was let go from, which is
// slower than the floor's, and goes straight: the floor overtakes it, and it comes down antispinward.
void droppedBall() {
    struct Case { int place; double R; };
    for (const Case k : {Case{OC_WALK_AT_FLOOR, R}, Case{OC_WALK_AT_HATCH, RL}}) {
        oc_walk_reset(k.place);
        if (k.place == OC_WALK_AT_FLOOR) oc_walk_put(300, OC_WALK_PROMENADE_M);
        oc_walk_controls(0, 0, AXIS, 0, 0, 0, 0);
        const double r0 = k.R - 2 - RB, r1 = k.R - RB;
        double time, dth, dc;
        straightLine(r0, 0, 0, 0, r1, &time, &dth, &dc);
        oc_walk_ball(2, 0);
        CHECK(get(OC_WALK_BALL) == OC_BALL_FLYING, "the ball is let go");
        for (int i = 0; i < 2000 && get(OC_WALK_BALL_FALLS) == 0; ++i) oc_walk_step(1);
        std::printf("  a ball dropped 2 m %s: %.4f s, down %.2f mm antispinward; outside: %.4f s, %.2f mm\n", k.place == OC_WALK_AT_FLOOR ? "on the floor" : "in the lobby",
                    get(OC_WALK_BALL_T), -get(OC_WALK_BALL_DS) * 1000, time, -k.R * dth * 1000);
        CHECK(get(OC_WALK_BALL_FALLS) == 1, "it came down");
        CHECK(std::fabs(get(OC_WALK_BALL_T) - time) < 1e-9, "%.9f s against %.9f", get(OC_WALK_BALL_T), time);
        CHECK(std::fabs(get(OC_WALK_BALL_DS) - k.R * dth) < 1e-9, "%.9f m against %.9f", get(OC_WALK_BALL_DS), k.R * dth);
        CHECK(get(OC_WALK_BALL_DS) < 0 && std::fabs(get(OC_WALK_BALL_DC)) < 1e-12, "antispinward, and not along the axis");
        stepFor(30);
        CHECK(get(OC_WALK_BALL) == OC_BALL_RESTING && finite(), "it comes to rest");
    }
    // let go by a walker on the move, it keeps the hand's speed: the walker turns about the axis as the
    // floor's circle does, so the hand, half a metre further in than the walker's middle, goes a little slower
    oc_walk_reset(OC_WALK_AT_FLOOR);
    oc_walk_put(300, OC_WALK_PROMENADE_M);
    go(SPIN, 4);
    double time, dth, dc;
    straightLine(R - 1.5 - RB, get(OC_WALK_VS) * (R - 1.5 - RB) / get(OC_WALK_R), 0, 0, R - RB, &time, &dth, &dc);
    oc_walk_ball(1.5, 0);
    for (int i = 0; i < 200 && get(OC_WALK_BALL_FALLS) == 0; ++i) oc_walk_step(1);
    CHECK(std::fabs(get(OC_WALK_BALL_T) - time) < 1e-9 && std::fabs(get(OC_WALK_BALL_DS) - R * dth) < 1e-8, "let go at a walk: %.9f s, %.9f m against %.9f s, %.9f m",
          get(OC_WALK_BALL_T), get(OC_WALK_BALL_DS), time, R * dth);
}

// A ball thrown, any which way: still a straight line outside.
void thrownBall() {
    struct Throw { double heading, pitch, speed; };
    for (const Throw k : {Throw{SPIN, 0.5, 6}, Throw{ANTI, 0.5, 6}, Throw{AXIS, 0.3, 8}, Throw{2.2, 1.0, 5}}) {
        oc_walk_reset(OC_WALK_AT_FLOOR);
        oc_walk_put(300, 45);
        oc_walk_controls(0, 0, k.heading, k.pitch, 0, 0, 0);
        const double r0 = R - 1.5 - RB, level = k.speed * std::cos(k.pitch);
        double time, dth, dc;
        straightLine(r0, level * std::cos(k.heading), level * std::sin(k.heading), k.speed * std::sin(k.pitch), R - RB, &time, &dth, &dc);
        oc_walk_ball(1.5, k.speed);
        for (int i = 0; i < 500 && get(OC_WALK_BALL_FALLS) == 0; ++i) oc_walk_step(1);
        CHECK(get(OC_WALK_BALL_FALLS) == 1, "it came down");
        CHECK(std::fabs(get(OC_WALK_BALL_T) - time) < 1e-9, "heading %.1f: %.9f s against %.9f", k.heading, get(OC_WALK_BALL_T), time);
        CHECK(std::fabs(get(OC_WALK_BALL_DS) - R * dth) < 1e-8 && std::fabs(get(OC_WALK_BALL_DC) - dc) < 1e-8, "heading %.1f: %.6f, %.6f m against %.6f, %.6f",
              k.heading, get(OC_WALK_BALL_DS), get(OC_WALK_BALL_DC), R * dth, dc);
    }
    // thrown at the same speed and angle, a ball goes further antispinward than spinward: it is lighter that way
    double reach[2];
    for (int way = 0; way < 2; ++way) {
        oc_walk_reset(OC_WALK_AT_FLOOR);
        oc_walk_put(300, 45);
        oc_walk_controls(0, 0, way == 0 ? SPIN : ANTI, 0.6, 0, 0, 0);
        oc_walk_ball(1.5, 12);
        for (int i = 0; i < 500 && get(OC_WALK_BALL_FALLS) == 0; ++i) oc_walk_step(1);
        reach[way] = std::fabs(get(OC_WALK_BALL_DS));
    }
    std::printf("  thrown at 12 m/s, 34 deg up: %.2f m spinward, %.2f m antispinward\n", reach[0], reach[1]);
    CHECK(reach[1] > reach[0] + 0.5, "the antispinward throw is the longer");
}

// The hub's lobby: three hundredths of a g. A jump there is a leap of twenty seconds that comes down far
// spinward, and a run against the spin takes most of what weight there is.
void hubIsNearlyWeightless() {
    oc_walk_reset(OC_WALK_AT_HATCH);
    stepFor(1);
    const double r0 = get(OC_WALK_R), standing = -get(OC_WALK_FELT_H);
    std::printf("  standing in the lobby: %.4f m/s2, %.4f g\n", standing, get(OC_WALK_G));
    CHECK(get(OC_WALK_WHERE) == OC_WALK_IN_HUB && get(OC_WALK_USE) == OC_USE_HATCH, "at the hatch");
    CHECK(std::fabs(r0 - (RL - CM)) < 1e-9 && std::fabs(standing - W * W * r0) < 1e-12, "omega^2 r in the lobby: %.6f", standing);
    CHECK(get(OC_WALK_G) < 0.035 && get(OC_WALK_G) > 0.025, "%.4f g", get(OC_WALK_G));
    double time, dth, dc;
    straightLine(r0, 0, 0, OC_WALK_JUMP, r0, &time, &dth, &dc);
    press(true, false);
    for (int i = 0; i < 3000 && get(OC_WALK_JUMPS) == 0; ++i) oc_walk_step(1);
    std::printf("  a jump there: %.2f s in the air, %.1f m up, down %.2f m spinward; outside: %.2f s, %.2f m\n", get(OC_WALK_JUMP_T), get(OC_WALK_JUMP_RISE),
                get(OC_WALK_JUMP_DS), time, RL * dth);
    CHECK(get(OC_WALK_JUMPS) == 1, "it landed");
    CHECK(std::fabs(get(OC_WALK_JUMP_T) - time) < 1e-8, "%.9f s against %.9f", get(OC_WALK_JUMP_T), time);
    CHECK(std::fabs(get(OC_WALK_JUMP_DS) - RL * dth) < 1e-7, "%.9f m against %.9f", get(OC_WALK_JUMP_DS), RL * dth);
    CHECK(get(OC_WALK_JUMP_T) > 15 && get(OC_WALK_JUMP_DS) > 30 && get(OC_WALK_JUMP_RISE) > 20, "a leap");
    // a run against the spin: (W r - v)^2 / r
    oc_walk_reset(OC_WALK_AT_HATCH);
    go(ANTI, 20, true);
    const double vs = get(OC_WALK_VS), weight = -get(OC_WALK_FELT_H);
    std::printf("  running against the spin there at %.2f m/s: %.4f m/s2, %.0f %% of standing\n", -vs, weight, 100 * weight / standing);
    CHECK(std::fabs(vs + OC_WALK_RUN) < 1e-6, "running at %.4f m/s", vs);
    CHECK(std::fabs(weight - std::pow(W * r0 + vs, 2) / r0) < 1e-12, "%.6f against (W r + v)^2 / r", weight);
    CHECK(weight < 0.2 * standing, "lighter by far: %.4f of %.4f", weight, standing);
}

// One ride down in a car: what the rider weighs at each height, the sideways push while it moves, and
// the arrival. Returns the ride's time.
double rideDown(bool print) {
    oc_walk_reset(OC_WALK_AT_LIFT);
    CHECK(get(OC_WALK_WHERE) == OC_WALK_IN_LIFT && get(OC_WALK_LIFT) == OC_LIFT_AT_HUB && get(OC_WALK_USE) == OC_USE_RIDE, "in the car, at the hub");
    press(false, true);
    double fastest = 0, mostPush = 0, leastPart = 1, mostG = 0, worstWeight = 0, worstPush = 0, worstCor = 0, next = 0, slid = 0, across = 0;
    const double x0 = get(OC_WALK_EYE_X);   // across the car: spoke 0's spinward is the frame's x
    int steps = 0;
    while (get(OC_WALK_LIFT) != OC_LIFT_AT_FLOOR && steps < 40000) {
        oc_walk_step(1);
        ++steps;
        if (steps == 1) CHECK(get(OC_WALK_LIFT) == OC_LIFT_DOWN, "the car left");
        const double r = get(OC_WALK_R), v = get(OC_WALK_LIFT_V), a = get(OC_WALK_LIFT_A);
        const double weight = -get(OC_WALK_FELT_H), push = get(OC_WALK_FELT_S);
        if (v > fastest) fastest = v;
        if (std::fabs(push) > mostPush) mostPush = std::fabs(push);
        if (weight / (W * W * r) < leastPart) leastPart = weight / (W * W * r);
        if (get(OC_WALK_G) > mostG) mostG = get(OC_WALK_G);
        if (std::fabs(get(OC_WALK_C) - OC_WALK_LIFT_C_M) > slid) slid = std::fabs(get(OC_WALK_C) - OC_WALK_LIFT_C_M);
        if (std::fabs(get(OC_WALK_EYE_X) - x0) > across) across = std::fabs(get(OC_WALK_EYE_X) - x0);
        // what the floor pushes with is omega^2 r, less the car's own acceleration, and Coriolis's for any slide across the car
        const double law = std::fabs(weight - (W * W * (get(OC_WALK_LIFT_R) - CM) + 2 * W * get(OC_WALK_VS) - a));
        if (get(OC_WALK_GROUND) == 1 && law > worstWeight) worstWeight = law;
        // Coriolis's push for the car's speed is 2 omega v, antispinward on the way down
        const double cor = std::fabs(get(OC_WALK_COR_S) + 2 * W * (-get(OC_WALK_VH)));
        if (cor > worstCor) worstCor = cor;
        // and standing still in the car, floor and wall together hold the rider against exactly that
        if (get(OC_WALK_SPEED) == 0 && get(OC_WALK_GROUND) == 1 && get(OC_WALK_LIFT) == OC_LIFT_DOWN) {
            const double err = std::fabs(push + 2 * W * (v - a * OC_DT / 2)) - W * W * (OC_WALK_CAR_M / 2);
            if (err > worstPush) worstPush = err;
        }
        if (print && a == 0 && v > 0 && r >= next) {
            std::printf("    at %4.0f m from the axis: %.4f m/s2 (omega^2 r %.4f), %.3f g, pushed %.3f m/s2 antispinward\n", r, weight, W * W * r, get(OC_WALK_G), -push);
            CHECK(std::fabs(weight - W * W * r) < 1e-9, "at %.0f m: %.6f against omega^2 r %.6f", r, weight, W * W * r);
            next = r < 1000 ? 1000 : r + 1000;
        }
        if (get(OC_WALK_WHERE) != OC_WALK_IN_LIFT || !finite()) break;
    }
    const double time = steps * OC_DT;
    if (print) {
        std::printf("  down in %.1f s (%.1f min): cruise %.2f m/s, pushed sideways %.3f m/s2 at most (2 omega v is %.3f), never under %.2f of the weight of the place, %.3f g at most\n",
                    time, time / 60, fastest, mostPush, 2 * W * fastest, leastPart, mostG);
    }
    CHECK(get(OC_WALK_LIFT) == OC_LIFT_AT_FLOOR, "the car reached the floor");
    CHECK(std::fabs(fastest - V_LIFT) < 1e-9, "the cruise: %.4f m/s against %.4f", fastest, V_LIFT);
    CHECK(worstWeight < 1e-9, "the floor's push off its law by %.3e m/s2", worstWeight);
    CHECK(worstCor < 1e-9, "Coriolis's readout off 2 omega v by %.3e", worstCor);
    CHECK(worstPush < 1e-9, "the sideways hold off 2 omega v by %.3e m/s2 more than the car's width explains", worstPush);
    CHECK(mostPush < OC_WALK_LIFT_PUSH + 0.01 && mostPush > OC_WALK_LIFT_PUSH - 0.01, "the sideways push: %.4f m/s2", mostPush);
    CHECK(leastPart > OC_WALK_LIFT_EASE - 0.02, "the rider's weight fell to %.3f of the place's", leastPart);
    CHECK(mostG < 1 + OC_WALK_LIFT_BRAKE / G0 + 0.02 && mostG > 1.05, "%.3f g at the stop", mostG);
    CHECK(get(OC_WALK_WHERE) == OC_WALK_IN_LIFT, "the rider left the car");
    CHECK(slid < 1e-9 && across < 1e-9, "holding the rail, the rider slid %.3e m along the axis and %.3e m across the car", slid, across);
    // the arrival: at the rim floor, at rest, at one g
    CHECK(get(OC_WALK_LIFT_R) == R && get(OC_WALK_LIFT_V) == 0, "the car at %.6f m, %.3e m/s", get(OC_WALK_LIFT_R), get(OC_WALK_LIFT_V));
    stepFor(2);
    CHECK(get(OC_WALK_SPEED) == 0 && get(OC_WALK_VH) == 0 && std::fabs(get(OC_WALK_H)) < 1e-9, "the rider at rest on its floor");
    CHECK(std::fabs(-get(OC_WALK_FELT_H) - W * W * (R - CM)) < 1e-12 && get(OC_WALK_FELT_S) == 0, "one g again, and no push");
    CHECK(time > 240 && time < 420, "the ride took %.0f s", time);
    return time;
}

void liftDown() {
    rideDown(true);
    // out of the door, onto the floor
    CHECK(get(OC_WALK_WHERE) == OC_WALK_IN_LIFT && get(OC_WALK_USE) == OC_USE_RIDE, "still in the car, which would go up again");
    go(AXIS, 6);
    CHECK(get(OC_WALK_WHERE) == OC_WALK_ON_FLOOR && get(OC_WALK_C) > OC_WALK_LIFT_C_M + 4, "out on the floor, at c %.1f", get(OC_WALK_C));
    CHECK(std::fabs(get(OC_WALK_G) - 1) < 0.01, "%.3f g", get(OC_WALK_G));
}

// And up again: heavier at the start, pushed spinward on the way, almost nothing at the top.
void liftUp() {
    oc_walk_reset(OC_WALK_AT_FLOOR);
    CHECK(get(OC_WALK_LIFT) == OC_LIFT_AT_FLOOR, "the car waits at the floor");
    go(BACK, 5);
    still();
    stepFor(2);
    CHECK(get(OC_WALK_WHERE) == OC_WALK_IN_LIFT && get(OC_WALK_USE) == OC_USE_RIDE, "walked into the car: c %.2f", get(OC_WALK_C));
    press(false, true);
    double mostG = 0, mostPush = 0, leastPart = 1;
    int steps = 0;
    while (get(OC_WALK_LIFT) != OC_LIFT_AT_HUB && steps < 40000) {
        oc_walk_step(1);
        ++steps;
        if (get(OC_WALK_G) > mostG) mostG = get(OC_WALK_G);
        if (get(OC_WALK_FELT_S) > mostPush) mostPush = get(OC_WALK_FELT_S);
        const double part = -get(OC_WALK_FELT_H) / (W * W * get(OC_WALK_R));
        if (part < leastPart) leastPart = part;
    }
    std::printf("  up in %.1f s: %.3f g at the start, pushed %.3f m/s2 spinward, never under %.2f of the weight of the place\n", steps * OC_DT, mostG, mostPush, leastPart);
    CHECK(get(OC_WALK_LIFT) == OC_LIFT_AT_HUB && get(OC_WALK_LIFT_R) == RL && get(OC_WALK_LIFT_V) == 0, "the car reached the hub");
    CHECK(mostG > 1.09 && mostG < 1.13, "%.3f g at the start", mostG);
    CHECK(std::fabs(mostPush - OC_WALK_LIFT_PUSH) < 0.01, "pushed %.4f m/s2 spinward", mostPush);
    CHECK(leastPart > OC_WALK_LIFT_EASE - 0.02, "the rider's weight fell to %.3f of the place's", leastPart);
    stepFor(2);
    CHECK(get(OC_WALK_GROUND) == 1 && std::fabs(get(OC_WALK_H)) < 1e-9 && get(OC_WALK_G) < 0.035, "at rest at the top, %.4f g", get(OC_WALK_G));
    CHECK(std::fabs(steps * OC_DT - rideDown(false)) < 1.0, "up and down take the same time");
}

// A car at the other end is called, comes, and opens. Until it has, the door is shut.
void callTheLift() {
    oc_walk_reset(OC_WALK_AT_HATCH);
    CHECK(oc_walk_put(0, OC_WALK_LIFT_C_M + 6) == 1, "the plaza by the lift is free");
    CHECK(get(OC_WALK_LIFT) == OC_LIFT_AT_HUB && get(OC_WALK_USE) == OC_USE_CALL, "the car is at the hub, and can be called");
    go(BACK, 6);
    CHECK(get(OC_WALK_WHERE) == OC_WALK_ON_FLOOR && get(OC_WALK_C) > OC_WALK_LIFT_C_M + 2.5, "the shut door let the walker in: c %.2f", get(OC_WALK_C));
    press(false, true);
    oc_walk_step(1);
    CHECK(get(OC_WALK_LIFT) == OC_LIFT_DOWN && get(OC_WALK_USE) == OC_USE_NOTHING, "the car is on its way");
    int steps = 0;
    while (get(OC_WALK_LIFT) != OC_LIFT_AT_FLOOR && steps++ < 40000) oc_walk_step(1);
    CHECK(get(OC_WALK_LIFT) == OC_LIFT_AT_FLOOR, "it came, in %.0f s", steps * OC_DT);
    go(BACK, 6);
    CHECK(get(OC_WALK_WHERE) == OC_WALK_IN_LIFT, "the door is open now: c %.2f", get(OC_WALK_C));
}

// What the walker cannot walk through: the rim walls, the canal's parapets, a block, a lift's tube. And
// what it can cross: the canal, by a bridge.
void wallsHold() {
    const double rad = OC_WALK_RADIUS_M;
    oc_walk_reset(OC_WALK_AT_FLOOR);
    CHECK(oc_walk_put(300, 485) == 1, "under the rim wall is free");
    go(AXIS, 20);
    CHECK(std::fabs(get(OC_WALK_C) - (OC_RING_WIDTH_M / 2 - rad)) < 1e-9 && get(OC_WALK_SPEED) < 1e-9, "the rim wall: stopped at c %.3f", get(OC_WALK_C));
    // still pushing at it: the floor's grip drives the walker into the wall and the wall pushes back as hard, so what
    // the walker feels along the axis is nothing, and the weight is as it was
    CHECK(std::fabs(get(OC_WALK_FELT_C)) < 1e-9 && std::fabs(-get(OC_WALK_FELT_H) - W * W * (R - CM)) < 1e-12, "pushing at the wall: %.3e m/s2 along the axis", get(OC_WALK_FELT_C));
    // the parapet, walked at, run at, and jumped at
    CHECK(oc_walk_put(300, OC_WALK_PROMENADE_M) == 1, "the promenade");
    go(BACK, 10, true);
    CHECK(std::fabs(get(OC_WALK_C) - (OC_WALK_CANAL_M + OC_WALK_PARAPET_M + rad)) < 1e-9, "the parapet: stopped at c %.3f", get(OC_WALK_C));
    for (int i = 0; i < 5; ++i) {
        oc_walk_controls(1, 0, BACK, 0, 1, 1, 0);
        stepFor(0.5);
        oc_walk_controls(1, 0, BACK, 0, 1, 0, 0);
        stepFor(1.5);
    }
    CHECK(get(OC_WALK_C) > OC_WALK_CANAL_M + OC_WALK_PARAPET_M, "a jump cleared the parapet: c %.3f", get(OC_WALK_C));
    CHECK(get(OC_WALK_JUMPS) >= 4, "it jumped");
    // the water is no place to stand; a bridge is
    const double s0 = get(OC_WALK_S), c0 = get(OC_WALK_C);
    CHECK(oc_walk_put(300, 0) == 0 && get(OC_WALK_S) == s0 && get(OC_WALK_C) == c0, "the canal took the walker");
    CHECK(oc_walk_put(3 * STREET, 0) == 1, "a bridge's deck is free");
    CHECK(oc_walk_put(3 * STREET, OC_WALK_PROMENADE_M) == 1, "the bridge's end");
    go(BACK, 60);
    CHECK(get(OC_WALK_C) < -OC_WALK_PROMENADE_M, "over the bridge to c %.1f", get(OC_WALK_C));
    // a block: walk at its face
    const double* b = oc_walk_boxes();
    int block = -1;
    for (int i = 0; i < oc_walk_box_count() && block < 0; ++i)
        if (b[i * OC_WALK_BOX_FIELDS + OC_WALK_BOX_KIND] == OC_BOX_BLOCK) block = i;
    CHECK(block >= 0, "there is a block");
    if (block >= 0) {
        const double* k = b + block * OC_WALK_BOX_FIELDS;
        const double mid = (k[OC_WALK_BOX_C0] + k[OC_WALK_BOX_C1]) / 2;
        CHECK(oc_walk_put(k[OC_WALK_BOX_S], mid) == 0, "a block took the walker");
        CHECK(oc_walk_put(k[OC_WALK_BOX_S] - k[OC_WALK_BOX_HALF] - 4, mid) == 1, "beside the block is free");
        go(SPIN, 10);
        CHECK(std::fabs(get(OC_WALK_S) - (k[OC_WALK_BOX_S] - k[OC_WALK_BOX_HALF] - rad)) < 1e-6, "the block: stopped at s %.3f, its face at %.3f", get(OC_WALK_S),
              k[OC_WALK_BOX_S] - k[OC_WALK_BOX_HALF]);
    }
    // a spoke's foot
    CHECK(oc_walk_put(-60, 0) == 0, "the parapet at the deck's edge, 60 m from the spoke, took the walker");
    CHECK(oc_walk_put(-50, 0) == 1, "the plaza's deck, antispinward of the spoke");
    go(SPIN, 30);
    CHECK(std::fabs(get(OC_WALK_S) - (2 * PI * R - OC_RING_SPOKE_M / 2 - rad)) < 1e-6, "the spoke's foot: stopped %.3f m short of the spoke's line", 2 * PI * R - get(OC_WALK_S));
    CHECK(finite(), "finite");
}

// Walk on a line toward a place given across the lobby (m of arc from spoke 0) and along the axis, and stop there.
void walkTo(double x, double c) {
    for (int i = 0; i < 6000; ++i) {
        double th = get(OC_WALK_THETA);
        if (th > PI) th -= 2 * PI;
        const double here = get(OC_WALK_WHERE) == OC_WALK_ON_FLOOR ? R : RL;
        const double dx = x - th * here, dc = c - get(OC_WALK_C), far = std::hypot(dx, dc);
        const double stop = get(OC_WALK_SPEED) * get(OC_WALK_SPEED) / (2 * 0.6);   // what the soles need to stop in
        if (far < 0.15 && get(OC_WALK_SPEED) < 0.05) break;
        oc_walk_controls(far > stop + 0.1 ? 1 : 0, 0, std::atan2(dc, dx), 0, 0, 0, 0);
        oc_walk_step(1);
    }
    still();
}

// The way in: from the hatch across the lobby, round the lift's housing to its door, down, and out.
void hatchToFloor() {
    oc_walk_reset(OC_WALK_AT_HATCH);
    const double door = OC_WALK_LIFT_C_M + OC_WALK_CAR_M / 2;
    walkTo(5, 30);
    walkTo(5, door + 3);
    walkTo(0, door + 3);
    CHECK(get(OC_WALK_WHERE) == OC_WALK_IN_HUB, "at the door, in the lobby");
    walkTo(0, OC_WALK_LIFT_C_M);
    stepFor(3);
    const double walked = get(OC_WALK_T);
    CHECK(get(OC_WALK_WHERE) == OC_WALK_IN_LIFT && get(OC_WALK_USE) == OC_USE_RIDE, "in the car: c %.2f", get(OC_WALK_C));
    press(false, true);
    for (int i = 0; i < 40000 && get(OC_WALK_LIFT) != OC_LIFT_AT_FLOOR; ++i) oc_walk_step(1);
    const double rode = get(OC_WALK_T) - walked;
    CHECK(get(OC_WALK_LIFT) == OC_LIFT_AT_FLOOR && get(OC_WALK_WHERE) == OC_WALK_IN_LIFT, "down, still in the car");
    go(AXIS, 8);
    std::printf("  from the hatch to the car in %.0f s, down in %.0f s, and out at s %.1f, c %.1f: %.3f g\n", walked, rode, get(OC_WALK_S), get(OC_WALK_C), get(OC_WALK_G));
    CHECK(get(OC_WALK_WHERE) == OC_WALK_ON_FLOOR && get(OC_WALK_GROUND) == 1, "out on the floor");
    CHECK(std::fabs(get(OC_WALK_G) - 1) < 0.02 && finite(), "at one g");
}

// And the way out: at the hatch, use goes back aboard, and the walk is over.
void backAboard() {
    oc_walk_reset(OC_WALK_AT_HATCH);
    go(AXIS, 5);
    still();
    stepFor(4);
    CHECK(get(OC_WALK_USE) == OC_USE_NOTHING && get(OC_WALK_ABOARD) == 0, "away from the hatch there is nothing to use");
    press(false, true);
    oc_walk_step(1);
    CHECK(get(OC_WALK_ABOARD) == 0, "use did nothing there");
    walkTo(0, OC_WALK_LOBBY_C0_M + 1);
    CHECK(get(OC_WALK_USE) == OC_USE_HATCH, "at the hatch again: c %.2f", get(OC_WALK_C));
    press(false, true);
    oc_walk_step(1);
    CHECK(get(OC_WALK_ABOARD) == 1, "aboard");
    const double x = get(OC_WALK_EYE_X), y = get(OC_WALK_EYE_Y);
    go(AXIS, 5);
    CHECK(get(OC_WALK_EYE_X) == x && get(OC_WALK_EYE_Y) == y && get(OC_WALK_ABOARD) == 1, "the walk went on after the walker left it");
}

// The plan the walker walks in: every solid thing where it should be, and the ways through left open.
void planIsSound() {
    const int n = oc_walk_box_count();
    const double* b = oc_walk_boxes();
    int blocks = 0, parapets = 0, pylons = 0, shafts = 0, lobby = 0, bulkheads = 0, locks = 0;
    double tallest = 0;
    for (int i = 0; i < n; ++i) {
        const double* k = b + i * OC_WALK_BOX_FIELDS;
        const int kind = (int)k[OC_WALK_BOX_KIND], zone = (int)k[OC_WALK_BOX_ZONE];
        CHECK(k[OC_WALK_BOX_HALF] > 0 && k[OC_WALK_BOX_C0] < k[OC_WALK_BOX_C1] && k[OC_WALK_BOX_H0] < k[OC_WALK_BOX_H1], "box %d has no size", i);
        CHECK(zone == OC_WALK_IN_HUB || zone == OC_WALK_ON_FLOOR, "box %d stands nowhere", i);
        if (zone == OC_WALK_IN_HUB) { ++lobby; CHECK(kind == OC_BOX_SHAFT, "box %d in the lobby", i); }
        if (kind == OC_BOX_PARAPET) ++parapets;
        if (kind == OC_BOX_PYLON) ++pylons;
        if (kind == OC_BOX_SHAFT) ++shafts;
        if (kind == OC_BOX_BULKHEAD) ++bulkheads;
        if (kind == OC_BOX_LOCK) ++locks;
        if (kind != OC_BOX_BLOCK) continue;
        ++blocks;
        const double s = k[OC_WALK_BOX_S], half = k[OC_WALK_BOX_HALF], c0 = k[OC_WALK_BOX_C0], c1 = k[OC_WALK_BOX_C1];
        const double near = std::fabs(c0) < std::fabs(c1) ? std::fabs(c0) : std::fabs(c1), far = std::fabs(c0) > std::fabs(c1) ? std::fabs(c0) : std::fabs(c1);
        if (k[OC_WALK_BOX_H1] > tallest) tallest = k[OC_WALK_BOX_H1];
        CHECK(c0 * c1 > 0, "block %d straddles the canal", i);
        CHECK(near > OC_WALK_PROMENADE_M + OC_WALK_PROMENADE_W_M / 2 + 10, "block %d on the promenade: c %.1f", i, near);
        CHECK(far < OC_WALK_WALLPATH_M - OC_WALK_WALLPATH_W_M / 2, "block %d on the wall's path: c %.1f", i, far);
        CHECK(near > OC_WALK_LANE_M + OC_WALK_LANE_W_M / 2 || far < OC_WALK_LANE_M - OC_WALK_LANE_W_M / 2, "block %d on the lane: c %.1f to %.1f", i, near, far);
        const double street = std::fabs(s - std::floor(s / STREET + 0.5) * STREET);
        CHECK(street - half > OC_WALK_STREET_M + 5, "block %d on a cross street: %.1f m from its line", i, street - half);
        const double spoke = std::fabs(s - std::floor(s / (10 * STREET) + 0.5) * 10 * STREET);
        CHECK(spoke - half > OC_WALK_PLAZA_M || near > OC_WALK_PLAZA_M, "block %d on a plaza", i);
        for (int j = i + 1; j < n; ++j) {   // and none in another
            const double* o = b + j * OC_WALK_BOX_FIELDS;
            if ((int)o[OC_WALK_BOX_KIND] != OC_BOX_BLOCK) continue;
            const bool apart = std::fabs(o[OC_WALK_BOX_S] - s) > o[OC_WALK_BOX_HALF] + half + 2 || o[OC_WALK_BOX_C0] > c1 + 2 || o[OC_WALK_BOX_C1] < c0 - 2;
            CHECK(apart, "blocks %d and %d touch", i, j);
        }
    }
    std::printf("  %d solid things: %d blocks (the tallest %.1f m), %d parapets, %d spokes' feet, %d walls of lift tubes (%d in the lobby), %d bulkheads, %d lock gates\n",
                n, blocks, tallest, parapets, pylons, shafts, lobby, bulkheads, locks);
    CHECK(n < 4096, "the plan is full: %d", n);
    CHECK(blocks > 600 && blocks < 2500, "%d blocks", blocks);
    // four parapets for each stretch of the canal between two decks: but the deck's sealed stretch takes the two
    // stretches inside it, and the deck-side parapets of the two it cuts, which end at lock gates instead
    CHECK(pylons == OC_RING_SPOKES && parapets == 4 * OC_WALK_STREETS - 10 && shafts == 13 * OC_RING_SPOKES, "%d spokes' feet, %d parapets, %d walls", pylons, parapets, shafts);
    CHECK(bulkheads == 2 && locks == 2, "%d bulkheads, %d lock gates", bulkheads, locks);
    CHECK(tallest < 20, "a block %.1f m tall is not low", tallest);
    // the promenade runs clear all the way round, on both banks, and so does the path under each wall, up to
    // the deck's bulkheads, which stand across all of them
    oc_walk_reset(OC_WALK_AT_FLOOR);
    int blocked = 0, sealed = 0;
    for (int i = 0; i < 6000; ++i) {
        const double s = i * (2 * PI * R / 6000);
        for (const double c : {OC_WALK_PROMENADE_M, -OC_WALK_PROMENADE_M, OC_WALK_WALLPATH_M, -OC_WALK_WALLPATH_M, OC_WALK_LANE_M, -OC_WALK_LANE_M}) {
            const bool free = oc_walk_put(s, c) == 1;
            if (fromDeck(s) < SEALED + OC_WALK_RADIUS_M) { if (free) ++sealed; }
            else if (!free) ++blocked;
        }
    }
    CHECK(blocked == 0, "%d places on the paths round the ring are not free", blocked);
    CHECK(sealed == 0, "%d places on the deck or in its bulkheads took the walker", sealed);
    // and every cross street, wall to wall, but those on the deck
    for (int j = 0; j < OC_WALK_STREETS; ++j) {
        if (j % 10 == 0 || fromDeck(j * STREET) < SEALED + OC_WALK_RADIUS_M) continue;   // a spoke stands on its plaza
        for (double c = -495; c <= 495; c += 5)
            if (oc_walk_put(j * STREET, c) != 1) ++blocked;
    }
    CHECK(blocked == 0, "%d places on the cross streets are not free", blocked);
}

// The flight deck: an open sector of the band, a vacuum, sealed from the town by a bulkhead at each end. The walk's
// bulkheads stand where orbit_core.h puts them, and where deck.cpp's account of the band (deckBand, for a craft,
// which answers within a metre of the sector's ends) has them: a small sphere just inside the walk's bulkhead is
// in the deck's, and one just on the deck's side of the face is clear of it, to 0.2 m either side. Nothing of the
// town stands between them; the canal ends at lock gates in front of them; the walker cannot be put there.
void bulkheadsSealTheDeck() {
    const int n = oc_walk_box_count();
    const double* b = oc_walk_boxes();
    int found = 0, locks = 0;
    for (int i = 0; i < n; ++i) {
        const double* k = b + i * OC_WALK_BOX_FIELDS;
        const int kind = (int)k[OC_WALK_BOX_KIND];
        const double s = k[OC_WALK_BOX_S], half = k[OC_WALK_BOX_HALF];
        if ((int)k[OC_WALK_BOX_ZONE] != OC_WALK_ON_FLOOR) continue;
        if (kind == OC_BOX_BULKHEAD) {
            ++found;
            const double side = s > DECK_MID ? 1 : -1, face = DECK_MID + side * DECK_HALF;
            CHECK(std::fabs((s - side * half) - face) < 1e-9, "a bulkhead's face toward the deck at %.6f, the core's at %.6f", s - side * half, face);
            CHECK(std::fabs(2 * half - OC_DECK_BULKHEAD_M) < 1e-9, "%.3f m thick", 2 * half);
            CHECK(k[OC_WALK_BOX_C0] <= -OC_RING_WIDTH_M / 2 && k[OC_WALK_BOX_C1] >= OC_RING_WIDTH_M / 2, "across the band");
            CHECK(k[OC_WALK_BOX_H0] <= 0 && k[OC_WALK_BOX_H1] >= OC_RING_FLOOR_M - OC_RING_ROOF_M, "from the floor to the roof: %.0f m", k[OC_WALK_BOX_H1]);
            std::printf("  a bulkhead from %.2f to %.2f m of floor (the deck's end at %.2f), %.0f m tall\n", s - half, s + half, face, k[OC_WALK_BOX_H1]);
            // deck.cpp's account: inside the walk's bulkhead, at heights and across the band
            for (const double h : {0.5, 100.0, 290.0}) {
                for (const double c : {-450.0, 0.0, 450.0}) {
                    auto at = [&](double ss) {
                        const double th = ss / R, r = R - h;
                        return oc::V3{r * std::sin(th), c, r * std::cos(th)};
                    };
                    const int inside = oc::deckBand(at(face + side * 0.5), 0.3);
                    const int deckSide = oc::deckBand(at(face - side * 0.2), 0.1);
                    const int bodySide = oc::deckBand(at(face + side * 0.2), 0.1);
                    CHECK(inside == OC_DOCK_HIT_BULKHEAD, "0.5 m inside the walk's bulkhead at h %.1f, c %.0f the deck's model says %d", h, c, inside);
                    CHECK(deckSide == 0, "0.2 m on the deck's side of the face at h %.1f, c %.0f the deck's model says %d", h, c, deckSide);
                    CHECK(bodySide == OC_DOCK_HIT_BULKHEAD, "0.2 m past the face at h %.1f, c %.0f the deck's model says %d", h, c, bodySide);
                }
            }
            continue;
        }
        if (kind == OC_BOX_LOCK) {
            ++locks;
            CHECK(std::fabs(fromDeck(s) - half - SEALED) < 1e-9, "a lock gate against a bulkhead's face: %.6f from it", fromDeck(s) - half - SEALED);
            CHECK(k[OC_WALK_BOX_C0] <= -OC_WALK_CANAL_M && k[OC_WALK_BOX_C1] >= OC_WALK_CANAL_M, "across the canal");
            continue;
        }
        CHECK(fromDeck(s) - half > SEALED - 1e-9, "a %s %.1f m into the sealed stretch", kind == OC_BOX_BLOCK ? "block" : kind == OC_BOX_PARAPET ? "parapet" : "thing", SEALED - (fromDeck(s) - half));
        if (kind == OC_BOX_BLOCK) CHECK(fromDeck(s) - half > SEALED + 15, "a block within 15 m of a bulkhead");
    }
    CHECK(found == 2 && locks == 2, "%d bulkheads, %d lock gates", found, locks);
    // and over the deck between them the deck's model finds nothing in the way, as the walk finds nothing there
    CHECK(oc::deckBand(oc::V3{(R - 50) * std::sin(DECK_MID / R), 0, (R - 50) * std::cos(DECK_MID / R)}, 1) == 0, "over the deck's middle");
    // the parapets along each bank run on to the lock gates: the last before each gate ends at the bulkhead's face
    for (const double side : {-1.0, 1.0}) {
        const double face = DECK_MID + side * SEALED;
        int ends = 0;
        for (int i = 0; i < n; ++i) {
            const double* k = b + i * OC_WALK_BOX_FIELDS;
            if ((int)k[OC_WALK_BOX_KIND] != OC_BOX_PARAPET || k[OC_WALK_BOX_C1] - k[OC_WALK_BOX_C0] > 1) continue;
            const double end = k[OC_WALK_BOX_S] - side * k[OC_WALK_BOX_HALF];   // its end toward the deck
            if (std::fabs(end - face) < 1e-9) ++ends;
        }
        CHECK(ends == 2, "%d bank parapets end at the bulkhead's face on the %s side", ends, side > 0 ? "spinward" : "antispinward");
    }
    // nobody is put on the deck, or in a bulkhead; just outside, on the promenade, they are
    oc_walk_reset(OC_WALK_AT_FLOOR);
    for (double d = -SEALED - 0.2; d <= SEALED + 0.2; d += 7.3)
        CHECK(oc_walk_put(DECK_MID + d, OC_WALK_PROMENADE_M) == 0, "put on the deck, %.1f m from its middle", d);
    CHECK(oc_walk_put(DECK_MID - SEALED - 1, OC_WALK_PROMENADE_M) == 1 && oc_walk_put(DECK_MID + SEALED + 1, -OC_WALK_PROMENADE_M) == 1, "a metre from either bulkhead, on the promenade");
}

// From spoke 1's plaza along the promenade, spinward, at a run: the bulkhead stops the walker at its face. From
// spoke 2's, antispinward along the other bank, the other bulkhead.
void walkToTheBulkhead() {
    for (const double side : {-1.0, 1.0}) {
        oc_walk_reset(OC_WALK_AT_FLOOR);
        const double from = side < 0 ? OC_WALK_PLAZA_M + 10 : 2 * PI * R / OC_RING_SPOKES - OC_WALK_PLAZA_M - 10;
        CHECK(oc_walk_put(from, side * -OC_WALK_PROMENADE_M) == 1, "the promenade by the plaza");
        go(side < 0 ? SPIN : ANTI, 600, true);
        const double face = DECK_MID + side * SEALED, at = get(OC_WALK_S);
        std::printf("  %s from the plaza at %.0f m: stopped at %.3f m, the bulkhead's face at %.3f; %.2f m/s, %.3f g\n", side < 0 ? "spinward" : "antispinward", from, at, face,
                    get(OC_WALK_SPEED), get(OC_WALK_G));
        CHECK(std::fabs(at - (face + side * OC_WALK_RADIUS_M)) < 1e-6, "stopped %.6f m from the face, not %.1f", std::fabs(at - face), OC_WALK_RADIUS_M);
        CHECK(get(OC_WALK_SPEED) < 1e-9 && get(OC_WALK_WHERE) == OC_WALK_ON_FLOOR && get(OC_WALK_GROUND) == 1 && finite(), "standing at it");
        // and a jump will not take the walker over it
        oc_walk_controls(1, 0, side < 0 ? SPIN : ANTI, 0, 1, 1, 0);
        stepFor(3);
        CHECK(fromDeck(get(OC_WALK_S)) > SEALED, "the jump went over");
    }
}

// A ball thrown at the bulkhead from a few metres comes back off it, at half its speed, and lands on the town's
// side, short of the face.
void ballOffTheBulkhead() {
    oc_walk_reset(OC_WALK_AT_FLOOR);
    const double face = DECK_MID - SEALED;
    CHECK(oc_walk_put(face - 6, OC_WALK_PROMENADE_M) == 1, "6 m from the bulkhead");
    oc_walk_controls(0, 0, SPIN, 0.15, 0, 0, 0);
    oc_walk_ball(1.5, 8);
    double furthest = -1e9, back = 0;
    for (int i = 0; i < 500; ++i) {
        oc_walk_step(1);
        const double s = std::atan2(get(OC_WALK_BALL_X), get(OC_WALK_BALL_Z)) * R;
        if (s > furthest) furthest = s;
        if (i > 5 && s < furthest - 0.5) back = 1;
    }
    const double rest = std::atan2(get(OC_WALK_BALL_X), get(OC_WALK_BALL_Z)) * R;
    std::printf("  thrown at the bulkhead from 6 m: it reached %.3f m (the face at %.3f), and came to rest %.2f m short of it\n", furthest, face, face - rest);
    CHECK(furthest <= face - OC_WALK_BALL_M + 1e-6, "the ball went %.4f m into the bulkhead", furthest - (face - OC_WALK_BALL_M));
    CHECK(furthest > face - OC_WALK_BALL_M - 1e-3, "it did not reach the bulkhead: %.3f short", face - OC_WALK_BALL_M - furthest);
    CHECK(back == 1 && rest < face - 1 && get(OC_WALK_BALL) == OC_BALL_RESTING, "it came back off it and lies %.2f m short", face - rest);
}

// The same walk twice is the same walk; another is another.
unsigned aWalk(double heading) {
    oc_walk_reset(OC_WALK_AT_LIFT);
    press(false, true);
    oc_walk_controls(1, 0.3, heading, 0.2, 0, 1, 0);   // in the moving car the rail is held: none of this moves the rider
    stepFor(30);
    oc_walk_ball(1.2, 4);
    for (int i = 0; i < 40000 && get(OC_WALK_LIFT) != OC_LIFT_AT_FLOOR; ++i) oc_walk_step(1);
    go(AXIS, 8);   // out onto the floor
    oc_walk_controls(1, 0.3, heading, 0.2, 0, 1, 0);
    stepFor(20);
    oc_walk_ball(1.2, 4);
    oc_walk_controls(0.5, -1, heading + 1, 0.4, 1, 0, 0);
    stepFor(60);
    oc_walk_controls(1, 0, AXIS, 0, 0, 1, 0);
    stepFor(15);
    oc_walk_ball(2, 9);
    go(heading, 20, true);
    return oc_walk_hash();
}

void deterministic() {
    const unsigned a = aWalk(0.4), b = aWalk(0.4), c = aWalk(0.41);
    std::printf("  hashes %08x %08x, and %08x for another walk\n", a, b, c);
    CHECK(a == b, "the same walk gave %08x and %08x", a, b);
    CHECK(a != c, "a different walk gave the same hash");
    CHECK(get(OC_WALK_WHERE) == OC_WALK_ON_FLOOR && finite(), "and it ended on the floor");
}

// ---- the open world -----------------------------------------------------------------------------

// The craft standing on a pad, its nose turned from spinward toward the axis, in one world or the other: set there on
// its legs, moving with the floor, and left to settle under the pilot's deck hold, the throttle at its middle, which idles
// the drive. (The page gets there by flying.)
void onThePad(int world, int pad, double turn) {
    using namespace oc;
    oc_reset(32.91569901, -97.02600098, 180.3);
    CHECK(oc_world(world) == world, "the world was not changed on the runway");
    const double t = timeOf(g), th = (DECK_MID + (pad - 1) * OC_DECK_PAD_SPACING_M) / OC_RING_FLOOR_M;
    const V3 x = ringRef(t), y = ring.axis, z = cross(x, y);
    const V3 out = x * std::sin(th) + z * std::cos(th), spin = x * std::cos(th) - z * std::sin(th);
    const V3 nose = spin * std::cos(turn) + y * std::sin(turn);
    g.r = ringPos(t) + out * (OC_RING_FLOOR_M - 2.96);
    g.v = ringVel(t) + cross(y * OC_RING_SPIN, g.r - ringPos(t));
    g.q = fromAxes(nose, cross(out, nose), out);
    g.w = irot(g.q, y * OC_RING_SPIN);
    g.prop = 3700;
    g.gear = 1;
    g.onGround = 0;
    g.phase = OC_PH_ORBIT;
    g.autoMode = OC_AUTO_OFF;
    oc_sas(OC_SAS_DECK);
    oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 1);
    oc_step(500);
    CHECK(oc_deck_out()[OC_DECK_ON_DECK] == 1 && g.crashed == 0 && g.thr == 0, "the craft is not standing on pad %d: on deck %g, crashed %d, thrust %g", pad, oc_deck_out()[OC_DECK_ON_DECK], g.crashed, g.thr);
}
double pad(int k) { return DECK_MID + (k - 1) * OC_DECK_PAD_SPACING_M; }   // m of floor: pad k's middle, 0 1 2

// Tiles of land made up for a test: a height, the metres of water inside a shore, and solids, over (s, c).
typedef double (*Field)(double s, double c);
double level(double, double) { return 0; }
double dryAll(double, double) { return -100; }
int tell(double s, double c, Field dry, Field wet, const double* solids = nullptr, int n = 0) {
    static double land[(OC_WALK_TILE_N + 1) * (OC_WALK_TILE_N + 1) * 2];
    const double ts = 2 * PI * R / OC_WALK_TILES_ROUND, tc = OC_RING_WIDTH_M / OC_WALK_TILES_ACROSS;
    const int i = (int)std::floor(s / ts), j = (int)std::floor((c + OC_RING_WIDTH_M / 2) / tc);
    int k = 0;
    for (int x = 0; x <= OC_WALK_TILE_N; ++x)
        for (int y = 0; y <= OC_WALK_TILE_N; ++y) {
            const double ps = (i + (double)x / OC_WALK_TILE_N) * ts, pc = -OC_RING_WIDTH_M / 2 + (j + (double)y / OC_WALK_TILE_N) * tc;
            land[k++] = dry(ps, pc);
            land[k++] = wet(ps, pc);
        }
    return oc_walk_tile(i, j, land, solids, n);
}
// and all the tiles within two of a place
void tellRound(double s, double c, Field dry, Field wet, const double* solids = nullptr, int n = 0) {
    const double ts = 2 * PI * R / OC_WALK_TILES_ROUND, tc = OC_RING_WIDTH_M / OC_WALK_TILES_ACROSS;
    for (int a = -2; a <= 2; ++a) for (int b = -2; b <= 2; ++b) CHECK(tell(s + a * ts, c + b * tc, dry, wet, solids, n) == 1, "a tile refused");
}

// Where a walk may start beside the craft: only in the open world, the craft standing on the deck, its drive off. Refused,
// nothing changes.
void stepOutRefusals() {
    using namespace oc;
    onThePad(OC_WORLD_OPEN, 1, 0);
    oc_walk_reset(OC_WALK_AT_FLOOR);
    stepFor(1);
    const unsigned before = oc_walk_hash();
    CHECK(oc_walk_refusal(7) == OC_WALK_NO_PLACE && oc_walk_refusal(-1) == OC_WALK_NO_PLACE, "a place there is not");
    CHECK(oc_walk_refusal(OC_WALK_AT_CRAFT) == OC_WALK_NO_NONE, "the craft on the pad: %d", oc_walk_refusal(OC_WALK_AT_CRAFT));
    g.thr = 0.02;
    CHECK(oc_walk_refusal(OC_WALK_AT_CRAFT) == OC_WALK_NO_DRIVE, "the drive lit: %d", oc_walk_refusal(OC_WALK_AT_CRAFT));
    oc_walk_reset(OC_WALK_AT_CRAFT);
    CHECK(oc_walk_hash() == before, "a refused start changed the walk");
    onThePad(OC_WORLD_ROOFED, 1, 0);
    CHECK(oc_walk_refusal(OC_WALK_AT_CRAFT) == OC_WALK_NO_AIR, "under the roof the deck is a vacuum: %d", oc_walk_refusal(OC_WALK_AT_CRAFT));
    oc_walk_reset(OC_WALK_AT_CRAFT);
    CHECK(oc_walk_hash() == before, "a refused start changed the walk");
    CHECK(oc_walk_refusal(OC_WALK_AT_HATCH) == OC_WALK_NO_NONE && oc_walk_refusal(OC_WALK_AT_FLOOR) == OC_WALK_NO_NONE, "the other places are free");
    oc_reset(32.91569901, -97.02600098, 180.3);
    oc_world(OC_WORLD_OPEN);
    CHECK(oc_walk_refusal(OC_WALK_AT_CRAFT) == OC_WALK_NO_CRAFT, "the craft on its runway: %d", oc_walk_refusal(OC_WALK_AT_CRAFT));
    oc_world(OC_WORLD_ROOFED);
}

// Out of the craft on each pad, whichever way it points: at the foot of its ladder, on the deck, at rest, at one g, the
// craft where the flight's own readouts have it. Away and back, and aboard.
void stepOutAndBoard() {
    struct Case { int pad; double turn; };
    for (const Case k : {Case{0, 0}, Case{1, PI}, Case{2, 1.1}}) {
        onThePad(OC_WORLD_OPEN, k.pad, k.turn);
        oc_walk_reset(OC_WALK_AT_CRAFT);
        const double* d = oc_deck_out();
        CHECK(get(OC_WALK_OPEN) == 1 && get(OC_WALK_WHERE) == OC_WALK_ON_FLOOR && get(OC_WALK_CRAFT) == 1, "out on the deck");
        CHECK(std::fabs(get(OC_WALK_CRAFT_S) - (DECK_MID + d[OC_DECK_SECTOR_S])) < 1e-6 && std::fabs(get(OC_WALK_CRAFT_C) - d[OC_DECK_C]) < 1e-9, "the craft at s %.6f, c %.6f; the flight has it at %.6f, %.6f",
              get(OC_WALK_CRAFT_S), get(OC_WALK_CRAFT_C), DECK_MID + d[OC_DECK_SECTOR_S], d[OC_DECK_C]);
        CHECK(std::fabs(std::remainder(get(OC_WALK_CRAFT_TURN) - d[OC_DECK_HEADING_DEG] * PI / 180, 2 * PI)) < 1e-9, "its nose at %.6f rad, the flight's %.6f", get(OC_WALK_CRAFT_TURN), d[OC_DECK_HEADING_DEG] * PI / 180);
        // the walker, in the craft's own axes
        auto inCraft = [&](double* ahead, double* right) {
            const double ds = get(OC_WALK_S) - get(OC_WALK_CRAFT_S), dc = get(OC_WALK_C) - get(OC_WALK_CRAFT_C), t = get(OC_WALK_CRAFT_TURN);
            *ahead = ds * std::cos(t) + dc * std::sin(t);
            *right = -ds * std::sin(t) + dc * std::cos(t);
        };
        double x, y;
        inCraft(&x, &y);
        CHECK(std::fabs(x - OC_WALK_LADDER_X_M) < 1e-3 && std::fabs(y + OC_WALK_LADDER_Y_M + 0.7) < 1e-3, "at the ladder's foot: %.3f m ahead, %.3f to the right", x, y);
        CHECK(get(OC_WALK_USE) == OC_USE_BOARD, "and could go up it: %g", get(OC_WALK_USE));
        const double s0 = get(OC_WALK_S), c0 = get(OC_WALK_C);
        stepFor(60);
        CHECK(get(OC_WALK_S) == s0 && get(OC_WALK_C) == c0 && std::fabs(get(OC_WALK_G) - 1) < 0.005, "standing there for a minute it moved %.3e m; %.4f g", std::hypot(get(OC_WALK_S) - s0, get(OC_WALK_C) - c0), get(OC_WALK_G));
        CHECK(std::fabs(std::sin(get(OC_WALK_HEADING))) < 0.2 && std::cos(get(OC_WALK_HEADING)) * std::cos(get(OC_WALK_CRAFT_TURN)) > 0, "it starts looking along the band, past the nose: %.2f rad", get(OC_WALK_HEADING));
        const double away = std::remainder(get(OC_WALK_CRAFT_TURN) - PI / 2, 2 * PI);
        go(away, 20);
        inCraft(&x, &y);
        CHECK(y < -25 && get(OC_WALK_USE) == OC_USE_NOTHING, "20 s away: %.1f m from the craft's middle", -y);
        press(false, true);
        oc_walk_step(1);
        CHECK(get(OC_WALK_ABOARD) == 0, "use does nothing there");
        go(std::remainder(away + PI, 2 * PI), 20);
        still();
        stepFor(2);
        CHECK(get(OC_WALK_USE) == OC_USE_BOARD, "back at the ladder: %g", get(OC_WALK_USE));
        press(false, true);
        oc_walk_step(1);
        CHECK(get(OC_WALK_ABOARD) == 1 && finite(), "aboard");
        if (k.pad == 0) std::printf("  out on pad 1 at s %.1f, c %.1f, %.3f g, %.0f Pa; away 28 m and back aboard at %.0f s\n", s0, c0, get(OC_WALK_G), get(OC_WALK_PRESSURE), get(OC_WALK_T));
    }
}

// The flight goes on underneath as if no one had got out: the same steps, with a walk between them and without, end at
// the same hash. And the craft stands where it stood.
void theFlightGoesOn() {
    unsigned hashes[2];
    for (int walking = 0; walking < 2; ++walking) {
        onThePad(OC_WORLD_OPEN, 1, 0.4);
        if (walking) oc_walk_reset(OC_WALK_AT_CRAFT);
        const double s0 = oc_deck_out()[OC_DECK_SECTOR_S], c0 = oc_deck_out()[OC_DECK_C];
        for (int i = 0; i < 600; ++i) {
            if (walking) {
                oc_walk_controls(1, 0.2, 0.01 * i, 0.1, i % 3 == 0, i % 50 == 0, 0);
                if (i % 100 == 7) oc_walk_ball(1.5, 9);
                oc_walk_step(10);
            }
            oc_step(10);
        }
        hashes[walking] = oc_hash();
        const double moved = std::hypot(oc_deck_out()[OC_DECK_SECTOR_S] - s0, oc_deck_out()[OC_DECK_C] - c0);
        CHECK(moved < 1e-3 && oc::g.crashed == 0, "the craft moved %.3e m on its pad in two minutes", moved);
    }
    std::printf("  the flight after two minutes on the pad: %08x with no one out, %08x with someone\n", hashes[0], hashes[1]);
    CHECK(hashes[0] == hashes[1], "the walk changed the flight");
}

// The craft is solid to a walker: its legs stop them, its belly passes over a standing head and stops a jump.
void craftIsSolid() {
    onThePad(OC_WORLD_OPEN, 1, 0);   // its nose spinward: ahead is +s, to the right +c
    oc_walk_reset(OC_WALK_AT_CRAFT);
    const double cs = get(OC_WALK_CRAFT_S), cc = get(OC_WALK_CRAFT_C);
    // at the nose leg from ahead, dead centre, and at a main leg from outside
    CHECK(oc_walk_put(cs + 16, cc) == 1, "ahead of the nose leg, under the nose");
    go(ANTI, 8);
    CHECK(std::fabs(get(OC_WALK_S) - (cs + 10 + OC_WALK_LEG_M + OC_WALK_RADIUS_M)) < 0.01 && get(OC_WALK_SPEED) < 0.05, "the nose leg: stopped %.3f m ahead of it", get(OC_WALK_S) - cs - 10);
    CHECK(oc_walk_put(cs - 3, cc + 8) == 1, "beside the right leg, under the wing");
    go(BACK, 8);
    CHECK(std::fabs(get(OC_WALK_C) - (cc + 3.5 + OC_WALK_LEG_M + OC_WALK_RADIUS_M)) < 0.01, "the right leg: stopped %.3f m outside it", get(OC_WALK_C) - cc - 3.5);
    // straight through under the wing and the body, between the legs, from one side to the other
    CHECK(oc_walk_put(cs + 3, cc - 14) == 1, "to the left of the craft");
    go(AXIS, 20);
    CHECK(get(OC_WALK_C) > cc + 13 && std::fabs(get(OC_WALK_S) - cs - 3) < 0.01, "under the belly and out: c %.2f from the middle", get(OC_WALK_C) - cc);
    // a jump under the belly ends at it
    CHECK(oc_walk_put(cs + 3, cc) == 1, "under the belly");
    press(true, false);
    for (int i = 0; i < 200 && get(OC_WALK_JUMPS) == 0; ++i) oc_walk_step(1);
    std::printf("  a jump under the belly: %.3f m up, %.3f s\n", get(OC_WALK_JUMP_RISE), get(OC_WALK_JUMP_T));
    CHECK(get(OC_WALK_JUMPS) == 1 && std::fabs(get(OC_WALK_JUMP_RISE) - (OC_WALK_BELLY_M - OC_WALK_TALL_M)) < 1e-6, "the head stopped at the belly: %.4f m up", get(OC_WALK_JUMP_RISE));
    // and beside it, clear of the wings, a jump is a jump: on the straight line outside
    CHECK(oc_walk_put(cs + 3, cc - 30) == 1, "clear of the craft");
    const double r0 = get(OC_WALK_R);
    double time, dth, dc;
    straightLine(r0, 0, 0, OC_WALK_JUMP, r0, &time, &dth, &dc);
    press(true, false);
    for (int i = 0; i < 200 && get(OC_WALK_JUMPS) == 1; ++i) oc_walk_step(1);
    CHECK(std::fabs(get(OC_WALK_JUMP_T) - time) < 1e-9 && std::fabs(get(OC_WALK_JUMP_DS) - R * dth) < 1e-9, "in the open: %.9f s, %.9f m against %.9f, %.9f", get(OC_WALK_JUMP_T), get(OC_WALK_JUMP_DS), time, R * dth);
    // a ball thrown at the body comes back off it
    CHECK(oc_walk_put(cs + 3, cc - 12) == 1, "abreast of the body");
    oc_walk_controls(0, 0, AXIS, 0.42, 0, 0, 0);
    oc_walk_ball(1.8, 14);
    double furthest = -1e9;
    for (int i = 0; i < 400; ++i) { oc_walk_step(1); furthest = std::fmax(furthest, get(OC_WALK_BALL_Y)); }
    CHECK(furthest < cc - 2 && get(OC_WALK_BALL_Y) < cc - 3, "the ball reached c %.2f from the craft's middle and lies at %.2f", furthest - cc, get(OC_WALK_BALL_Y) - cc);
}

// What the walker breathes is the core's one air, at their head: on the deck, up the mast, and a sealed room's in the hub.
void airAtTheHead() {
    onThePad(OC_WORLD_OPEN, 0, 0);
    oc_walk_reset(OC_WALK_AT_CRAFT);
    auto air = [](double h, double c) { double a[OC_AIR_FIELDS]; oc_ring_air(h, c, a); return a[OC_AIR_PRESSURE]; };
    CHECK(get(OC_WALK_PRESSURE) == air(OC_WALK_EYE_M, get(OC_WALK_C)) || std::fabs(get(OC_WALK_PRESSURE) / air(OC_WALK_EYE_M, 0) - 1) < 1e-12, "%.3f Pa at the head", get(OC_WALK_PRESSURE));
    CHECK(std::fabs(get(OC_WALK_SIGMA) - 0.99980) < 1e-5, "%.6f of the floor's (RING_AIR_SPEC.md, 2.2)", get(OC_WALK_SIGMA));
    CHECK(oc_walk_put(OC_WALK_MAST_S_M, OC_WALK_MAST_C_M - 2.2) == 1, "by the mast");
    press(false, true);
    oc_walk_controls(1, 0, AXIS, 0, 0, 0, 0);
    double worst = 0;
    for (int i = 0; i < 2600; ++i) {
        oc_walk_step(1);
        worst = std::fmax(worst, std::fabs(get(OC_WALK_PRESSURE) - air(get(OC_WALK_H) + OC_WALK_EYE_M, get(OC_WALK_C))));
    }
    CHECK(get(OC_WALK_H) > 35 && worst < 1e-6, "up to %.1f m the pressure was the ring's to %.2e Pa", get(OC_WALK_H), worst);
    std::printf("  %.2f kPa on the deck; %.2f kPa with the feet %.1f m up\n", air(OC_WALK_EYE_M, 0) / 1000, get(OC_WALK_PRESSURE) / 1000, get(OC_WALK_H));
    oc_walk_reset(OC_WALK_AT_HATCH);
    CHECK(get(OC_WALK_OPEN) == 1 && get(OC_WALK_PRESSURE) == OC_AIR_FLOOR_PA, "the hub's lobby is sealed: %.0f Pa", get(OC_WALK_PRESSURE));
    oc_world(OC_WORLD_ROOFED);
}

// Up the mast by its ladder: a steady climb, Coriolis's push sideways 2 omega v of it, a grating to step off onto, its
// rail to hold the walker in, and down again.
void theMast() {
    onThePad(OC_WORLD_OPEN, 0, 0);
    oc_walk_reset(OC_WALK_AT_CRAFT);
    CHECK(oc_walk_put(OC_WALK_MAST_S_M, OC_WALK_MAST_C_M - 2.2) == 1 && get(OC_WALK_USE) == OC_USE_CLIMB, "at the ladder: use %g", get(OC_WALK_USE));
    press(false, true);
    oc_walk_controls(1, 0, AXIS, 0, 0, 0, 0);
    const double t0 = get(OC_WALK_T);
    while (get(OC_WALK_H) < OC_WALK_MAST_LOW_M && get(OC_WALK_T) < t0 + 60) {
        oc_walk_step(1);
        if (get(OC_WALK_H) > 1 && get(OC_WALK_H) < 19) CHECK(std::fabs(get(OC_WALK_VH) - OC_WALK_CLIMB) < 1e-6 && std::fabs(get(OC_WALK_COR_S) - 2 * W * OC_WALK_CLIMB) < 1e-6 &&
            std::fabs(get(OC_WALK_FELT_S) - 2 * W * OC_WALK_CLIMB) < 1e-6, "climbing at %.4f m/s, pushed %.5f m/s2 spinward", get(OC_WALK_VH), get(OC_WALK_COR_S));
    }
    std::printf("  up to the first grating, %.0f m, in %.1f s: %.4f g there\n", OC_WALK_MAST_LOW_M, get(OC_WALK_T) - t0, get(OC_WALK_G));
    CHECK(std::fabs(get(OC_WALK_T) - t0 - OC_WALK_MAST_LOW_M / OC_WALK_CLIMB) < 0.1, "in %.2f s", get(OC_WALK_T) - t0);
    CHECK(get(OC_WALK_BREATH) == 1 && get(OC_WALK_SIGMA) > 0.997, "in good air still: %.4f", get(OC_WALK_SIGMA));
    still();
    oc_walk_step(1);
    CHECK(get(OC_WALK_USE) == OC_USE_OFF, "a grating to step onto");
    press(false, true);
    oc_walk_step(2);
    CHECK(get(OC_WALK_CLIMBING) == 0 && std::fabs(get(OC_WALK_H) - OC_WALK_MAST_LOW_M) < 1e-9 && get(OC_WALK_GROUND) == 1, "standing on it, %.3f m up", get(OC_WALK_H));
    CHECK(std::fabs(-get(OC_WALK_FELT_H) - W * W * (R - OC_WALK_MAST_LOW_M - CM)) < 1e-9, "the weight there is omega^2 r: %.6f", -get(OC_WALK_FELT_H));
    // round it, against its rail on every side, and jumping at it
    double most = 0;
    for (int i = 0; i < 8; ++i) {
        oc_walk_controls(1, 0, i * PI / 4, 0, 1, 1, 0);
        stepFor(3);
        oc_walk_controls(1, 0, i * PI / 4, 0, 1, 0, 0);
        stepFor(1);
        most = std::fmax(most, std::fmax(std::fabs(get(OC_WALK_S) - OC_WALK_MAST_S_M), std::fabs(get(OC_WALK_C) - OC_WALK_MAST_C_M)));
        CHECK(get(OC_WALK_H) > OC_WALK_MAST_LOW_M - 1e-6, "off the grating: %.2f m up", get(OC_WALK_H));
    }
    CHECK(most < OC_WALK_GRATE_M - 0.3, "past the rail: %.3f m from the mast's middle", most);
    // back to the ladder, on, and down to the deck
    for (int i = 0; i < 2000 && get(OC_WALK_USE) != OC_USE_CLIMB; ++i) {   // round the mast to its ladder's side
        const double ds = get(OC_WALK_S) - OC_WALK_MAST_S_M, dc = get(OC_WALK_C) - OC_WALK_MAST_C_M;
        const double to = dc > 0.9 ? (std::fabs(ds) > 1.5 ? BACK : ds < 0 ? ANTI : SPIN) : std::fabs(ds) > 1.5 && dc > -1.4 ? BACK : std::atan2(OC_WALK_MAST_C_M - 1.9 - get(OC_WALK_C), -ds);
        oc_walk_controls(1, 0, to, 0, 0, 0, 0);
        oc_walk_step(1);
    }
    CHECK(get(OC_WALK_USE) == OC_USE_CLIMB, "found the ladder again: s %+.2f, c %+.2f from the mast", get(OC_WALK_S) - OC_WALK_MAST_S_M, get(OC_WALK_C) - OC_WALK_MAST_C_M);
    press(false, true);
    oc_walk_controls(-1, 0, AXIS, 0, 0, 0, 0);
    stepFor(30);
    CHECK(get(OC_WALK_H) == 0 && get(OC_WALK_USE) == OC_USE_OFF, "down: %.3f m", get(OC_WALK_H));
    press(false, true);
    oc_walk_step(2);
    CHECK(get(OC_WALK_CLIMBING) == 0 && get(OC_WALK_GROUND) == 1 && finite(), "on the deck");
}

// Climbing out of the air. The breath goes as the pressure does; short of it the hands stop; with none left they bring
// the walker down, to where there is air, and it comes back. Nobody is lost.
void thinAir() {
    onThePad(OC_WORLD_OPEN, 0, 0);
    oc_walk_reset(OC_WALK_AT_CRAFT);
    oc_walk_put(OC_WALK_MAST_S_M, OC_WALK_MAST_C_M - 2.2);
    press(false, true);
    oc_walk_controls(1, 0, AXIS, 0, 0, 0, 0);
    double top = 0, stopped = -1, thin = -1, tTop = 0;
    for (int i = 0; i < 9000 && get(OC_WALK_CLIMBING) != 2; ++i) {   // holding forward all the way
        const double was = get(OC_WALK_BREATH), h = get(OC_WALK_H);
        oc_walk_step(1);
        const double b = get(OC_WALK_BREATH), p = get(OC_WALK_PRESSURE);
        if (p >= OC_WALK_BREATH_PA) CHECK(b >= was, "the breath went in good air");
        else CHECK(b < was || was == 0, "the breath did not go at %.1f kPa", p / 1000);
        if (thin < 0 && b < 1) thin = h;
        if (get(OC_WALK_H) > top) { top = get(OC_WALK_H); tTop = get(OC_WALK_T); }
        else if (stopped < 0 && b < OC_WALK_BREATH_HANDS) stopped = h;
    }
    const double down = get(OC_WALK_T), least = get(OC_WALK_BREATH);
    double lowest = top;   // brought down, and let go of when there is breath again
    for (int i = 0; i < 9000 && get(OC_WALK_CLIMBING) == 2; ++i) { oc_walk_step(1); lowest = get(OC_WALK_H); }
    std::printf("  the breath starts to go %.1f m up (%.0f kPa at the head); the hands stop at %.1f m (%.1f kPa), and bring the walker down %.0f s later\n", thin, OC_WALK_BREATH_PA / 1000,
                stopped, [&] { double a[OC_AIR_FIELDS]; oc_ring_air(stopped + OC_WALK_EYE_M, 0, a); return a[OC_AIR_PRESSURE] / 1000; }(), down - tTop);
    CHECK(thin > OC_AIR_PLATEAU_M && thin < 36, "good air to %.1f m", thin);
    CHECK(stopped > 40 && stopped < OC_WALK_MAST_M - 1.9 && std::fabs(stopped - top) < 0.05, "the hands stopped at %.2f m, the highest was %.2f", stopped, top);
    CHECK(least == 0 && down > tTop && lowest < OC_AIR_PLATEAU_M + 5 && get(OC_WALK_BREATH) > OC_WALK_BREATH_HANDS, "and brought them down to %.1f m, breath %.2f", lowest, get(OC_WALK_BREATH));
    CHECK(get(OC_WALK_CLIMBING) != 0 && finite(), "still on the ladder, holding forward");
    still();
    oc_walk_controls(-1, 0, AXIS, 0, 0, 0, 0);
    stepFor(60);
    CHECK(get(OC_WALK_BREATH) == 1 && get(OC_WALK_H) == 0, "down on the deck, breathing: %.2f", get(OC_WALK_BREATH));
    // on the higher grating a walker has time to look round, not to stay
    oc_walk_controls(1, 0, AXIS, 0, 0, 0, 0);
    while (get(OC_WALK_H) < OC_WALK_MAST_HIGH_M && get(OC_WALK_T) < 1000) oc_walk_step(1);
    press(false, true);
    oc_walk_step(1);
    const double t0 = get(OC_WALK_T);
    CHECK(get(OC_WALK_CLIMBING) == 0 && get(OC_WALK_H) > 39.9, "standing on the higher grating");
    while (get(OC_WALK_BREATH) > 0 && get(OC_WALK_T) < t0 + 300) oc_walk_step(1);
    std::printf("  on the higher grating, at %.1f kPa, the breath lasts %.0f s\n", get(OC_WALK_PRESSURE) / 1000, get(OC_WALK_T) - t0);
    CHECK(get(OC_WALK_T) - t0 > 15 && get(OC_WALK_T) - t0 < 60, "%.1f s", get(OC_WALK_T) - t0);
    stepFor(40);
    CHECK(get(OC_WALK_BREATH) > 0.3 && get(OC_WALK_H) < 36, "and there too the walker is brought to air: %.1f m up, breath %.2f", get(OC_WALK_H), get(OC_WALK_BREATH));
}

// RING_AIR_SPEC.md's RA7, without drag: let go 20 m up with nothing to slow it (under the roof the ball feels no air), a
// ball lands after 2.03 s, 1.20 m antispinward of the point under where it was let go.
void ballFromTwentyMetres() {
    oc_reset(32.91569901, -97.02600098, 180.3);
    oc_world(OC_WORLD_ROOFED);
    oc_walk_reset(OC_WALK_AT_FLOOR);
    oc_walk_put(300, OC_WALK_PROMENADE_M);
    oc_walk_controls(0, 0, AXIS, 0, 0, 0, 0);
    double time, dth, dc;
    straightLine(R - 20 - RB, 0, 0, 0, R - RB, &time, &dth, &dc);
    oc_walk_ball(20, 0);
    for (int i = 0; i < 500 && get(OC_WALK_BALL_FALLS) == 0; ++i) oc_walk_step(1);
    std::printf("  from 20 m without drag: %.4f s, %.4f m antispinward; the straight line outside, %.4f s, %.4f m\n", get(OC_WALK_BALL_T), -get(OC_WALK_BALL_DS), time, -R * dth);
    CHECK(std::fabs(get(OC_WALK_BALL_T) - 2.03) < 0.01, "%.4f s against the specification's 2.03", get(OC_WALK_BALL_T));
    CHECK(std::fabs(get(OC_WALK_BALL_DS) + 1.20) < 0.01, "%.4f m against its 1.20", -get(OC_WALK_BALL_DS));
    CHECK(std::fabs(get(OC_WALK_BALL_T) - time) < 1e-9 && std::fabs(get(OC_WALK_BALL_DS) - R * dth) < 1e-8, "and the straight line");
    const double falls = get(OC_WALK_BALL_FALLS);
    oc_walk_ball(OC_WALK_BALL_HIGH_M + 0.1, 0);
    stepFor(5);
    CHECK(get(OC_WALK_BALL_FALLS) == falls, "a ball let go higher than a ball may be is refused");
}

// A ball in the air, seen from outside the ring, where there is no centrifugal force and no Coriolis: only the air's push,
// of air that goes round with the ring and blows a little besides. Integrated so, finely, from the same start.
struct Outside { double x, z, y, vx, vz, vy; };   // z out along the radius it was let go on, x spinward there, y the axis
Outside push(const Outside& p, double t, double th0) {   // its rate of change, t since the ball was let go; tAt the walk's clock then
    extern double tAt;
    const double r = std::hypot(p.x, p.z), a = std::atan2(p.x, p.z), th = th0 + a - W * t;   // where the ring has it now
    double air[OC_AIR_FIELDS], wind[2];
    oc_ring_air(R - r, p.y, air);
    double s = std::fmod(th, 2 * PI) * R;
    if (s < 0) s += 2 * PI * R;
    oc_walk_breeze(tAt + t, s, p.y, wind);
    const double across = W * r + wind[0];   // the air's speed round the axis
    const double ux = p.vx - across * std::cos(a), uz = p.vz + across * std::sin(a), uy = p.vy - wind[1];
    const double k = -0.5 * air[OC_AIR_RHO] * OC_WALK_BALL_CD * PI * RB * RB / OC_WALK_BALL_KG * std::sqrt(ux * ux + uy * uy + uz * uz);
    return {p.vx, p.vz, p.vy, k * ux, k * uz, k * uy};
}
double tAt = 0;
Outside stepOutside(const Outside& p, double t, double h, double th0) {
    auto add = [](const Outside& a, const Outside& b, double k) { return Outside{a.x + b.x * k, a.z + b.z * k, a.y + b.y * k, a.vx + b.vx * k, a.vz + b.vz * k, a.vy + b.vy * k}; };
    const Outside k1 = push(p, t, th0), k2 = push(add(p, k1, h / 2), t + h / 2, th0), k3 = push(add(p, k2, h / 2), t + h / 2, th0), k4 = push(add(p, k3, h), t + h, th0);
    return add(add(add(add(p, k1, h / 6), k2, h / 3), k3, h / 3), k4, h / 6);
}
void ballInTheAir() {
    struct Throw { double heading, pitch, speed, high; };
    double fell[2] = {0, 0};
    for (const Throw k : {Throw{AXIS, 0, 0, 20}, Throw{SPIN, 0.6, 12, 1.5}, Throw{ANTI, 0.6, 12, 1.5}, Throw{AXIS, 0.4, 20, 1.5}, Throw{2.2, 1.2, 25, 1.5}, Throw{SPIN, 1.45, 30, 1.5}}) {
        onThePad(OC_WORLD_OPEN, 1, 0);
        oc_walk_reset(OC_WALK_AT_CRAFT);
        CHECK(oc_walk_put(pad(2) + 60, -200) == 1, "out on the open deck");
        stepFor(7);
        oc_walk_controls(0, 0, k.heading, k.pitch, 0, 0, 0);
        tAt = get(OC_WALK_T);
        oc_walk_ball(k.high, k.speed);
        const double bx = get(OC_WALK_BALL_X), by = get(OC_WALK_BALL_Y), bz = get(OC_WALK_BALL_Z), th0 = std::atan2(bx, bz), r0 = std::hypot(bx, bz);
        const double level_ = k.speed * std::cos(k.pitch);
        Outside p{0, r0, by, level_ * std::cos(k.heading) + W * r0, -k.speed * std::sin(k.pitch), level_ * std::sin(k.heading)};
        const double h = OC_DT / 50;   // 0.4 ms
        double t = 0, worst = 0, landed = -1, ds = 0, dc = 0;
        while (get(OC_WALK_BALL_FALLS) == 0 && t < 30) {
            oc_walk_step(1);
            for (int i = 0; i < 50; ++i) {
                const Outside q = stepOutside(p, t, h, th0);
                if (landed < 0 && std::hypot(q.x, q.z) >= R - RB) {   // down between the two: a straight line will do for 0.4 ms
                    const double ra = std::hypot(p.x, p.z), rb = std::hypot(q.x, q.z), f = (R - RB - ra) / (rb - ra);
                    landed = t + f * h;
                    ds = R * (std::atan2(p.x + f * (q.x - p.x), p.z + f * (q.z - p.z)) - W * landed);
                    dc = p.y + f * (q.y - p.y) - by;
                }
                p = q;
                t += h;
            }
            if (get(OC_WALK_BALL_FALLS) == 0) {   // still flying: its place outside, turned into the ring's frame
                const double r = std::hypot(p.x, p.z), th = th0 + std::atan2(p.x, p.z) - W * t;
                worst = std::fmax(worst, std::sqrt(std::pow(get(OC_WALK_BALL_X) - r * std::sin(th), 2) + std::pow(get(OC_WALK_BALL_Z) - r * std::cos(th), 2) + std::pow(get(OC_WALK_BALL_Y) - p.y, 2)));
            }
        }
        std::printf("  let go %.1f m up at %4.1f m/s: down in %.4f s, %+.3f m round, %+.3f m across; the fine integration outside %.4f s, %+.3f, %+.3f; apart by %.1e m at most\n", k.high, k.speed,
                    get(OC_WALK_BALL_T), get(OC_WALK_BALL_DS), get(OC_WALK_BALL_DC), landed, ds, dc, worst);
        CHECK(worst < 1e-5, "apart by %.3e m", worst);
        CHECK(std::fabs(get(OC_WALK_BALL_T) - landed) < 1e-6 && std::fabs(get(OC_WALK_BALL_DS) - ds) < 1e-5 && std::fabs(get(OC_WALK_BALL_DC) - dc) < 1e-5, "it came down apart: %.3e s, %.3e m, %.3e m",
              get(OC_WALK_BALL_T) - landed, get(OC_WALK_BALL_DS) - ds, get(OC_WALK_BALL_DC) - dc);
        if (k.high == 20) fell[0] = get(OC_WALK_BALL_T);
    }
    straightLine(R - 20 - RB, 0, 0, 0, R - RB, &fell[1], &tAt, &tAt);
    CHECK(fell[0] > fell[1] + 0.1 && fell[0] < fell[1] + 0.4, "the air held the 20 m fall up: %.3f s against %.3f without", fell[0], fell[1]);
    // straight up out of the air: the ball thrown at 30 m/s goes slower at first, and where there is no air it is not slowed at all
    double a[OC_AIR_FIELDS];
    oc_ring_air(OC_AIR_TOP_M, 0, a);
    CHECK(a[OC_AIR_RHO] == 0, "no air at the top of it");
}

// The breeze: a function of the moment and the place, the same once round the ring, light, and never still for long.
void theBreeze() {
    double most = 0, mean = 0, a[2], b[2], change = 0;
    int n = 0;
    for (double s = 0; s < 2 * PI * R; s += 37.7) {
        for (double t = 0; t < 600; t += 97) {
            oc_walk_breeze(t, s, 80, a);
            oc_walk_breeze(t, s + 2 * PI * R, 80, b);
            CHECK(std::fabs(a[0] - b[0]) < 1e-9 && std::fabs(a[1] - b[1]) < 1e-9, "it does not close on itself at s %.0f", s);
            most = std::fmax(most, std::hypot(a[0], a[1]));
            mean += a[0];
            oc_walk_breeze(t + 1, s, 80, b);
            change = std::fmax(change, std::hypot(a[0] - b[0], a[1] - b[1]));
            ++n;
        }
    }
    mean /= n;
    std::printf("  the breeze: %.2f m/s spinward on the mean, %.2f at the most; it changes by %.2f m/s in a second at the most\n", mean, most, change);
    CHECK(std::fabs(mean - OC_WALK_BREEZE) < 0.05 && most < 3.4 && change < 1, "%.3f on the mean, %.3f at most", mean, most);
}

// Off the deck: through the middle gate of its antispinward end from the pads' line, a straight walk; beside the gate the
// wall stops the walker, and no jump clears it. The same at the other end, and at the side gates.
void outByTheGate() {
    onThePad(OC_WORLD_OPEN, 0, 0);
    oc_walk_reset(OC_WALK_AT_CRAFT);
    for (const double end : {-1.0, 1.0}) {
        const double s = DECK_MID + end * DECK_HALF, way = end < 0 ? ANTI : SPIN;
        tellRound(s + end * 30, 0, level, dryAll);
        for (const double c : {0.0, end < 0 ? OC_WALK_GATE_A0_M : OC_WALK_GATE_B0_M, end < 0 ? OC_WALK_GATE_A1_M : OC_WALK_GATE_B1_M, OC_WALK_GATE_M / 2 - 0.35}) {
            tellRound(s + end * 30, c, level, dryAll);
            CHECK(oc_walk_put(s - end * 10, c) == 1, "on the deck before the gate at c %.0f", c);
            go(way, 14);
            CHECK(end * (get(OC_WALK_S) - s) > 8, "through the gate at c %.0f: %.1f m past it", c, end * (get(OC_WALK_S) - s));
        }
        CHECK(oc_walk_put(s - end * 10, 60) == 1, "before the wall");
        go(way, 14, true);
        CHECK(std::fabs(end * (get(OC_WALK_S) - s) + OC_WALK_END_WALL_M / 2 + OC_WALK_RADIUS_M) < 1e-6, "the wall: stopped %.3f m from its line", end * (get(OC_WALK_S) - s));
        for (int i = 0; i < 4; ++i) {
            oc_walk_controls(1, 0, way, 0, 1, 1, 0);
            stepFor(0.5);
            oc_walk_controls(1, 0, way, 0, 1, 0, 0);
            stepFor(1);
        }
        CHECK(end * (get(OC_WALK_S) - s) < 0 && get(OC_WALK_JUMPS) >= 3, "a jump cleared the wall");
    }
}

// The hangar: in at its mouth, its walls hold, and the screen in its back corner can be used from in front.
void theHangar() {
    onThePad(OC_WORLD_OPEN, 0, 0);
    oc_walk_reset(OC_WALK_AT_CRAFT);
    const double mid = (OC_WALK_HANGAR_C0_M + OC_WALK_HANGAR_C1_M) / 2;
    CHECK(oc_walk_put(OC_WALK_HANGAR_S1_M + 6, mid) == 1, "before the mouth");
    go(ANTI, 60);
    CHECK(std::fabs(get(OC_WALK_S) - (OC_WALK_HANGAR_S0_M + OC_WALK_HANGAR_WALL_M + OC_WALK_RADIUS_M)) < 1e-6, "in, and stopped at the back wall: s %.3f", get(OC_WALK_S));
    CHECK(oc_walk_put(OC_WALK_SCREEN_S_M + 1.2, OC_WALK_SCREEN_C_M) == 1 && get(OC_WALK_USE) == OC_USE_SCREEN, "in front of the screen: use %g", get(OC_WALK_USE));
    press(false, true);
    oc_walk_step(1);
    CHECK(get(OC_WALK_ABOARD) == 0 && get(OC_WALK_CLIMBING) == 0 && get(OC_WALK_USE) == OC_USE_SCREEN, "looking at it moves nobody");
    go(ANTI, 5);
    CHECK(std::fabs(get(OC_WALK_S) - (OC_WALK_HANGAR_S0_M + OC_WALK_HANGAR_WALL_M + 0.8 + OC_WALK_RADIUS_M)) < 1e-6 && get(OC_WALK_USE) == OC_USE_SCREEN, "the bench it stands on stops them before it: s %.3f", get(OC_WALK_S));
    go(AXIS, 10);
    CHECK(get(OC_WALK_C) < OC_WALK_HANGAR_C1_M - OC_WALK_HANGAR_WALL_M, "the side wall holds: c %.2f", get(OC_WALK_C));
    // from outside, its side
    CHECK(oc_walk_put(OC_WALK_HANGAR_S0_M + 30, OC_WALK_HANGAR_C0_M - 10) == 1, "beside it");
    go(AXIS, 20);
    CHECK(std::fabs(get(OC_WALK_C) - (OC_WALK_HANGAR_C0_M - OC_WALK_RADIUS_M)) < 1e-6, "its side, from outside: c %.3f", get(OC_WALK_C));
}

// The land the walk is told: the feet go up and down its hills at the height told; where nothing has been told is a
// fence; a house stops a walker on every side of it, turned as it is; a post is walked round; what is not a number, and
// more than a tile holds, is refused.
double hill(double s, double c) { return 3 * std::exp(-(std::pow(s - 8000, 2) + std::pow(c - 100, 2)) / (2 * 30 * 30)); }
void toldLand() {
    oc_reset(32.91569901, -97.02600098, 180.3);
    oc_world(OC_WORLD_OPEN);
    oc_walk_reset(OC_WALK_AT_FLOOR);
    CHECK(get(OC_WALK_OPEN) == 1 && get(OC_WALK_CRAFT) == 0, "a walk in the open world with the craft elsewhere");
    double bad[OC_WALK_SOLID_FIELDS] = {0, 8000, 100, 0, NAN, 1, 0, 1};
    CHECK(tell(8000, 100, hill, dryAll, bad, 1) == 0 && oc_walk_tile(-1, 0, bad, nullptr, 0) == 0 && oc_walk_tile(0, OC_WALK_TILES_ACROSS, bad, nullptr, 0) == 0 && oc_walk_tile(0, 0, nullptr, nullptr, 0) == 0, "a bad tile was taken");
    tellRound(8000, 100, hill, dryAll);
    CHECK(oc_walk_put(7960, 100) == 1, "at the hill's foot");
    CHECK(std::fabs(get(OC_WALK_H) - hill(7960, 100)) < 0.02, "standing %.3f m up, the hill is %.3f", get(OC_WALK_H), hill(7960, 100));
    double worst = 0, top = 0;
    oc_walk_controls(1, 0, SPIN, 0, 1, 0, 0);
    for (int i = 0; i < 1000; ++i) {
        oc_walk_step(1);
        worst = std::fmax(worst, std::fabs(get(OC_WALK_H) - hill(get(OC_WALK_S), 100)));
        top = std::fmax(top, get(OC_WALK_H));
        CHECK(get(OC_WALK_GROUND) == 1, "off its feet at s %.1f", get(OC_WALK_S));
    }
    std::printf("  over a hill of %.2f m at a run: the feet within %.1f cm of it\n", top, 100 * worst);
    CHECK(worst < 0.03 && std::fabs(top - 3) < 0.02, "off the ground by %.3f m; the top %.3f", worst, top);
    // on past the last told tile
    go(SPIN, 60, true);
    const double ts = 2 * PI * R / OC_WALK_TILES_ROUND, edge = (std::floor(8000 / ts) + 3) * ts;
    CHECK(get(OC_WALK_S) < edge + 1e-6 && get(OC_WALK_S) > edge - 0.2 && get(OC_WALK_TOLD) == 1, "the edge of what is told: s %.3f, the edge %.3f", get(OC_WALK_S), edge);
    // a house 12 by 8 m, turned 30 degrees, and a tree
    const double turn = PI / 6, solids[2 * OC_WALK_SOLID_FIELDS] = {OC_SOLID_BOX, 8000, 100, turn, 6, 4, 0, 5, OC_SOLID_POST, 8020, 100, 0, 0.3, 0.3, 0, 9};
    tellRound(8000, 100, level, dryAll, solids, 2);
    for (int i = 0; i < 24; ++i) {
        const double a = i * PI / 12 + 0.01;
        CHECK(oc_walk_put(8000 + 15 * std::cos(a), 100 + 15 * std::sin(a)) == 1, "round the house");
        go(std::remainder(a + PI, 2 * PI), 12);
        const double ds = get(OC_WALK_S) - 8000, dc = get(OC_WALK_C) - 100, x = ds * std::cos(turn) + dc * std::sin(turn), y = -ds * std::sin(turn) + dc * std::cos(turn);
        const double off = std::hypot(std::fmax(std::fabs(x) - 6, 0.0), std::fmax(std::fabs(y) - 4, 0.0));
        CHECK(off > OC_WALK_RADIUS_M - 1e-6, "into the house from %.2f rad: %.3f m from its walls", a, off);
    }
    CHECK(oc_walk_put(8000, 100) == 0 && oc_walk_put(8020, 100) == 0, "a house, or a tree, took the walker");
    CHECK(oc_walk_put(8015, 100.05) == 1, "before the tree");
    go(SPIN, 10);
    CHECK(get(OC_WALK_S) > 8023 && std::hypot(get(OC_WALK_S) - 8020, get(OC_WALK_C) - 100) > 0.6 - 1e-6, "round the tree: s %.2f", get(OC_WALK_S));
    oc_world(OC_WORLD_ROOFED);
}

// Water. A country shore is waded to the chest and no further; a quay's rail holds a walker short of its edge, at a walk, at a run and
// jumping; a bridge carries them over, up its arch and down, and the water is passed under it; a ball that falls in floats.
double bank(double s, double) { return s < 15000 ? 0 : -0.75; }                       // a quay's level ground, or a bank's foot
double river(double s, double) { return s < 15000 ? 12 - std::fabs(s - 14900) : 20 - std::fabs(s - 15100); }   // 24 m wide at 14,900, 40 at 15,100
void shoresAndBridges() {
    oc_reset(32.91569901, -97.02600098, 180.3);
    oc_world(OC_WORLD_OPEN);
    oc_walk_reset(OC_WALK_AT_FLOOR);
    const double solids[OC_WALK_SOLID_FIELDS] = {OC_SOLID_BRIDGE, 14900, 50, 0, 15, 2.5, 0, 1.6};
    tellRound(14900, 50, bank, river, solids, 1);
    CHECK(oc_walk_put(14870, 40) == 1, "on the quay");
    for (const bool run : {false, true}) {
        go(SPIN, 25, run);
        CHECK(std::fabs(get(OC_WALK_S) - (14888 - OC_WALK_RAIL_M)) < 0.01 && std::fabs(get(OC_WALK_H)) < 1e-9, "the rail: stopped %.3f m from the edge, %.3f m up", 14888 - get(OC_WALK_S), get(OC_WALK_H));
        for (int i = 0; i < 3; ++i) { oc_walk_controls(1, 0, SPIN, 0, 1, 1, 0); stepFor(0.4); oc_walk_controls(1, 0, SPIN, 0, 1, 0, 0); stepFor(1); }
        CHECK(get(OC_WALK_S) < 14888, "a jump took the walker over the rail: s %.2f", get(OC_WALK_S));
        CHECK(oc_walk_put(14870, 40) == 1, "again");
    }
    CHECK(oc_walk_put(14900, 40) == 0, "the river took the walker");
    // over the bridge
    CHECK(oc_walk_put(14870, 50) == 1, "before the bridge");
    double top = 0, worst = 0;
    oc_walk_controls(1, 0, SPIN, 0, 0, 0, 0);
    for (int i = 0; i < 2200 && get(OC_WALK_S) < 14925; ++i) {
        oc_walk_step(1);
        const double x = get(OC_WALK_S) - 14900, way = std::fabs(x) < 15 ? 1.6 * (1 - x * x / 225) : 0;
        worst = std::fmax(worst, std::fabs(get(OC_WALK_H) - way));
        top = std::fmax(top, get(OC_WALK_H));
        CHECK(get(OC_WALK_WADING) == 0, "wading on the bridge");
    }
    std::printf("  over a bridge: %.2f m up at its crown, the feet within %.1f cm of its arch\n", top, 100 * worst);
    CHECK(get(OC_WALK_S) >= 14925 && std::fabs(top - 1.6) < 0.01 && worst < 0.05, "over the bridge to s %.1f", get(OC_WALK_S));
    CHECK(oc_walk_put(14900, 50) == 1 && std::fabs(get(OC_WALK_H) - 1.6) < 1e-6, "and may be put on it: %.3f m up", get(OC_WALK_H));
    // the bank: down it, and in to the chest
    tellRound(15100, 50, bank, river);
    CHECK(oc_walk_put(15070, 50) == 1, "on the bank");
    go(SPIN, 40);
    const double deep = get(OC_WALK_WADING);
    std::printf("  into the river from a bank: %.2f m deep, %.1f m out from the shore, at the end\n", deep, get(OC_WALK_S) - 15080);
    CHECK(std::fabs(deep - OC_WALK_WADE_M) < 0.03 && get(OC_WALK_S) < 15090 && get(OC_WALK_SPEED) < 0.01, "waded to %.3f m of water, s %.2f", deep, get(OC_WALK_S));
    // a ball into the middle of it
    oc_walk_controls(0, 0, SPIN, 0.6, 0, 0, 0);
    oc_walk_ball(1.5, 9);
    for (int i = 0; i < 400 && get(OC_WALK_BALL) != OC_BALL_RESTING; ++i) oc_walk_step(1);
    const double br = std::hypot(get(OC_WALK_BALL_X), get(OC_WALK_BALL_Z));
    CHECK(get(OC_WALK_BALL) == OC_BALL_RESTING && std::fabs(R - br - OC_WALK_WATER_M) < 1e-9, "the ball's middle %.3f m over the floor: the water is at %.1f", R - br, OC_WALK_WATER_M);
    oc_world(OC_WORLD_ROOFED);
}

// The same walk in the open twice is the same walk, whatever order its tiles were told in; another is another; and the
// hash holds what the open world adds.
unsigned anOpenWalk(double heading, bool backward) {
    onThePad(OC_WORLD_OPEN, 0, 0.3);
    oc_walk_reset(OC_WALK_AT_CRAFT);
    const double s = DECK_MID - DECK_HALF - 40, ts = 2 * PI * R / OC_WALK_TILES_ROUND, tc = OC_RING_WIDTH_M / OC_WALK_TILES_ACROSS;
    for (int k = 0; k < 25; ++k) {
        const int m = backward ? 24 - k : k;
        tell(s + (m / 5 - 2) * ts, (m % 5 - 2) * tc, level, dryAll);
    }
    go(heading, 10, true);
    oc_walk_ball(1.5, 11);
    stepFor(4);
    oc_walk_put(DECK_MID - DECK_HALF + 5, 0);
    go(ANTI, 12);
    oc_walk_controls(1, 0.3, heading, 0.2, 0, 1, 0);
    stepFor(5);
    oc_walk_put(OC_WALK_MAST_S_M, OC_WALK_MAST_C_M - 2.2);
    press(false, true);
    oc_walk_controls(1, 0, AXIS, 0, 0, 0, 0);
    stepFor(48);
    return oc_walk_hash();
}
void openDeterministic() {
    const unsigned a = anOpenWalk(0.4, false), b = anOpenWalk(0.4, true), c = anOpenWalk(0.41, false);
    std::printf("  hashes %08x %08x, and %08x for another walk\n", a, b, c);
    CHECK(a == b, "the same walk gave %08x and %08x", a, b);
    CHECK(a != c, "a different walk gave the same hash");
    CHECK(get(OC_WALK_CLIMBING) == 1 && get(OC_WALK_BREATH) < 1 && finite(), "and it ended up the mast, short of breath: %.3f", get(OC_WALK_BREATH));
    // what the hash is made of holds the open world's own: a use asked for and not yet taken up, with nothing else changed
    const unsigned at = oc_walk_hash();
    oc_walk_controls(0, 0, get(OC_WALK_HEADING), get(OC_WALK_PITCH), 0, 0, 0);
    const unsigned idle = oc_walk_hash();
    oc_walk_controls(0, 0, get(OC_WALK_HEADING), get(OC_WALK_PITCH), 0, 0, 1);
    CHECK(oc_walk_hash() != idle && idle != at, "what the walker means to do is left out of the hash: %08x, %08x, %08x", at, idle, oc_walk_hash());
    oc_world(OC_WORLD_ROOFED);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"readouts_block", readoutsBlock},
    {"one_g_on_the_floor", oneGOnTheFloor},
    {"rest_stays_put", restStaysPut},
    {"spinward_is_heavier", spinwardIsHeavier},
    {"push_off_is_bounded", pushOffIsBounded},
    {"jump_is_a_straight_line", jumpIsAStraightLine},
    {"running_jumps", runningJumps},
    {"dropped_ball", droppedBall},
    {"thrown_ball", thrownBall},
    {"hub_is_nearly_weightless", hubIsNearlyWeightless},
    {"lift_down", liftDown},
    {"lift_up", liftUp},
    {"call_the_lift", callTheLift},
    {"walls_hold", wallsHold},
    {"hatch_to_floor", hatchToFloor},
    {"back_aboard", backAboard},
    {"plan_is_sound", planIsSound},
    {"bulkheads_seal_the_deck", bulkheadsSealTheDeck},
    {"walk_to_the_bulkhead", walkToTheBulkhead},
    {"ball_off_the_bulkhead", ballOffTheBulkhead},
    {"deterministic", deterministic},
    {"step_out_refusals", stepOutRefusals},
    {"step_out_and_board", stepOutAndBoard},
    {"the_flight_goes_on", theFlightGoesOn},
    {"craft_is_solid", craftIsSolid},
    {"air_at_the_head", airAtTheHead},
    {"the_mast", theMast},
    {"thin_air", thinAir},
    {"ball_from_twenty_metres", ballFromTwentyMetres},
    {"ball_in_the_air", ballInTheAir},
    {"the_breeze", theBreeze},
    {"out_by_the_gate", outByTheGate},
    {"the_hangar", theHangar},
    {"told_land", toldLand},
    {"shores_and_bridges", shoresAndBridges},
    {"open_deterministic", openDeterministic},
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
