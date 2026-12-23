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
const double LEAN = 13 * D2R;        // the thrust's lean back from the vertical, held down the path
const double CABIN = 15 * D2R;       // the craft's nose up from level to the floor meanwhile: the swivel at 88 deg, with 2 deg to use
const double EASE = 8;               // s: the last of the path, in which both go to nothing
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
const double LOW = 15;               // m: no manoeuvre goes under this but the descent, whatever it takes
const double FB_JERK[3] = {0.6, 1.0, 0.4};     // m/s3: the feedback's, along, up, across
const double A_SINK = 0.5;           // m/s2: the descent from the hover begins no harder than this
const double V_DOWN = 0.25;          // m/s: the sink the legs meet the deck at, half the tolerance: the navigation's error in it, 0.05 m/s
                                     // in the Monte Carlo, comes on top (the deck crew's is 0.3)
const double TURN_RATE = 5 * D2R, TURN_ACC = 3 * D2R, K_TURN = 2;   // rad/s, rad/s2, 1/s: the cabin's turns
const double A_SIDE = 0.35;          // m/s2 sideways that the small thrusters give, before the craft banks for more
const double THRUST_MOST = 0.9;      // of the drive
const double SEAT = 2 * D2R;         // how far forward of straight up through the seats the push is held: the swivel's room
// the capture's plan
const double PUSH_MOST = 9.0, PUSH_LEAST = 3.0;   // m/s2: about a passenger's own weight; and in the last T_IN s, no less than a third
const double JERK = 1.0, JERK_IN = 0.6, T_IN = 18;   // m/s3, and in the last T_IN s, where the push swings up
const double TURN = 4 * D2R;         // rad/s: the push's own turn
const double PRICE = 1.0, PRICE_FAR = 0.4;   // m/s of delta-v a second of flight is worth (1.7 kg/s): from the hub what it costs is flat for a minute round
                                     // the least. From out in the wheel it is not: the best is to wait for the fix to come by, not to dash across
const double LEN_LO = 85, LEN_HI = 165;   // s, besides the turn before it: the lengths it is chosen among
const int SWEEP = 10, SEARCH = 4, AGAIN = 3;   // plans in the choice: across the bracket, then closer about the best, to 3 or 5 s; then made again
                                     // with its turn held
const double T_OUT = 16, T_DOWN = 36;     // s: the pushes' parts of the plan, where its nodes are close
const double SIDE_M = 85;            // m off the Ring's plane among the spokes: 30 m and a half span past their faces, and room
const double OVER_YOKE = 70;         // m: and as far inside the yokes, which cross the whole band: 30 m, the craft's own length, and room
const double T_CLEAR = 24;           // s before the fix: past the last spoke and its yoke, in over the pads' line and down. No craft
                                     // that is to be at the fix at 80 m/s with this much push can be nearer than that to it there
const double SLIP = 0.45;            // m/s2: and while it turns for its first push: out of the spokes' plane, if that is where it is, before one comes
const double COAST_PUSH = 0.25;      // m/s2: what a plan may ask in the coast, to come right after its first push or for another pad: the small
                                     // thrusters', so that the craft need not turn for it
const double ASKEW = 25 * D2R;       // how far off the push's way the drive may point and be lit
const double LIT = 2, T_DIM = 4;     // m/s2: a plan's push from which its way counts; and s to either side in which it holds
const double REPLAN = 8, REPLAN_SOON = 3, T_SOON = 14, REPLAN_END = 6;   // s: as the deck crew's; none in the last REPLAN_END
const double T_SETTLED = 8;          // s before the push: the plan is not made again, so that the cabin is where it will want it
const double BACK_MOST = 2.5;        // m/s2: and no more than this from it, however far off
const double K_P = 0.16, K_D = 0.8, FB_JERK_PLAN = 1.0;   // the tracking: critically damped at 0.4 rad/s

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
double leanAt(double tau) { return LEAN * smooth(tau / EASE); }

const int TABLE = 1000;
const double TABLE_DT = 0.1;   // s
struct Table { double s[TABLE + 1], u[TABLE + 1], a[TABLE + 1], dv[TABLE + 1]; };
Table build() {
    Table T{};
    double s = 0, u = 0, dv = 0;
    const int pieces = 10;
    const double h = TABLE_DT / pieces;
    for (int i = 0; i <= TABLE; ++i) {
        const double t0 = i * TABLE_DT;
        T.s[i] = s; T.u[i] = u; T.a[i] = slowing(s, u, leanAt(t0)); T.dv[i] = dv;
        for (int j = 0; j < pieces; ++j) {   // backward in time the craft goes out and faster: RK4
            const double t = t0 + j * h, l0 = leanAt(t), l1 = leanAt(t + h / 2), l2 = leanAt(t + h);
            const double a1 = slowing(s, u, l0), u1 = u;
            const double a2 = slowing(s + u1 * h / 2, u + a1 * h / 2, l1), u2 = u + a1 * h / 2;
            const double a3 = slowing(s + u2 * h / 2, u + a2 * h / 2, l1), u3 = u + a2 * h / 2;
            const double a4 = slowing(s + u3 * h, u + a3 * h, l2), u4 = u + a3 * h;
            const double p0 = pushOn(s, u, a1, CABIN * smooth(t / EASE));
            s += (u1 + 2 * u2 + 2 * u3 + u4) * h / 6;
            u += (a1 + 2 * a2 + 2 * a3 + a4) * h / 6;
            dv += (p0 + pushOn(s, u, slowing(s, u, l2), CABIN * smooth((t + h) / EASE))) * h / 2;
        }
    }
    return T;
}
const Table& table() { static const Table T = build(); return T; }   // the constants' own: the same whenever it is made

