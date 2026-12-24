// autoland.cpp — see orbit_autoland.h: the craft flown into the open Ring as an airliner flies an approach. The
// design is handoff/RING_AIR_SPEC.md, section 4, whose path and speeds this improves on (4.3 there says how). It
// flies with the deck crew's hands (deck_internal.h). Every number marked as chosen is a design choice for the
// sketch, not a measurement of any aircraft, ship or station. MIT.
//
// The path. In the floor's own coordinates (deck.cpp: s out from the pad along the floor's arc, h up from it, c
// across) it is a straight line, h = 20 m + s tan 3 deg, as an airliner's is over flat ground; the floor curves and
// turns, and the path with it, so that among the stars the craft is in one long turn about the Ring's axis. It is
// flown against the spin, the way the craft comes from anyway: at rest among the stars it already moves so against
// the floor, and the weight the turning frame gives it is least that way, 0.38 g at the fix, growing to 1 g as it
// slows.
//
// The schedule. The drive swivels no further than straight down, so whatever slows the craft leans the thrust back
// from the vertical and the craft must sit nose up by as much. So it is that lean that is held, LEAN of it, and not
// the slowing: the slowing grows by itself as the weight comes on, the cabin sits still at CABIN nose up from the fix
// to the last EASE seconds, the push comes always through the seats, and nothing steps anywhere on the way. In the
// last seconds the lean and the cabin are eased off together and the craft comes to rest over the pad, level. The
// schedule is worked back from that rest, once, as a table by the time to go; nothing in it is fitted.
//
// The reference is a clock on that schedule, not a speed looked up by place, which near the end would turn an error in
// place into a jump in speed. Where a phase begins with the craft off the path (at the fix after its capture; waving
// off), the reference begins where the craft is, moving and accelerating as it is, and is eased onto the path: so the
// commands have no step at any change of phase, and the feedback only ever sees what the craft does not do.
//
// The feedback is the deck crew's hover's, gain for gain, all the way down: when the clock stops the craft is in that
// hover, and there is nothing to hand over. Its acceleration may change no faster than FB_JERK. What it asks sideways
// the small thrusters give, as far as they can, so that the wings stay level to the floor.
//
// The capture. To the fix the craft flies a plan of least propellant (deck_plan.h, planRamped), as the deck crew does to
// its gate: a push out from the hold point, a coast, weightless, while the wheel comes round, and one push that takes up
// what of the floor's speed the final wants, 142 m/s of it. Its end is the final's beginning, the force and all. It
// is made for passengers: no more than PUSH_MOST, about their own weight; no jerk past JERK; and a push that turns no
// faster than TURN, because the cabin turns with it and it comes always through the seats. So the craft turns once,
// slowly, in the coast, from the way it left to the way it will be pushed; is pushed belly first; and as the push swings
// up from along the floor to away from it, the nose comes down to the final's 15 degrees with the deck ahead.

//
// The way out (oc_autoland_depart) is the way in seen in a mirror and run backward: straight up off the deck to the hover's
// height; along the same line, away from the pad and up, against the spin again, on the same schedule with the clock running
// the other way, for the frame's equations are the same in that mirror; and from its end by a plan to the approach's hold
// point. Only the cabin is not the way in's: it is nose up a little, the drive leaning by its swivel alone, which comes aft as
// the speed does, so that a passenger is pushed from behind, as in a take-off, and not hung nose down.

#include "autoland_internal.h"
#include "autoland_way.h"
#include "deck_internal.h"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace oc {

using namespace deck;

