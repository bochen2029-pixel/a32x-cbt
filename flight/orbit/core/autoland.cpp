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

#include "autoland_internal.h"
#include "deck_internal.h"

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
// comfort: what a passenger is asked to take. A lift's jerk is about 1 to 2 m/s3, a train's braking under 1.
const double EASE_JERK = 0.6;        // m/s3: taking up a new path is spread over long enough to keep about to this
const double EASE_T_MIN = 3, EASE_T_MAX = 8;   // s
const double FB_JERK[3] = {0.6, 1.0, 0.4};     // m/s3: the feedback's, along, up, across
const double A_SINK = 0.5;           // m/s2: the descent from the hover begins no harder than this
const double TURN_RATE = 5 * D2R, TURN_ACC = 3 * D2R, K_TURN = 2;   // rad/s, rad/s2, 1/s: the cabin's turns
const double A_SIDE = 0.35;          // m/s2 sideways that the small thrusters give, before the craft banks for more
const double THRUST_MOST = 0.9;      // of the drive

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
double pushOn(double s, double u, double a) {   // m/s2: the thrust per kilogram there
    const double rho = R - (H_HOVER + SLOPE * s), psid = W - u / R;
    return std::hypot(SLOPE * a + rho * psid * psid, rho * a / R + 2 * SLOPE * u * psid);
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
            const double p0 = pushOn(s, u, a1);
            s += (u1 + 2 * u2 + 2 * u3 + u4) * h / 6;
            u += (a1 + 2 * a2 + 2 * a3 + a4) * h / 6;
            dv += (p0 + pushOn(s, u, slowing(s, u, l2))) * h / 2;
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

// A step on: the clock, and the offset, which goes to nothing as three equal lags in a row do (its place, rate and
// acceleration are all whatever they were at the start), exactly.
void tick(AutolandState& k) {
    k.tau = std::fmax(0.0, k.tau - OC_DT);
    const double b = 1 / k.offT, e = std::exp(-b * OC_DT), t = OC_DT;
    for (int i = 0; i < 3; ++i) {   // x = (c0 + c1 t + c2 t^2) e^-bt
        const double c0 = k.off[i], c1 = k.offV[i] + b * c0, c2 = (k.offA[i] + 2 * b * k.offV[i] + b * b * c0) / 2;
        const double p = c0 + t * (c1 + t * c2), pd = c1 + 2 * c2 * t, pdd = 2 * c2;
        k.off[i] = p * e;
        k.offV[i] = (pd - b * p) * e;
        k.offA[i] = (pdd - 2 * b * pd + b * b * p) * e;
    }
}

// The reference taken up from the craft as it is: its place, its velocity and the acceleration last asked of it, all
// against the path, to be eased to nothing slowly enough that the jerk of it stays about EASE_JERK.
void takeUp(AutolandState& k, const Over& o) {
    const Want w = pathNow(k);
    const double fr = dot(k.last, o.out), ft = dot(k.last, o.spin);
    const double at[3] = {arcTo(o, padAngle(k.pad)), o.h, o.c}, rate[3] = {o.sd, o.hd, o.cd};
    const double acc[3] = {(ft + 2 * o.hd * o.psid) * R / std::fmax(o.rho, 1.0), -fr - o.rho * o.psid * o.psid, k.last.y};   // forceFor turned round
    double T = EASE_T_MIN;
    for (int i = 0; i < 3; ++i) {
        k.off[i] = at[i] - w.at[i];
        k.offV[i] = rate[i] - w.rate[i];
        k.offA[i] = acc[i] - w.acc[i];
        k.fb[i] = 0;
        // the jerk it starts with is 3 a / T + 3 v / T^2 + x / T^3: each part of it no more than a third of EASE_JERK
        T = std::fmax(T, std::fmax(std::cbrt(3 * std::fabs(k.off[i]) / EASE_JERK),
                                   std::fmax(std::sqrt(9 * std::fabs(k.offV[i]) / EASE_JERK), 9 * std::fabs(k.offA[i]) / EASE_JERK)));
    }
    k.offT = std::fmin(T, EASE_T_MAX);
}

// ---- the craft ------------------------------------------------------------------------------------------

// The air's push on the craft as the crew reckons it (m/s2, ECI), from the air it knows the law of and its own
// velocity against the floor; fed forward, so that the feedback need not find it.
V3 airPush(const State& s, const Frame& f, const Over& o) {
    if (!ringOpen(s)) return {0, 0, 0};
    double air[OC_AIR_FIELDS];
    oc_ring_air(o.h, o.c, air);
    const V3 vb = irot(s.q, fromRing(f, o.u));
    const double tas = norm(vb);
    if (air[OC_AIR_RHO] <= 0 || tas < 0.5) return {0, 0, 0};
    double cl, cd;
    liftDrag(std::atan2(vb.z, vb.x), tas / air[OC_AIR_SOUND], &cl, &cd);
    const V3 along = vb * (1 / tas), lift = unit(cross(V3{0, 1, 0}, along));
    const V3 push = along * -cd + lift * cl + V3{0, CY_BETA * std::asin(clampd(vb.y / tas, -1, 1)), 0};
    return rot(s.q, push * (0.5 * air[OC_AIR_RHO] * tas * tas * S_REF / (M_DRY + s.prop)));
}

// The cabin turned toward an attitude that itself turns at rate (rad/s, ECI): no faster than TURN_RATE besides, its rate
// changing no faster than TURN_ACC, slowing in time to stop there.
void turnTo(State& s, const Local& L, Q want, V3 rate) {
    AutolandState& k = s.autoland;
    if (!k.turning) { k.att = s.q; k.turn = rot(s.q, s.w) - rate; k.turning = 1; }
    Q e = qmul(want, qconj(k.att));
    if (e.w < 0) e = {-e.w, -e.x, -e.y, -e.z};
    const V3 v{e.x, e.y, e.z};
    const double sn = norm(v), angle = 2 * std::atan2(sn, e.w);
    const double fast = std::fmin(TURN_RATE, std::fmin(K_TURN * angle, std::sqrt(TURN_ACC * angle)));
    const V3 change = (sn > 1e-12 ? v * (fast / sn) : V3{0, 0, 0}) - k.turn;
    const double much = norm(change), most = TURN_ACC * OC_DT;
    k.turn = k.turn + (much > most ? change * (most / much) : change);
    const V3 w = rate + k.turn;
    const double wm = norm(w), half = wm * OC_DT / 2;
    if (wm > 1e-12) { const V3 ax = w * (std::sin(half) / wm); k.att = qunit(qmul(Q{std::cos(half), ax.x, ax.y, ax.z}, k.att)); }
    rateLoop(s, L, ratesToward(s, k.att, 2.5, 0.4) + irot(s.q, w));
}

// The step's commands: the reference's accelerations with the feedback fbWant asks for, slewed; the force that gives
// them in the turning frame, less the air's; and that force from the drive and the small thrusters, the cabin nose up
// by the reference's angle and wings level.
void ride(State& s, const Local& L, const Frame& f, const Over& o, V3 tide, const Want& w, const double* fbWant, double* throttle) {
    AutolandState& k = s.autoland;
    double acc[3];
    for (int i = 0; i < 3; ++i) {
        k.fb[i] += clampd(fbWant[i] - k.fb[i], -FB_JERK[i] * OC_DT, FB_JERK[i] * OC_DT);
        acc[i] = w.acc[i] + k.fb[i];
    }
    const V3 all = forceFor(o, f, acc[0], acc[1], acc[2], tide);
    k.last = toRing(f, all);
    V3 push3 = all - airPush(s, f, o);
    const double most = THRUST_MOST * T_MAX / (M_DRY + s.prop), much = norm(push3);
    if (much > most) push3 = push3 * (most / much);
    const V3 up = fromRing(f, o.out * -1.0), ahead = fromRing(f, o.spin * -1.0);
    const double c = std::cos(w.cabin), sn = std::sin(w.cabin);
    const V3 nose = ahead * c + up * sn, top = up * c - ahead * sn;
    const V3 drive = push3 - f.y * clampd(dot(push3, f.y), -A_SIDE, A_SIDE);
    const Jet jet = allocate(s, drive, nose, top, 15 * D2R);
    push(s, push3, jet.nozzle, throttle);
    turnTo(s, L, jet.attitude, f.y * (o.psid - w.cabinRate));   // nose up is a turn against the Ring's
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
    k = AutolandState{};
    k.flown = 1;
    k.pad = pad;
    k.prop0 = s.prop;
    k.last = toRing(f, thrust);
    beginFinal(k, o);
    return true;
}

// ---- the hooks ------------------------------------------------------------------------------------------

void autolandReset(State& s) {
    s.autoland = AutolandState{};
    s.autoland.pad = -1;
    s.autoland.offT = EASE_T_MIN;
}

void autolandEngage(State& s, int was) {
    s.autoland.refused = ringOpen(s) ? OC_AL_NO_BUILT : OC_AL_NO_ROOFED;
    s.autoMode = was;   // refused: whoever was flying still is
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
    const double so = arcTo(o, padAngle(k.pad));   // m of arc out from the pad
    if (k.phase == OC_AL_PH_FINAL || k.phase == OC_AL_PH_CONVERT) {
        const Off e = offPath(o, so);
        int why = outside(e, OFF_UP, OFF_SIDE, OFF_SPEED);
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
        const double profile = std::sqrt(V_TD * V_TD + 2 * A_DESCENT * std::fmax(o.h - H_AIM, 0.0));
        const double sink = down ? std::fmin(fast, profile) : clampd(K_HP * (o.h - GATE_H), -1, 2);
        const double ease = down && profile < fast && sink > V_TD ? A_DESCENT * clampd(-o.hd / sink, 0, 1.5) : 0;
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
    out[OC_AL_PAD] = k.pad;
    out[OC_AL_REFUSED] = k.refused;
    out[OC_AL_WAVED] = k.waved;
    out[OC_AL_PROP_USED] = k.flown ? k.prop0 - s.prop : 0;
    if (!ring.valid || !k.flown) return;
    const Frame f = frameAt(timeOf(s));
    const Over o = overOf(s.r, s.v, f);
    const double so = arcTo(o, padAngle(k.pad)), c = std::cos(GLIDE), sn = std::sin(GLIDE);
    const Schedule p = autolandSchedule(autolandToGo(so));
    const Off e = offPath(o, so);
    out[OC_AL_TO_GO] = so;
    out[OC_AL_GS_M] = e.up;
    out[OC_AL_LOC_M] = e.side;
    out[OC_AL_SPEED] = -o.us * c - o.hd * sn;
    out[OC_AL_SPEED_REF] = p.u * (o.rho / R * c + SLOPE * sn);
    out[OC_AL_HEIGHT] = o.h;
    out[OC_AL_SINK] = -o.hd;
    out[OC_AL_PULL] = o.rho > 1 ? (o.us + W * o.rho) * (o.us + W * o.rho) / (o.rho * G0) : 0;
}

void autolandHash(const State& s, unsigned& h) {
    const AutolandState& k = s.autoland;
    if (!k.flown) return;
    const double v[] = {(double)k.phase, (double)k.refused, (double)k.flown, (double)k.pad, (double)k.waved, (double)k.calm, k.prop0, k.tau, k.level,
                        k.off[0], k.off[1], k.off[2], k.offV[0], k.offV[1], k.offV[2], k.offA[0], k.offA[1], k.offA[2], k.offT, k.fb[0], k.fb[1], k.fb[2],
                        k.last.x, k.last.y, k.last.z, k.att.w, k.att.x, k.att.y, k.att.z, k.turn.x, k.turn.y, k.turn.z, (double)k.turning};
    hashDoubles(h, v, sizeof v / sizeof v[0]);
}

}   // namespace oc

extern "C" {
const double* oc_autoland_out(void) { return oc::out; }
int oc_autoland_out_len(void) { return OC_AL_COUNT; }
}
