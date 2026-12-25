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
    double sinkMost, slow, touch, aSink, late;   // the descent: m/s at most from the hover, eased at `slow` m/s2 to the sink the legs meet the deck at,
                                     // which the navigation's error comes on top of, up to 0.16 m/s in the Monte Carlo; begun no harder than aSink; and s
                                     // longer, all told, than if the craft had it all at once
};
const Manner AIRLINER{13 * D2R, 15 * D2R, 8, 9.0, 3.0, 1.0, 0.6, 18, 4 * D2R, 6.5 * D2R, 1.0, 0.4, 85, 165, 16, 36, 24, 5 * D2R, 3 * D2R, {0.6, 1.0, 0.4}, 50, 2.0, A_DESCENT, 0.25, 0.5, 1.4};
const Manner CARRIER{22 * D2R, 24 * D2R, 5, 13.0, 3.0, 2.5, 1.5, 12, 8 * D2R, 13 * D2R, 3.0, 1.2, 55, 130, 12, 28, 20, 10 * D2R, 8 * D2R, {1.2, 2.0, 0.8}, 10, 3.5, 0.9, 0.3, 1.5, 2.2};
const Manner& manner(int which) { return which == OC_AL_CARRIER ? CARRIER : AIRLINER; }
const Manner& mannerOf(const AutolandState& k) { return manner(k.out ? OC_AL_AIRLINER : k.manner); }   // the way out is always a passenger's
const double K_TURN = 2;             // 1/s: the cabin's turns, near where they stop
const double WAVE_H = 60;            // m: the hover a wave-off comes to, 10 m over the air's top
// the windows (RING_AIR_SPEC.md, 4.4): past these it waves off; the decision point's are tighter
const double OFF_UP = 15, OFF_SIDE = 20, OFF_SPEED = 10;
const double DP_UP = 5, DP_SIDE = 10, DP_SPEED = 5;
// how far off the path at most the autoland is taken part way down it (asked for there by a pilot), and how long before the
// decision point it must be, to be on the path by then
const double JOIN_SIDE = 80, JOIN_LOW = 60, JOIN_HIGH = 120, JOIN_FAST = 25, JOIN_TIME = 20, REACH = 1000;   // and how far out past the fix
// comfort: what a passenger is asked to take. A lift's jerk is about 1 to 2 m/s3, a train's braking under 1.
// taking up a new path, along, up and across: m/s3 and m/s2 at most, and the slowing onto it; across, no more than the
// small thrusters give, so that the wings stay level
const double EASE_JERK[3] = {0.8, 0.8, 0.3}, EASE_PULL[3] = {1.0, 1.0, 0.3}, EASE_SLOW[3] = {0.6, 0.6, 0.2};
const double EASE_FAST = 12, EASE_K = 1.0 / 3;   // m/s, 1/s: the speed across to it, at most, and for each metre near it
const double EASE_TAIL = 5;          // s: what all this takes longer than its speeds and pulls alone would
const double LOW = 15;               // m: no manoeuvre goes under this but the descent, whatever it takes
const double A_SIDE = 0.35;          // m/s2 sideways that the small thrusters give, before the craft banks for more
const double THRUST_MOST = 0.9;      // of the drive
const double SEAT = 2 * D2R;         // how far forward of straight up through the seats the push is held: the swivel's room
// Out of hand: taken turning faster than this, or pointing so far from how it should, or going this much along (over the deck), up
// or across, or pushed so much, that no passenger's law would have it back in time; and thrown so far, or so fast, off the reference
const double WILD_TURN = 5 * D2R, WILD_TILT = 15 * D2R, WILD_V[3] = {6, 6, 3}, WILD_A[3] = {2.5, 2.5, 1.2};
const double THROWN[3] = {40, 10, 10}, THROWN_V[3] = {6, 4, 2.5};   // m, m/s. Joined 20 m/s fast from the furthest out a craft lags it by 24 m along and 3 m/s;
                                     // up and across by 5 m and 1 m/s at the most