namespace {

double out[OC_AL_COUNT];

// ---- chosen -------------------------------------------------------------------------------------------

const double GLIDE = OC_AL_GLIDE_DEG * D2R;
const double SLOPE = std::tan(GLIDE);
// How it is flown: as an airliner would, for passengers; or as onto a carrier, by the same path, the same law and the same look
// at every way before it is flown, but as hard as a crew strapped in would take.
struct Manner {
    double lean, cabin, ease;        // rad, rad, s: the thrust's lean back from the vertical, held down the path; the craft's nose up from level to the
                                     // floor meanwhile, 2 deg more, for the swivel to use; and the last of the path, in which both go to nothing
    double pushMost, pushLeast;      // m/s2: the capture's plan: the most it pushes; and the least in its last softFor s
    double jerk, softJerk, softFor;  // m/s3, m/s3, s: and in its last softFor s, where the push swings up
    double turn, settled;            // rad/s: the push's own turn; and what a plan that has settled may show of it
    double price, priceFar;          // m/s of delta-v a second of flight is worth: from the hub what it costs is flat for a minute round the least.
                                     // From out in the wheel it is not: the best is to wait for the fix to come by, not to dash across
    double lenLo, lenHi;             // s, besides the turn before it: the lengths it is chosen among
    double tOut, tDown, tClear;      // s: the pushes' parts of the plan, where its nodes are close; and past the last spoke and its yoke, in over the
                                     // pads' line and down, by so long before the fix
    double turnRate, turnAcc;        // rad/s, rad/s2: the cabin's turns
    double fbJerk[3];                // m/s3: the feedback's, along, up, across
    int calm;                        // steps settled in the hover before it goes down
    double sinkMost, slow, touch;    // the descent, for a person: m/s at most from the hover, eased at `slow` m/s2 to the sink the legs meet the deck at,
                                     // which is the autoland's too, and which the navigation's error comes on top of
    double brisk;                    // the solved way's (autoland_way.h, WayGoal)
};
const Manner AIRLINER{13 * D2R, 15 * D2R, 8, 9.0, 3.0, 1.0, 0.6, 18, 4 * D2R, 6.5 * D2R, 1.0, 0.4, 85, 165, 16, 36, 24, 5 * D2R, 3 * D2R, {0.6, 1.0, 0.4}, 50, 2.0, A_DESCENT, 0.25, 1};
const Manner CARRIER{22 * D2R, 24 * D2R, 5, 13.0, 3.0, 2.5, 1.5, 12, 8 * D2R, 13 * D2R, 3.0, 1.2, 55, 130, 12, 28, 20, 10 * D2R, 8 * D2R, {1.2, 2.0, 0.8}, 10, 3.5, 0.9, 0.3, 2};
const Manner& manner(int which) { return which == OC_AL_CARRIER ? CARRIER : AIRLINER; }
const Manner& mannerOf(const AutolandState& k) { return manner(k.out ? OC_AL_AIRLINER : k.manner); }   // the way out is always a passenger's
const double K_TURN = 2;             // 1/s: the cabin's turns, near where they stop
const double WAVE_H = 60;            // m: the hover a wave-off comes to, 10 m over the air's top
const double OFF_UP = 15, OFF_SPEED = 10;   // m, m/s: as far off a pad's path as each other, for telling whose path a pilot is on
// how far off the path at most the autoland is taken part way down it, asked for there by a pilot
const double JOIN_SIDE = 80, JOIN_LOW = 60, JOIN_HIGH = 120, JOIN_FAST = 25, REACH = 1000;   // and how far out past the fix
// comfort: what a passenger is asked to take. A lift's jerk is about 1 to 2 m/s3, a train's braking under 1.
// taking up a new path, along, up and across: m/s3 and m/s2 at most, and the slowing onto it; across, no more than the
// small thrusters give, so that the wings stay level
const double EASE_JERK[3] = {0.8, 0.8, 0.3}, EASE_PULL[3] = {1.0, 1.0, 0.3}, EASE_SLOW[3] = {0.6, 0.6, 0.2};
const double EASE_FAST = 12, EASE_K = 1.0 / 3;   // m/s, 1/s: the speed across to it, at most, and for each metre near it
const double LOW = 15;               // m: no manoeuvre goes under this but the descent, whatever it takes
const double A_SIDE = 0.35;          // m/s2 sideways that the small thrusters give, before the craft banks for more
const double THRUST_MOST = 0.9;      // of the drive
const double SEAT = 2 * D2R;         // how far forward of straight up through the seats the push is held: the swivel's room
// Out of hand: taken turning faster than this, or pointing so far from how it should, or going this much along (over the deck), up
// or across, or pushed so much, that no passenger's law would have it back in time; and thrown so far, or so fast, off the reference
const double WILD_TURN = 5 * D2R, WILD_TILT = 15 * D2R, WILD_V[3] = {6, 6, 3}, WILD_A[3] = {2.5, 2.5, 1.2};
const double THROWN = 15, THROWN_V = 4, THROWN_TURN = 15 * D2R, THROWN_TILT = 15 * D2R;   // m, m/s off the way: another is sought from scratch; rad/s, rad: and before that
                                     // the craft is brought to hand
const double STOP[3] = {2.5, 4, 2.5};   // m/s2: what it is then stopped with, along, up or down, across
const double STILL_TURN = 2.5 * D2R, STILL_TILT = 4 * D2R, STILL_V[3] = {1.5, 1.2, 0.6}, STILL_A[3] = {1.2, 1.2, 0.6};   // and stopped, for the passenger's law to go on from
const double OVER = 20 * D2R, RIGHT = 0.25;   // rad: so far over, the drive is kept up for the jets it feeds; and rad/s2 they have with it, near enough
const double JOIN_ROOM = 25, IN_HAND = 40;   // m clear of the Ring's walls and bridges, on a way in looked at ahead, or as near as it is to them already; and s it may take
                                     // to come to hand
// the capture's plan
const double FIX_FAST[2] = {98, 104};   // m/s along the floor at the fix, airliner's and carrier's: of 80 to 118 the way down from there costs least at 98
const double FIX_TAKES = 63.5, FIX_GIVES[2] = {187, 150}, WAVE_DOWN = 23;   // s, m/s: the way down from the fix, about, until it is solved, airliner's and carrier's; s: from a wave-off's hover, about
const double TOUCH_GIVES = 9;        // m/s: what the last metre and the drive's running down take over what the way has
const double FIX_NOSE = 15 * D2R, FIX_MASS = 33500;   // rad up; kg, near enough what it has there
const double SMOOTH = 0.6;           // m/s of delta-v that a change of the push by 1 m/s2 is worth, from node to node: without it a first push came out
                                     // in two humps now and then, and never settled about its own ways
const int TRIES = 2;                 // one as good a few seconds longer or shorter does, more often than not: so many more are tried
const double TRY[TRIES] = {6, -12};  // s from the one before
const int SWEEP = 10, SEARCH = 4, AGAIN = 3;   // plans in the choice: across the bracket, then closer about the best, to 3 or 5 s; then made again
                                     // with its turn held
const double SIDE_M = 85;            // m off the Ring's plane among the spokes: 30 m and a half span past their faces, and room
const double OVER_YOKE = 70;         // m: and as far inside the yokes, which cross the whole band: 30 m, the craft's own length, and room
const double SLIP = 0.45;            // m/s2: and while it turns for its first push: out of the spokes' plane, if that is where it is, before one comes
const double COAST_PUSH = 0.25;      // m/s2: what a plan may ask in the coast, to come right after its first push or for another pad: the small
                                     // thrusters', so that the craft need not turn for it
const double ASKEW = 25 * D2R;       // how far off the push's way the drive may point and be lit
const double ROOM = 30, T_AHEAD = 1800;   // m clear of every part of the Ring, for a craft 18 m from its middle to its nose; and s it may take to the hold point
const double LIT = 2, T_DIM = 4;     // m/s2: a plan's push from which its way counts; and s to either side in which it holds
const double FRONT[AGAIN] = {12, 8, T_DIM};   // s: and before the last push while its turn is first held: turned no faster than it may
                                     // be, a push takes longer than one turned at will, and must be let begin sooner
const double REPLAN = 8, REPLAN_SOON = 3, T_SOON = 14, REPLAN_END = 6;   // s: as the deck crew's; none in the last REPLAN_END
const double T_SETTLED = 8;          // s before the push: the plan is not made again, so that the cabin is where it will want it
const double BACK_MOST = 2.5;        // m/s2: and no more than this from it, however far off
const double K_P = 0.16, K_D = 0.8, FB_JERK_PLAN = 1.0;   // the tracking: critically damped at 0.4 rad/s

// the way out
const double OUT_CABIN = 6 * D2R;    // nose up, once under way
const double OUT_ALONG = 12;         // m: from this height it goes along the path, the nose within OUT_TRUE of it
const double OUT_TRUE = 5 * D2R;
const double OUT_TURN = 10 * D2R, OUT_LEAD = 0.3;   // rad/s: the nose turned about the vertical in the lift; and rad ahead of it that its aim runs
const double OUT_GEAR = 40;          // m: the gear comes up
const double OUT_LO = 70, OUT_HI = 150;   // s: the lengths its plan is chosen among
const double OUT_PUSH = 36, OUT_STOP = 28;   // s: that plan's pushes' parts of it
const double OUT_KEEP = 14;          // s: and in the first of those the push does not fall away under PUSH_LEAST as it swings from up to along: left to
                                     // itself the plan let it nearly go and took it up again the new way, and the craft sank 10 m
const double OUT_SOFT = 2;           // m/s2: short of its weight, the push the drive starts with under a craft on its legs
const double OUT_CHOICE = 0.7;       // s before the path's end, the choice is begun
const double OUT_PLAN = 200, OUT_AWAY = 118;   // m/s and s: that plan's, before there is one

// ---- the schedule ---------------------------------------------------------------------------------------

double smooth(double x) { x = clampd(x, 0, 1); return x * x * (3 - 2 * x); }
double smoothRate(double x) { return x > 0 && x < 1 ? 6 * x * (1 - x) : 0; }

// How fast the rate along the floor falls with s metres to go at u m/s, the thrust leaning back by lean: on the path the
// thrust must give h'' + rho psi'^2 up and rho s''/R - 2 h' psi' back (deck.cpp, forceFor), the last the Coriolis of the
// sink; their ratio is the lean's tangent, and the slowing follows.
double slowing(double s, double u, double lean) {
    const double t = std::tan(lean), rho = R - (H_HOVER + SLOPE * s), psid = W - u / R;
    return (t * rho * psid * psid - 2 * SLOPE * u * psid) / (rho / R - SLOPE * t);
}
// The thrust per kilogram it takes there, m/s2: what the path takes, less what the air gives the wing and the hull below
// its top, with the cabin at its angle and the craft at the mass it has then, about 33 t.
double pushOn(double s, double u, double a, double cabin) {
    const double h = H_HOVER + SLOPE * s, rho = R - h, psid = W - u / R, v = std::hypot(rho * u / R, SLOPE * u);
    double up = SLOPE * a + rho * psid * psid, back = rho * a / R + 2 * SLOPE * u * psid, air[OC_AIR_FIELDS];
    oc_ring_air(h, 0, air);
    if (air[OC_AIR_RHO] > 0 && v > 0.5) {
        double cl, cd;
        liftDrag(cabin + GLIDE, v / air[OC_AIR_SOUND], &cl, &cd);
        const double q = 0.5 * air[OC_AIR_RHO] * v * v * S_REF / 33000;
        up -= q * (cl * std::cos(GLIDE) + cd * std::sin(GLIDE));
        back -= q * (cd * std::cos(GLIDE) - cl * std::sin(GLIDE));
    }
    return std::hypot(up, back);
}
double leanAt(const Manner& M, double tau) { return M.lean * smooth(tau / M.ease); }

const int TABLE = 1000;
const double TABLE_DT = 0.1;   // s
struct Table { double s[TABLE + 1], u[TABLE + 1], a[TABLE + 1], dv[TABLE + 1]; };
Table build(const Manner& M) {
    Table T{};
    double s = 0, u = 0, dv = 0;
    const int pieces = 10;
    const double h = TABLE_DT / pieces;
    for (int i = 0; i <= TABLE; ++i) {
        const double t0 = i * TABLE_DT;
        T.s[i] = s; T.u[i] = u; T.a[i] = slowing(s, u, leanAt(M, t0)); T.dv[i] = dv;
        for (int j = 0; j < pieces; ++j) {   // backward in time the craft goes out and faster: RK4
            const double t = t0 + j * h, l0 = leanAt(M, t), l1 = leanAt(M, t + h / 2), l2 = leanAt(M, t + h);
            const double a1 = slowing(s, u, l0), u1 = u;
            const double a2 = slowing(s + u1 * h / 2, u + a1 * h / 2, l1), u2 = u + a1 * h / 2;
            const double a3 = slowing(s + u2 * h / 2, u + a2 * h / 2, l1), u3 = u + a2 * h / 2;
            const double a4 = slowing(s + u3 * h, u + a3 * h, l2), u4 = u + a3 * h;
            const double p0 = pushOn(s, u, a1, M.cabin * smooth(t / M.ease));
            s += (u1 + 2 * u2 + 2 * u3 + u4) * h / 6;
            u += (a1 + 2 * a2 + 2 * a3 + a4) * h / 6;
            dv += (p0 + pushOn(s, u, slowing(s, u, l2), M.cabin * smooth((t + h) / M.ease))) * h / 2;
        }
    }
    return T;
}
const Table& table(int which) { static const Table T[2] = {build(AIRLINER), build(CARRIER)}; return T[which == OC_AL_CARRIER]; }   // the constants' own: the same whenever it is made

// between the table's rows: a cubic through the values and their rates
double between(double y0, double y1, double d0, double d1, double x) {
    const double x2 = x * x, x3 = x2 * x;
    return (2 * x3 - 3 * x2 + 1) * y0 + (x3 - 2 * x2 + x) * d0 * TABLE_DT + (3 * x2 - 2 * x3) * y1 + (x3 - x2) * d1 * TABLE_DT;
}

// ---- the reference --------------------------------------------------------------------------------------

// The schedule of the manner it is flown in, by the time to go and by the place.
int which(const AutolandState& k) { return k.out ? OC_AL_AIRLINER : k.manner; }
Schedule scheduleOf(const AutolandState& k, double tau) { return autolandSchedule(tau, which(k)); }
double toGoOf(const AutolandState& k, double s) { return autolandToGo(s, which(k)); }

struct Want { double at[3], rate[3], acc[3]; double cabin, cabinRate; };   // along the deck from the pad, up, across

// The path as the clock has it: where the craft should be on it, with nothing of the offset.
Want pathNow(const AutolandState& k) {
    const Manner& M = mannerOf(k);
    const Schedule p = scheduleOf(k, k.tau);
    const double way = k.out ? -1 : 1, up = k.out ? OUT_CABIN : M.cabin;   // the way out: the other side of the pad, the clock running up, the speed coming
    Want w;
    w.at[0] = way * p.s;    w.rate[0] = -p.u;          w.acc[0] = way * p.a;
    w.at[1] = k.level + SLOPE * p.s; w.rate[1] = -way * SLOPE * p.u; w.acc[1] = SLOPE * p.a;
    w.at[2] = 0;            w.rate[2] = 0;             w.acc[2] = 0;
    w.cabin = up * smooth(k.tau / M.ease);
    w.cabinRate = -way * up * smoothRate(k.tau / M.ease) / M.ease;
    return w;
}
// The angle about the axis its path is measured from: the pad's, or where the way out began.
double origin(const AutolandState& k) { return k.out ? k.from : padAngle(k.pad); }
double pathTime() { return autolandToGo(autolandFixOut()); }   // s: how long the path is, from the fix to the hover or from the lift to its end

Want wantNow(const AutolandState& k) {
    Want w = pathNow(k);
    for (int i = 0; i < 3; ++i) { w.at[i] += k.off[i]; w.rate[i] += k.offV[i]; w.acc[i] += k.offA[i]; }
    return w;
}

// Comfort stops where the floor begins: h m over it and sinking at `sink`, how many times the jerk a passenger is asked to
// take may be asked for, so as to stop short of LOW. 1 where half of EASE_PULL is enough. (Found by a shove: with 6 m/s more
// of sink 22 m up, and the jerk held to what is comfortable, the craft went down to 9 m before it rose.)
double hardness(double h, double sink) {
    const double need = sink > 0 ? sink * sink / (2 * std::fmax(h - LOW, 1.0)) : 0;
    return need > 0.5 * EASE_PULL[1] ? clampd(8 * need / EASE_PULL[1], 1, 25) : 1;
}

// How fast an offset of x metres is to shrink, m/s: in proportion near nothing, and further out as fast as it can go and
// still slow, at `slow`, to that.
double easing(double x, double slow) {
    const double near = slow / (EASE_K * EASE_K), d = std::fabs(x);
    const double v = d < near ? EASE_K * d : std::sqrt(2 * slow * (d - near / 2));
    return std::copysign(std::fmin(v, EASE_FAST), -x);
}

// A step on: the clock, and the offset, which is flown to nothing as a craft would fly it: a speed for its size, an
// acceleration for the speed it lacks, a jerk for the acceleration it lacks, the last two bounded. So whatever it is taken
// up with (sinking, falling, far off) what the craft is asked to do about it changes no faster than EASE_JERK. Near nothing
// it goes as three equal lags of a second in a row do. (Flown first as those lags alone, their time stretched to keep
// the jerk down, a craft taken up accelerating toward the floor went on doing so for that long, into it.)
void tick(AutolandState& k) {
    const Want now = wantNow(k);
    const double hard = hardness(now.at[1], -now.rate[1]);
    if (k.phase != OC_AL_PH_LIFT) k.tau = k.out ? std::fmin(pathTime(), k.tau + OC_DT) : std::fmax(0.0, k.tau - OC_DT);
    const double t = OC_DT;
    for (int i = 0; i < 3; ++i) {
        const double a = clampd(easing(k.off[i], EASE_SLOW[i]) - k.offV[i], -EASE_PULL[i], EASE_PULL[i] * (i == 1 ? std::sqrt(hard) : 1));
        const double j = clampd(3 * (a - k.offA[i]), -EASE_JERK[i], EASE_JERK[i] * (i == 1 ? hard : 1));
        k.off[i] += t * (k.offV[i] + t * (k.offA[i] / 2 + t * j / 6));
        k.offV[i] += t * (k.offA[i] + t * j / 2);
        k.offA[i] += t * j;
    }
}

// The acceleration over the floor last asked of the craft: along, up, across (forceFor turned round).
void lastAsked(const AutolandState& k, const Over& o, double* acc) {
    acc[0] = (dot(k.last, o.spin) + 2 * o.hd * o.psid) * R / std::fmax(o.rho, 1.0);
    acc[1] = -dot(k.last, o.out) - o.rho * o.psid * o.psid;
    acc[2] = k.last.y;
}
// The reference taken up from the craft as it is: its place, its velocity and the acceleration last asked of it, all
// against the path.
void takeUp(AutolandState& k, const Over& o) {
    const Want w = pathNow(k);
    const double at[3] = {arcTo(o, origin(k)), o.h, o.c}, rate[3] = {o.sd, o.hd, o.cd};
    double acc[3];
    lastAsked(k, o, acc);
    for (int i = 0; i < 3; ++i) {
        k.off[i] = at[i] - w.at[i];
        k.offV[i] = rate[i] - w.rate[i];
        k.offA[i] = acc[i] - w.acc[i];
        k.fb[i] = 0;
    }
}

// ---- the craft ------------------------------------------------------------------------------------------

double angleTo(Q from, Q to) { const Q e = qmul(to, qconj(from)); return 2 * std::atan2(std::sqrt(e.x * e.x + e.y * e.y + e.z * e.z), std::fabs(e.w)); }

// The cabin turned toward an attitude that itself turns at rate (rad/s, ECI): no faster than most_rate besides (0: the
// manner's), its rate changing no faster than the manner's, slowing in time to stop there.
void turnTo(State& s, const Local& L, Q want, V3 rate, double most_rate = 0) {
    AutolandState& k = s.autoland;
    const Manner& M = mannerOf(k);
    if (most_rate <= 0) most_rate = M.turnRate;
    if (!k.turning) { k.att = s.q; k.turn = rot(s.q, s.w) - rate; k.turning = 1; }
    Q e = qmul(want, qconj(k.att));
    if (e.w < 0) e = {-e.w, -e.x, -e.y, -e.z};
    const V3 v{e.x, e.y, e.z};
    const double sn = norm(v), angle = 2 * std::atan2(sn, e.w);
    const double fast = std::fmin(most_rate, std::fmin(K_TURN * angle, std::sqrt(M.turnAcc * angle)));
    const V3 change = (sn > 1e-12 ? v * (fast / sn) : V3{0, 0, 0}) - k.turn;
    const double much = norm(change), most = M.turnAcc * OC_DT;
    k.turn = k.turn + (much > most ? change * (most / much) : change);
    const V3 w = rate + k.turn;
    const double wm = norm(w), half = wm * OC_DT / 2;
    if (wm > 1e-12) { const V3 ax = w * (std::sin(half) / wm); k.att = qunit(qmul(Q{std::cos(half), ax.x, ax.y, ax.z}, k.att)); }
    rateLoop(s, L, ratesToward(s, k.att, 2.5, 0.4) + irot(s.q, w));
}

// What is asked of the drive, and what is wanted now, which the small thrusters make up (deck.cpp, lessAir), in the attitude
// that has nose and top as they are given but for what the swivel cannot reach and a bank for what the small thrusters
// cannot give sideways; the cabin turned toward that, itself turning at rate.
void give(State& s, const Local& L, Asked want, V3 nose, V3 top, V3 rate, double* throttle, double fast = 0) {
    const double most = THRUST_MOST * T_MAX / (M_DRY + s.prop), much = norm(want.drive);
    if (much > most) want.drive = want.drive * (most / much);
    const V3 side = cross(top, nose);
    const Jet jet = allocate(s, want.drive - side * clampd(dot(want.drive, side), -A_SIDE, A_SIDE), nose, top, 15 * D2R);
    push(s, want, jet.nozzle, throttle);
    turnTo(s, L, jet.attitude, rate, fast);
}

// The step's commands on the path: the reference's accelerations with the feedback fbWant asks for, slewed; the force
// that gives them in the turning frame; the cabin nose up by the reference's angle and wings level, the nose along `ahead`,
// which lies level and square to the way up, turned there no faster than `fast` (0: the manner's).
void ride(State& s, const Local& L, const Frame& f, const Over& o, V3 tide, const Want& w, const double* fbWant, double* throttle, V3 ahead, double fast = 0) {
    AutolandState& k = s.autoland;
    const Manner& M = mannerOf(k);
    double acc[3];
    for (int i = 0; i < 3; ++i) {
        const double jerk = M.fbJerk[i] * (i == 1 && fbWant[1] > 0 && k.phase != OC_AL_PH_DESCEND ? hardness(o.h, -o.hd) : 1);
        k.fb[i] += clampd(fbWant[i] - k.fb[i], -M.fbJerk[i] * OC_DT, jerk * OC_DT);
        acc[i] = w.acc[i] + k.fb[i];
    }
    const V3 up = fromRing(f, o.out * -1.0);
    const double c = std::cos(w.cabin), sn = std::sin(w.cabin);
    const V3 all = forceFor(o, f, acc[0], acc[1], acc[2], tide), rate = f.y * (o.psid - w.cabinRate);   // nose up is a turn against the Ring's
    k.last = toRing(f, all);
    give(s, L, lessAir(s, all, rate), ahead * c + up * sn, up * c - ahead * sn, rate, throttle, fast);
}

// The way the nose is set for, level over the floor: `to`, or, further round than OUT_LEAD from where the craft has it, that much on
// the way there, so that the swivel and the small thrusters push where they are meant to while it turns.
V3 noseFor(const State& s, V3 up, V3 to) {
    const V3 has = rot(s.autoland.turning ? s.autoland.att : s.q, {1, 0, 0}), level = has - up * dot(has, up);
    if (norm(level) < 0.1) return to;
    const V3 nose = unit(level);
    const double left = std::atan2(dot(cross(nose, to), up), dot(nose, to));
    return std::fabs(left) <= OUT_LEAD ? to : rotateAbout(nose, up, std::copysign(OUT_LEAD, left));
}

// The feedback that holds the craft to the reference: the deck crew's hover's (deck.cpp), a place loop inside a velocity
// loop, here as one.
void hold(const Want& w, const Over& o, double s, double* fb) {
    fb[0] = K_HV_H * (K_HP_H * (w.at[0] - s) + (w.rate[0] - o.sd));
    fb[1] = K_HV * (K_HP * (w.at[1] - o.h) + (w.rate[1] - o.hd));
    fb[2] = K_HV_H * (K_HP_H * (w.at[2] - o.c) + (w.rate[2] - o.cd));
}

// ---- the phases ------------------------------------------------------------------------------------------

const int SEEK = 50;                 // goes at a first way from one guess, at most

double decideOut() { return (OC_AL_DECIDE_M - H_HOVER) / SLOPE; }

void beginSeek(AutolandState& k) {
    k.way = WayDown{};
    k.seek = SEEK;
    k.tries = 0;
    k.held = 0;
    k.calm = 0;
}

// How far the craft is off the glide path itself, whatever the reference is doing: up, across, and how much faster
// along the floor than the schedule has it at that place.
struct Off { double up, side, fast; };
Off offPath(const AutolandState& k, const Over& o, double s) {
    return {o.h - (H_HOVER + SLOPE * std::fmax(s, 0.0)), o.c, -o.sd - scheduleOf(k, toGoOf(k, s)).u};
}

// ---- out of hand --------------------------------------------------------------------------------------------

// Taken from a pilot in the middle of something, the craft may be turning, sliding or falling; and something may throw it off
// its path. The law above cannot fly that: it lets a craft's turn and its pull go no faster than a passenger would have it,
// and while it did a craft banking at 10 deg/s over the pad went over; one pushed up for 0.8 s went on up for 240 m; one thrown
// swung further each time it came back. So first the craft is stopped, and then it is flown: brought level and to the path's own
// speed by where it is and how it goes and nothing else, as the deck crew's hover is flown (deck.cpp), whose hands these are; the
// nose wherever it is round until the rest is in order, and then brought round to the way in. Once it is steady a way is sought from
// there, and until there is one this goes on holding it.
struct Sits { V3 up, nose; double cabin; };   // the way up, the nose's way over the floor, and how far up from level it is to be, being on the path or not
Sits sitsAt(const State& s, const Frame& f, const Over& o, double cabin) {
    const V3 up = fromRing(f, o.out * -1.0), has = rot(s.q, {1, 0, 0}), ahead = fromRing(f, o.spin * -1.0), flat = has - up * dot(has, up);
    const V3 nose = norm(flat) > 0.2 ? unit(flat) : ahead;
    return {up, nose, cabin * std::fmax(0.0, dot(nose, ahead))};
}
bool level(const State& s, const Frame& f, const Over& o, double cabin = 0) {   // near enough, and not turning
    const Sits a = sitsAt(s, f, o, cabin);
    const double tilt = std::acos(clampd(dot(rot(s.q, {0, 0, -1}), a.up * std::cos(a.cabin) - a.nose * std::sin(a.cabin)), -1, 1));
    return norm(s.w - irot(s.q, f.y * o.psid)) < WILD_TURN && tilt < WILD_TILT;
}
bool facing(const State& s, const Frame& f, const Over& o) { return dot(sitsAt(s, f, o, 0).nose, fromRing(f, o.spin * -1.0)) > std::cos(8 * D2R); }   // the way in
bool wild(const State& s, const Frame& f, const Over& o) {   // the reference just taken up
    const AutolandState& k = s.autoland;
    for (int i = 0; i < 3; ++i)
        if ((std::fabs(k.offV[i]) > WILD_V[i] && (i > 0 || k.tau <= 0)) || std::fabs(k.offA[i]) > WILD_A[i]) return true;
    return !level(s, f, o, pathNow(k).cabin) || !facing(s, f, o);
}
// The wing's angle to the air at which it alone gives the craft `much` m/s2, in the air there is here; PI where it never does.
double attackFor(const State& s, double t, double much) {
    double air[OC_AIR_FIELDS];
    V3 moves;
    if (!ringAirAt(s, t, s.r, air, &moves)) return PI;
    const V3 v = s.v - moves;
    const double q = 0.5 * air[OC_AIR_RHO] * dot(v, v) * S_REF / (M_DRY + s.prop);
    double lo = 0, hi = ALPHA_BURST;
    auto gives = [&](double a) { double cl, cd; liftDrag(a, 0, &cl, &cd); return q * (cl * std::cos(a) + cd * std::sin(a)); };
    if (gives(hi) < much) return PI;
    for (int i = 0; i < 20; ++i) { const double mid = (lo + hi) / 2; (gives(mid) < much ? lo : hi) = mid; }
    return hi;
}
void steady(State& s, const Local& L, const Frame& f, const Over& o, V3 tide, double* throttle) {
    AutolandState& k = s.autoland;
    const double so = arcTo(o, padAngle(k.pad));
    k.tau = so > 40 && o.sd < -10 ? toGoOf(k, so) : 0;   // the clock stands where the craft is, if it is going down the path at all
    takeUp(k, o);
    const Want p = pathNow(k);
    const double gain[3] = {K_HV_H, K_HV, K_HV_H};
    double acc[3];
    bool still = true;
    for (int i = 0; i < 3; ++i) {   // slowed to the speed it would be eased onto the path with, if it goes that way; stopped, if it goes any other
        const double onto = easing(k.off[i], EASE_SLOW[i]), much = (i == 1 && k.off[1] < -3 ? onto : clampd(k.offV[i], std::fmin(onto, 0.0), std::fmax(onto, 0.0))) - k.offV[i];   // but too low, up
        const bool down = i == 0 && k.tau > 0;   // the path: what speed there is too much along it goes as gently as ever
        const double most = down ? EASE_PULL[0] : STOP[i], stop = i == 1 && o.hd < 0 ? 0.7 * o.hd * o.hd / std::fmax(o.h - H_CONTACT - 1, 0.5) : 0;   // falling, what it takes to stop over the deck
        acc[i] = p.acc[i] + (stop > most ? std::fmin(stop, 2 * T_MAX / M_DRY) : clampd(gain[i] * much, -most, most));
        if ((!down && std::fabs(much) > STILL_V[i]) || std::fabs(k.offA[i]) > STILL_A[i]) still = false;
    }
    Sits as = sitsAt(s, f, o, p.cabin);
    const bool onWings = -o.sd > 25;
    if (onWings || (still && level(s, f, o, p.cabin))) {   // and then the nose round to the way in, as fast as in the lift; on its wings at once, into the wind of its going
        const V3 to = fromRing(f, o.spin * -1.0);
        const double most = onWings ? 25 * D2R : OUT_TURN / 2.5;
        as.nose = rotateAbout(as.nose, as.up, clampd(std::atan2(dot(cross(as.nose, to), as.up), dot(as.nose, to)), -most, most));
    }
    const V3 all = forceFor(o, f, acc[0], acc[1], acc[2], tide), turn = f.y * o.psid, right = cross(as.nose, as.up);
    k.last = toRing(f, all);
    // The cabin so that all the push that is wanted, the wings' and the drive's together, comes through the seats; but the nose no
    // higher than the wings can be let give it. (Set for the drive's part alone, as over the deck, it swung from 12 degrees down to 31 up at 100 m/s, the
    // wings answering first.)
    // Near the deck, no more than its tail and its wing tips have room for.
    const double wanted = std::fmax(dot(all, as.up), 0.5), room = std::asin(clampd((o.h - H_CONTACT) / 12, 0.05, 1));
    double lean = clampd(std::atan2(-dot(all, as.nose), wanted), -std::fmin(10 * D2R, room), std::fmin(25 * D2R, room));
    if (const double most = attackFor(s, timeOf(s), norm(all)); most < PI) lean = std::fmin(lean, most + std::atan2(o.hd, std::fmax(-o.sd, 1.0)));
    const double tip = std::fmin(20 * D2R, room), bank = clampd(std::atan2(dot(all, right), wanted), -tip, tip), c = std::cos(lean), sn = std::sin(lean);
    const V3 nose = as.nose * c + as.up * sn, top = rotateAbout(as.up * c - as.nose * sn, nose, bank);
    const Q att = fromAxes(nose, cross(top * -1.0, nose), top * -1.0);
    const Asked a = lessAir(s, all, turn);
    const double seat = dot(a.drive, top), floor = dot(a.drive, nose);
    push(s, a, std::hypot(seat, floor) > F_DRIVE / 2 && seat > 0 ? clampd(std::atan2(seat, std::fmax(floor, 0.0)), 0, NOZZLE_MAX) : NOZZLE_MAX - SEAT, throttle);
    // Far over, too little of the drive's push points the right way for it to be asked for much; but the jets that roll the craft are
    // fed by it. So until the craft is near level the drive is held up to the craft's weight, if it lifts at all. (Let go, it left a
    // craft 52 degrees over at 120 m with no jets to right it, and it fell the whole way on its side.)
    if (dot(rot(s.q, {0, 0, -1}), top) < std::cos(OVER) && dot(rot(s.q, thrustAxis(s.nozzle)), as.up) > 0) *throttle = std::fmax(*throttle, clampd(norm(a.drive) * (M_DRY + s.prop) / T_MAX, 0, THRUST_MOST));
    // Turned there slowed in time to stop. On its wings, which answer to every degree, gently for the last of it, but righted as fast as they can turn it: they
    // pull it aside for as long as it is over. (At 7 degrees a second a craft 78 degrees over went 400 m to the side.)
    const double askew = angleTo(s.q, att);
    rateLoop(s, L, ratesToward(s, att, 2.5, std::fmin(onWings ? clampd(1.2 * askew, 0.12, 0.6) : 0.4, std::sqrt(2 * RIGHT * (onWings ? 4 : 1) * askew))) + irot(s.q, turn));
    k.turning = 0;
    if (still && norm(s.w - irot(s.q, turn)) < STILL_TURN && angleTo(s.q, att) < STILL_TILT && facing(s, f, o)) k.wild = 0;
    tick(k);
}

// ---- the way down, solved as it is flown -------------------------------------------------------------------------

// The craft at the fix, where the way down begins, as the way has it: on the glide path and going down it, its nose a little over
// where its wings will want it, and the drive giving what holds it to the path there.
void fixSpot(int how, double mass, double* x) {
    const double u = FIX_FAST[how == OC_AL_CARRIER], done[WAY_U] = {};
    double r0[WAY_X], r1[WAY_X];
    std::memset(x, 0, WAY_X * sizeof *x);
    x[WX_S] = autolandFixOut();
    x[WX_H] = OC_AL_FIX_M;
    x[WX_SD] = -u;
    x[WX_HD] = -SLOPE * u;
    x[WX_NOSE] = FIX_NOSE;
    const WayAir air{mass, {0, 0}};
    wayRates(x, done, air, r0, nullptr);
    x[WX_UP] = 1;
    wayRates(x, done, air, r1, nullptr);
    x[WX_UP] = -(r0[WX_HD] - SLOPE * r0[WX_SD]) / (r1[WX_HD] - r0[WX_HD] - SLOPE * (r1[WX_SD] - r0[WX_SD]));   // no push off the line
}
// The fix for a pad, in the Ring's frame: the place and the velocity on the path there, all the push the craft is to have then, the
// air's and its own, and the path's up and spinward.
struct Fix { V3 at, v, push, up, spin; };
Fix fixOf(int pad, int how) {
    double x[WAY_X], r[WAY_X];
    const double done[WAY_U] = {};
    fixSpot(how, FIX_MASS, x);
    wayRates(x, done, {FIX_MASS, {0, 0}}, r, nullptr);
    const double th = padAngle(pad) + x[WX_S] / R, rho = R - x[WX_H], psid = W + x[WX_SD] / R;
    const V3 outward{std::sin(th), 0, std::cos(th)}, spin{std::cos(th), 0, -std::sin(th)};
    return {outward * rho, spin * (x[WX_SD] * rho / R) - outward * x[WX_HD],
            outward * (-r[WX_HD] - rho * psid * psid) + spin * (rho * r[WX_SD] / R - 2 * x[WX_HD] * psid), outward * -1.0, spin};
}

const double SOLVE_EVERY = 0.2, SOLVE_LAST = 0.8;   // s: gone over again so often; and no more in the last of it
const int SETTLED = 25;                             // goes, after which one solved ahead, before the craft is at the fix, is gone over
const double SOLVE_AHEAD = 2;                       // only so often, s
const double MEAN = 6;                               // s: the wind it reckons with is the mean of about so long
const double SPARE = 30;                             // kg: kept back for what a way costs more flown than solved
const double HELD = 2, OFF_WAY = 4, OFF_WAY_V = 1.5;   // s without a new way, and m or m/s off the one it has: then a first one is sought again, the craft held meanwhile
const double BALK = 0.8;                             // m/s of drift at which it does not sit down
const double LAST = 1.1;                             // m: the last of it is flown on the velocity alone, by settle
const double WAY_P = 0.3, WAY_D = 0.9;              // 1/s2, 1/s: back toward it
const double WAY_JERK[3] = {1.5, 1.5, 0.8};         // m/s3, along, up, across: the most the push it asks for changes by
const int GOES = 4;                                  // at a time, at most
const int SEEK_LEAST = 8;                            // goes at a first way, at the least
const int SEEK_AT_ONCE = 100;                        // goes in one step, when it needs another at once: two or three guesses' worth
const int SOUGHT = 3;                                // guesses' worth of goes more, before it is refused: there is none from there

// What the way from x is to come to.
WayGoal goalOf(const AutolandState& k, const double* x) {
    const Manner& M = mannerOf(k);
    if (k.phase == OC_AL_PH_WAVEOFF) return {WAVE_H, 0, 0, M.brisk, std::fmin(x[WX_H], WAVE_H) - x[WX_HD] * x[WX_HD] / 6 - 2};   // no lower than its sink takes it
    return {H_CONTACT, M.touch, 1, M.brisk};
}
// Where the craft is, as the way has it.
void spotOf(const State& s, const Frame& f, const Over& o, double* x) {
    const V3 up = fromRing(f, o.out * -1.0), w = s.w - irot(s.q, f.y * o.psid);
    const double nose = std::asin(clampd(dot(rot(s.q, {1, 0, 0}), up), -1, 1)), push = s.prop > 0 ? s.thr * T_MAX * (1 + s.deck.kT) / ((M_DRY + s.prop) * (1 + s.deck.dMass)) : 0;
    const double at[WAY_X] = {arcTo(o, padAngle(s.autoland.pad)), o.h, o.c, o.sd, o.hd, o.cd, nose, w.y,
                              std::asin(clampd(-dot(rot(s.q, {0, 1, 0}), up) / std::fmax(std::cos(nose), 0.1), -1, 1)), push * std::sin(s.nozzle), push * std::cos(s.nozzle)};
    std::memcpy(x, at, sizeof at);
}
// The craft as its crew has it, and the wind as it has been over the last MEAN s, brought down to ten metres up: taken for what is to
// come, where the gust of the moment would have the whole way thrown over five times a second. `since`: s since it was last asked.
WayAir airNow(const State& s, const Frame& f, const Over& o, double t, double since) {
    const V3 w = toRing(f, ringWind(s, t, s.r));
    const double grown = std::fmax(windGrows(o.h), 0.5), now[2] = {-dot(w, o.spin) / grown, w.y / grown}, share = s.autoland.solves > 0 ? clampd(since / MEAN, 0, 1) : 1;
    WayAir a{(M_DRY + s.prop) * (1 + s.deck.dMass), {0, 0}};
    for (int i = 0; i < 2; ++i) a.wind[i] = s.autoland.air.wind[i] + (now[i] - s.autoland.air.wind[i]) * share;
    return a;
}
// One go at the way from x at t: what comes of it, and whether that is a way.
bool goOver(const AutolandState& k, WayDown& w, double t, const double* x, const WayAir& air, double* moved, const double at[][WAY_X] = nullptr) {
    const WayGoal goal = goalOf(k, x);
    wayImprove(w, t, x, air, goal, moved, at);
    return wayFit(w, air, goal);
}
// Taken up, now being t.
void taken(AutolandState& k, const WayDown& w, double t, const WayAir& air, double moved) {
    k.way = w;
    k.air = air;
    k.wayDv = wayGives(w, air);
    k.moved = moved;
    k.solvedAt = t;
    k.solveNext = t + SOLVE_EVERY;
    k.held = 0;
    ++k.solves;
}
// A first way from x at t, a go at a time: true once there is one to be flown. From a guess, gone over until it is as good as it gets; if that
// is no way, from another guess, of another kind, from where the craft is then.
bool seekOn(AutolandState& k, double now, double t, const double* x, const WayAir& air) {
    double at[WAY_MOST][WAY_X], moved = 0;
    const bool first = k.way.n == 0;
    k.air = air;
    if (first && !wayGuess(k.way, t, x, air, goalOf(k, x), at, k.tries)) { ++k.tries; return false; }
    const WayDown was = k.way;
    bool good = goOver(k, k.way, t, x, air, &moved, first ? at : nullptr);
    --k.seek;
    // as good as it gets: bettered by next to nothing, or, with the shortest of steps, by nothing
    bool settled = !first && SEEK - k.seek >= SEEK_LEAST && ((good && k.way.cost < was.cost && k.way.cost >= 0.99 * was.cost) || k.way.stiff > 0.09);
    if (!good && !first && was.t0 == t && k.way.cost > 0.9 * was.cost && wayFit(was, air, goalOf(k, x))) { k.way = was; good = settled = true; }   // a little cheaper, but past what the craft may: as it was, then
    if (!settled && k.seek > 0) return false;
    if (!good) { k.way = WayDown{}; k.seek = SEEK; ++k.tries; return false; }
    k.seek = 0;
    taken(k, WayDown(k.way), now, air, moved);
    return true;
}
// How far apart two ways are at the most, up or across, at the same time to go.
double apart(const WayDown& a, const WayDown& b, const WayAir& air) {
    double most = 0;
    for (double left = std::fmin(a.end - a.t0, b.end - b.t0); left > 0; left -= 1) {
        double x[WAY_X], y[WAY_X], u[WAY_U];
        wayAt(a, a.end - left, air, x, u);
        wayAt(b, b.end - left, air, y, u);
        most = std::fmax(most, std::hypot(x[WX_H] - y[WX_H], x[WX_C] - y[WX_C]));
    }
    return most;
}
// A way sought from where the craft is, there and then, for as many goes as it takes. If none comes of it, it is sought on, a go a step, the craft
// held meanwhile (wayDown).
void seekNow(State& s, const Frame& f, const Over& o) {
    AutolandState& k = s.autoland;
    const double t = timeOf(s);
    const WayDown was = k.way;
    double x[WAY_X];
    beginSeek(k);
    spotOf(s, f, o, x);
    for (int i = 0; i < SEEK_AT_ONCE && !seekOn(k, t, t, x, airNow(s, f, o, t, OC_DT)); ++i) {}
    if (k.seek == 0 && was.n > 0 && t < was.end) k.moved = apart(was, k.way, k.air);
}
// Waved off: another way, to a hover over the pad and over the thick of the air, WAVE_H up; and from there down.
void waveOff(State& s, int why) {
    const Frame f = frameAt(timeOf(s));
    s.autoland.phase = OC_AL_PH_WAVEOFF;
    s.autoland.waved = why;
    s.autoland.level = WAVE_H;
    seekNow(s, f, navOf(s, f));
}
// The way to come, solved in the coast before the craft is at its beginning, the fix.
void solveAhead(AutolandState& k, double t, double mass) {
    if (t < k.solveNext) return;
    double x[WAY_X];
    fixSpot(k.manner, mass, x);
    if (k.way.n > 0 && k.way.t0 != k.planEnd) { k.way.end += k.planEnd - k.way.t0; k.way.t0 = k.planEnd; }
    const WayAir air{mass, {0, 0}};   // no wind that it knows of yet
    if (k.seek > 0) { seekOn(k, t, k.planEnd, x, air); return; }
    WayDown w = k.way;
    double moved = 0;
    if (goOver(k, w, k.planEnd, x, air, &moved)) taken(k, w, t, air, moved);
    if (k.solves > SETTLED) k.solveNext = t + SOLVE_AHEAD;   // as good as it gets: now and then, for what the plan to the fix does
}
// The last metre, which settle flies: s from here to the touch, straight down; 0 when it is not in it.
double settling(const AutolandState& k, double h) { return k.phase == OC_AL_PH_DESCEND && k.seek == 0 && !k.wild && h < H_CONTACT + LAST ? std::fmax(h - H_CONTACT, 0.01) / mannerOf(k).touch : 0; }
// The rest of the way for whoever draws it (oc_autoland_way): from the craft, by the fix if it is still on its way there, to the end.
void wayRows(const State& s, double* rows) {
    const AutolandState& k = s.autoland;
    for (int i = 0; i < OC_AL_WAY_NODES * OC_AL_WAY_FIELDS; ++i) rows[i] = i % OC_AL_WAY_FIELDS == OC_AL_WAY_T ? -1 : 0;
    const double t = timeOf(s);
    if (!ring.valid || s.autoMode != OC_AUTO_AUTOLAND || k.out || k.way.n == 0 || k.seek > 0 || k.phase == OC_AL_PH_HOVER || s.deck.onDeck) return;
    double x[WAY_X], u[WAY_U];
    const Frame f = frameAt(t);
    const double last = settling(k, overOf(s.r, s.v, f).h);
    if (last == 0 && t >= k.way.end) return;
    auto row = [&](int i, double at) {
        const double all[OC_AL_WAY_FIELDS] = {at - t, x[WX_S], x[WX_H], x[WX_C], std::hypot(x[WX_SD] * (R - x[WX_H]) / R, x[WX_CD]), x[WX_NOSE] * R2D};
        std::memcpy(rows + i * OC_AL_WAY_FIELDS, all, sizeof all);
    };
    spotOf(s, f, overOf(s.r, s.v, f), x);
    row(0, t);
    if (last > 0) {
        const double h = x[WX_H];
        x[WX_SD] = x[WX_CD] = x[WX_NOSE] = 0;
        for (int i = 1; i < OC_AL_WAY_NODES; ++i) { x[WX_H] = h + (H_CONTACT - h) * i / (OC_AL_WAY_NODES - 1); row(i, t + last * i / (OC_AL_WAY_NODES - 1)); }
        return;
    }
    const double from = std::fmax(t, k.way.t0);
    const int first = k.way.t0 > t + OC_DT ? 1 : 0;   // the fix in the second row
    for (int i = 1; i < OC_AL_WAY_NODES; ++i) {
        const double at = from + (k.way.end - from) * (i - first) / (OC_AL_WAY_NODES - 1 - first);
        wayAt(k.way, at, k.air, x, u);
        row(i, at);
    }
}

// The craft flown along it: the way's own motion there as the push it takes, less what the air is giving, which leaves the drive's and the
// small thrusters' part; the cabin as the way has it, its nose and its bank turning at the way's own rates; and a little back toward it.
void flyWay(State& s, const Local& L, const Frame& f, const Over& o, V3 tide, double t, double* throttle) {
    AutolandState& k = s.autoland;
    double x[WAY_X], y[WAY_X], u[WAY_U], v[WAY_U], r[WAY_X], l[WAY_X];
    wayAt(k.way, t, k.air, x, u);
    wayRates(x, u, k.air, r, nullptr);
    wayAt(k.way, std::fmin(t + TAU_LEAD, k.way.end), k.air, y, v);
    wayRates(y, v, k.air, l, nullptr);
    const double so = arcTo(o, padAngle(k.pad)), back[3] = {x[WX_S] - so, x[WX_H] - o.h, x[WX_C] - o.c}, slow[3] = {x[WX_SD] - o.sd, x[WX_HD] - o.hd, x[WX_CD] - o.cd};
    // No faster than WAY_JERK from what was last asked, whatever changed it: a new way, a gust, the navigation's noise. (Not held so, the small thrusters
    // threw over from one side to the other as the last metres were solved again.)
    double acc[3], lead[3];
    lastAsked(k, o, acc);
    for (int i = 0; i < 3; ++i) {
        const double most = WAY_JERK[i] * OC_DT, want = r[WX_SD + i] + clampd(WAY_P * back[i] + WAY_D * slow[i], -1.5, 1.5);
        acc[i] += clampd(want - acc[i], -most, most * (i == 1 ? hardness(o.h, -o.hd) : 1));
        lead[i] = l[WX_SD + i] - r[WX_SD + i];
    }
    const V3 up = fromRing(f, o.out * -1.0), ahead = fromRing(f, o.spin * -1.0);
    const double cn = std::cos(x[WX_NOSE]), sn = std::sin(x[WX_NOSE]);
    const V3 nose = ahead * cn + up * sn, top = rotateAbout(up * cn - ahead * sn, nose, x[WX_BANK]);
    const V3 all = forceFor(o, f, acc[0], acc[1], acc[2], tide), on = forceFor(o, f, acc[0] + lead[0], acc[1] + lead[1], acc[2] + lead[2], tide) - all;
    const V3 turning = f.y * o.psid + cross(top, nose) * -x[WX_TURN] + nose * u[WU_BANK];
    k.last = toRing(f, all);
    Asked share = lessAir(s, all, turning);
    share.drive = share.drive + on;
    const double seat = dot(share.drive, top), floor = dot(share.drive, nose);
    const double swivel = std::hypot(seat, floor) > F_DRIVE / 2 && seat > 0 ? clampd(std::atan2(seat, std::fmax(floor, 0.0)), 0, NOZZLE_MAX) : NOZZLE_MAX - SEAT;
    push(s, share, swivel, throttle);
    const Q att = fromAxes(nose, cross(top * -1.0, nose), top * -1.0);
    rateLoop(s, L, ratesToward(s, att, 2.5, 0.4) + irot(s.q, turning));
    k.turning = 0;
}

// ---- the capture ------------------------------------------------------------------------------------------

// And where the way out's path ends, having begun at the angle `from`: the same in the mirror, and climbing.
Fix endOf(double from) {
    const double so = autolandFixOut(), th = from - so / R, rho = R - (H_HOVER + SLOPE * so);
    const Schedule p = autolandSchedule(autolandToGo(so));
    const V3 outward{std::sin(th), 0, std::cos(th)}, spin{std::cos(th), 0, -std::sin(th)};
    const double psid = W - p.u / R;
    return {outward * rho, spin * (-p.u * rho / R) - outward * (SLOPE * p.u),
            outward * (-SLOPE * p.a - rho * psid * psid) - spin * (rho * p.a / R + 2 * SLOPE * p.u * psid), outward * -1.0, spin};
}
const V3 HOLD_AT{0, -(OC_HUB_PORT_M + OC_STANDOFF_M), 0};   // the approach's hold point, in the Ring's frame (holdPoint)

V3 turned(V3 v, double a) { return {std::cos(a) * v.x + std::sin(a) * v.z, v.y, std::cos(a) * v.z - std::sin(a) * v.x}; }   // about the axis, the way the Ring turns

// The plan to the fix, or on the way out to the hold point, from st, tf long, its first `quiet` seconds left for turning (none once the first push is over).
// about: a plan made before, whose ways the push's turn is held about; aboutQuiet: that one's quiet; front: how much sooner
// than that one's this one's last push may begin.
bool captureFrom(const AutolandState& k, const Start& st, double tf, double quiet, const Flown* about, double aboutQuiet, double front, PlanResult& res) {
    RampSpec sp;
    const Manner& M = mannerOf(k);
    double nodes[PLAN_MAX], coastFrom = k.out && !k.coasted ? OUT_PUSH : quiet > 0 ? quiet + M.tOut : 0, coastTo = tf - M.tDown;
    V3 way[PLAN_MAX];
    int n = 0;
    nodes[0] = 0;
    auto run = [&](double to, int m) { const double from = nodes[n]; for (int i = 1; i <= m; ++i) nodes[++n] = from + (to - from) * i / m; };
    const bool whole = k.out && !k.coasted;   // the way out's from the path's end, its great push first
    if (whole) { run(OUT_PUSH, 20); run(tf - OUT_STOP, 5); run(tf, PLAN_MAX - 1 - n); coastTo = tf - OUT_STOP; }
    else if (tf < M.tDown + 4) run(tf, (int)clampd(tf / 0.8, 2, PLAN_MAX - 1));
    else if (quiet > 0) { run(std::fmin(1.0, quiet / 3), 1); run(quiet, 2); run(quiet + M.tOut, 8); run(tf - M.tDown, 5); run(tf, PLAN_MAX - 1 - n); }
    else { run(tf - M.tDown, 6); run(tf, PLAN_MAX - 1 - n); }
    nodes[n] = tf;
    if (about && about->n > 0) {
        for (int i = 0; i <= n; ++i) {   // the same push of the plan before: from its end for the last, from its start for the first
            const bool last = whole ? nodes[i] > tf / 2 : quiet <= 0 || nodes[i] > tf / 2;
            const double then = last ? about->tf - (tf - nodes[i]) : nodes[i] - quiet + aboutQuiet;
            way[i] = {0, 0, 0};
            if (then < 0 || then > about->tf) continue;
            V3 r, v, u, du;
            rampedAt(*about, about->t0 + then, &r, &v, &u, &du);
            // its way out points at where the fix will be: later there, the Ring has turned so much further
            if (norm(u) > LIT) way[i] = last || k.out ? unit(u) : turned(unit(u), W * ((tf - nodes[i]) - (about->tf - then)));
        }
        // Where that plan hardly pushed, its way means nothing, but a push coming up, or dying away, must not point anywhere
        // either: for T_DIM seconds next to a node that is lit (front, before the last push) it has that node's way, as it stands
        // among the stars. (Left
        // free, a plan's push came up through 50 degrees in its first seconds, and the cabin after it at 17 a second.) Deep
        // in the coast there is no push to have a way, and nodes there are left alone: held too, their cones have
        // no inside, and the solver stalls.
        bool lit[PLAN_MAX];
        for (int i = 0; i <= n; ++i) lit[i] = norm(way[i]) > 0.5;
        for (int i = 0; i <= n; ++i) {
            int near = -1;
            for (int j = 0; j <= n && !lit[i]; ++j)
                if (lit[j] && std::fabs(nodes[j] - nodes[i]) < ((whole ? j < i && nodes[j] < tf / 2 : j > i && nodes[j] > tf / 2) ? front : T_DIM) && (near < 0 || std::fabs(nodes[j] - nodes[i]) < std::fabs(nodes[near] - nodes[i]))) near = j;
            if (near >= 0) way[i] = turned(way[near], W * (nodes[near] - nodes[i]));
        }
        // So the coast lasts until the last push has a way. (Bounded only as far as tDown, a plan made again put a small push
        // of its own in just before the great one, sideways to it; the cabin turned for that, and was 80 degrees off when the
        // great one came.)
        int before = n;
        while (before > 0 && dot(way[before], way[before]) > 0.5) --before;
        if (before < n) coastTo = std::fmax(coastTo, nodes[before]);
        int after = 0;
        while (whole && after < n && dot(way[after], way[after]) > 0.5) ++after;
        if (after > 0 && after < n) coastFrom = std::fmin(coastFrom, nodes[after]);
        sp.way = way;
        sp.turn = M.turn;
        sp.least = M.pushLeast;
        if (!k.out) sp.leastFrom = tf - M.softFor;
        else if (whole) { sp.leastFrom = 0; sp.leastTo = OUT_KEEP; }
    }
    const Fix fix = k.out ? Fix{HOLD_AT, {0, 0, 0}, {0, 0, 0}, {0, -1, 0}, {1, 0, 0}} : fixOf(k.pad, k.manner);
    sp.t0 = st.t; sp.r0 = st.r; sp.v0 = st.v; sp.m0 = st.m;
    sp.tf = tf; sp.n = n; sp.nodes = nodes;
    sp.rN = fix.at; sp.vN = fix.v; sp.uEnd = fix.push;
    sp.uStart = st.u;
    sp.thrustMax = std::fmin(M.pushMost * st.m, 0.85 * T_MAX);
    sp.tOrient = quiet; sp.turningMost = SLIP;
    sp.jerk = M.jerk; sp.softFrom = tf - M.softFor; sp.softJerk = M.softJerk;
    sp.coastFrom = coastFrom; sp.coastTo = coastTo; sp.coastMost = COAST_PUSH;
    sp.smooth = SMOOTH;
    sp.side = k.side; sp.ySide = SIDE_M; sp.sideFrom = whole ? M.tClear : 0; sp.sideTo = k.out ? tf : tf - M.tClear;
    sp.inner = OC_YOKE_R0_M - OVER_YOKE;
    sp.padAt = fix.at; sp.padUp = fix.up; sp.padSpin = fix.spin;   // over the path's last seconds, and no further to a side than ten of its height
    sp.tanS = 0.9 * SLOPE; sp.tanC = 0.1; sp.tLast = k.out ? 0 : 10;
    // Solved, and a plan: its sigma the size of its push. (Stalled, the solver has handed back one with 6 m/s2 of sigma
    // where nothing pushed, within its looser tolerance; made again about that, no plan was ever found.)
    return planRamped(sp, res) && res.lossless < 0.1;
}

// Whether a plan's push of `much` at t is the drive's: in the coast, and while the craft turns for its first, it is the small
// thrusters'.
bool driving(const AutolandState& k, double t, double much) { return much > (t < k.plan.t0 + k.quiet && !k.coasted ? SLIP : COAST_PUSH) + 0.05; }

// The plan's next push by the drive that begins at t or after it: when it is properly under way (LIT, or half its strongest if
// it is weaker than that all through), its way then, in the Ring's frame, and when it ends. False if none is to come.
bool nextPush(const Flown& p, double t, double* at, V3* way, double* ends) {
    int i = p.n > 0 ? flownStep(p, t) : 0;
    while (i < p.n && !(p.t[i] >= t && p.sigma[i] > SLIP + 0.05)) ++i;
    if (i >= p.n) return false;   // its last force is the final's, and no push of its own
    int j = i;
    double most = 0;
    for (; j <= p.n && p.sigma[j] > SLIP + 0.05; ++j) most = std::fmax(most, p.sigma[j]);
    *ends = p.t[std::min(j, p.n)];
    while (p.sigma[i] < std::fmin(LIT, most / 2)) ++i;
    *at = p.t[i];
    *way = unit(v3(p.u[i]));
    return true;
}

// The craft's attitude for a push (its way, ECI) that comes through the seats, SEAT forward of straight up them, with the
// nose as near `nose` as that leaves it.
struct Seat { V3 nose, top; };
Seat seatFor(V3 way, V3 nose) {
    const V3 n = unit(nose - way * dot(nose, way));
    return {n * std::cos(SEAT) + way * std::sin(SEAT), way * std::cos(SEAT) - n * std::sin(SEAT)};
}
Q attitudeOf(const Seat& a) { return fromAxes(a.nose, cross(a.top * -1.0, a.nose), a.top * -1.0); }

// On the way out: the shortest turn from the attitude the craft has that brings the push through the seats. At the hold point
// that is a roll about the nose, which goes on looking at the hub, and the push lifts the craft away from it.
Q shortestTo(Q att, V3 way) {
    const V3 has = rot(att, {std::sin(SEAT), 0, -std::cos(SEAT)});   // the way through the seats now, SEAT forward of straight up
    V3 ax = cross(has, way);
    const double sn = norm(ax), angle = std::atan2(sn, dot(has, way));
    if (sn < 1e-6) { if (dot(has, way) > 0) return att; ax = rot(att, {1, 0, 0}); ax = ax - has * dot(ax, has); }   // straight behind: about the nose
    ax = unit(ax) * std::sin(angle / 2);
    return qunit(qmul(Q{std::cos(angle / 2), ax.x, ax.y, ax.z}, att));
}
// Coming in, it looks the way the craft goes over the floor; stopping at the hold point, at the hub.
Seat seatIn(V3 way, V3 axis, int out) { return seatFor(way, out ? axis : cross(axis, way)); }
// Going away from the floor on the way out, it stays as it left it: nose against the spin, level but for OUT_CABIN, where the
// craft is (its place in the Ring's frame), while the drive swings aft under it.
Seat seatOut(const Frame& f, V3 at) {
    const double rho = std::fmax(std::hypot(at.x, at.z), 1.0), c = std::cos(OUT_CABIN), sn = std::sin(OUT_CABIN);
    const V3 up = fromRing(f, V3{-at.x / rho, 0, -at.z / rho}), ahead = fromRing(f, V3{-at.z / rho, 0, at.x / rho});
    return {ahead * c + up * sn, up * c - ahead * sn};
}

double turnTime(const Manner& M, double angle) { return angle / M.turnRate + M.turnRate / M.turnAcc + 2; }   // s, with two to settle

// How long the craft needs to turn for the first push of a plan tf long, by the way out of the one before (k.plan).
double quietFor(const State& s, double tf) {
    const AutolandState& k = s.autoland;
    double at, ends;
    V3 way;
    if (!nextPush(k.plan, k.plan.t0, &at, &way, &ends)) return 20;
    const Frame f = frameAt(at);
    const Q att = k.turning ? k.att : s.q;
    return turnTime(mannerOf(k), angleTo(att, shortestTo(att, fromRing(f, turned(way, W * (tf - k.plan.tf))))));
}

// Whether the craft can be turned for a plan's pushes in the time it leaves: before the first, and in the coast for the last.
bool turnable(const State& s, const Flown& p) {
    const Manner& M = mannerOf(s.autoland);
    double at, ends, at2, ends2;
    V3 way, way2;
    if (!nextPush(p, p.t0, &at, &way, &ends)) return false;
    Q out;
    if (s.autoland.out) {   // the first needs none, being as the path left it
        V3 r, v, u, du;
        rampedAt(p, ends, &r, &v, &u, &du);
        out = attitudeOf(seatOut(frameAt(ends), r));
    } else {
        const Q att = s.autoland.turning ? s.autoland.att : s.q;
        out = shortestTo(att, fromRing(frameAt(at), way));
        if (angleTo(att, out) > M.turnRate * (at - p.t0 - 1)) return false;
    }
    if (!nextPush(p, ends, &at2, &way2, &ends2)) return true;   // the one push is all there is
    const Frame f = frameAt(at2);
    return angleTo(out, attitudeOf(seatIn(fromRing(f, way2), f.y, s.autoland.out))) < M.turnRate * (at2 - ends - M.turnRate / M.turnAcc);
}

// How fast a plan's push turns among the stars at the most, where there is one to turn with.
double turnMost(const Flown& p) {
    double most = 0;
    for (int i = 0; i < p.n; ++i) {
        const V3 a = v3(p.u[i]), b = v3(p.u[i + 1]);
        const double t = p.t[i + 1] - p.t[i];
        if (norm(a) < LIT || norm(b) < LIT) continue;
        most = std::fmax(most, std::acos(clampd(dot(unit(a), unit(turned(b, W * t))), -1, 1)) / t);
    }
    return most;
}

double farOut(V3 r) { return clampd((std::hypot(r.x, r.z) - 500) / 1500, 0, 1); }   // 0 near the axis, 1 from 2 km out

// ---- a way clear of the Ring -------------------------------------------------------------------------------

// Whether there is `room` m round a place (the Ring's frame) with nothing of the Ring in it: its floor too, which dockTouches leaves
// to the gear; its solar arrays, which turn with the Sun, the whole drum they sweep.
bool roomAt(const State& s, V3 p, double room) {
    const double rho = std::hypot(p.x, p.z);
    if (std::fabs(p.y) < W2 + room && rho > R - room && rho < OC_RING_HULL_M + room) return false;
    const bool arrays = p.y > OC_HUB_PORT_M - room && p.y < OC_HUB_PORT_M + OC_MAST_M + room && std::hypot(p.x, p.z) < OC_ARRAY_ROOT_M + OC_ARRAY_SPAN_M + room;
    return !arrays && !dockTouches(s, p, room);
}

// A plan knows of the spokes' plane and of the yokes, and of nothing else: not of the hub, nor the radiators and the solar mast
// that stand out from it, all of which are about the craft when it starts from beside the axis. (39 starts of 235 within 660 m
// of it, 250 m to one side of the plane to 550 to the other, flew into one of them.) So what it comes to is looked at whole
// before it is flown.
bool planClear(const State& s, const Flown& p) {
    for (double t = p.t0; t < p.t0 + p.tf; t += 0.1) {
        V3 r, v, u, du;
        rampedAt(p, t, &r, &v, &u, &du);
        if (!roomAt(s, r, ROOM)) return false;
    }
    return true;
}

// A choice of a plan from st begun, of a length between lo and hi.
void freshChoice(AutolandState& k, const Start& st, double lo, double hi) {
    k.search = SWEEP + SEARCH + AGAIN;
    k.tries = 0;
    k.gsA = lo;
    k.gsB = hi;
    k.gsC = k.gsD = k.gsJc = k.gsJd = 0;
    k.gsBest = 1e300;
    k.gsAt = 0;
    k.st0 = st.t; k.sr0 = st.r; k.sv0 = st.v; k.sm0 = st.m;
    k.plan = Flown{};
    k.planEnd = k.planNext = 0;
    k.quiet = 0;
    k.coasted = 0;
}

void beginCapture(State& s, double t) {
    AutolandState& k = s.autoland;
    beginSeek(k);
    k.phase = OC_AL_PH_DEPART;
    k.out = 0;
    // From where the craft, falling free, will be when the choice is made.
    const double on = (SWEEP + SEARCH + AGAIN) * OC_DT;
    const Frame f = frameAt(t);
    const Over o = navOf(s, f);
    const V3 at = f.c + fromRing(f, o.p), fall = pull(at), v = f.vc + fromRing(f, o.u + V3{o.p.z, 0, -o.p.x} * W);
    const Over then = overOf(at + v * on + fall * (on * on / 2), v + fall * on, frameAt(t + on));
    const Start st{t + on, then.p, then.u, (M_DRY + s.prop) * (1 + s.deck.dMass), {0, 0, 0}};
    // From the axis one arrival is as good as another, the Ring being round; from far out the best is when the fix comes by
    // near the craft, once in a turn. So there the lengths swept are a whole turn's.
    const double far = farOut(st.r);
    const Manner& M = mannerOf(k);
    freshChoice(k, st, M.lenLo, M.lenHi + far * (M.lenLo + 2 * PI / W - M.lenHi));
    k.side = st.r.y <= 0 ? -1 : 1;
    k.fb[0] = k.fb[1] = k.fb[2] = 0;
}

// The way out's plan, from where its path will end, chosen before the craft is there.
void beginAway(AutolandState& k, double t, double mass) {
    const Fix e = endOf(k.from);
    freshChoice(k, Start{t + pathTime() - k.tau, e.at, e.v, mass, e.push}, OUT_LO, OUT_HI);
    k.side = -1;   // the hold point's
}

// A plan of the choice, len seconds long besides the turn before it; kept if it is the best so far. Or, whatever it costs, the
// chosen one made again (`again`, from 0; -1 for a new one) with its push's turn held about the ways it had. What it costs, or a
// great deal if there is none.
double tryLength(State& s, double len, int again) {
    AutolandState& k = s.autoland;
    const Manner& M = mannerOf(k);
    const Start st{k.st0, k.sr0, k.sv0, k.sm0, k.out ? endOf(k.from).push : V3{0, 0, 0}};
    // the turn out depends on the way out, which depends on when the craft arrives, and so on the turn: once round is enough
    double quiet = k.out ? 0 : quietFor(s, len + quietFor(s, len + k.quiet));
    // Made again, it has no less time to turn than it had. (Its push begun sooner for that went another way, for which the next was
    // begun later, which went the first way: from among the spokes the choice ended on whichever came last, half of them no plan
    // the craft could turn for.)
    if (again >= 0) quiet = std::fmax(quiet, k.quiet);
    const double tf = len + quiet;
    PlanResult res;
    ++k.planSolves;
    const bool ok = captureFrom(k, st, tf, quiet, again >= 0 ? &k.plan : nullptr, k.quiet, again >= 0 ? FRONT[again] : 0, res);
    k.planStatus = res.status;
    Flown p;
    if (!ok || !storeRamped(res, p)) return 1e300;
    // One the craft cannot be turned for in time counts for a great deal, though better than none while there is no other.
    const double j = res.cost + (k.out ? M.price : M.price + (M.priceFar - M.price) * farOut(k.sr0)) * tf + (turnable(s, p) ? 0 : 1e3);
    if (again >= 0 || j < k.gsBest) { k.plan = p; k.gsBest = j; k.gsAt = len; k.quiet = quiet; }
    return j;
}

// The choice of the plan's length, one plan a step: SWEEP of them across the bracket, a golden section about the best of those,
// and then that one AGAIN times with its push's turn held about its own ways. 0 while it goes on; at its last, 1 with the
// plan in the state, or -1 if there is none. The lengths are tried with the turn free, for held about the ways of another
// length's plan a plan costs a few m/s more or less by which plan that was, and the choice, whose cost is flat to that for
// half a minute, stopped wherever it began.
int chooseLength(State& s, double t) {
    AutolandState& k = s.autoland;
    const double PHI = 0.6180339887498949;
    const int left = k.search--;
    if (left > SEARCH + AGAIN) {
        const int i = SWEEP + SEARCH + AGAIN - left;
        tryLength(s, k.gsA + (k.gsB - k.gsA) * (i + 0.5) / SWEEP, -1);
        if (left == SEARCH + AGAIN + 1) {
            if (k.gsBest >= 1e300) { k.search = 0; k.plan = Flown{}; return -1; }
            const double step = (k.gsB - k.gsA) / SWEEP;
            k.gsA = k.gsAt - step;
            k.gsB = k.gsAt + step;
        }
        return 0;
    }
    if (left > AGAIN && k.tries > 0) {   // the length beside the one chosen, with its turn free; with none, the last one there was goes on
        tryLength(s, k.gsAt, -1);
        return 0;
    }
    if (left > AGAIN) {
        const int done = SEARCH + AGAIN - left;
        double len;
        bool atC;
        if (done == 0) { len = k.gsC = k.gsB - PHI * (k.gsB - k.gsA); atC = true; }
        else if (done == 1) { len = k.gsD = k.gsA + PHI * (k.gsB - k.gsA); atC = false; }
        else if (k.gsJc < k.gsJd) { k.gsB = k.gsD; k.gsD = k.gsC; k.gsJd = k.gsJc; k.gsC = k.gsB - PHI * (k.gsB - k.gsA); len = k.gsC; atC = true; }
        else { k.gsA = k.gsC; k.gsC = k.gsD; k.gsJc = k.gsJd; k.gsD = k.gsA + PHI * (k.gsB - k.gsA); len = k.gsD; atC = false; }
        (atC ? k.gsJc : k.gsJd) = tryLength(s, len, -1);
        return 0;
    }
    tryLength(s, k.gsAt, AGAIN - left);   // failing, the one before is flown
    if (left > 1) return 0;
    const bool flyable = turnable(s, k.plan) && planClear(s, k.plan);
    if ((!flyable || turnMost(k.plan) > mannerOf(k).settled) && k.tries < TRIES) {   // a length beside it, from the beginning
        const double len = k.gsAt + TRY[k.tries++];
        k.gsBest = 1e300;
        k.gsAt = len;
        k.search = AGAIN + 1;
        return 0;
    }
    if (!flyable) return -1;
    k.planEnd = k.plan.t0 + k.plan.tf;
    k.planNext = t + REPLAN;
    return 1;
}

// The plan made again from where the craft is, to the same end at the same time, its push going on from the one the craft
// has. If none is found, or none that is clear of the Ring, the plan flown goes on, which was.
bool captureAgain(State& s, double t) {
    AutolandState& k = s.autoland;
    const double tf = k.planEnd - t;
    if (tf < REPLAN_END) return false;
    Start st = startNow(s, t);
    st.u = k.last;
    PlanResult res;
    Flown p;
    ++k.planSolves;
    const bool ok = captureFrom(k, st, tf, 0, &k.plan, 0, T_DIM, res) && storeRamped(res, p) && planClear(s, p);
    if (ok) {
        k.plan = p;
        k.fb[0] = k.fb[1] = k.fb[2] = 0;   // what the feedback was giving is in the plan's first push now
    }
    k.planStatus = res.status;
    if (!ok) ++k.planFails;
    return ok;
}

// To the approach's hold point as the approach's crew flies it (orbit_core.cpp), on the small thrusters, by a way clear of
// the Ring, but with a push that changes no faster than a plan's: the push (ECI) from r at v, `had` being the last, dt before.
V3 transferPush(V3 r, V3 v, double t, V3 centreV, V3 had, double dt) {
    const V3 dr = r - dockSafeAim(r, t, holdPoint(t)), dv = v - centreV;
    const double d = norm(dr), speed = std::fmin(40.0, std::fmin(std::sqrt(2 * 0.25 * d), 0.1 * d));
    V3 want = ((d > 1e-3 ? dr * (-speed / d) : V3{0, 0, 0}) - dv) * 0.5;
    if (norm(want) > RCS_ACC) want = want * (RCS_ACC / norm(want));
    const V3 change = want - had;
    const double much = norm(change), most = AIRLINER.jerk * dt;
    return had + (much > most ? change * (most / much) : change);
}
void transfer(State& s, const Local& L, const Frame& f, double t) {
    AutolandState& k = s.autoland;
    const V3 give = transferPush(s.r, s.v, t, f.vc, fromRing(f, k.last), OC_DT), body = irot(s.q, give);
    k.last = toRing(f, give);
    s.rcs = {clampd(body.x, -RCS_ACC, RCS_ACC), clampd(body.y, -RCS_ACC, RCS_ACC), clampd(body.z, -RCS_ACC, RCS_ACC)};
    turnTo(s, L, attitudeToward(f.c - s.r, L.up, 0, s.q), {0, 0, 0});   // the cabin at its own gentle rate, the nose at the hub
    if (norm(s.r - holdPoint(t)) < 30 && norm(s.v - f.vc) < 1.0 && t >= k.planNext) beginCapture(s, t);
}

// And whether that way is clear from here, going as it goes now: flown ahead until the craft is there. With the room there is
// where it starts, if that is less: let go from the port it has none. (It was looked at only until the craft was out beside the
// wheel; and one drifting in from there at 10 m/s and more was taken, and struck: 50 of 240.)
bool transferClear(const State& s, double t, V3 last) {
    Frame f = frameAt(t);
    V3 r = s.r, v = s.v, push = fromRing(f, last);
    double room = ROOM;
    while (room > 0 && !roomAt(s, toRing(f, r - f.c), room)) room -= 1;
    room -= 1;
    if (room <= 0) return s.dock.held || norm(r - f.c + f.y * (OC_HUB_PORT_M + OC_DOCK_PROBE_M)) < 5;   // at the port, or on something
    double dt = 0;
    for (double on = 0; on < T_AHEAD; on += dt) {
        const V3 p = toRing(f, r - f.c), to = holdPoint(t + on);
        if (!roomAt(s, p, room)) return false;
        if (norm(r - to) < 30 && norm(v - f.vc) < 1) return true;
        dt = norm(p) > 9000 ? 0.5 : 0.1;
        push = transferPush(r, v, t + on, f.vc, push, dt);
        const V3 all = push + pull(r);
        r = r + v * dt + all * (dt * dt / 2);
        v = v + all * dt;
        f = frameAt(t + on + dt);
    }
    return false;
}

// A push (ECI) from the small thrusters alone, the drive shut and what is left of its thrust made up for, the swivel down.
void nudge(State& s, V3 all, double* throttle) {
    push(s, {{0, 0, 0}, all}, NOZZLE_MAX - SEAT, throttle);
}

// Flying the plan: its push, led by the throttle's lag, with a second-order loop on the craft's place and velocity
// against the plan's, slewed. In the coast the small thrusters alone hold it, and the cabin turns for the push to come,
// as slowly as the time to it allows.
void flyPlan(State& s, const Local& L, const Frame& f, const Over& o, double t, double* throttle) {
    AutolandState& k = s.autoland;
    V3 r, v, u, du, rl, vl, ul, dul;
    rampedAt(k.plan, t, &r, &v, &u, &du);
    rampedAt(k.plan, std::fmin(t + TAU_LEAD, k.planEnd), &rl, &vl, &ul, &dul);
    const bool pushing = driving(k, t, norm(ul)) || driving(k, t, norm(u));
    V3 back = (r - o.p) * K_P + (v - o.u) * K_D;
    if (norm(back) > BACK_MOST) back = back * (BACK_MOST / norm(back));
    V3 fb{k.fb[0], k.fb[1], k.fb[2]};
    const V3 change = back - fb;
    const double much = norm(change), most = FB_JERK_PLAN * OC_DT;
    fb = fb + (much > most ? change * (most / much) : change);
    k.fb[0] = fb.x; k.fb[1] = fb.y; k.fb[2] = fb.z;
    double at = t, ends;
    V3 way;
    const bool soon = nextPush(k.plan, t, &at, &way, &ends);
    if (pushing && norm(ul) > LIT) {
        const V3 own = cross(ul, dul) * (1 / dot(ul, ul));   // the push's own turn; the Ring's besides
        const V3 to = fromRing(f, unit(ul));
        V3 rate = f.y * W + fromRing(f, own * std::fmin(1.0, 2 * mannerOf(k).turn / std::fmax(norm(own), 1e-9)));
        Seat seat = seatIn(to, f.y, k.out);
        if (!k.coasted && k.out) { seat = seatOut(f, o.p); rate = f.y * o.psid; }
        else if (!k.coasted) { const Q att = shortestTo(k.att, to); seat = {rot(att, {1, 0, 0}), rot(att, {0, 0, -1})}; }
        // Lit only with the drive pointed about the way it is to push: further off than ASKEW it would push the craft somewhere else.
        // led for the drive's lag, not for the small thrusters; and what the air already gives, near the fix, is not theirs to give
        Asked want = lessAir(s, fromRing(f, u + fb), rate);
        want.drive = want.drive + fromRing(f, ul - u);
        if (dot(rot(s.q, thrustAxis(s.nozzle)), to) < std::cos(ASKEW)) { k.last = V3{0, 0, 0}; nudge(s, want.now, throttle); turnTo(s, L, attitudeOf(seat), rate); return; }
        k.last = u + fb;
        give(s, L, want, seat.nose, seat.top, rate, throttle);
        return;
    }
    if (pushing) {   // coming up, or dying away: too little of a push to turn the cabin for. It has the way of the one coming up, or stays
        const Frame then = frameAt(at);
        const V3 to = fromRing(then, way);
        const bool up = soon && at - t < T_DIM;
        k.last = u + fb;
        Asked want = lessAir(s, fromRing(f, k.last), {0, 0, 0});
        want.drive = want.drive + fromRing(f, ul - u);
        push(s, want, k.out && !k.coasted ? s.nozzleCmd : NOZZLE_MAX - SEAT, throttle);
        turnTo(s, L, !up ? k.att : k.coasted ? attitudeOf(seatIn(to, then.y, k.out)) : shortestTo(k.att, to), {0, 0, 0});
        return;
    }
    // coasting, or turning for the first push: the small thrusters hold it to the plan and make up for what is left of the
    // drive's thrust as it dies; the cabin turns to the attitude the next push will want, among the stars where it will want it
    k.last = u + fb;   // the small thrusters answer at once
    nudge(s, fromRing(f, k.last), throttle);
    Q want = k.att;
    const double fast = mannerOf(k).turnRate;
    double rate = fast;
    if (soon) {
        const Frame then = frameAt(at);
        want = k.coasted ? attitudeOf(seatIn(fromRing(then, way), then.y, k.out)) : shortestTo(k.att, fromRing(then, way));
        if (k.coasted) rate = clampd(1.3 * angleTo(k.att, want) / std::fmax(at - t - 6, 1), 0.5 * D2R, fast);   // there 6 s before it
    }
    turnTo(s, L, want, {0, 0, 0}, rate);
}

// ---- the way out --------------------------------------------------------------------------------------------

// The craft left to the approach's crew, which takes it to the hold point from wherever it is, and holds it there.
void toApproach(State& s, int why) {
    AutolandState& k = s.autoland;
    k.refused = why;
    k.phase = OC_AL_PH_NONE;
    k.turning = 0;
    k.search = 0;
    s.autoMode = OC_AUTO_APPROACH;
    s.holdValid = 0;
}

// A plan flown, made again on the way: false once it is over.
bool alongPlan(State& s, const Local& L, const Frame& f, const Over& o, double t, double* throttle) {
    AutolandState& k = s.autoland;
    if (t >= k.planEnd) return false;
    V3 r, v, u, du;
    rampedAt(k.plan, t, &r, &v, &u, &du);
    const bool pushing = driving(k, t, norm(u));
    double at, ends;
    V3 way;
    if (!k.coasted && t > k.plan.t0 + k.quiet + 2 && !pushing) {
        k.coasted = 1;
        k.planNext = t;
        if (!k.out) k.phase = OC_AL_PH_CAPTURE;
    }
    // made again coasting, more often with the push near, but not once it is about to come; and in the push only
    // if the craft is off it
    if (k.coasted && t >= k.planNext) {
        const bool off = norm(r - o.p) > OFF_PLAN_R || norm(v - o.u) > OFF_PLAN_V, soon = nextPush(k.plan, t, &at, &way, &ends);
        if (off || (!pushing && soon && at - t > T_SETTLED)) {
            // Off its plan in the coast with none to be had to the same end: chosen afresh, as from anywhere inside the wheel; on
            // the way out it is the approach's crew's.
            if (!captureAgain(s, t) && off && !pushing && k.planEnd - t > mannerOf(k).tDown) {
                if (k.out) toApproach(s, OC_DECK_NO_PLAN);
                else beginCapture(s, t);
                return true;
            }
            k.planNext = t + (pushing ? 1 : at - t < T_SOON ? REPLAN_SOON : REPLAN);
        }
    }
    flyPlan(s, L, f, o, t, throttle);
    return true;
}

// Up off the deck, out along the path, and away: all of the way out.
void wayOut(State& s, const Local& L, const Frame& f, const Over& o, V3 tide, double* throttle) {
    AutolandState& k = s.autoland;
    const double t = timeOf(s);
    const V3 up = fromRing(f, o.out * -1.0), along = fromRing(f, o.spin * -1.0);
    s.gear = o.h < OUT_GEAR;
    if (k.phase == OC_AL_PH_CLIMB) {   // the plan on from the path's end, a plan a step, just before the craft is there
        if (k.search == 0 && k.plan.n == 0 && pathTime() - k.tau < OUT_CHOICE) beginAway(k, t, (M_DRY + s.prop) * (1 + s.deck.dMass));
        if (k.search > 0 && chooseLength(s, t) < 0) { toApproach(s, OC_DECK_NO_PLAN); return; }
        if (k.tau >= pathTime() && k.search == 0) k.phase = OC_AL_PH_AWAY;
    }
    if (k.phase == OC_AL_PH_AWAY) {
        if (!alongPlan(s, L, f, o, t, throttle)) toApproach(s, OC_AL_NO_NONE);   // there
        return;
    }
    V3 ahead = along;
    double fast = 0;
    if (k.phase == OC_AL_PH_LIFT) {
        const V3 has = rot(k.turning ? k.att : s.q, {1, 0, 0}), nose = unit(has - up * dot(has, up));
        if (!k.calm && s.deck.onDeck) {   // on its legs: the push comes up under it, as slowly as any of its changes, until they let go
            const double more[3] = {0, 10, 0};
            k.turning = 0;
            ride(s, L, f, o, tide, Want{}, more, throttle, nose);
            return;
        }
        if (!k.calm) { k.calm = 1; takeUp(k, o); }
        // The nose stays as it is until the legs are well clear, and is then turned steadily the way the craft will go: the
        // swivel and the small thrusters are set for a nose never more than OUT_LEAD from where it is.
        const double left = std::atan2(dot(cross(nose, along), up), dot(nose, along));
        ahead = o.h > H_CONTACT + 2 ? rotateAbout(nose, up, clampd(left, -OUT_LEAD, OUT_LEAD)) : nose;
        fast = OUT_TURN;
        if (o.h > OUT_ALONG && std::fabs(left) < OUT_TRUE) k.phase = OC_AL_PH_CLIMB;
    }
    const Want w = wantNow(k);
    double fb[3];
    hold(w, o, arcTo(o, k.from), fb);
    ride(s, L, f, o, tide, w, fb, throttle, ahead, fast);
    tick(k);
}

// ---- what is left -----------------------------------------------------------------------------------------

// What is left from here to the touchdown as the crew reckons it: the seconds, and the delta-v: the capture's plan, from now to its end,
// and the way down from there, as it is solved. Not known, 0 s, before there is a plan, nor while a first way is sought.
struct Left { double time, dv; };
Left leftOfPlan(const AutolandState& k, double t, Left L) {   // and the plan's own, from now to its end
    L.time += std::fmax(0.0, k.planEnd - t);
    for (int i = 0; i < k.plan.n; ++i) {
        const double t0 = std::fmax(k.plan.t[i], t), t1 = k.plan.t[i + 1];
        if (t1 <= t0) continue;
        const double s0 = k.plan.sigma[i] + (k.plan.sigma[i + 1] - k.plan.sigma[i]) * (t0 - k.plan.t[i]) / (t1 - k.plan.t[i]);
        L.dv += (s0 + k.plan.sigma[i + 1]) / 2 * (t1 - t0);
    }
    return L;
}
Left leftOf(const AutolandState& k, double t, double h) {
    if (k.out) {
        const double end = pathTime(), all = scheduleOf(k, end).dv, rise = std::fmax(0.0, H_HOVER - h);
        Left L{0, 0};
        if (k.phase == OC_AL_PH_LIFT) { L.time += 3 + rise / 3; L.dv += (3 + rise / 3) * W * W * R; }
        if (k.phase <= OC_AL_PH_CLIMB) { L.time += end - k.tau; L.dv += all - scheduleOf(k, k.tau).dv; }
        if (k.plan.n == 0 || k.search > 0) { L.time += OUT_AWAY; L.dv += OUT_PLAN; return L; }
        return leftOfPlan(k, t, L);
    }
    // the way down's own; before there is one, what those from the fix come to
    const bool solved = k.way.n > 0 && k.seek == 0;
    if (k.phase >= OC_AL_PH_FINAL) {
        if (k.phase == OC_AL_PH_HOVER) return {WAVE_DOWN, WAVE_DOWN * W * W * R + TOUCH_GIVES};
        if (k.phase == OC_AL_PH_DESCEND && h < H_CONTACT + LAST) { const double down = std::fmax(h - H_CONTACT, 0.0) / mannerOf(k).touch; return {down, down * W * W * R + TOUCH_GIVES}; }
        if (!solved) return {0, FIX_GIVES[k.manner == OC_AL_CARRIER] + TOUCH_GIVES};
        const double go = std::fmax(0.0, k.way.end - t);
        Left L{go, k.wayDv * go / std::fmax(k.way.end - k.solvedAt, OC_DT) + TOUCH_GIVES};
        if (k.phase == OC_AL_PH_WAVEOFF) { L.time += WAVE_DOWN; L.dv += WAVE_DOWN * W * W * R; }
        return L;
    }
    const Left L{solved ? k.way.end - k.way.t0 : FIX_TAKES, (solved ? k.wayDv : FIX_GIVES[k.manner == OC_AL_CARRIER]) + TOUCH_GIVES};
    if (k.plan.n == 0 || k.search > 0) return {0, L.dv + 205};
    return leftOfPlan(k, t, L);
}
double propFor(const State& s, double dv) { return (M_DRY + s.prop) * (1 - std::exp(-dv / (ISP * G0))); }

// ---- by place, for a person ---------------------------------------------------------------------------------

// The velocity a person flying the path by hand is to have where the craft is, against the deck (along it, + spinward; up;
// across), with no clock and no memory: down the path at the schedule's speed for the place, and back onto it as the
// reference would be eased, always the airliner's; over the pad, still, and then down as the craft settles there. How far on it is, OC_AL_PH_*.
// The accelerations are the path's own there. False where there is no path to be on: the Ring roofed, the craft down, or
// not in the way in to the pad.
struct Cue { double rate[3], acc[3]; double cabin, cabinRate; int phase; };
bool cueAt(const State& s, const Over& o, int pad, Cue* q) {
    if (!ringOpen(s) || !ring.valid || pad < 0 || s.deck.onDeck || s.crashed || s.dock.held) return false;
    const double so = arcTo(o, padAngle(pad));
    if (so > autolandFixOut() + REACH || so < -400 || std::fabs(o.c) > 300 || o.h > 500 || o.h < 0) return false;
    const Manner& M = AIRLINER;   // the hold a person flies by cannot slow as the other does
    const double tau = autolandToGo(so), off = std::hypot(so, o.c), drift = std::hypot(o.sd, o.cd);
    const Schedule p = autolandSchedule(tau);
    q->phase = so > (OC_AL_DECIDE_M - H_HOVER) / SLOPE ? OC_AL_PH_FINAL : off > 3 || drift > 1 ? OC_AL_PH_CONVERT : OC_AL_PH_DESCEND;
    // near the pad the schedule's speed for the place falls away as the hover's own law has it
    q->rate[0] = so > 0 ? -std::fmax(p.u, std::fmin(K_HP_H * so, 1.0)) : clampd(-K_HP_H * so, 0, V_HOVER_MAX);
    q->acc[0] = so > 0 ? p.a : 0;
    const double over = q->phase == OC_AL_PH_DESCEND ? 0 : easing(o.h - (H_HOVER + SLOPE * std::fmax(so, 0.0)), EASE_SLOW[1]);
    q->rate[1] = SLOPE * (so > 0 ? -p.u : 0) + over;
    q->acc[1] = so > 0 ? SLOPE * p.a : 0;
    if (q->phase == OC_AL_PH_DESCEND) q->rate[1] = -std::fmin(M.sinkMost, std::sqrt(M.touch * M.touch + 2 * M.slow * std::fmax(o.h - H_AIM, 0.0))) * clampd(1.5 - 0.5 * off, 0, 1);
    q->rate[2] = easing(o.c, EASE_SLOW[2]);
    q->acc[2] = 0;
    q->cabin = M.cabin * smooth(tau / M.ease);
    q->cabinRate = -M.cabin * smoothRate(tau / M.ease) / M.ease;
    return true;
}

// The pad a person's way in is for: the autoland's, chosen or being flown; else the one whose path the craft is on best.
int cuePad(const AutolandState& k, const Over& o) {
    if (k.chosen) return k.chosen - 1;
    if (k.phase != OC_AL_PH_NONE) return k.pad;
    if (k.flown && k.pad >= 0) {   // taken from it on the way in: the way in is still that pad's
        const double so = arcTo(o, padAngle(k.pad));
        if (so > -200 && so < autolandFixOut() + REACH) return k.pad;
    }
    int best = -1;
    double least = 1e30;
    for (int i = 0; i < OC_DECK_PADS; ++i) {
        const double so = arcTo(o, padAngle(i));
        if (so < -200 || so > autolandFixOut() + REACH) continue;   // past it, or not there yet
        const double e = std::fabs(o.h - (H_HOVER + SLOPE * std::fmax(so, 0.0))) / OFF_UP + std::fabs(-o.sd - autolandSchedule(autolandToGo(so)).u) / OFF_SPEED;
        if (e < least) { least = e; best = i; }
    }
    return best;
}

// ---- the capture given up ------------------------------------------------------------------------------------

// No plan to be had, or none it may fly: the crew says why. Elsewhere than at the hold point it goes there and tries again, if
// the way there is clear; from there it gives the craft back to the approach's crew, which holds it. With no way clear at all
// the pilot has it back.
void giveUp(State& s, double t) {
    AutolandState& k = s.autoland;
    k.search = 0;
    k.plan = Flown{};
    const bool held = norm(s.r - holdPoint(t)) < 100;
    if (!k.refused && !held && transferClear(s, t, k.last)) { k.phase = OC_AL_PH_TRANSFER; k.planNext = t + 10; return; }
    if (!k.refused) k.refused = OC_DECK_NO_PLAN;
    k.phase = OC_AL_PH_NONE;
    k.turning = 0;
    s.autoMode = held ? OC_AUTO_APPROACH : OC_AUTO_OFF;
    s.holdValid = 0;
}

}   // namespace