// between the table's rows: a cubic through the values and their rates
double between(double y0, double y1, double d0, double d1, double x) {
    const double x2 = x * x, x3 = x2 * x;
    return (2 * x3 - 3 * x2 + 1) * y0 + (x3 - 2 * x2 + x) * d0 * TABLE_DT + (3 * x2 - 2 * x3) * y1 + (x3 - x2) * d1 * TABLE_DT;
}

// ---- the reference --------------------------------------------------------------------------------------

struct Want { double at[3], rate[3], acc[3]; double cabin, cabinRate; };   // along the deck from the pad, up, across

// The path as the clock has it: where the craft should be on it, with nothing of the offset.
Want pathNow(const AutolandState& k) {
    const Schedule p = autolandSchedule(k.tau);
    Want w;
    w.at[0] = p.s;          w.rate[0] = -p.u;          w.acc[0] = p.a;
    w.at[1] = k.level + SLOPE * p.s; w.rate[1] = -SLOPE * p.u; w.acc[1] = SLOPE * p.a;
    w.at[2] = 0;            w.rate[2] = 0;             w.acc[2] = 0;
    w.cabin = CABIN * smooth(k.tau / EASE);
    w.cabinRate = -CABIN * smoothRate(k.tau / EASE) / EASE;
    return w;
}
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
    k.tau = std::fmax(0.0, k.tau - OC_DT);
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
    const double at[3] = {arcTo(o, padAngle(k.pad)), o.h, o.c}, rate[3] = {o.sd, o.hd, o.cd};
    const double acc[3] = {(ft + 2 * o.hd * o.psid) * R / std::fmax(o.rho, 1.0), -fr - o.rho * o.psid * o.psid, k.last.y};   // forceFor turned round
    for (int i = 0; i < 3; ++i) {
        k.off[i] = at[i] - w.at[i];
        k.offV[i] = rate[i] - w.rate[i];
        k.offA[i] = acc[i] - w.acc[i];
        k.fb[i] = 0;
    }
}

// ---- the craft ------------------------------------------------------------------------------------------

// The cabin turned toward an attitude that itself turns at rate (rad/s, ECI): no faster than TURN_RATE besides, its rate
// changing no faster than TURN_ACC, slowing in time to stop there.
void turnTo(State& s, const Local& L, Q want, V3 rate, double most_rate = TURN_RATE) {
    AutolandState& k = s.autoland;
    if (!k.turning) { k.att = s.q; k.turn = rot(s.q, s.w) - rate; k.turning = 1; }
    Q e = qmul(want, qconj(k.att));
    if (e.w < 0) e = {-e.w, -e.x, -e.y, -e.z};
    const V3 v{e.x, e.y, e.z};
    const double sn = norm(v), angle = 2 * std::atan2(sn, e.w);
    const double fast = std::fmin(most_rate, std::fmin(K_TURN * angle, std::sqrt(TURN_ACC * angle)));
    const V3 change = (sn > 1e-12 ? v * (fast / sn) : V3{0, 0, 0}) - k.turn;
    const double much = norm(change), most = TURN_ACC * OC_DT;
    k.turn = k.turn + (much > most ? change * (most / much) : change);
    const V3 w = rate + k.turn;
    const double wm = norm(w), half = wm * OC_DT / 2;
    if (wm > 1e-12) { const V3 ax = w * (std::sin(half) / wm); k.att = qunit(qmul(Q{std::cos(half), ax.x, ax.y, ax.z}, k.att)); }
    rateLoop(s, L, ratesToward(s, k.att, 2.5, 0.4) + irot(s.q, w));
}

// What is asked of the drive, and what is wanted now, which the small thrusters make up (deck.cpp, lessAir), in the attitude
// that has nose and top as they are given but for what the swivel cannot reach and a bank for what the small thrusters
// cannot give sideways; the cabin turned toward that, itself turning at rate.
void give(State& s, const Local& L, Asked want, V3 nose, V3 top, V3 rate, double* throttle) {
    const double most = THRUST_MOST * T_MAX / (M_DRY + s.prop), much = norm(want.drive);
    if (much > most) want.drive = want.drive * (most / much);
    const V3 side = cross(top, nose);
    const Jet jet = allocate(s, want.drive - side * clampd(dot(want.drive, side), -A_SIDE, A_SIDE), nose, top, 15 * D2R);
    push(s, want, jet.nozzle, throttle);
    turnTo(s, L, jet.attitude, rate);
}