const double STOP[3] = {2.5, 4, 2.5};   // m/s2: what it is then stopped with, along, up or down, across
const double STILL_TURN = 2.5 * D2R, STILL_TILT = 4 * D2R, STILL_V[3] = {1.5, 1.2, 0.6}, STILL_A[3] = {1.2, 1.2, 0.6};   // and stopped, for the passenger's law to go on from
const double OVER = 20 * D2R, RIGHT = 0.25;   // rad: so far over, the drive is kept up for the jets it feeds; and rad/s2 they have with it, near enough
const double JOIN_ROOM = 25, JOIN_AHEAD = 300;   // m clear of the Ring's walls and bridges, on the way in flown ahead, or as near as it is to them already; and s of it
// the capture's plan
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

// The reference taken up from the craft as it is: its place, its velocity and the acceleration last asked of it, all
// against the path.
void takeUp(AutolandState& k, const Over& o) {
    const Want w = pathNow(k);
    const double fr = dot(k.last, o.out), ft = dot(k.last, o.spin);
    const double at[3] = {arcTo(o, origin(k)), o.h, o.c}, rate[3] = {o.sd, o.hd, o.cd};
    const double acc[3] = {(ft + 2 * o.hd * o.psid) * R / std::fmax(o.rho, 1.0), -fr - o.rho * o.psid * o.psid, k.last.y};   // forceFor turned round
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

double decideOut() { return (OC_AL_DECIDE_M - H_HOVER) / SLOPE; }

void beginFinal(AutolandState& k, const Over& o) {
    k.phase = OC_AL_PH_FINAL;
    k.level = H_HOVER;
    k.tau = toGoOf(k, arcTo(o, padAngle(k.pad)));
    k.calm = 0;
    takeUp(k, o);
}

// Off the path: the same approach 40 m higher. It keeps the schedule, so it stops over the pad as before, but in a hover
// over the air's top; there it takes the pad from the hover. (Stopped where it is, up to 3 km short, the craft would have
// to hover the rest at the hover's 6 m/s, which is tonnes of propellant.)
void waveOff(AutolandState& k, const Over& o, int why) {
    k.phase = OC_AL_PH_WAVEOFF;
    k.waved = why;
    k.level = WAVE_H;
    k.calm = 0;
    takeUp(k, o);
}

// How far the craft is off the glide path itself, whatever the reference is doing: up, across, and how much faster
// along the floor than the schedule has it at that place.
struct Off { double up, side, fast; };
Off offPath(const AutolandState& k, const Over& o, double s) {
    return {o.h - (H_HOVER + SLOPE * std::fmax(s, 0.0)), o.c, -o.sd - scheduleOf(k, toGoOf(k, s)).u};
}
int outside(const Off& e, double up, double side, double fast) {
    return std::fabs(e.up) > up ? OC_AL_WO_PATH : std::fabs(e.side) > side ? OC_AL_WO_LINE : std::fabs(e.fast) > fast ? OC_AL_WO_SPEED : OC_AL_WO_NONE;
}

// ---- out of hand --------------------------------------------------------------------------------------------

// Taken from a pilot in the middle of something, the craft may be turning, sliding or falling; and something may throw it off
// its path. The law above cannot fly that: it lets a craft's turn and its pull go no faster than a passenger would have it,
// and while it did a craft banking at 10 deg/s over the pad went over; one pushed up for 0.8 s went on up for 240 m; one thrown
// swung further each time it came back. So first the craft is stopped, and then it is flown: brought level and to the path's own
// speed by where it is and how it goes and nothing else, as the deck crew's hover is flown (deck.cpp), whose hands these are; the
// nose wherever it is round. Once it is steady the reference, which has gone along with it, is taken up from there.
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
bool wild(const State& s, const Frame& f, const Over& o) {   // the reference just taken up
    const AutolandState& k = s.autoland;
    for (int i = 0; i < 3; ++i)
        if ((std::fabs(k.offV[i]) > WILD_V[i] && (i > 0 || k.tau <= 0)) || std::fabs(k.offA[i]) > WILD_A[i]) return true;
    return !level(s, f, o, pathNow(k).cabin);
}
int thrown(const AutolandState& k, const Over& o, double s) {   // OC_AL_WO_*: which way
    const Want w = wantNow(k);
    const double at[3] = {s, o.h, o.c}, rate[3] = {o.sd, o.hd, o.cd};
    for (int i = 0; i < 3; ++i)
        if (std::fabs(at[i] - w.at[i]) > THROWN[i] || std::fabs(rate[i] - w.rate[i]) > THROWN_V[i]) return i == 0 ? OC_AL_WO_SPEED : i == 1 ? OC_AL_WO_PATH : OC_AL_WO_LINE;
    return OC_AL_WO_NONE;
}
void steady(State& s, const Local& L, const Frame& f, const Over& o, V3 tide, double* throttle) {
    AutolandState& k = s.autoland;
    k.tau = k.phase == OC_AL_PH_HOVER ? 0 : toGoOf(k, arcTo(o, padAngle(k.pad)));   // the clock stands where the craft is
    takeUp(k, o);
    const Want p = pathNow(k);
    const double gain[3] = {K_HV_H, K_HV, K_HV_H};
    double acc[3];
    bool still = true;
    for (int i = 0; i < 3; ++i) {   // slowed to the speed it would be eased onto the path with, if it goes that way; stopped, if it goes any other
        const double onto = easing(k.off[i], EASE_SLOW[i]), much = clampd(k.offV[i], std::fmin(onto, 0.0), std::fmax(onto, 0.0)) - k.offV[i];
        const bool down = i == 0 && k.tau > 0;   // the path: what speed there is too much along it goes as gently as ever
        const double most = down ? EASE_PULL[0] : STOP[i];
        acc[i] = p.acc[i] + clampd(gain[i] * much, -most, most);
        if ((!down && std::fabs(much) > STILL_V[i]) || std::fabs(k.offA[i]) > STILL_A[i]) still = false;
    }
    const Sits as = sitsAt(s, f, o, p.cabin);
    const double c = std::cos(as.cabin), sn = std::sin(as.cabin);
    const V3 all = forceFor(o, f, acc[0], acc[1], acc[2], tide), turn = f.y * o.psid;
    k.last = toRing(f, all);
    const Asked a = lessAir(s, all, turn);
    const Jet jet = allocate(s, a.drive, as.nose * c + as.up * sn, as.up * c - as.nose * sn, 25 * D2R);
    push(s, a, jet.nozzle, throttle);
    // Far over, too little of the drive's push points the right way for it to be asked for much; but the jets that roll the craft are
    // fed by it. So until the craft is near level the drive is held up to the craft's weight, if it lifts at all. (Let go, it left a
    // craft 52 degrees over at 120 m with no jets to right it, and it fell the whole way on its side.)
    if (dot(rot(s.q, {0, 0, -1}), rot(jet.attitude, {0, 0, -1})) < std::cos(OVER) && dot(rot(s.q, thrustAxis(s.nozzle)), as.up) > 0) *throttle = std::fmax(*throttle, clampd(norm(a.drive) * (M_DRY + s.prop) / T_MAX, 0, THRUST_MOST));
    rateLoop(s, L, ratesToward(s, jet.attitude, 2.5, std::fmin(0.4, std::sqrt(2 * RIGHT * angleTo(s.q, jet.attitude)))) + irot(s.q, turn));   // slowed in time to stop there
    k.turning = 0;
    if (still && norm(s.w - irot(s.q, turn)) < STILL_TURN && angleTo(s.q, jet.attitude) < STILL_TILT) k.wild = 0;
    tick(k);
}

// ---- the capture ------------------------------------------------------------------------------------------

// The fix for a pad, in the Ring's frame: the place and the velocity on the path there, the final's own push, and the
// path's up and spinward.
struct Fix { V3 at, v, push, up, spin; };
Fix fixOf(int pad, int how) {
    const double so = autolandFixOut(), th = padAngle(pad) + so / R, rho = R - (H_HOVER + SLOPE * so);
    const Schedule p = autolandSchedule(autolandToGo(so, how), how);
    const V3 outward{std::sin(th), 0, std::cos(th)}, spin{std::cos(th), 0, -std::sin(th)};
    const double psid = W - p.u / R;
    return {outward * rho, spin * (-p.u * rho / R) + outward * (SLOPE * p.u),
            outward * (-SLOPE * p.a - rho * psid * psid) + spin * (rho * p.a / R + 2 * SLOPE * p.u * psid), outward * -1.0, spin};
}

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
        const Asked want{fromRing(f, ul + fb), fromRing(f, u + fb)};   // led for the drive's lag, not for the small thrusters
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
        const Asked want{fromRing(f, ul + fb), fromRing(f, k.last)};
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

// How fast it goes down, h m up: the most it may from the hover, and up to 2 m/s more from a wave-off's; eased to the touch's.
double sinkAt(const Manner& M, double h) {
    return std::fmin(M.sinkMost + clampd((h - H_HOVER) * 0.1, 0, 2), std::sqrt(M.touch * M.touch + 2 * M.slow * std::fmax(h - H_AIM, 0.0)));
}
// The descent from h over the pad to the legs' touch, s; if it is still to begin, up to the sink it has from there.
double downTime(const Manner& M, double h, bool begun) {
    const double dz = 0.25;
    double t = M.late * clampd((h - H_CONTACT) / (H_HOVER - H_CONTACT), 0, 1) * (begun ? 1 : std::fmax(1.0, sinkAt(M, h) / M.sinkMost));
    for (double z = std::fmin(h, 200.0); z > H_CONTACT; z -= dz) t += dz / sinkAt(M, z - dz / 2);
    return t;
}
// And to ease its offset away, whichever way takes the longest: from the speed it has toward the path, up to as much as EASE_PULL,
// EASE_SLOW and EASE_FAST let it have, and down to rest there; and EASE_TAIL, for the changes between them and the last metres,
// which it creeps.
double easeTime(const AutolandState& k) {
    double most = 0;
    for (int i = 0; i < 3; ++i) {
        const double d = std::fabs(k.off[i]), up = 1 / EASE_PULL[i], down = 1 / EASE_SLOW[i], has = clampd(k.off[i] > 0 ? -k.offV[i] : k.offV[i], 0, EASE_FAST);
        if (d < 1) continue;
        const double top = clampd(std::sqrt((2 * d + has * has * up) / (up + down)), has, EASE_FAST);
        const double level = d - (top * top - has * has) * up / 2 - top * top * down / 2;
        most = std::fmax(most, (top - has) * up + top * down + std::fmax(0.0, level) / top + EASE_TAIL * std::fmin(1.0, d / 5));
    }
    return most;
}

// What is left from here to the touchdown as the crew reckons it: the seconds, and the delta-v. From the capture's plan, or
// before there is one a little over what the plans from the hold point come to; the schedule, from the fix or from where
// the clock stands on it; a moment's hover; and the descent, all the while holding up the craft's weight at the floor. Not
// known, 0 s, before there is a plan.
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
    const double pull = W * W * R, settle = 1, down = downTime(mannerOf(k), std::fmin(h, k.phase == OC_AL_PH_DESCEND ? h : k.level > 0 ? k.level : H_HOVER), k.phase == OC_AL_PH_DESCEND);
    Left L{down, pull * down};
    if (k.phase == OC_AL_PH_DESCEND) return L;
    L.time += settle; L.dv += pull * settle;
    if (k.phase >= OC_AL_PH_FINAL) {   // to the hover point by the clock, or for as long as the offset takes if that is longer
        const double late = k.phase == OC_AL_PH_FINAL || k.phase == OC_AL_PH_CONVERT ? 0 : std::fmax(0.0, easeTime(k) - k.tau);
        L.time += k.tau + late;
        L.dv += scheduleOf(k, k.tau).dv + pull * late;
        if (k.level > H_HOVER) L.dv += std::fmin(k.tau, 25.0);   // over the air's top, without what it would have carried: about 25 m/s of it
        return L;
    }
    const double tau = toGoOf(k, autolandFixOut());
    L.time += tau; L.dv += scheduleOf(k, tau).dv;
    if (k.plan.n == 0 || k.search > 0) return {0, L.dv + 240};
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
    const int how = s.autoland.manner;
    const double so = autolandFixOut(), tau = autolandToGo(so, how), CABIN = manner(how).cabin;
    const Schedule p = autolandSchedule(tau, how);
    const double th = padAngle(pad) + so / R, h = H_HOVER + SLOPE * so, rho = R - h;
    const V3 outward{std::sin(th), 0, std::cos(th)}, spin{std::cos(th), 0, -std::sin(th)};
    const V3 at = outward * rho, u = spin * (-p.u * rho / R) + outward * (SLOPE * p.u);
    s.r = f.c + fromRing(f, at);
    s.v = f.vc + fromRing(f, u + V3{at.z, 0, -at.x} * W);
    const Over o = overOf(s.r, s.v, f);
    const V3 up = fromRing(f, o.out * -1.0), ahead = fromRing(f, o.spin * -1.0);
    const V3 nose = ahead * std::cos(CABIN) + up * std::sin(CABIN), top = up * std::cos(CABIN) - ahead * std::sin(CABIN);
    const V3 thrust = forceFor(o, f, p.a, SLOPE * p.a, 0, pull(s.r) - pull(f.c));
    s.q = fromAxes(nose, cross(top * -1.0, nose), top * -1.0);
    s.w = irot(s.q, f.y * o.psid);
    s.nozzle = s.nozzleCmd = std::atan2(dot(thrust, top), dot(thrust, nose));
    s.thr = s.prop > 0 ? norm(thrust) * (M_DRY + s.prop) / T_MAX : 0;
    s.gear = 1;
    s.onGround = 0;
    s.autoMode = OC_AUTO_AUTOLAND;
    s.deck.pad = pad;
    AutolandState& k = s.autoland;
    const int chosen = k.chosen;
    k = AutolandState{};
    k.manner = how;
    k.flown = 1;
    k.pad = pad;
    k.chosen = chosen;
    k.side = -1;
    k.prop0 = s.prop;
    k.last = toRing(f, thrust);
    beginFinal(k, o);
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

// The way in joined where the craft is, moving with the Ring: down the path, or from over the deck to a hover over the pad.
void join(State& s, const Frame& f, const Over& o) {
    AutolandState& k = s.autoland;
    const double t = timeOf(s);
    k.last = forceNow(s, f) + toRing(f, ringPush(s, t, s.r, s.v, s.q, s.prop > 0 ? s.thr * T_MAX : 0, ringWind(s, t, s.r)));
    if (k.phase == OC_AL_PH_HOVER) {
        k.level = o.h > OC_AL_DECIDE_M - 15 ? WAVE_H : H_HOVER;   // over the air if it is over it now
        takeUp(k, o);
    } else {
        beginFinal(k, o);
        // too near the decision point to be on the path by then: to a hover over the pad above the air, and down from there
        if (k.tau < toGoOf(k, decideOut()) + JOIN_TIME && outside(offPath(k, o, arcTo(o, padAngle(k.pad))), DP_UP, DP_SIDE, DP_SPEED)) waveOff(k, o, OC_AL_WO_PATH);
    }
    k.wild = wild(s, f, o);
}

// What becomes of a craft that joins the way in here: flown ahead to the deck, before it is taken, on a copy of everything, by
// this law and the core's own steps, so that what is looked at is what will be flown, to the bit. 0 if it lands, whole and on its
// pad, by a way clear of the Ring and no lower before the descent than it may go, with the reserve left; else why not.
int landsFrom(const State& s, const AutolandState& n) {
    State c = s;
    c.guard.on = 0;   // neither has a hand in a crew's step
    c.fd.on = 0;
    c.autoMode = OC_AUTO_AUTOLAND;
    had(c, n);
    Frame f = frameAt(timeOf(c));
    Over o = overOf(c.r, c.v, f);
    join(c, f, navOf(c, f));
    double room = JOIN_ROOM;
    while (room > 0 && dockTouches(c, o.p, room)) room -= 1;
    room -= 1;
    const double low = std::fmin(LOW, o.h) - 5;
    const int no = n.phase == OC_AL_PH_HOVER ? OC_DECK_NO_STOP : OC_DECK_NO_PLAN;
    for (int i = 1; i * OC_DT < JOIN_AHEAD; ++i) {
        stepOnce(c);
        if (c.crashed) return no;
        if (c.autoMode != OC_AUTO_AUTOLAND) return c.deck.phase != OC_DECK_PH_LANDED || c.deck.verdict != OC_DECK_V_LANDED ? no : c.prop < OC_AL_RESERVE_KG ? (int)OC_AL_NO_RESERVE : (int)OC_DECK_NO_NONE;
        if (i % 5 || c.deck.onDeck) continue;
        f = frameAt(timeOf(c));
        o = overOf(c.r, c.v, f);
        if ((room > 0 && dockTouches(c, o.p, room)) || (o.h < low && c.autoland.phase != OC_AL_PH_DESCEND)) return no;
    }
    return no;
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
        // Turning with the Ring: on the way in to a pad, near enough its path, it is taken from there; over the deck and
        // slow, to a hover over the pad. Anywhere else no approach starts, and the pilot keeps the craft.
        n.phase = OC_AL_PH_NONE;
        const int pad = cuePad(n, o);
        const double so = pad < 0 ? -1 : arcTo(o, padAngle(pad)), fast = pad < 0 ? 0 : -o.sd - scheduleOf(n, toGoOf(n, so)).u;
        const double up = pad < 0 ? 0 : o.h - (H_HOVER + SLOPE * std::fmax(so, 0.0));
        if (over && norm(o.u) < V_HOVER_MAX) n.phase = OC_AL_PH_HOVER;
        else if (so > 40 && so < autolandFixOut() + REACH && std::fabs(o.c) < JOIN_SIDE && up > -JOIN_LOW && up < JOIN_HIGH && std::fabs(fast) < JOIN_FAST && o.h > 25) {
            n.pad = pad;
            n.phase = OC_AL_PH_FINAL;
        } else if (over && (norm(o.u) < 25 || later)) n.phase = OC_AL_PH_HOVER;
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
        if (alongPlan(s, L, f, o, t, throttle)) return;
        // At its end the craft is at the fix. If it is nowhere near, nothing it could do from there is an approach: the pilot is
        // given it, on the deck's hold, and told that no plan was found.
        const Off e = offPath(k, o, arcTo(o, padAngle(k.pad)));
        if (std::fabs(e.up) > JOIN_HIGH || std::fabs(e.side) > JOIN_SIDE || std::fabs(e.fast) > JOIN_FAST) {
            k.refused = OC_DECK_NO_PLAN;
            k.phase = OC_AL_PH_NONE;
            k.turning = 0;
            s.autoMode = OC_AUTO_OFF;
            s.sas = OC_SAS_DECK;
            s.holdValid = 0;
            return;
        }
        beginFinal(k, o);
    }
    const double so = arcTo(o, padAngle(k.pad));   // m of arc out from the pad
    if (k.phase == OC_AL_PH_FINAL || k.phase == OC_AL_PH_CONVERT) {
        // How far off it is, less what the reference has yet to ease away (from where the final was taken up); at the decision
        // point, all of it.
        const Off e = offPath(k, o, so);
        int why = outside({e.up - k.off[1], e.side - k.off[2], e.fast + k.offV[0]}, OFF_UP, OFF_SIDE, OFF_SPEED);
        if (!why && k.phase == OC_AL_PH_FINAL && so <= decideOut()) {   // the decision point
            why = outside(e, DP_UP, DP_SIDE, DP_SPEED);
            if (!why) k.phase = OC_AL_PH_CONVERT;
        }
        if (!why && !k.wild) why = thrown(k, o, so);
        if (why) { waveOff(k, o, why); k.wild = k.wild || wild(s, f, o); }
    }
    s.gear = 1;
    const double off = std::hypot(so, o.c), speed = norm(o.u);
    if ((k.phase == OC_AL_PH_CONVERT || k.phase == OC_AL_PH_WAVEOFF) && std::hypot(off, o.h - k.level) < 3 && speed < 1) {
        k.phase = OC_AL_PH_HOVER;
        k.calm = 0;
    }
    if (k.phase == OC_AL_PH_HOVER) {   // a second settled: down
        k.calm = off < DESCENT_BOX && std::fabs(o.h - k.level) < 1 && speed < 0.3 ? k.calm + 1 : 0;
        if (k.calm >= mannerOf(k).calm) k.phase = OC_AL_PH_DESCEND;
    }
    if (k.phase != OC_AL_PH_DESCEND) {
        k.wild = k.wild || thrown(k, o, so);
        if (k.wild) { steady(s, L, f, o, tide, throttle); return; }
    }
    const Want w = wantNow(k);
    double fb[3];
    hold(w, o, so, fb);
    if (k.phase == OC_AL_PH_DESCEND) {
        // The deck crew's descent (deck.cpp, deckCrew): over the pad's centre and still across it, down its profile; else
        // no lower than the gate until it is; a metre under the gate committed, the last metres flown on the velocity
        // alone. Its beginning is spread out: no more than the manner's, and slewed as the rest is.
        const Manner& M = mannerOf(k);
        const double drift = std::hypot(o.us, o.u.y);
        const bool low = o.h < GATE_H - 1;
        const bool down = (off < DESCENT_BOX && drift < 0.15) || (low && off < 2 * DESCENT_BOX);
        const double fast = M.sinkMost + clampd((o.h - H_HOVER) * 0.1, 0, 2), going = sinkAt(M, o.h);
        const double sink = down ? going : clampd(K_HP * (o.h - GATE_H), -1, 2);
        const double ease = down && going < fast && sink > M.touch ? M.slow * clampd(-o.hd / sink, 0, 1.5) : 0;
        fb[1] = clampd(K_HV * (-sink - o.hd) + ease, -M.aSink, 4) - w.acc[1];
        const double kp = low && down ? 0 : 2 * K_HP_H, most = down ? descentDrift(o.h) : 0.5;
        fb[0] = K_HV_H * (-clampd(kp * so, -most, most) - o.sd) - w.acc[0];
        fb[2] = K_HV_H * (-clampd(kp * o.c, -most, most) - o.cd) - w.acc[2];
    }
    const V3 ahead = fromRing(f, o.spin * -1.0), nose = noseFor(s, fromRing(f, o.out * -1.0), ahead);
    ride(s, L, f, o, tide, w, fb, throttle, nose, dot(nose, ahead) < 1 - 1e-9 ? OUT_TURN : 0);
    tick(k);
}

void autolandAfterStep(State& s) {
    AutolandState& k = s.autoland;
    if (s.autoMode != OC_AUTO_AUTOLAND && k.phase != OC_AL_PH_NONE) {
        const bool landed = s.deck.phase == OC_DECK_PH_LANDED && (k.phase == OC_AL_PH_DESCEND || k.phase == OC_AL_PH_LANDED);
        k.phase = landed ? OC_AL_PH_LANDED : OC_AL_PH_NONE;   // down, and the pilot has it; or taken from it
        k.turning = 0;
    }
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

int oc_autoland_waveoff(void) {
    oc::State& s = oc::g;
    oc::AutolandState& k = s.autoland;
    if (s.autoMode != OC_AUTO_AUTOLAND || (k.phase != OC_AL_PH_FINAL && k.phase != OC_AL_PH_CONVERT)) return 0;
    oc::waveOff(k, oc::navOf(s, oc::frameAt(oc::timeOf(s))), OC_AL_WO_PAD);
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