// ---- what others may ask (autoland_internal.h) -------------------------------------------------------------

Schedule autolandSchedule(double tau, int how) {
    const Table& T = table(how);
    if (!(tau > 0)) return {0, 0, 0, 0};
    const double x = std::fmin(tau / TABLE_DT, TABLE - 1e-9);
    const int i = (int)x;
    const double y = x - i;
    Schedule p;
    p.s = between(T.s[i], T.s[i + 1], T.u[i], T.u[i + 1], y);
    p.u = between(T.u[i], T.u[i + 1], T.a[i], T.a[i + 1], y);
    p.a = slowing(p.s, p.u, leanAt(manner(how), x * TABLE_DT));
    p.dv = T.dv[i] + (T.dv[i + 1] - T.dv[i]) * y;
    return p;
}

double autolandToGo(double s, int how) {
    const Table& T = table(how);
    if (!(s > 0)) return 0;
    if (s >= T.s[TABLE]) return TABLE * TABLE_DT;
    int lo = 0, hi = TABLE;
    while (hi - lo > 1) { const int mid = (lo + hi) / 2; (T.s[mid] <= s ? lo : hi) = mid; }
    double a = 0, b = 1;
    for (int i = 0; i < 40; ++i) {   // it only rises with the time to go
        const double mid = (a + b) / 2;
        (between(T.s[lo], T.s[lo + 1], T.u[lo], T.u[lo + 1], mid) <= s ? a : b) = mid;
    }
    return (lo + (a + b) / 2) * TABLE_DT;
}