// The step's commands on the path: the reference's accelerations with the feedback fbWant asks for, slewed; the force
// that gives them in the turning frame; the cabin nose up by the reference's angle and wings level.
void ride(State& s, const Local& L, const Frame& f, const Over& o, V3 tide, const Want& w, const double* fbWant, double* throttle) {
    AutolandState& k = s.autoland;
    double acc[3];
    for (int i = 0; i < 3; ++i) {
        const double jerk = FB_JERK[i] * (i == 1 && fbWant[1] > 0 && k.phase != OC_AL_PH_DESCEND ? hardness(o.h, -o.hd) : 1);
        k.fb[i] += clampd(fbWant[i] - k.fb[i], -FB_JERK[i] * OC_DT, jerk * OC_DT);
        acc[i] = w.acc[i] + k.fb[i];
    }
    const V3 up = fromRing(f, o.out * -1.0), ahead = fromRing(f, o.spin * -1.0);
    const double c = std::cos(w.cabin), sn = std::sin(w.cabin);
    const V3 all = forceFor(o, f, acc[0], acc[1], acc[2], tide), rate = f.y * (o.psid - w.cabinRate);   // nose up is a turn against the Ring's
    k.last = toRing(f, all);
    give(s, L, lessAir(s, all, rate), ahead * c + up * sn, up * c - ahead * sn, rate, throttle);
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
    k.tau = autolandToGo(arcTo(o, padAngle(k.pad)));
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
Off offPath(const Over& o, double s) {
    return {o.h - (H_HOVER + SLOPE * std::fmax(s, 0.0)), o.c, -o.sd - autolandSchedule(autolandToGo(s)).u};
}
int outside(const Off& e, double up, double side, double fast) {
    return std::fabs(e.up) > up ? OC_AL_WO_PATH : std::fabs(e.side) > side ? OC_AL_WO_LINE : std::fabs(e.fast) > fast ? OC_AL_WO_SPEED : OC_AL_WO_NONE;
}

// ---- the capture ------------------------------------------------------------------------------------------

// The fix for a pad, in the Ring's frame: the place and the velocity on the path there, the final's own push, and the
// path's up and spinward.
struct Fix { V3 at, v, push, up, spin; };
Fix fixOf(int pad) {
    const double so = autolandFixOut(), th = padAngle(pad) + so / R, rho = R - (H_HOVER + SLOPE * so);
    const Schedule p = autolandSchedule(autolandToGo(so));
    const V3 outward{std::sin(th), 0, std::cos(th)}, spin{std::cos(th), 0, -std::sin(th)};
    const double psid = W - p.u / R;
    return {outward * rho, spin * (-p.u * rho / R) + outward * (SLOPE * p.u),
            outward * (-SLOPE * p.a - rho * psid * psid) + spin * (rho * p.a / R + 2 * SLOPE * p.u * psid), outward * -1.0, spin};
}

V3 turned(V3 v, double a) { return {std::cos(a) * v.x + std::sin(a) * v.z, v.y, std::cos(a) * v.z - std::sin(a) * v.x}; }   // about the axis, the way the Ring turns

// The plan to the fix from st, tf long, its first `quiet` seconds left for turning (none once the first push is over).
// about: a plan made before, whose ways the push's turn is held about; aboutQuiet: that one's quiet.
bool captureFrom(const AutolandState& k, const Start& st, double tf, double quiet, const Flown* about, double aboutQuiet, PlanResult& res) {
    RampSpec sp;
    double nodes[PLAN_MAX];
    V3 way[PLAN_MAX];
    int n = 0;
    nodes[0] = 0;
    auto run = [&](double to, int m) { const double from = nodes[n]; for (int i = 1; i <= m; ++i) nodes[++n] = from + (to - from) * i / m; };
    if (tf < T_DOWN + 4) run(tf, (int)clampd(tf / 0.8, 2, PLAN_MAX - 1));
    else if (quiet > 0) { run(std::fmin(1.0, quiet / 3), 1); run(quiet, 2); run(quiet + T_OUT, 8); run(tf - T_DOWN, 5); run(tf, PLAN_MAX - 1 - n); }
    else { run(tf - T_DOWN, 6); run(tf, PLAN_MAX - 1 - n); }
    nodes[n] = tf;
    if (about && about->n > 0) {
        for (int i = 0; i <= n; ++i) {   // the same push of the plan before: from its end for the last, from its start for the first
            const bool last = quiet <= 0 || nodes[i] > tf / 2;
            const double then = last ? about->tf - (tf - nodes[i]) : nodes[i] - quiet + aboutQuiet;
            way[i] = {0, 0, 0};
            if (then < 0 || then > about->tf) continue;
            V3 r, v, u, du;
            rampedAt(*about, about->t0 + then, &r, &v, &u, &du);
            // its way out points at where the fix will be: later there, the Ring has turned so much further
            if (norm(u) > LIT) way[i] = last ? unit(u) : turned(unit(u), W * ((tf - nodes[i]) - (about->tf - then)));
        }
        // Where that plan hardly pushed, its way means nothing, but a push coming up, or dying away, must not point anywhere
        // either: for T_DIM seconds next to a node that is lit it has that node's way, as it stands among the stars. (Left
        // free, a plan's push came up through 50 degrees in its first seconds, and the cabin after it at 17 a second.) Deep
        // in the coast there is no push to have a way, and nodes there are left alone: held too, their cones have
        // no inside, and the solver stalls.
        bool lit[PLAN_MAX];
        for (int i = 0; i <= n; ++i) lit[i] = norm(way[i]) > 0.5;
        for (int i = 0; i <= n; ++i) {
            int near = -1;
            for (int j = 0; j <= n && !lit[i]; ++j)
                if (lit[j] && std::fabs(nodes[j] - nodes[i]) < T_DIM && (near < 0 || std::fabs(nodes[j] - nodes[i]) < std::fabs(nodes[near] - nodes[i]))) near = j;
            if (near >= 0) way[i] = turned(way[near], W * (nodes[near] - nodes[i]));
        }
        sp.way = way;
        sp.turn = TURN;
        sp.leastFrom = tf - T_IN;
        sp.least = PUSH_LEAST;
    }
    const Fix fix = fixOf(k.pad);
    sp.t0 = st.t; sp.r0 = st.r; sp.v0 = st.v; sp.m0 = st.m;
    sp.tf = tf; sp.n = n; sp.nodes = nodes;
    sp.rN = fix.at; sp.vN = fix.v; sp.uEnd = fix.push;
    sp.uStart = st.u;
    sp.thrustMax = std::fmin(PUSH_MOST * st.m, 0.85 * T_MAX);
    sp.tOrient = quiet; sp.turningMost = SLIP;
    sp.jerk = JERK; sp.softFrom = tf - T_IN; sp.softJerk = JERK_IN;
    sp.coastFrom = quiet > 0 ? quiet + T_OUT : 0; sp.coastTo = tf - T_DOWN; sp.coastMost = COAST_PUSH;
    sp.smooth = 0.05;
    sp.side = k.side; sp.ySide = SIDE_M; sp.sideFrom = 0; sp.sideTo = tf - T_CLEAR;
    sp.inner = OC_YOKE_R0_M - OVER_YOKE;
    sp.padAt = fix.at; sp.padUp = fix.up; sp.padSpin = fix.spin;   // over the path's last seconds, and no further to a side than ten of its height
    sp.tanS = 0.9 * SLOPE; sp.tanC = 0.1; sp.tLast = 10;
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
    int i = p.n > 0 ? flownStep(p, t) : 1;
    while (i <= p.n && !(p.t[i] >= t && p.sigma[i] > SLIP + 0.05)) ++i;
    if (i > p.n) return false;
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
// Coming in, it looks the way the craft goes over the floor.
Seat seatIn(V3 way, V3 axis) { return seatFor(way, cross(axis, way)); }

double turnTime(double angle) { return angle / TURN_RATE + TURN_RATE / TURN_ACC + 2; }   // s, with two to settle
double angleTo(Q from, Q to) { const Q e = qmul(to, qconj(from)); return 2 * std::atan2(std::sqrt(e.x * e.x + e.y * e.y + e.z * e.z), std::fabs(e.w)); }

// How long the craft needs to turn for the first push of a plan tf long, by the way out of the one before (k.plan).
double quietFor(const State& s, double tf) {
    const AutolandState& k = s.autoland;
    double at, ends;
    V3 way;
    if (!nextPush(k.plan, k.plan.t0, &at, &way, &ends)) return 20;
    const Frame f = frameAt(at);
    const Q att = k.turning ? k.att : s.q;
    return turnTime(angleTo(att, shortestTo(att, fromRing(f, turned(way, W * (tf - k.plan.tf))))));
}

// Whether the craft can be turned for a plan's pushes in the time it leaves: before the first, and in the coast for the last.
bool turnable(const State& s, const Flown& p) {
    double at, ends, at2, ends2;
    V3 way, way2;
    if (!nextPush(p, p.t0, &at, &way, &ends)) return false;
    const Q att = s.autoland.turning ? s.autoland.att : s.q, out = shortestTo(att, fromRing(frameAt(at), way));
    if (angleTo(att, out) > TURN_RATE * (at - p.t0 - 1)) return false;
    if (!nextPush(p, ends, &at2, &way2, &ends2)) return true;   // the one push is all there is
    const Frame f = frameAt(at2);
    return angleTo(out, attitudeOf(seatIn(fromRing(f, way2), f.y))) < TURN_RATE * (at2 - ends - TURN_RATE / TURN_ACC);
}

double farOut(V3 r) { return clampd((std::hypot(r.x, r.z) - 500) / 1500, 0, 1); }   // 0 near the axis, 1 from 2 km out

void beginCapture(State& s, double t) {
    AutolandState& k = s.autoland;
    k.phase = OC_AL_PH_DEPART;
    k.search = SWEEP + SEARCH + AGAIN;
    // From where the craft, falling free, will be when the choice is made.
    State then = s;
    const double on = k.search * OC_DT;
    const V3 fall = pull(s.r);
    then.r = s.r + s.v * on + fall * (on * on / 2);
    then.v = s.v + fall * on;
    then.n += k.search;
    const Start st = startNow(then, t + on);
    // From the axis one arrival is as good as another, the Ring being round; from far out the best is when the fix comes by
    // near the craft, once in a turn. So there the lengths swept are a whole turn's.
    const double far = farOut(st.r);
    k.gsA = LEN_LO;
    k.gsB = LEN_HI + far * (k.gsA + 2 * PI / W - LEN_HI);
    k.gsC = k.gsD = k.gsJc = k.gsJd = 0;
    k.gsBest = 1e300;
    k.gsAt = 0;
    k.st0 = st.t; k.sr0 = st.r; k.sv0 = st.v; k.sm0 = st.m;
    k.side = st.r.y <= 0 ? -1 : 1;
    k.plan = Flown{};
    k.planEnd = k.planNext = 0;
    k.quiet = 0;
    k.coasted = 0;
    k.fb[0] = k.fb[1] = k.fb[2] = 0;
}

// A plan of the choice, len seconds long besides the turn before it; kept if it is the best so far, or whatever it costs
// when it is the chosen one made again (held: its push's turn held about the ways of the one before). What it costs, or
// a great deal if there is none.
double tryLength(State& s, double len, bool held) {
    AutolandState& k = s.autoland;
    const Start st{k.st0, k.sr0, k.sv0, k.sm0, {0, 0, 0}};
    // the turn out depends on the way out, which depends on when the craft arrives, and so on the turn: once round is enough
    const double quiet = quietFor(s, len + quietFor(s, len + k.quiet)), tf = len + quiet;
    PlanResult res;
    ++k.planSolves;
    const bool ok = captureFrom(k, st, tf, quiet, held ? &k.plan : nullptr, k.quiet, res);
    k.planStatus = res.status;
    Flown p;
    if (!ok || !storeRamped(res, p)) return 1e300;
    // One the craft cannot be turned for in time counts for a great deal, though better than none while there is no other.
    const double j = res.cost + (PRICE + (PRICE_FAR - PRICE) * farOut(k.sr0)) * tf + (turnable(s, p) ? 0 : 1e3);
    if (held || j < k.gsBest) { k.plan = p; k.gsBest = j; k.gsAt = len; k.quiet = quiet; }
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
        tryLength(s, k.gsA + (k.gsB - k.gsA) * (i + 0.5) / SWEEP, false);
        if (left == SEARCH + AGAIN + 1) {
            if (k.gsBest >= 1e300) { k.search = 0; k.plan = Flown{}; return -1; }
            const double step = (k.gsB - k.gsA) / SWEEP;
            k.gsA = k.gsAt - step;
            k.gsB = k.gsAt + step;
        }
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
        (atC ? k.gsJc : k.gsJd) = tryLength(s, len, false);
        return 0;
    }
    tryLength(s, k.gsAt, true);   // failing, the one before is flown
    if (left > 1) return 0;
    k.planEnd = k.plan.t0 + k.plan.tf;
    k.planNext = t + REPLAN;
    return 1;
}

// The plan made again from where the craft is, to the same end at the same time, its push going on from the one the craft
// has. If none is found the plan flown goes on.
bool captureAgain(State& s, double t) {
    AutolandState& k = s.autoland;
    const double tf = k.planEnd - t;
    if (tf < REPLAN_END) return false;
    Start st = startNow(s, t);
    st.u = k.last;
    PlanResult res;
    ++k.planSolves;
    const bool ok = captureFrom(k, st, tf, 0, &k.plan, 0, res) && storeRamped(res, k.plan);
    if (ok) k.fb[0] = k.fb[1] = k.fb[2] = 0;   // what the feedback was giving is in the plan's first push now
    k.planStatus = res.status;
    if (!ok) ++k.planFails;
    return ok;
}

// To the approach's hold point as the approach's crew flies it (orbit_core.cpp), on the small thrusters, by a way clear of
// the Ring, but with the cabin turned at its own gentle rate.
void transfer(State& s, const Local& L, const Frame& f, double t) {
    AutolandState& k = s.autoland;
    const V3 dr = s.r - dockSafeAim(s, holdPoint(t)), dv = s.v - f.vc;
    const double d = norm(dr), speed = std::fmin(40.0, std::fmin(std::sqrt(2 * 0.25 * d), 0.1 * d));
    const V3 body = irot(s.q, ((d > 1e-3 ? dr * (-speed / d) : V3{0, 0, 0}) - dv) * 0.5);
    s.rcs = {clampd(body.x, -RCS_ACC, RCS_ACC), clampd(body.y, -RCS_ACC, RCS_ACC), clampd(body.z, -RCS_ACC, RCS_ACC)};
    turnTo(s, L, attitudeToward(f.c - s.r, L.up, 0, s.q), {0, 0, 0});
    if (norm(s.r - holdPoint(t)) < 30 && norm(dv) < 1.0 && t >= k.planNext) beginCapture(s, t);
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
        const V3 to = fromRing(f, unit(ul)), rate = f.y * W + fromRing(f, own * std::fmin(1.0, 2 * TURN / std::fmax(norm(own), 1e-9)));
        Seat seat = seatIn(to, f.y);
        if (!k.coasted) { const Q att = shortestTo(k.att, to); seat = {rot(att, {1, 0, 0}), rot(att, {0, 0, -1})}; }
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
        push(s, want, NOZZLE_MAX - SEAT, throttle);
        turnTo(s, L, !up ? k.att : k.coasted ? attitudeOf(seatIn(to, then.y)) : shortestTo(k.att, to), {0, 0, 0});
        return;
    }
    // coasting, or turning for the first push: the small thrusters hold it to the plan and make up for what is left of the
    // drive's thrust as it dies; the cabin turns to the attitude the next push will want, among the stars where it will want it
    k.last = u + fb;   // the small thrusters answer at once
    nudge(s, fromRing(f, k.last), throttle);
    Q want = k.att;
    double rate = TURN_RATE;
    if (soon) {
        const Frame then = frameAt(at);
        want = k.coasted ? attitudeOf(seatIn(fromRing(then, way), then.y)) : shortestTo(k.att, fromRing(then, way));
        if (k.coasted) rate = clampd(1.3 * angleTo(k.att, want) / std::fmax(at - t - 6, 1), 0.5 * D2R, TURN_RATE);   // there 6 s before it
    }
    turnTo(s, L, want, {0, 0, 0}, rate);
}