double autolandFixOut() { return (OC_AL_FIX_M - H_HOVER) / SLOPE; }

bool autolandAtFix(State& s, int pad) {
    if (!ringOpen(s) || !ring.valid || pad < 0 || pad >= OC_DECK_PADS) return false;
    const double t = timeOf(s);
    const Frame f = frameAt(t);
    const int how = s.autoland.manner, chosen = s.autoland.chosen;
    double x[WAY_X];
    fixSpot(how, M_DRY + s.prop, x);
    const double th = padAngle(pad) + x[WX_S] / R, rho = R - x[WX_H], cn = std::cos(x[WX_NOSE]), sn = std::sin(x[WX_NOSE]);
    const V3 outward{std::sin(th), 0, std::cos(th)}, spin{std::cos(th), 0, -std::sin(th)};
    const V3 at = outward * rho, u = spin * (x[WX_SD] * rho / R) - outward * x[WX_HD];
    s.r = f.c + fromRing(f, at);
    s.v = f.vc + fromRing(f, u + V3{at.z, 0, -at.x} * W);
    const Over o = overOf(s.r, s.v, f);
    const V3 up = fromRing(f, o.out * -1.0), ahead = fromRing(f, o.spin * -1.0), nose = ahead * cn + up * sn, top = up * cn - ahead * sn;
    s.q = fromAxes(nose, cross(top * -1.0, nose), top * -1.0);
    s.w = irot(s.q, f.y * o.psid);
    s.nozzle = s.nozzleCmd = NOZZLE_MAX;
    s.thr = s.prop > 0 ? x[WX_UP] * (M_DRY + s.prop) / T_MAX : 0;
    s.gear = 1;
    s.onGround = 0;
    s.autoMode = OC_AUTO_AUTOLAND;
    s.deck.pad = pad;
    AutolandState& k = s.autoland;
    k = AutolandState{};
    k.manner = how;
    k.flown = 1;
    k.pad = pad;
    k.chosen = chosen;
    k.side = -1;
    k.prop0 = s.prop;
    k.phase = OC_AL_PH_FINAL;
    k.level = H_HOVER;
    k.last = toRing(f, (top * x[WX_UP]) + ringPush(s, t, s.r, s.v, s.q, s.thr * T_MAX));
    seekNow(s, f, navOf(s, f));   // the way down from there
    return true;
}