// ---- what is left -----------------------------------------------------------------------------------------

// The descent from h over the pad to the legs' touch, s: its beginning; from a wave-off's hover at 4 m/s easing to the 2 it
// has from the hover's height; and the last 8 m as it eases to the touch.
double downTime(double h) {
    const double high = h > 40 ? (h - 40) / 4 + 10 * std::log(2.0) : h > H_HOVER ? 10 * std::log(1 + (h - H_HOVER) / 20) : 0;
    return (h > 15 ? 1.6 : 0) + high + clampd(h - 8, 0, H_HOVER - 8) / 1.95 + clampd(h - H_CONTACT, 0, 5) * 1.35;
}
// And to ease away an offset of d metres, there and slowing: as EASE_PULL and EASE_SLOW have it, near enough.
double easeTime(const AutolandState& k) {
    const double d = std::fmax(std::fabs(k.off[0]), std::fmax(std::fabs(k.off[1]), std::fabs(k.off[2])));
    return d > 1 ? 2 * std::sqrt(d / 0.65) : 0;
}

// What is left from here to the touchdown as the crew reckons it: the seconds, and the delta-v. From the capture's plan, or
// before there is one a little over what the plans from the hold point come to; the schedule, from the fix or from where
// the clock stands on it; a moment's hover; and the descent, all the while holding up the craft's weight at the floor. Not
// known, 0 s, before there is a plan.
struct Left { double time, dv; };
Left leftOf(const AutolandState& k, double t, double h) {
    const double pull = W * W * R, settle = 1, down = downTime(std::fmin(h, k.phase == OC_AL_PH_DESCEND || k.phase == OC_AL_PH_HOVER ? h : k.level > 0 ? k.level : H_HOVER));
    Left L{down, pull * down};
    if (k.phase == OC_AL_PH_DESCEND) return L;
    L.time += settle; L.dv += pull * settle;
    if (k.phase >= OC_AL_PH_FINAL) {   // to the hover point by the clock, or for as long as the offset takes if that is longer
        const double late = k.phase == OC_AL_PH_FINAL || k.phase == OC_AL_PH_CONVERT ? 0 : std::fmax(0.0, easeTime(k) - k.tau);
        L.time += k.tau + late;
        L.dv += autolandSchedule(k.tau).dv + pull * late;
        if (k.level > H_HOVER) L.dv += std::fmin(k.tau, 25.0);   // over the air's top, without what it would have carried: about 25 m/s of it
        return L;
    }
    const double tau = autolandToGo(autolandFixOut());
    L.time += tau; L.dv += autolandSchedule(tau).dv;
    if (k.plan.n == 0 || k.search > 0) return {0, L.dv + 240};
    L.time += std::fmax(0.0, k.planEnd - t);
    for (int i = 0; i < k.plan.n; ++i) {
        const double t0 = std::fmax(k.plan.t[i], t), t1 = k.plan.t[i + 1];
        if (t1 <= t0) continue;
        const double s0 = k.plan.sigma[i] + (k.plan.sigma[i + 1] - k.plan.sigma[i]) * (t0 - k.plan.t[i]) / (t1 - k.plan.t[i]);
        L.dv += (s0 + k.plan.sigma[i + 1]) / 2 * (t1 - t0);
    }
    return L;
}
double propFor(const State& s, double dv) { return (M_DRY + s.prop) * (1 - std::exp(-dv / (ISP * G0))); }

// ---- by place, for a person ---------------------------------------------------------------------------------

// The velocity a person flying the path by hand is to have where the craft is, against the deck (along it, + spinward; up;
// across), with no clock and no memory: down the path at the schedule's speed for the place, and back onto it as the
// reference would be eased; over the pad, still, and then down as the craft settles there. How far on it is, OC_AL_PH_*.
// The accelerations are the path's own there. False where there is no path to be on: the Ring roofed, the craft down, or
// not in the way in to the pad.
struct Cue { double rate[3], acc[3]; double cabin, cabinRate; int phase; };
bool cueAt(const State& s, const Over& o, int pad, Cue* q) {
    if (!ringOpen(s) || !ring.valid || pad < 0 || s.deck.onDeck || s.crashed || s.dock.held) return false;
    const double so = arcTo(o, padAngle(pad));
    if (so > autolandFixOut() + REACH || so < -400 || std::fabs(o.c) > 300 || o.h > 500 || o.h < 0) return false;
    const double tau = autolandToGo(so), off = std::hypot(so, o.c), drift = std::hypot(o.sd, o.cd);
    const Schedule p = autolandSchedule(tau);
    q->phase = so > (OC_AL_DECIDE_M - H_HOVER) / SLOPE ? OC_AL_PH_FINAL : off > 3 || drift > 1 ? OC_AL_PH_CONVERT : OC_AL_PH_DESCEND;
    // near the pad the schedule's speed for the place falls away as the hover's own law has it
    q->rate[0] = so > 0 ? -std::fmax(p.u, std::fmin(K_HP_H * so, 1.0)) : clampd(-K_HP_H * so, 0, V_HOVER_MAX);
    q->acc[0] = so > 0 ? p.a : 0;
    const double over = q->phase == OC_AL_PH_DESCEND ? 0 : easing(o.h - (H_HOVER + SLOPE * std::fmax(so, 0.0)), EASE_SLOW[1]);
    q->rate[1] = SLOPE * (so > 0 ? -p.u : 0) + over;
    q->acc[1] = so > 0 ? SLOPE * p.a : 0;
    if (q->phase == OC_AL_PH_DESCEND) q->rate[1] = -std::fmin(2.0, std::sqrt(V_DOWN * V_DOWN + 2 * A_DESCENT * std::fmax(o.h - H_AIM, 0.0))) * clampd(1.5 - 0.5 * off, 0, 1);
    q->rate[2] = easing(o.c, EASE_SLOW[2]);
    q->acc[2] = 0;
    q->cabin = CABIN * smooth(tau / EASE);
    q->cabinRate = -CABIN * smoothRate(tau / EASE) / EASE;
    return true;
}