int autolandByHand(State& c, const Local&, double* throttle) {
    const Frame f = frameAt(timeOf(c));
    const Over o = navOf(c, f);
    Cue q;
    if (!cueAt(c, o, cuePad(c.autoland, o), &q)) return OC_AL_PH_NONE;
    // toward the velocity wanted there, no harder than the crew's own easing onto the path
    const double rate[3] = {o.sd, o.hd, o.cd}, gain[3] = {K_HV_H, K_HV, K_HV_H};
    double acc[3];
    for (int i = 0; i < 3; ++i) acc[i] = q.acc[i] + clampd(gain[i] * (q.rate[i] - rate[i]), -2 * EASE_PULL[i], 2 * EASE_PULL[i]);
    const V3 up = fromRing(f, o.out * -1.0), ahead = fromRing(f, o.spin * -1.0);
    const Asked share = lessAir(c, forceFor(o, f, acc[0], acc[1], acc[2], pull(c.r) - pull(f.c)), f.y * o.psid);
    const V3 want = share.drive;
    const double cs = std::cos(q.cabin), sn = std::sin(q.cabin);
    const Jet jet = allocate(c, want - f.y * clampd(dot(want, f.y), -A_SIDE, A_SIDE), ahead * cs + up * sn, up * cs - ahead * sn, 15 * D2R);
    push(c, share, jet.nozzle, throttle);
    c.gear = 1;
    aim = {1, 0, jet.attitude, 0, 0};
    return q.phase;
}