// The pad a person's way in is for: the autoland's, chosen or being flown; else the one whose path the craft is on best.
int cuePad(const State& s, const Over& o) {
    const AutolandState& k = s.autoland;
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

// No plan to be had, or none it may fly: the crew says why. Elsewhere than at the hold point it goes there and tries again;
// from there it gives the craft back to the approach's crew, which holds it.
void giveUp(State& s, double t) {
    AutolandState& k = s.autoland;
    k.search = 0;
    k.plan = Flown{};
    if (!k.refused && norm(s.r - holdPoint(t)) > 100) { k.phase = OC_AL_PH_TRANSFER; k.planNext = t + 10; return; }
    if (!k.refused) k.refused = OC_DECK_NO_PLAN;
    k.phase = OC_AL_PH_NONE;
    k.turning = 0;
    s.autoMode = OC_AUTO_APPROACH;
    s.holdValid = 0;
}

}   // namespace

// ---- what others may ask (autoland_internal.h) -------------------------------------------------------------

Schedule autolandSchedule(double tau) {
    const Table& T = table();
    if (!(tau > 0)) return {0, 0, 0, 0};
    const double x = std::fmin(tau / TABLE_DT, TABLE - 1e-9);
    const int i = (int)x;
    const double y = x - i;
    Schedule p;
    p.s = between(T.s[i], T.s[i + 1], T.u[i], T.u[i + 1], y);
    p.u = between(T.u[i], T.u[i + 1], T.a[i], T.a[i + 1], y);
    p.a = slowing(p.s, p.u, leanAt(x * TABLE_DT));
    p.dv = T.dv[i] + (T.dv[i + 1] - T.dv[i]) * y;
    return p;
}