// ---- the hooks ------------------------------------------------------------------------------------------

// In the hover over the pad, WAVE_H up: held there by the deck crew's own law.
void standOver(State& s, const Local& L, const Frame& f, const Over& o, V3 tide, double* throttle) {
    AutolandState& k = s.autoland;
    const Want w = wantNow(k);
    double fb[3];
    hold(w, o, arcTo(o, padAngle(k.pad)), fb);
    const V3 ahead = fromRing(f, o.spin * -1.0), nose = noseFor(s, fromRing(f, o.out * -1.0), ahead);
    ride(s, L, f, o, tide, w, fb, throttle, nose, dot(nose, ahead) < 1 - 1e-9 ? OUT_TURN : 0);
    tick(k);
}
// The last metre, the legs all but on the deck: straight down, still over the floor, as slowly as they are to meet it, however much
// further that is. On the velocity alone, by the deck hover's gains: solved again from what it does, a drift was put right too gently.
void settle(State& s, const Local& L, const Frame& f, const Over& o, V3 tide, double* throttle) {
    AutolandState& k = s.autoland;
    const double fb[3] = {-K_HV_H * o.sd, clampd(K_HV * (-mannerOf(k).touch - o.hd), -1.0, 4), -K_HV_H * o.cd};
    if (!k.calm) {   // from the way's push to this with no step to speak of
        lastAsked(k, o, k.fb);
        for (int i = 0; i < 3; ++i) k.fb[i] = fb[i] + clampd(k.fb[i] - fb[i], -0.15, 0.15);
        k.calm = 1;
    }
    ride(s, L, f, o, tide, Want{}, fb, throttle, fromRing(f, o.spin * -1.0));
}

// All the way from the fix, or from wherever it was taken, to the deck.
void wayDown(State& s, const Local& L, const Frame& f, const Over& o, V3 tide, double* throttle) {
    AutolandState& k = s.autoland;
    const double t = timeOf(s), so = arcTo(o, padAngle(k.pad)), off = std::hypot(so, o.c), speed = norm(o.u);
    double x[WAY_X];
    s.gear = 1;
    if (k.phase == OC_AL_PH_HOVER) {   // waved off: a second settled, and down
        standOver(s, L, f, o, tide, throttle);
        k.calm = off < DESCENT_BOX && std::fabs(o.h - k.level) < 1 && speed < 0.3 ? k.calm + 1 : 0;
        if (k.calm < mannerOf(k).calm) return;
        k.phase = OC_AL_PH_DESCEND;
        k.off[0] = k.off[1] = k.off[2] = 0;
        seekNow(s, f, o);
        return;
    }
    if (k.wild) {
        steady(s, L, f, o, tide, throttle);
        if (!k.wild) seekNow(s, f, o);
        return;
    }
    spotOf(s, f, o, x);
    if (k.seek == 0 && t < k.way.end - LAST) {
        // Thrown off it: turned or tilted so far, in hand first; else another way from there at once, and so too if none has been found beside the one it
        // has for a while and it is no longer on that.
        double y[WAY_X], u[WAY_U];
        wayAt(k.way, t, k.air, y, u);
        const double away = std::hypot(x[WX_S] - y[WX_S], std::hypot(x[WX_H] - y[WX_H], x[WX_C] - y[WX_C])), faster = std::hypot(x[WX_SD] - y[WX_SD], std::hypot(x[WX_HD] - y[WX_HD], x[WX_CD] - y[WX_CD]));
        k.wild = norm(s.w - irot(s.q, f.y * o.psid)) > THROWN_TURN || std::hypot(x[WX_NOSE] - y[WX_NOSE], x[WX_BANK] - y[WX_BANK]) > THROWN_TILT;
        if (k.wild || away > THROWN || faster > THROWN_V || (k.held && t - k.solvedAt > HELD && (away > OFF_WAY || faster > OFF_WAY_V))) {
            k.level = -o.sd > 10 ? H_HOVER : std::fmax(o.h, H_HOVER);
            if (k.wild) beginSeek(k); else seekNow(s, f, o);
        }
        if (k.wild) { steady(s, L, f, o, tide, throttle); return; }
    }
    if (k.seek > 0) {
        if (!seekOn(k, t, t, x, airNow(s, f, o, t, OC_DT))) { steady(s, L, f, o, tide, throttle); k.wild = 0; return; }
    } else if (t >= k.solveNext && k.way.end - t > SOLVE_LAST) {
        // again from where the craft is; its nose and its pushes as the way has them, which they follow, if they do
        double y[WAY_X], u[WAY_U];
        wayAt(k.way, t, k.air, y, u);
        if (std::fabs(x[WX_NOSE] - y[WX_NOSE]) < 3 * D2R && std::fabs(x[WX_BANK] - y[WX_BANK]) < 3 * D2R) for (int i = WX_NOSE; i <= WX_BANK; ++i) x[i] = y[i];
        if (std::hypot(x[WX_UP] - y[WX_UP], x[WX_ON] - y[WX_ON]) < 1.5) { x[WX_UP] = y[WX_UP]; x[WX_ON] = y[WX_ON]; }
        // From here it is no dearer than the one flown would be from here: that is what a go begins with (wayImprove). It is taken up once
        // it is a way the craft can fly, after up to GOES goes at a time. If the second time running it is not, a fresh start is made beside it,
        // by a new guess; and till one of them is, the one before is flown on.
        const WayAir air = airNow(s, f, o, t, t - k.solvedAt);
        WayDown w = k.way;
        double moved = 0, most = 0;
        bool good = false;
        for (int i = 0; i < GOES && !good; ++i) { good = goOver(k, w, t, x, air, &moved); most += moved; }
        if (!good && k.held) {
            double at[WAY_MOST][WAY_X];
            wayGuess(w, t, x, air, goalOf(k, x), at);
            for (int i = 0; w.n > 0 && i < 2 * GOES && !good; ++i) good = goOver(k, w, t, x, air, &moved, i ? nullptr : at) && i >= GOES;
            most = std::fabs(w.end - k.way.end) * 10;   // another way altogether
        }
        if (good) taken(k, w, t, air, most);
        else { k.held = 1; k.solveNext = t + SOLVE_EVERY / 2; }
    }
    if (k.phase == OC_AL_PH_FINAL && so <= decideOut()) k.phase = OC_AL_PH_CONVERT;
    if (k.phase == OC_AL_PH_CONVERT && off < 12 && o.h < H_HOVER) k.phase = OC_AL_PH_DESCEND;
    if (k.phase == OC_AL_PH_WAVEOFF && t >= k.way.end) {
        k.phase = OC_AL_PH_HOVER;
        k.calm = 0;
        k.level = WAVE_H;
        k.tau = 0;
        takeUp(k, o);
        standOver(s, L, f, o, tide, throttle);
        return;
    }
    if (o.h >= H_CONTACT + LAST && t >= k.way.end) {   // its way at its end, and not down: thrown up in the last of it. Another
        k.level = o.h;
        seekNow(s, f, o);
        steady(s, L, f, o, tide, throttle);
        k.wild = 0;
    } else if (o.h < H_CONTACT + LAST) {
        if (std::hypot(o.sd, o.cd) > BALK || off > 3) {   // not over the pad, or not still: up again, and another way down
            k.wild = 1;
            k.level = H_HOVER;
            beginSeek(k);
            steady(s, L, f, o, tide, throttle);
        } else { k.phase = OC_AL_PH_DESCEND; settle(s, L, f, o, tide, throttle); }
    } else flyWay(s, L, f, o, tide, t, throttle);
}

void autolandReset(State& s) {
    s.autoland = AutolandState{};
    s.autoland.pad = -1;
}

// Whether a spoke will be where the craft is before the small thrusters can have it out of the spokes' plane: for a craft inside
// the wheel, adrift in that plane while the wheel turns, the nearest spoke coming comes in 23 s at most.
bool swept(const Over& o) {
    const double reach = 25, half = OC_RING_SPOKE_M / 2 + reach;   // m: a spoke's half, the craft's length about its middle, and room
    if (std::fabs(o.c) >= half || o.rho < OC_HUB_RADIUS_M || o.rho > OC_YOKE_R1_M || std::fabs(o.us) < 1) return false;
    const double step = 2 * PI / OC_RING_SPOKES, on = o.us > 0 ? std::ceil(o.th / step) * step - o.th : o.th - std::floor(o.th / step) * step;
    const double t = std::fmax((on - half / o.rho) * o.rho / std::fabs(o.us) - 1, 0.0);   // s, less one to be under way
    return std::fabs(o.c) + SLIP * t * t / 2 < half;
}

// The craft had by the autoland, which begins as `n` has it.
void had(State& s, const AutolandState& n) {
    s.autoland = n;
    s.autoland.flown = 1;
    s.autoland.prop0 = s.prop;
    s.deck.pad = n.pad;
    s.deck.refused = OC_DECK_NO_NONE;
    s.deck.phase = OC_DECK_PH_NONE;
    s.deck.still = 0;
    s.deck.v1 = 0;
    s.deck.prop0 = s.prop;
}

// The way out, asked for by oc_autoland_depart.
void leaveDeck(State& s, int was) {
    AutolandState& k = s.autoland;
    const double t = timeOf(s);
    const Frame f = frameAt(t);
    const Over o = navOf(s, f);
    const bool over = ring.valid && std::fabs(wrap(o.th - A0)) < BETA && std::fabs(o.c) < W2 - 30 && o.h < 100 && o.h > 0;
    AutolandState n{};
    n.chosen = k.chosen;
    n.manner = k.manner;
    n.out = 1;
    n.from = o.th;
    n.pad = nearestPad(o);
    n.side = -1;
    n.phase = OC_AL_PH_LIFT;
    n.level = H_HOVER;
    int no = OC_AL_NO_NONE;
    if (!ringOpen(s)) no = OC_AL_NO_ROOFED;
    else if (s.dock.held == 1) no = OC_DECK_NO_DOCKED;
    else if (s.crashed) no = OC_DECK_NO_CRASHED;
    else if (!over || !(s.deck.onDeck || (norm(o.u) < V_HOVER_MAX && level(s, f, o)))) no = OC_DECK_NO_NOT_DOWN;
    else if (s.prop - propFor(s, leftOf(n, t, o.h).dv) < OC_AL_HOME_KG) no = OC_AL_NO_RESERVE;
    k.refused = no;
    if (no) { s.autoMode = was; return; }
    had(s, n);
    s.brake = 0;
    if (s.deck.onDeck) { k.fb[1] = -OUT_SOFT; return; }
    k.calm = 1;
    k.last = forceNow(s, f) + toRing(f, ringPush(s, t, s.r, s.v, s.q, s.prop > 0 ? s.thr * T_MAX : 0));
    takeUp(k, o);
}

// Joined where the craft is, moving with the Ring, on the way in or over the deck: in hand, a way down is sought from there at once; if
// not, once it is.
void join(State& s, const Frame& f, const Over& o) {
    AutolandState& k = s.autoland;
    const double t = timeOf(s);
    k.last = forceNow(s, f) + toRing(f, ringPush(s, t, s.r, s.v, s.q, s.prop > 0 ? s.thr * T_MAX : 0, ringWind(s, t, s.r)));
    k.level = k.phase == OC_AL_PH_FINAL ? H_HOVER : o.h;
    k.tau = k.phase == OC_AL_PH_FINAL ? toGoOf(k, arcTo(o, padAngle(k.pad))) : 0;
    takeUp(k, o);
    k.wild = wild(s, f, o);
    if (k.wild) beginSeek(k); else seekNow(s, f, o);
}

// A way down looked at whole: with room to every part of the Ring but the floor, or no nearer than it is where it begins.
bool wayClear(const State& s) {
    const AutolandState& k = s.autoland;
    double room = JOIN_ROOM;
    for (double t = k.way.t0; t < k.way.end; t += 0.25) {
        double x[WAY_X], u[WAY_U];
        wayAt(k.way, t, k.air, x, u);
        const double th = padAngle(k.pad) + x[WX_S] / R, rho = R - x[WX_H];
        const V3 p{std::sin(th) * rho, x[WX_C], std::cos(th) * rho};
        if (t == k.way.t0) while (room > 0 && dockTouches(s, p, room)) room -= 1;
        if (room > 1 && dockTouches(s, p, room - 1)) return false;
    }
    return true;
}

// What becomes of a craft that joins here, before it is taken: on a copy of everything, brought to hand by this law and the core's own
// steps, if it is out of it; and then a way down from there, solved and looked at whole. 0 if there is one, clear of the Ring, that
// leaves the reserve; else why not.
int landsFrom(const State& s, const AutolandState& n) {
    State c = s;
    c.guard.on = 0;   // neither has a hand in a crew's step
    c.fd.on = 0;
    c.autoMode = OC_AUTO_AUTOLAND;
    had(c, n);
    Frame f = frameAt(timeOf(c));
    Over o = navOf(c, f);
    join(c, f, o);
    const int no = n.phase == OC_AL_PH_FINAL ? OC_DECK_NO_PLAN : OC_DECK_NO_STOP;
    const double low = std::fmin(LOW, o.h) - 5;
    double room = JOIN_ROOM;
    while (room > 0 && dockTouches(c, o.p, room)) room -= 1;
    AutolandState& k = c.autoland;
    for (int i = 0, sought = 0; k.wild || k.seek > 0; ++i) {   // in hand, and a way found from there, as it will be when it is flown
        stepOnce(c);
        if (c.crashed || c.deck.onDeck || c.autoMode != OC_AUTO_AUTOLAND || i * OC_DT > IN_HAND) return no;
        if (!k.wild && ++sought > SOUGHT * SEEK) return no;
        f = frameAt(timeOf(c));
        o = navOf(c, f);
        if ((room > 1 && dockTouches(c, o.p, room - 1)) || o.h < low) return no;
    }
    // that way, gone over until it is as good as it gets, for what it costs
    double x[WAY_X], cost = 0, moved = 0;
    const double t = timeOf(c);
    spotOf(c, f, o, x);
    for (int i = 0; i < SEEK && std::fabs(k.way.cost - cost) > 0.004 * cost; ++i) {
        WayDown w = k.way;
        cost = w.cost;
        if (!goOver(k, w, t, x, k.air, &moved)) break;
        k.way = w;
    }
    if (!wayClear(c)) return no;
    return c.prop - propFor(c, 1.02 * wayGives(k.way, k.air) + TOUCH_GIVES) - SPARE < OC_AL_RESERVE_KG ? (int)OC_AL_NO_RESERVE : (int)OC_DECK_NO_NONE;
}

void autolandEngage(State& s, int was) {
    AutolandState& k = s.autoland;
    if (k.leaving) { leaveDeck(s, was); return; }
    int no = ringOpen(s) ? landingBarred(s) : OC_AL_NO_ROOFED;
    const double t = timeOf(s);
    const Frame f = frameAt(t);
    const Over o = navOf(s, f);
    const bool riding = ridingWith(o), over = std::fabs(wrap(o.th - A0)) < BETA && std::fabs(o.c) < W2 - 30 && o.h > 0;
    // With the guard on, a craft out of order is brought to order first and the crew begins from there, by this same call
    // (ring_guard.cpp, crewBegins). So then, and not now, is there something to look at.
    const bool later = ringGuardHolds(s);
    AutolandState n{};   // as it would begin
    n.chosen = k.chosen;
    n.manner = k.manner;
    n.pad = k.chosen ? k.chosen - 1 : nearestPad(o);
    n.side = o.c <= 0 ? -1 : 1;
    n.phase = OC_AL_PH_TRANSFER;
    if (!no && riding) {
        // Turning with the Ring: on the way in to a pad, near enough its path and its speed, or over the deck and slow enough, it is
        // taken from there. Anywhere else no approach starts, and the pilot keeps the craft.
        n.phase = OC_AL_PH_NONE;
        const int pad = cuePad(n, o);
        const double so = pad < 0 ? -1 : arcTo(o, padAngle(pad)), slowest = autolandSchedule(autolandToGo(so)).u - JOIN_FAST;
        const double fastest = autolandSchedule(autolandToGo(so, OC_AL_CARRIER), OC_AL_CARRIER).u + JOIN_FAST / 2;
        const double up = pad < 0 ? 0 : o.h - (H_HOVER + SLOPE * std::fmax(so, 0.0));
        if (over && norm(o.u) < V_HOVER_MAX) n.phase = OC_AL_PH_CONVERT;
        else if (so > 40 && so < autolandFixOut() + REACH && std::fabs(o.c) < JOIN_SIDE && up > -JOIN_LOW && up < JOIN_HIGH && -o.sd > slowest && -o.sd < fastest && o.h > 25) {
            n.pad = pad;
            n.phase = OC_AL_PH_FINAL;
        } else if (over && (norm(o.u) < 25 || later)) n.phase = OC_AL_PH_CONVERT;
        else no = over ? OC_DECK_NO_STOP : OC_DECK_NO_RIDING;
    }
    n.level = H_HOVER;
    if (!no && riding) no = later ? (s.prop < OC_AL_RESERVE_KG ? (int)OC_AL_NO_RESERVE : 0) : landsFrom(s, n);
    if (!no && !riding && !later && (planFromHere(o) ? swept(o) : !transferClear(s, t, n.last))) no = OC_DECK_NO_PLAN;
    if (!no && !riding && s.prop - propFor(s, leftOf(n, t, o.h).dv) < OC_AL_RESERVE_KG) no = OC_AL_NO_RESERVE;
    k.refused = no;
    if (no) { s.autoMode = was; return; }   // refused: whoever was flying still is
    had(s, n);
    if (riding) join(s, f, o);
    else if (planFromHere(o)) beginCapture(s, t);   // planned from here; or by way of the hold point
}