double autolandToGo(double s) {
    const Table& T = table();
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
    const double so = autolandFixOut(), tau = autolandToGo(so);
    const Schedule p = autolandSchedule(tau);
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
    k.flown = 1;
    k.pad = pad;
    k.chosen = chosen;
    k.side = -1;
    k.prop0 = s.prop;
    k.last = toRing(f, thrust);
    beginFinal(k, o);
    return true;
}

void autolandFinal(State& s) { beginFinal(s.autoland, navOf(s, frameAt(timeOf(s)))); }

int autolandByHand(State& c, const Local&, double* throttle) {
    const Frame f = frameAt(timeOf(c));
    const Over o = navOf(c, f);
    Cue q;
    if (!cueAt(c, o, cuePad(c, o), &q)) return OC_AL_PH_NONE;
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

void autolandEngage(State& s, int was) {
    AutolandState& k = s.autoland;
    int no = ringOpen(s) ? landingBarred(s) : OC_AL_NO_ROOFED;
    const double t = timeOf(s);
    const Frame f = frameAt(t);
    const Over o = navOf(s, f);
    const bool riding = ridingWith(o), over = std::fabs(wrap(o.th - A0)) < BETA && std::fabs(o.c) < W2 - 30 && o.h > 0;
    AutolandState n{};   // as it would begin
    n.chosen = k.chosen;
    n.pad = k.chosen ? k.chosen - 1 : nearestPad(o);
    n.side = o.c <= 0 ? -1 : 1;
    n.phase = OC_AL_PH_TRANSFER;
    if (!no && riding) {
        // Turning with the Ring: on the way in to a pad, near enough its path, it is taken from there; over the deck and
        // slow, to a hover over the pad. Anywhere else no approach starts, and the pilot keeps the craft.
        State as = s;
        as.autoland = n;
        as.autoland.phase = OC_AL_PH_NONE;
        const int pad = cuePad(as, o);
        const double so = pad < 0 ? -1 : arcTo(o, padAngle(pad)), fast = pad < 0 ? 0 : -o.sd - autolandSchedule(autolandToGo(so)).u;
        const double up = pad < 0 ? 0 : o.h - (H_HOVER + SLOPE * std::fmax(so, 0.0));
        if (over && norm(o.u) < V_HOVER_MAX) n.phase = OC_AL_PH_HOVER;
        else if (so > 40 && so < autolandFixOut() + REACH && std::fabs(o.c) < JOIN_SIDE && up > -JOIN_LOW && up < JOIN_HIGH && std::fabs(fast) < JOIN_FAST && o.h > 25) {
            n.pad = pad;
            n.phase = OC_AL_PH_FINAL;
        } else if (over && norm(o.u) < 25) n.phase = OC_AL_PH_HOVER;
        else no = over ? OC_DECK_NO_STOP : OC_DECK_NO_RIDING;
    }
    if (!no && !riding && swept(o)) no = OC_DECK_NO_PLAN;
    if (!no) {
        n.level = H_HOVER;
        if (n.phase == OC_AL_PH_FINAL) n.tau = autolandToGo(arcTo(o, padAngle(n.pad)));
        if (s.prop - propFor(s, leftOf(n, t, o.h).dv) < OC_AL_RESERVE_KG) no = OC_AL_NO_RESERVE;
    }
    k.refused = no;
    if (no) { s.autoMode = was; return; }   // refused: whoever was flying still is
    k = n;
    k.flown = 1;
    k.prop0 = s.prop;
    s.deck.pad = k.pad;
    s.deck.refused = OC_DECK_NO_NONE;
    s.deck.phase = OC_DECK_PH_NONE;
    s.deck.still = 0;
    s.deck.v1 = 0;
    s.deck.prop0 = s.prop;
    if (k.phase == OC_AL_PH_TRANSFER) {
        // Planned from here, or by way of the hold point; and so from near the hub on its far side too, among or behind the
        // radiators, which sweep round like the spokes and which a plan knows nothing of.
        const bool behind = o.c > OC_RADIATOR_Y0_M - 60 && o.rho < 2 * OC_RADIATOR_R1_M;
        if (planFromHere(o) && !behind) beginCapture(s, t);
        return;
    }
    k.last = forceNow(s, f) + toRing(f, ringPush(s, t, s.r, s.v, s.q, s.prop > 0 ? s.thr * T_MAX : 0, ringWind(s, t, s.r)));
    if (k.phase == OC_AL_PH_HOVER) {
        k.level = o.h > OC_AL_DECIDE_M - 15 ? WAVE_H : H_HOVER;   // over the air if it is over it now
        takeUp(k, o);
        return;
    }
    beginFinal(k, o);
    // too near the decision point to be on the path by then: to a hover over the pad above the air, and down from there
    if (k.tau < autolandToGo(decideOut()) + JOIN_TIME && outside(offPath(o, arcTo(o, padAngle(k.pad))), DP_UP, DP_SIDE, DP_SPEED)) waveOff(k, o, OC_AL_WO_PATH);
}

void autolandCrew(State& s, const Local& L, double* throttle) {
    AutolandState& k = s.autoland;
    *throttle = 0;
    s.brake = 0;
    s.steer = 0;
    const Frame f = frameAt(timeOf(s));
    const Over o = navOf(s, f);
    const V3 tide = pull(s.r) - pull(f.c);
    if (s.deck.onDeck) {   // down: the drive to idle, the brakes on; the gear takes the weight as the thrust runs down
        s.brake = 1;
        s.gear = 1;
        k.turning = 0;
        idle(s, throttle);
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
        if (t < k.planEnd) {
            V3 r, v, u, du;
            rampedAt(k.plan, t, &r, &v, &u, &du);
            const bool pushing = driving(k, t, norm(u));
            double at, ends;
            V3 way;
            if (!k.coasted && t > k.plan.t0 + k.quiet + 2 && !pushing) { k.coasted = 1; k.phase = OC_AL_PH_CAPTURE; k.planNext = t; }
            // made again coasting, more often with the push near, but not once it is about to come; and in the push only
            // if the craft is off it
            if (k.coasted && t >= k.planNext) {
                const bool off = norm(r - o.p) > OFF_PLAN_R || norm(v - o.u) > OFF_PLAN_V, soon = nextPush(k.plan, t, &at, &way, &ends);
                if (off || (!pushing && soon && at - t > T_SETTLED)) {
                    // Off its plan in the coast with none to be had to the same end: chosen afresh, as from anywhere inside the wheel.
                    if (!captureAgain(s, t) && off && !pushing && k.planEnd - t > T_DOWN) { beginCapture(s, t); return; }
                    k.planNext = t + (pushing ? 1 : at - t < T_SOON ? REPLAN_SOON : REPLAN);
                }
            }
            flyPlan(s, L, f, o, t, throttle);
            return;
        }
        // At its end the craft is at the fix. If it is nowhere near, nothing it could do from there is an approach: the pilot is
        // given it, on the deck's hold, and told that no plan was found.
        const Off e = offPath(o, arcTo(o, padAngle(k.pad)));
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
        const Off e = offPath(o, so);
        int why = outside({e.up - k.off[1], e.side - k.off[2], e.fast + k.offV[0]}, OFF_UP, OFF_SIDE, OFF_SPEED);
        if (!why && k.phase == OC_AL_PH_FINAL && so <= decideOut()) {   // the decision point
            why = outside(e, DP_UP, DP_SIDE, DP_SPEED);
            if (!why) k.phase = OC_AL_PH_CONVERT;
        }
        if (why) waveOff(k, o, why);
    }
    s.gear = 1;
    const double off = std::hypot(so, o.c), speed = norm(o.u);
    if ((k.phase == OC_AL_PH_CONVERT || k.phase == OC_AL_PH_WAVEOFF) && std::hypot(off, o.h - k.level) < 3 && speed < 1) {
        k.phase = OC_AL_PH_HOVER;
        k.calm = 0;
    }
    if (k.phase == OC_AL_PH_HOVER) {   // a second settled: down
        k.calm = off < DESCENT_BOX && std::fabs(o.h - k.level) < 1 && speed < 0.3 ? k.calm + 1 : 0;
        if (k.calm >= 50) k.phase = OC_AL_PH_DESCEND;
    }
    const Want w = wantNow(k);
    double fb[3];
    hold(w, o, so, fb);
    if (k.phase == OC_AL_PH_DESCEND) {
        // The deck crew's descent (deck.cpp, deckCrew): over the pad's centre and still across it, down its profile; else
        // no lower than the gate until it is; a metre under the gate committed, the last metres flown on the velocity
        // alone. Its beginning is spread out: no more than A_SINK, and slewed as the rest is.
        const double drift = std::hypot(o.us, o.u.y);
        const bool low = o.h < GATE_H - 1;
        const bool down = (off < DESCENT_BOX && drift < 0.15) || (low && off < 2 * DESCENT_BOX);
        const double fast = 2 + clampd((o.h - H_HOVER) * 0.1, 0, 2);   // m/s: 2 from the hover, up to 4 from a wave-off's
        const double profile = std::sqrt(V_DOWN * V_DOWN + 2 * A_DESCENT * std::fmax(o.h - H_AIM, 0.0));
        const double sink = down ? std::fmin(fast, profile) : clampd(K_HP * (o.h - GATE_H), -1, 2);
        const double ease = down && profile < fast && sink > V_DOWN ? A_DESCENT * clampd(-o.hd / sink, 0, 1.5) : 0;
        fb[1] = clampd(K_HV * (-sink - o.hd) + ease, -A_SINK, 4) - w.acc[1];
        const double kp = low && down ? 0 : 2 * K_HP_H, most = down ? descentDrift(o.h) : 0.5;
        fb[0] = K_HV_H * (-clampd(kp * so, -most, most) - o.sd) - w.acc[0];
        fb[2] = K_HV_H * (-clampd(kp * o.c, -most, most) - o.cd) - w.acc[2];
    }
    ride(s, L, f, o, tide, w, fb, throttle);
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
    const int pad = flying ? k.pad : cuePad(s, o);
    Cue q;
    const bool cue = cueAt(s, o, pad, &q);
    if (pad >= 0 && (flying || cue || k.phase == OC_AL_PH_LANDED)) {
        const double so = arcTo(o, padAngle(pad)), c = std::cos(GLIDE), sn = std::sin(GLIDE), scale = o.rho / R;
        const Schedule p = autolandSchedule(autolandToGo(so));
        const Off e = offPath(o, so);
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
    if (!k.flown && !k.chosen) return;
    const double v[] = {(double)k.phase, (double)k.refused, (double)k.flown, (double)k.pad, (double)k.chosen, (double)k.waved, (double)k.calm, k.prop0, k.tau, k.level,
                        k.off[0], k.off[1], k.off[2], k.offV[0], k.offV[1], k.offV[2], k.offA[0], k.offA[1], k.offA[2], k.fb[0], k.fb[1], k.fb[2],
                        k.last.x, k.last.y, k.last.z, k.att.w, k.att.x, k.att.y, k.att.z, k.turn.x, k.turn.y, k.turn.z, (double)k.turning,
                        (double)k.plan.n, k.plan.t0, k.plan.tf, k.plan.cost, k.planEnd, k.planNext, k.quiet, (double)k.side, (double)k.coasted,
                        (double)k.planSolves, (double)k.planFails, (double)k.planStatus, (double)k.search, k.gsA, k.gsB, k.gsC, k.gsD, k.gsJc, k.gsJd,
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