void autolandCrew(State& s, const Local& L, double* throttle) {
    AutolandState& k = s.autoland;
    *throttle = 0;
    s.brake = 0;
    s.steer = 0;
    const Frame f = frameAt(timeOf(s));
    const Over o = navOf(s, f);
    const V3 tide = pull(s.r) - pull(f.c);
    if (k.out && ringOpen(s)) { wayOut(s, L, f, o, tide, throttle); return; }
    if (s.deck.onDeck) {   // down: the drive to idle, the brakes on; the gear takes the weight as the thrust runs down
        s.brake = 1;
        s.gear = 1;
        k.turning = 0;
        idle(s, throttle);
        return;
    }
    if (!ringOpen(s)) {   // the roof put back on while the craft was still far off (oc_world): there is no way in any more
        k.refused = OC_AL_NO_ROOFED;
        k.phase = OC_AL_PH_NONE;
        k.turning = 0;
        s.autoMode = OC_AUTO_APPROACH;
        s.holdValid = 0;
        return;
    }
    if (k.phase == OC_AL_PH_TRANSFER) { s.gear = 0; transfer(s, L, f, timeOf(s)); return; }
    if (k.phase == OC_AL_PH_DEPART || k.phase == OC_AL_PH_CAPTURE) {
        const double t = timeOf(s);
        s.gear = 0;
        if (k.search > 0) {   // choosing the plan, a plan a step, the craft as it is meanwhile
            const int got = chooseLength(s, t);
            if (got < 0) { giveUp(s, t); return; }
            if (got > 0 && s.prop - propFor(s, leftOf(k, t, o.h).dv) < OC_AL_RESERVE_KG) { k.refused = OC_AL_NO_RESERVE; giveUp(s, t); return; }
            if (got == 0) { turnTo(s, L, k.turning ? k.att : s.q, {0, 0, 0}); return; }
        }
        if (k.coasted) solveAhead(k, t, M_DRY + s.prop - propFor(s, leftOfPlan(k, t, {0, 0}).dv));
        if (alongPlan(s, L, f, o, t, throttle)) return;
        // At its end the craft is at the fix, and the way down from there is solved. Nowhere near it, there is another way from where the
        // craft is, or none (seekOn).
        k.phase = OC_AL_PH_FINAL;
        double x[WAY_X], y[WAY_X], u[WAY_U];
        spotOf(s, f, o, x);
        if (k.way.n > 0 && k.seek == 0) wayAt(k.way, k.way.t0, k.air, y, u);
        if (k.way.n == 0 || k.seek > 0 || std::hypot(x[WX_S] - y[WX_S], x[WX_H] - y[WX_H]) + std::fabs(x[WX_C]) > 60) beginSeek(k);
        k.solveNext = t;
    }
    wayDown(s, L, f, o, tide, throttle);
}

void autolandAfterStep(State& s) {
    AutolandState& k = s.autoland;
    if (s.autoMode != OC_AUTO_AUTOLAND && k.phase != OC_AL_PH_NONE) {
        const bool landed = s.deck.phase == OC_DECK_PH_LANDED && (k.phase == OC_AL_PH_DESCEND || k.phase == OC_AL_PH_LANDED);
        k.phase = landed ? OC_AL_PH_LANDED : OC_AL_PH_NONE;   // down, and the pilot has it; or taken from it
        k.turning = 0;
    }
}

// Who holds the craft up and who slows it, and who turns it, as the last step was flown.
void whoCarries(const State& s, const Frame& f, const Over& o, double t) {
    const double mass = M_DRY + s.prop, thrust = s.prop > 0 ? s.thr * T_MAX * (1 + s.deck.dThrust) : 0;
    const V3 going = o.spin * o.us + V3{0, o.u.y, 0}, up = fromRing(f, o.out * -1.0), back = fromRing(f, norm(going) > 0.5 ? unit(going) * -1.0 : o.spin);
    const V3 by[3] = {ringPush(s, t, s.r, s.v, s.q, thrust, ringWind(s, t, s.r)), rot(s.q, thrustAxis(s.nozzle)) * (thrust / mass), rot(s.q, s.rcs)};
    for (int i = 0; i < 3; ++i) {
        out[OC_AL_UP_AIR + i] = dot(by[i], up);
        out[OC_AL_BACK_AIR + i] = dot(by[i], back);
    }
    // each axis's moment as the surfaces and the rest can give it, side by side (rateLoop)
    const Local L = localOf(s);
    const V3 grip = surfaceGrip(L.alpha, L.beta, L.mach);
    const double kq = L.qbar * S_REF, jet = s.thr * std::sin(s.nozzle), swivel = TVC_ANG * s.thr;
    const double air[3] = {kq * SPAN * CL_CTRL * grip.x, kq * CHORD * CM_CTRL * grip.y, kq * SPAN * CN_CTRL * grip.z};
    const double rest[3] = {IXX * (RCS_ANG[0] + ROLL_POST_ANG * jet), IYY * (RCS_ANG[1] + swivel + LIFT_JET_ANG * jet), IZZ * (RCS_ANG[2] + swivel)};
    const double asked[3] = {std::fabs(s.torque.x) + 1, std::fabs(s.torque.y) + 1, std::fabs(s.torque.z) + 1};
    double share = 0;
    for (int i = 0; i < 3; ++i) share += asked[i] * air[i] / (air[i] + rest[i]);
    out[OC_AL_TURN_AIR] = share / (asked[0] + asked[1] + asked[2]);
}

void autolandWriteOut(const State& s) {
    std::memset(out, 0, sizeof out);
    const AutolandState& k = s.autoland;
    out[OC_AL_PHASE] = k.phase;
    out[OC_AL_PAD] = k.phase != OC_AL_PH_NONE ? k.pad : k.chosen - 1;
    out[OC_AL_REFUSED] = k.refused;
    out[OC_AL_WAVED] = k.waved;
    out[OC_AL_PROP_USED] = k.flown ? k.prop0 - s.prop : 0;
    if (!ring.valid || !ringOpen(s)) return;
    const double t = timeOf(s);
    const Over o = overOf(s.r, s.v, frameAt(t));
    // the path's numbers are for the pad it is flying to; with a person flying, for the pad their way in is to; else none
    const bool flying = k.phase != OC_AL_PH_NONE && k.phase != OC_AL_PH_LANDED;
    if (flying && k.out) {   // the way out: the path's numbers as far as the path goes, and the pad it leaves
        const double gone = -arcTo(o, k.from), c = std::cos(GLIDE), sn = std::sin(GLIDE);
        const Left l = leftOf(k, t, o.h);
        out[OC_AL_TO_GO] = -gone;
        out[OC_AL_HEIGHT] = o.h;
        out[OC_AL_SINK] = -o.hd;
        out[OC_AL_SPEED] = -o.us * c + o.hd * sn;
        out[OC_AL_PULL] = o.rho > 1 ? (o.us + W * o.rho) * (o.us + W * o.rho) / (o.rho * G0) : 0;
        out[OC_AL_TIME] = l.time;
        out[OC_AL_PROP_NEED] = propFor(s, l.dv);
        if (k.phase != OC_AL_PH_AWAY) {
            const Schedule p = scheduleOf(k, toGoOf(k, gone));
            out[OC_AL_GS_M] = k.phase == OC_AL_PH_LIFT ? 0 : o.h - (H_HOVER + SLOPE * std::fmax(gone, 0.0));
            out[OC_AL_LOC_M] = o.c;
            out[OC_AL_SPEED_REF] = p.u * (o.rho / R * c + SLOPE * sn);
        }
        return;
    }
    const int pad = flying ? k.pad : cuePad(k, o);
    Cue q;
    const bool cue = cueAt(s, o, pad, &q);
    if (pad >= 0 && (flying || cue || k.phase == OC_AL_PH_LANDED)) {
        const double so = arcTo(o, padAngle(pad)), c = std::cos(GLIDE), sn = std::sin(GLIDE), scale = o.rho / R;
        const int how = flying ? k.manner : (int)OC_AL_AIRLINER;
        const Schedule p = autolandSchedule(autolandToGo(so, how), how);
        const Off e = offPath(k, o, so);
        out[OC_AL_PAD] = pad;
        out[OC_AL_TO_GO] = so;
        out[OC_AL_GS_M] = (flying ? k.phase : cue ? q.phase : (int)OC_AL_PH_LANDED) >= OC_AL_PH_DESCEND && k.phase != OC_AL_PH_WAVEOFF ? 0 : e.up;   // the path ends at the hover
        out[OC_AL_LOC_M] = e.side;
        out[OC_AL_SPEED] = -o.us * c - o.hd * sn;
        out[OC_AL_SPEED_REF] = p.u * (scale * c + SLOPE * sn);
        out[OC_AL_HEIGHT] = o.h;
        out[OC_AL_SINK] = -o.hd;
        if (cue) {
            out[OC_AL_FD_VALID] = 1;
            out[OC_AL_FD_ALONG] = q.rate[0] * scale;
            out[OC_AL_FD_ACROSS] = q.rate[2];
            out[OC_AL_FD_VERTICAL] = q.rate[1];
        }
    }
    if (pad >= 0 && (flying || cue)) whoCarries(s, frameAt(t), o, t);
    if (flying) {
        const bool solved = k.way.n > 0 && k.seek == 0;
        out[OC_AL_SOLVE_N] = k.solves;
        out[OC_AL_SOLVE_STATE] = !solved ? OC_AL_SV_NONE : k.held ? OC_AL_SV_HELD : OC_AL_SV_SOLVED;
        if (solved) {
            out[OC_AL_SOLVE_AGE] = t - k.solvedAt;
            out[OC_AL_SOLVE_MOVED] = k.moved;
            const double last = settling(k, o.h);
            if (last > 0 && !s.deck.onDeck) {
                out[OC_AL_TOUCH_T] = last;
                out[OC_AL_TOUCH_S] = arcTo(o, padAngle(k.pad));
                out[OC_AL_TOUCH_C] = o.c;
                out[OC_AL_TOUCH_SINK] = mannerOf(k).touch;
                out[OC_AL_TOUCH_SPREAD] = OC_AL_TOUCH_BOUND_M;
            } else if (k.phase != OC_AL_PH_WAVEOFF && k.phase != OC_AL_PH_HOVER && k.way.end > t) {
                double x[WAY_X], u[WAY_U];
                wayAt(k.way, k.way.end, k.air, x, u);
                out[OC_AL_TOUCH_T] = k.way.end - t;
                out[OC_AL_TOUCH_S] = x[WX_S];
                out[OC_AL_TOUCH_C] = x[WX_C];
                out[OC_AL_TOUCH_SINK] = -x[WX_HD];
                out[OC_AL_TOUCH_SPREAD] = OC_AL_TOUCH_BOUND_M;
            }
        }
    }
    if (k.flown) out[OC_AL_PULL] = o.rho > 1 ? (o.us + W * o.rho) * (o.us + W * o.rho) / (o.rho * G0) : 0;
    if (flying && k.phase != OC_AL_PH_TRANSFER && !s.deck.onDeck) {
        const Left l = leftOf(k, t, o.h);
        out[OC_AL_TIME] = l.time;
        out[OC_AL_PROP_NEED] = propFor(s, l.dv);
    }
}

void autolandHash(const State& s, unsigned& h) {
    const AutolandState& k = s.autoland;
    if (!k.flown && !k.chosen && !k.manner) return;
    const double v[] = {(double)k.phase, (double)k.refused, (double)k.flown, (double)k.pad, (double)k.chosen, (double)k.waved, (double)k.calm, (double)k.wild, (double)k.out, (double)k.leaving, k.from, (double)k.manner, k.prop0, k.tau, k.level,
                        k.off[0], k.off[1], k.off[2], k.offV[0], k.offV[1], k.offV[2], k.offA[0], k.offA[1], k.offA[2], k.fb[0], k.fb[1], k.fb[2],
                        k.last.x, k.last.y, k.last.z, k.att.w, k.att.x, k.att.y, k.att.z, k.turn.x, k.turn.y, k.turn.z, (double)k.turning,
                        (double)k.plan.n, k.plan.t0, k.plan.tf, k.plan.cost, k.planEnd, k.planNext, k.quiet, (double)k.side, (double)k.coasted,
                        (double)k.planSolves, (double)k.planFails, (double)k.planStatus, (double)k.search, (double)k.tries, k.gsA, k.gsB, k.gsC, k.gsD, k.gsJc, k.gsJd,
                        k.gsBest, k.gsAt, k.st0, k.sm0, k.sr0.x, k.sr0.y, k.sr0.z, k.sv0.x, k.sv0.y, k.sv0.z};
    hashDoubles(h, v, sizeof v / sizeof v[0]);
    const double way[] = {(double)k.way.n, k.way.t0, k.way.end, k.way.cost, k.way.stiff, k.air.mass, k.air.wind[0], k.air.wind[1],
                          (double)k.seek, (double)k.solves, (double)k.held, k.solveNext, k.solvedAt, k.moved, k.wayDv};
    hashDoubles(h, way, sizeof way / sizeof way[0]);
    hashDoubles(h, k.way.from, WAY_X);
    hashDoubles(h, &k.way.u[0][0], WAY_MOST * WAY_U);
    hashDoubles(h, k.plan.t, PLAN_MAX + 1);
    hashDoubles(h, &k.plan.r[0][0], 3 * (PLAN_MAX + 1));
    hashDoubles(h, &k.plan.v[0][0], 3 * (PLAN_MAX + 1));
    hashDoubles(h, k.plan.z, PLAN_MAX + 1);
    hashDoubles(h, &k.plan.u[0][0], 3 * PLAN_MAX);
    hashDoubles(h, k.plan.sigma, PLAN_MAX);
}

}   // namespace oc

extern "C" {
const double* oc_autoland_out(void) { return oc::out; }
int oc_autoland_out_len(void) { return OC_AL_COUNT; }

const double* oc_autoland_way(void) {
    static double rows[OC_AL_WAY_NODES * OC_AL_WAY_FIELDS];   // written whole each time it is asked for
    oc::wayRows(oc::g, rows);
    return rows;
}
int oc_autoland_way_len(void) { return OC_AL_WAY_NODES * OC_AL_WAY_FIELDS; }

int oc_autoland_waveoff(void) {
    oc::State& s = oc::g;
    oc::AutolandState& k = s.autoland;
    if (s.autoMode != OC_AUTO_AUTOLAND || (k.phase != OC_AL_PH_FINAL && k.phase != OC_AL_PH_CONVERT)) return 0;
    oc::waveOff(s, OC_AL_WO_PAD);
    oc::writeOut();
    return 1;
}

int oc_autoland_manner(int how) {
    oc::AutolandState& k = oc::g.autoland;
    const bool flying = oc::g.autoMode == OC_AUTO_AUTOLAND && k.phase != OC_AL_PH_TRANSFER;
    if (!flying && (how == OC_AL_AIRLINER || how == OC_AL_CARRIER)) k.manner = how;
    oc::writeOut();
    return k.manner;
}

int oc_autoland_depart(void) {
    oc::AutolandState& k = oc::g.autoland;
    k.leaving = 1;
    if (oc::g.autoMode == OC_AUTO_AUTOLAND) oc::autolandEngage(oc::g, OC_AUTO_AUTOLAND);   // it has the craft: from its hover, say
    else oc_auto(OC_AUTO_AUTOLAND);
    k.leaving = 0;
    oc::writeOut();
    return oc::g.autoMode == OC_AUTO_AUTOLAND && k.out && k.phase == OC_AL_PH_LIFT ? 1 : 0;
}

int oc_autoland_pad(int pad) {
    oc::State& s = oc::g;
    oc::AutolandState& k = s.autoland;
    const bool flying = s.autoMode == OC_AUTO_AUTOLAND;
    if (pad >= -1 && pad < OC_DECK_PADS) {
        if (!flying || k.phase == OC_AL_PH_TRANSFER) k.chosen = pad + 1;
        if (flying && pad >= 0 && k.phase == OC_AL_PH_TRANSFER) k.pad = s.deck.pad = pad;
        if (flying && pad >= 0 && pad != k.pad && k.phase == OC_AL_PH_CAPTURE && k.search == 0) {
            // In the coast: a plan to the other pad's fix, which comes round to the same place among the stars that much of the
            // Ring's turn later or sooner. Taken if there is one, with OC_AL_PAD_LATE_S left before the push; if not, as it was.
            double at, ends;
            oc::V3 way;
            const double t = oc::timeOf(s);
            const oc::AutolandState was = k;
            k.pad = pad;
            k.planEnd += (was.pad - pad) * OC_DECK_PAD_SPACING_M / (OC_RING_FLOOR_M * OC_RING_SPIN);
            if (oc::captureAgain(s, t) && oc::nextPush(k.plan, t, &at, &way, &ends) && at - t > OC_AL_PAD_LATE_S) { k.chosen = pad + 1; s.deck.pad = pad; }
            else k = was;
        }
    }
    oc::writeOut();
    return flying ? k.pad : k.chosen - 1;
}

}
