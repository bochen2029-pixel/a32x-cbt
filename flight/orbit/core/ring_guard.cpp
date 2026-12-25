// ring_guard.cpp — the guard (orbit_guard.h) where the Ring is what there is to fly into: its floor, its walls and terraces, the
// yokes, the spokes, the hub and what stands on it. guard.cpp has the ground's half, and hands the watch over near the Ring.
//
// The promise is guard.cpp's: a state is safe if a recovery flown from it stays clear all the way. The pilot's step is taken if it
// leads to a safe state; if not, the recovery's step is, whose path was found clear a step ago. What differs is how the question is
// asked. Near the Ring nothing is modelled: the recovery is flown ahead by the core itself, on a copy of the state, step by step, with
// the wind there will be, and the core's own contacts (dock.cpp, deck.cpp) say whether it struck anything. So the path it flies is
// the path it looked at.
//
// Its recoveries, the first that serves:
//   DRIFT   cut the drive and coast: nothing is in the way for 25 s. Most of the time, away from the floor, this is it.
//   WING    over the open floor, fast, nose first and against the spin: the lift turned upright and pulled, and on round the band on
//           the wing, which it can do as long as anyone likes.
//   STAND   over the floor: stop with it, on the drive swung down, and hover there. The height first, then the walls, then the rest.
//   RISE    the same from any way up: the drive turned straight up by the shortest turn, and the swivel swung down as it stands on it.
//   SETTLE  the same, and down onto it: a hover empties the tank at 16 kg/s, and a landing has to be over before that.
//   HALT    to rest among the stars, at a place that nothing sweeps through as the Ring turns.
//   AWAY    too fast to stop: the whole drive square to the way it goes, until it coasts clear.
//
// A docking at the port and a touchdown on the floor that the gear bears are contacts the core bears, and so are let happen. MIT.
#include "deck_internal.h"
#include "tv_internal.h"

#include <cmath>
#include <cstring>

namespace oc {
namespace {

using namespace deck;

enum { DRIFT = 0, STAND = 1, SETTLE = 2, HALT = 3, AWAY = 4, WING = 5, RISE = 6, ROLL = 7 };
struct Way { int kind; V3 to; double turn; };

// ---- chosen -----------------------------------------------------------------------------------------------------------

const double NEAR_M = 8000;                 // m from the centre: here the Ring has the watch,
const double COMING_S = 40;                 // and from as many seconds further out as the craft comes in at
const double ROOM = 25;                     // m: a ball about the craft, whichever way it lies (22 m to its furthest point), and three over
const double EASE = 2.8;                     // m of that, and half of what follows, that a way already chosen may use up: found clear by just the margin, it
                                            // would else be given up a moment later for a centimetre
const double COAST_S = 25;                  // s a coasting craft is followed for: more than a spoke takes to come round (23.6), and time enough to stop or
                                            // to get out of the way of what lies beyond
const double FAR_S = 300;                   // s: and one that could no longer stop with what is in its tank: nothing would get that out of the way later
const double STAND_M = 22;                  // m over the floor it climbs to before it stands
const double WALL_M = 1.0, FLOOR_M = 0.5;   // m: how near it lets its own path come to what stands, and to the floor
const double FEET_M = 0.25;                 // m: and its feet to a floor that would not bear them
const double GAIN = 10;                     // 1/s: the rates after what is asked (guard.cpp's)
const double QUICK = 1.6, STOPS = 0.65;     // rad/s: how fast it turns the craft at most; and the share of what each axis can do that it counts on to stop that
const double WIDE = 45;                     // m: how much room about that ball it can tell
const double SLOW = 4;                      // m/s: slower than this, by the hub, the small thrusters stop it as it lies, in 16 m at the most
const double SMALL = -1;                    // a HALT's turn that says so
const double LANES = OC_RING_LAND_M - 60;   // m from the middle within which it stands
const double PITCH_MOST = 40 * D2R;         // how far it raises the nose over the floor to push up with the drive before that has swung down
const int MOST = 600;                       // steps a recovery is followed for at most. One that is clear for all that time and ends in good
                                            // order serves too: long before it could strike what lies beyond, it is looked at again
const int ROLLS = 200;                      // and one on its wheels: settled by then, and the rest of the way the brakes take is arithmetic
const int TRIES = 4;                        // other ways tried when the one it has does not serve, a look: the next look goes on from there
const int BUDGET = 1500;                    // and steps flown ahead in one look, but for the way that is being tried when they are gone
const int LEAVE = 5;                        // steps the pilot is left alone for at most, near anything
const int EVERY = 10;                       // steps between the moments at which a craft on its way out is asked whether it would coast clear, by the flight's
                                            // own count: a gap between two spokes is open only so long, and a later look must find it where the first did
const int AGAIN = 5;                        // steps between the looks at a recovery as it is flown
const int TRUST = 25;                       // steps of the pilot's own hands, as they are, that must be safe before they have the craft back

double all(const State& s) { return s.prop > 0 ? T_MAX / (M_DRY + s.prop) : 0; }   // m/s2: the whole drive

// For how long a coast must be clear to be safe, s.
double followed(const State& s, double speed) { return ISP * G0 * std::log1p(s.prop / M_DRY) > 1.2 * speed + 60 ? COAST_S : FAR_S; }

// ---- turning the craft ---------------------------------------------------------------------------------------------------

// At these body rates, on everything it has: the bells, the fins, the small thrusters and the jets (tv.cpp), that mode on or not.
void turnAt(State& s, const Local& L, V3 w) {
    const V3 off = w - s.w;
    tv::turn(s, L, V3{IXX * off.x, IYY * off.y, IZZ * off.z} * GAIN + cross(s.w, V3{IXX * s.w.x, IYY * s.w.y, IZZ * s.w.z}));
}

// What it can turn the craft with about each axis now, rad/s2 (tv.cpp, reachOf). It is little with the drive swung down, when the
// bells turn it hardly at all: 0.34 in roll and 0.17 in pitch in a hover, against 1.6 in pitch with the whole drive aft. (Counting on
// 0.7 for all, the first hover this flew swung from side to side until it fell.)
V3 grips(const State& s, const Local& L) {
    const double T = s.prop > 0 ? s.thr * T_MAX : 0, k = std::sin(tv::GIMBAL_MAX), fwd = std::cos(s.nozzle), down = tv::BELL_DOWN * std::sin(s.nozzle), kq = L.qbar * S_REF;
    const V3 fins = surfaceGrip(L.alpha, L.beta, L.mach);
    return {RCS_ANG[0] + ROLL_POST_ANG * s.thr + (tv::BELL_OUT * T * fwd * k + kq * SPAN * CL_CTRL * fins.x) / IXX,
            RCS_ANG[1] + LIFT_JET_ANG * s.thr * std::sin(s.nozzle) + (tv::BELL_AFT * T * fwd * k + kq * CHORD * CM_CTRL * fins.y) / IYY,
            RCS_ANG[2] + (tv::BELL_AFT * T * std::hypot(fwd, down) * k + kq * SPAN * CN_CTRL * fins.z) / IZZ};
}
double rateFor(double angle, double grip) { return std::copysign(std::fmin(QUICK, std::fmin(2.5 * std::fabs(angle), std::sqrt(2 * STOPS * grip * std::fabs(angle)))), angle); }

// The rates that turn the craft by a turn, rad about each body axis.
V3 ratesFor(const State& s, const Local& L, V3 turn) {
    const V3 g = grips(s, L);
    return {rateFor(turn.x, g.x), rateFor(turn.y, g.y), rateFor(turn.z, g.z)};
}

// The rates toward an attitude, the short way, body axes; and how far it is, rad.
V3 toward(const State& s, const Local& L, Q want, double* angle) {
    Q e = qmul(qconj(s.q), want);
    if (e.w < 0) e = {-e.w, -e.x, -e.y, -e.z};
    const V3 v{e.x, e.y, e.z};
    const double n = norm(v);
    *angle = 2 * std::atan2(n, e.w);
    return n > 1e-9 ? ratesFor(s, L, v * (*angle / n)) : V3{0, 0, 0};
}

// ---- the recoveries -------------------------------------------------------------------------------------------------------

// What stands under the craft over the floor, m: a terrace or a wall's top, with the wings' reach.
double under(const State& s, const Over& o) {
    const double c = std::fabs(o.c) + 12;
    if (!ringOpen(s) || c < OC_RING_LAND_M || std::fabs(wrap(o.th - A0)) < BETA) return 0;
    const int k = (int)((c - OC_RING_LAND_M) / OC_TERRACE_WIDE_M) + 1;
    return k > OC_TERRACES ? OC_RING_FLOOR_M - OC_RING_RIM_M : k * OC_TERRACE_TALL_M;
}

// What is wanted of the drive over the floor, m/s2, ECI: to stop with it at STAND_M or over, or to go down onto it. The height
// first; what is over goes to the rest. now: with what the small thrusters are to make up besides; high: how much of it is up.
// How fast it lets the craft down h m over what is under it, m/s: 8 near the floor, and faster the higher it is. (At 8 all the way a
// craft that began down from 1,670 m hung on the drive for three minutes, and ran dry 980 m up.)
const double SINK = 8, SINK_MOST = 32, SINK_FROM = 60, SINK_GROWS = 0.08;   // m/s, m/s, m, 1/s
double sinkAt(double h) { return clampd(SINK + SINK_GROWS * (h - SINK_FROM), SINK, SINK_MOST); }
double sinkTime(double h) {   // s from there to 15 m up
    const double fast = SINK_FROM + (SINK_MOST - SINK) / SINK_GROWS;
    return std::fmax(0.0, std::fmin(h, SINK_FROM) - 15) / SINK + (h > SINK_FROM ? std::log(sinkAt(std::fmin(h, fast)) / SINK) / SINK_GROWS : 0) + std::fmax(0.0, h - fast) / SINK_MOST;
}
// And with too little left for that: it falls, and brakes late, at HURRY over its weight, which is the least a landing can cost but for
// some margin. (After a climb away from a wall on the last of the tank it came down at the pace above, and ran dry 150 m up.)
const double HURRY = 8, HURRY_MOST = 60, HURRY_FROM = 30;   // m/s2, m/s, m
double sinkShort(double h) { return std::fmin(HURRY_MOST, SINK + std::sqrt(2 * HURRY * std::fmax(0.0, h - HURRY_FROM))); }
double toLand(const State& s, const Over& o);
V3 wantedOver(const State& s, const Frame& f, const Over& o, bool down, V3* now, double* high) {
    const double most = all(s), h = o.h - under(s, o);
    const V3 up = fromRing(f, o.out * -1.0), tide = pull(s.r) - pull(f.c);
    double wh = down ? -clampd(0.45 * (h - H_CONTACT) + 0.3, 0.3, s.prop < toLand(s, o) ? sinkShort(h) : sinkAt(h)) : h < STAND_M ? clampd(0.6 * (STAND_M - h), 0, 8) : 0;
    if (!down && ringOpen(s)) {   // not at the yokes' height: down under them, or up over
        const double low = R - OC_YOKE_R1_M - 65, high_ = R - OC_YOKE_R0_M + 65, mid = R - (OC_YOKE_R0_M + OC_YOKE_R1_M) / 2;
        if (o.h > low && o.h < mid) wh = -clampd(0.3 * (o.h - low), 0, 8);
        else if (o.h >= mid && o.h < high_) wh = clampd(0.3 * (high_ - o.h), 0, 8);
    }
    const double hdd = clampd(2.0 * (wh - o.hd), -5, 2 * most);
    const double edge = std::fabs(o.c) - LANES, wc = edge > 0 ? -std::copysign(std::fmin(8.0, 0.3 * edge), o.c) : 0;
    // along: roofed, the deck has ends, so harder, and back from them; in the open Ring there is all the way round to stop in
    const double pos = arcTo(o, A0), end = std::fabs(pos) - (R * BETA - 110), hard = ringOpen(s) ? 4 : 9;
    const double ws = !ringOpen(s) && end > 0 ? -std::copysign(std::fmin(8.0, 0.3 * end), pos) : 0;
    const double cdd = clampd(0.6 * (wc - o.cd), -8, 8), sdd = clampd(0.5 * (ws - o.sd), -hard, hard);
    const Asked a = lessAir(s, forceFor(o, f, sdd, hdd, cdd, tide), f.y * o.psid);
    *now = a.now;
    *high = clampd(dot(a.drive, up), 0, most);
    V3 side = a.drive - up * dot(a.drive, up);
    const double room = std::sqrt(std::fmax(0.0, most * most - *high * *high)), asks = norm(side);
    return up * *high + (asks > room ? side * (room / asks) : side);
}

// The throttle for that force with the drive where it points now, the height served first; no less than turn, while there is far to turn.
double throttleFor(const State& s, V3 want, V3 up, double high, double angle, double turn) {
    const double most = all(s);
    if (most <= 0) return 0;
    const V3 axis = rot(s.q, thrustAxis(s.nozzle));
    double thr = dot(want, axis) / most;
    if (dot(axis, up) > 0.2) thr = std::fmax(thr, high / (most * dot(axis, up)));
    return clampd(std::fmax(thr, turn * clampd(angle / 0.5 - 0.2, 0, 1)), 0, 1);
}
void restOf(State& s, V3 now) {   // what the drive does not give of it, the small thrusters, as far as they go
    const V3 rest = irot(s.q, now) - thrustAxis(s.nozzle) * (s.thr * all(s));
    s.rcs = {clampd(rest.x, -RCS_ACC, RCS_ACC), clampd(rest.y, -RCS_ACC, RCS_ACC), clampd(rest.z, -RCS_ACC, RCS_ACC)};
}

// Over the floor: stopped with it and held up on the drive, swung down, the craft level. Down: and let down onto it.
double stand(State& s, const Local& L, const Frame& f, const Over& o, const Way& w, double* throttle) {
    const double h = o.h - under(s, o);
    const bool down = w.kind == SETTLE;
    const V3 up = fromRing(f, o.out * -1.0), spin = f.y * o.psid;
    V3 now;
    double high;
    V3 side = wantedOver(s, f, o, down, &now, &high);
    side = side - up * high;
    // the nose the way it points over the floor, or would come down to
    const V3 nose = rot(s.q, {1, 0, 0}), belly = rot(s.q, {0, 0, 1});
    V3 x0 = nose - up * dot(nose, up);
    if (norm(x0) < 0.15) { x0 = belly * (dot(nose, up) > 0 ? 1.0 : -1.0); x0 = x0 - up * dot(x0, up); }
    x0 = unit(x0);
    const V3 z0 = up * -1.0, y0 = cross(z0, x0);
    // near the floor no more lean than leaves the tail, the wingtips and the wheels off it
    const double back = std::fmax(-dot(side, x0), 0.0) / std::fmax(high, 1.0), over = std::fabs(dot(side, y0)) / std::fmax(high, 1.0);
    const double reaches = std::fmax(17.8 * back + 1.3 * over, 14.0 * back + 9.0 * over), free = std::fmax(h - 1.05 - 1.5, 0.0);
    if (reaches > free) side = side * (free / reaches);
    const V3 want = up * high + side, lean = up * std::fmax(high, 0.4 * o.rho * o.psid * o.psid) + side;   // what the air carries it need not, but it stands to it no less upright
    const V3 t = unit(lean);
    V3 yb = y0 - t * dot(t, y0);
    yb = norm(yb) > 1e-6 ? unit(yb) : y0;
    V3 xb = unit(x0 - yb * dot(x0, yb)), zb = cross(xb, yb);
    const double g = std::atan2(-dot(t, zb), dot(t, xb));      // how far over the nose the force lies
    // pitched so that the drive, as its swivel stands now, pushes that way; as far as the tail leaves room for, and the nose
    const double raise = std::fmin(L.qbar > 1500 ? 20 * D2R : PITCH_MOST, std::asin(clampd((h - 1.05 - 1.5) / 17.8, 0.0, 1.0))), lower = std::fmin(20 * D2R, std::asin(clampd((h - 2.0) / 18.0, 0.0, 1.0)));
    const double pitch = clampd(g - s.nozzle, -lower, raise);
    xb = rotateAbout(xb, yb, pitch);
    zb = rotateAbout(zb, yb, pitch);
    double angle;
    const V3 rates = toward(s, L, fromAxes(xb, yb, zb), &angle);
    s.nozzleCmd = NOZZLE_MAX;
    *throttle = throttleFor(s, want, up, high, angle, w.turn);
    turnAt(s, L, rates + irot(s.q, spin));
    restOf(s, now);
    if (down || h < 8) s.gear = 1;
    s.brake = 0;
    s.steer = 0;
    return angle;
}

// The same from any way up. The drive's axis lies in the craft's plane of symmetry, so with that turned straight up, by the shortest
// turn there is, the wings are level however it began; and as the swivel swings down the nose comes down with it to a hover. It
// stands on its tail on the way, so it needs the room.
double rise(State& s, const Local& L, const Frame& f, const Over& o, const Way& w, double* throttle) {
    const V3 up = fromRing(f, o.out * -1.0), spin = f.y * o.psid;
    V3 now;
    double high;
    const V3 want = wantedOver(s, f, o, false, &now, &high), t = irot(s.q, unit(up * std::fmax(high, 0.5 * all(s)) + (want - up * high))), axis = thrustAxis(s.nozzle);
    const double angle = std::acos(clampd(dot(axis, t), -1, 1));
    V3 about = cross(axis, t);
    about = norm(about) > 1e-6 ? unit(about) : V3{0, 1, 0};
    s.nozzleCmd = angle < 0.5 ? NOZZLE_MAX : s.nozzle;   // not before it is nearly there: the bells turn the craft hard only with the drive aft
    turnAt(s, L, ratesFor(s, L, about * angle) + irot(s.q, spin) + (angle < 0.5 && s.nozzle < NOZZLE_MAX - 0.01 ? V3{0, -NOZZLE_RATE, 0} : V3{0, 0, 0}));
    *throttle = throttleFor(s, want, up, high, angle, w.turn);
    restOf(s, now);
    s.brake = 0;
    s.steer = 0;
    return angle;
}

// On its wing over the open floor: the lift turned the way that is wanted of it, up and a little toward the middle, no more of it than
// the wing gives short of its stall; the drive aft, for the speed. Low it climbs, high it comes down into the air again.
const double WING_ALPHA = 16 * D2R, WING_MS = 95;
double wing(State& s, const Local& L, const Frame& f, const Over& o, const Way& w, double* throttle) {
    const V3 up = fromRing(f, o.out * -1.0), go = rot(s.q, unit(L.vAirBody));   // through the air
    const double h = o.h - under(s, o), wh = h < 14 ? 5 : clampd(0.25 * (28 - h), -2, 4);
    const double felt = dot(ringPush(s, timeOf(s), s.r, s.v, s.q, 0), up) - o.rho * o.psid * o.psid;   // m/s2: how fast that is changing already
    const double lift = o.rho * o.psid * o.psid + clampd(1.6 * (wh - o.hd - 0.6 * felt), -4, 18);   // eased off before it is there: the nose follows by half a second
    const double edge = std::fabs(o.c) - LANES + 80, wc = edge > 0 ? -std::copysign(std::fmin(6.0, 0.15 * edge), o.c) : 0;
    V3 want = up * std::fmax(lift, 1.0) + f.y * clampd(0.5 * (wc - o.cd), -6, 6);
    want = want - go * dot(want, go);
    const double per = std::fmax(tv::wingsGive(s, L, 0.12) / 0.12, 5.0), alpha = clampd(norm(want) / per, 0.0, WING_ALPHA);
    const V3 back = unit(want), side = cross(go, back) ;   // its back to the lift; the right wing where that leaves it
    const V3 nose = go * std::cos(alpha) + back * std::sin(alpha), belly = go * std::sin(alpha) - back * std::cos(alpha);
    double angle;
    const V3 rates = toward(s, L, fromAxes(nose, side, belly), &angle);
    turnAt(s, L, rates + irot(s.q, f.y * o.psid));
    s.nozzleCmd = 0;
    const double speed = L.tas, thr = 0.04 + 0.03 * (WING_MS - speed) + (norm(want) / per > WING_ALPHA ? 0.4 : 0);
    *throttle = clampd(std::fmax(thr, angle > 0.3 ? w.turn : 0.0), 0, 1);
    s.rcs = {0, 0, 0};
    return angle;
}

// This acceleration, m/s2, ECI, in the open: the craft turned the shortest way that brings the drive onto it, and the swivel swung
// the way that helps.
void thrust(State& s, const Local& L, V3 a, double turn, double* throttle) {
    const double most = all(s), m = norm(a);
    const V3 b = irot(s.q, a);
    s.nozzleCmd = s.nozzle;
    if (m < 0.9 * RCS_ACC || most <= 0) {   // the small thrusters' own
        s.rcs = {clampd(b.x, -RCS_ACC, RCS_ACC), clampd(b.y, -RCS_ACC, RCS_ACC), clampd(b.z, -RCS_ACC, RCS_ACC)};
        *throttle = 0;
        turnAt(s, L, {0, 0, 0});
        return;
    }
    const V3 t = b * (1 / m), now = thrustAxis(s.nozzle);
    const double angle = std::acos(clampd(dot(now, t), -1, 1));
    V3 about = cross(now, t);
    about = norm(about) > 1e-6 ? unit(about) : V3{0, 1, 0};
    turnAt(s, L, ratesFor(s, L, about * angle));
    if (std::hypot(t.x, t.z) > 0.3) s.nozzleCmd = clampd(std::atan2(-t.z, t.x), 0, NOZZLE_MAX);
    double thr = angle < 1.2 ? m / most * std::cos(angle) : 0;
    if (angle > 0.1) thr = std::fmax(thr, turn);
    *throttle = clampd(thr, 0, 1);
    const V3 rest = b - now * (s.thr * most);
    s.rcs = {clampd(rest.x, -RCS_ACC, RCS_ACC), clampd(rest.y, -RCS_ACC, RCS_ACC), clampd(rest.z, -RCS_ACC, RCS_ACC)};
}

// To rest at a place among the stars: as fast toward it as it can stop from.
void halt(State& s, const Local& L, const Frame& f, const Way& w, double* throttle) {
    const V3 d = w.to - (s.r - f.c), u = s.v - f.vc, tide = pull(s.r) - pull(f.c);
    const double dist = norm(d), brake = w.turn == SMALL ? 0.4 * RCS_ACC : 0.5 * std::fmax(all(s), RCS_ACC), in = dist > 1e-6 ? std::fmin(std::sqrt(2 * brake * dist), 0.6 * dist) / dist : 0;
    V3 a = (d * in - u) * 1.2 - tide;
    const double m = norm(a), most = w.turn == SMALL ? 0.8 * RCS_ACC : std::fmax(all(s) * 0.95, RCS_ACC);
    if (m > most) a = a * (most / m);
    thrust(s, L, a, std::fmax(w.turn, 0.0), throttle);
}

// How far the craft is from what stands, m, two at the most.
double clearOf(const State& s) {
    double lo = 0, hi = 2;
    for (int i = 0; i < 7; ++i) { const double m = (lo + hi) / 2; (dockWithin(s, m) ? hi : lo) = m; }
    return lo;
}

// On its wheels: the brakes. And stopped too near to something, back off it the way the wheels roll, or a hand that nudged the craft at
// it again and again would have it there in the end, a hair at a time.
const double OFF_WALL = 1.4;
void roll(State& s, const Local& L, const Frame& f, const Over& o, double* throttle) {
    turnAt(s, L, irot(s.q, f.y * o.psid));
    *throttle = 0;
    s.nozzleCmd = s.autoMode != OC_AUTO_OFF && norm(o.u) < 2 ? NOZZLE_MAX : s.nozzle;   // for a crew that waits (orderly)
    s.brake = 1;
    s.steer = 0;
    if (!s.deck.onDeck || norm(o.u) > 0.5 || !dockWithin(s, OFF_WALL)) return;
    State back = s, on = s;
    const V3 step = rot(s.q, {0.5, 0, 0});
    back.r = s.r - step;
    on.r = s.r + step;
    const double b = clearOf(back), a = clearOf(on);
    if (std::fmax(a, b) < clearOf(s)) return;
    s.brake = 0;
    s.rcs = {a > b ? RCS_ACC : -RCS_ACC, 0, 0};
}

// A step of a way: the commands; and how far the craft lies from the attitude it wants, rad.
double fly(State& s, const Local& L, const Frame& f, const Over& o, const Way& w, double* throttle) {
    switch (w.kind) {
        case STAND: case SETTLE: return stand(s, L, f, o, w, throttle);
        case WING: return wing(s, L, f, o, w, throttle);
        case RISE: return rise(s, L, f, o, w, throttle);
        case HALT: halt(s, L, f, w, throttle); break;
        case AWAY: thrust(s, L, w.to * std::fmax(all(s), RCS_ACC), w.turn, throttle); break;
        case ROLL: roll(s, L, f, o, throttle); break;
        default: turnAt(s, L, {0, 0, 0}); *throttle = 0; s.nozzleCmd = s.nozzle; break;   // coast, turning no more
    }
    return 0;
}

// ---- looking ahead ----------------------------------------------------------------------------------------------------------

bool overBand(const State& s, const Over& o) {   // over the floor, under the walls' tops; roofed, over the deck's sector
    return std::fabs(o.c) < W2 && o.h < R - OC_RING_RIM_M && o.h > -5 && (ringOpen(s) || std::fabs(wrap(o.th - A0)) < BETA);
}

// What a craft on its own meets first within lasts, s, from this place at this velocity (from the Ring's centre, ECI), pushed by push,
// m/s2, from late, s, on, and by what is left of a drive just cut, which puts dying, m/s, on it over TAU_LEAD: an OC_DOCK_HIT_*, or 0. room: how near it comes, m over the ball that is about it, and when: by what the Ring
// sweeps through, so that between what goes round it is none.
int meets(const State& s, const Frame& f, V3 p, V3 u, V3 push, double late, V3 dying, double ball, double lasts, double* room, double* when) {
    const bool open = ringOpen(s);
    const double t = timeOf(s), PIECE = 14;   // m, of the ball's 25 to each side
    const V3 a = toRing(f, pull(s.r) - pull(f.c)), b = toRing(f, push), d = toRing(f, dying), p0 = toRing(f, p), u0 = toRing(f, u);   // in the Ring's axes as they stand now, which are left standing
    double x = 0;
    *room = 1e9;
    *when = lasts;
    for (int i = 0; i < 2000 && x < lasts; ++i) {
        const double y = std::fmax(x - late, 0.0), gone = 1 - std::exp(-x / TAU_LEAD);
        const V3 q = p0 + u0 * x + a * (x * x / 2) + b * (y * y / 2) + d * (x - TAU_LEAD * gone), v = u0 + a * x + b * y + d * gone;
        const double rho = std::hypot(q.x, q.z), rr = dot(q, q), speed = norm(v);
        if (rr > 5200.0 * 5200.0 && dot(q, v) >= 0 && dot(q, b) >= 0) return OC_DOCK_HIT_NONE;
        const double free = dockSwept(rho, q.y, open) - ball;
        if (std::fmax(free, 0.0) < *room) { *room = std::fmax(free, 0.0); *when = x; }
        if (free > 0) { x += std::fmax(free, 2.0) / std::fmax(speed + norm(b) + norm(d), 0.5); continue; }   // as far as there is nothing, and two metres at the least. (A twentieth of a second at the least, which is 70 m at 1.4 km/s, it stepped over the corners it was to find.)
        if (open && rho > OC_RING_FLOOR_M - OC_AIR_TOP_M - ball && std::fabs(q.y) < W2) return OC_DOCK_HIT_DECK;   // into the air, which goes round with the floor
        const double c = std::cos(W * x), k = std::sin(W * x);   // the Ring turned on by then
        if (const int what = dockSolidAt(s, t + x, {q.x * c - q.z * k, q.y, q.x * k + q.z * c}, ball)) return what;
        x += PIECE / (speed + W * rho + 1);
    }
    return OC_DOCK_HIT_NONE;
}
int coasts(const State& s, const Frame& f, double ball = ROOM, double* room = nullptr, double* when = nullptr) {   // the same, the drive cut now
    const V3 dying = rot(s.q, thrustAxis(s.nozzle)) * (all(s) * s.thr * TAU_LEAD);
    const double lasts = followed(s, norm(s.v - f.vc));
    double r, w;
    int what = meets(s, f, s.r - f.c, s.v - f.vc, {0, 0, 0}, 0, dying, ball, lasts, &r, &w);
    const bool runsOut = s.prop < 1.5 * T_MAX * s.thr / (ISP * G0) * TAU_LEAD;
    if (!what && (norm(s.w) > 0.15 || runsOut) && norm(dying) > 0.5) {   // turning, there is no saying which way that push goes, nor with the last of the tank how much of it comes: clear without it too
        double r2, w2;
        what = meets(s, f, s.r - f.c, s.v - f.vc, {0, 0, 0}, 0, {0, 0, 0}, ball, lasts, &r2, &w2);
        if (r2 < r) { r = r2; w = w2; }
    }
    if (room) *room = r;
    if (when) *when = w;
    return what;
}

// The propellant a landing from here takes, kg: the weight held up for as long as the way down lasts, from as high as the climb it is
// in will take it, and the stop. (The climb left out, a craft going up at 57 m/s was told to come down with half of what that took.)
double toLand(const State& s, const Over& o) {
    const double weight = o.rho * W * W, top = o.h + (o.hd > 0 ? o.hd * o.hd / (2 * std::fmax(weight, 1.0)) : 0), time = 10 + sinkTime(std::fmin(top, R)) + 4;
    return (M_DRY + s.prop) * (weight * time * 1.3 + std::fabs(o.us) + std::fabs(o.cd)) / (ISP * G0) + 30;
}

// Whether it is on its way out of the wheel: as fast up as takes it over the walls' tops by itself, for what it weighs at the speed it
// goes round. To bring that one down costs the most there is, and to let it go next to nothing.
bool leaves(const Over& o) { return o.hd > 0 && o.h + o.hd * o.hd / (2 * std::fmax(o.rho * o.psid * o.psid, 0.05)) > R - OC_RING_RIM_M; }

bool dry(const State& s, const Over& o) { return overBand(s, o) && !s.deck.onDeck && !leaves(o) && s.prop < toLand(s, o); }   // what is left is what that takes: down, now

struct Look { bool safe, clear; double low, room; int off; int steps; };   // safe: over, or as good as; clear: at least nothing struck for as long as it was followed; low: the least height of any part of it over the floor; room: how clear the ball about it stays of the rest, WIDE at most

// Whether the craft flies over the floor on its wing, against the spin, where it is light, with the swivel no further down than this.
bool winging(const State& s, const Local& L, const Over& o, double swivel) {
    return L.inRing && L.qbar > 2500 && o.us < -60 && std::fabs(L.beta) < 0.2 && L.alpha > 0 && L.alpha < 0.3 && dot(rot(s.q, {0, 0, 1}), fromRing(frameAt(timeOf(s)), o.out)) > 0.8 && s.nozzle < swivel;
}

// The lowest of the craft's points over what stands under it, m: its wheels apart.
double lowest(const State& s, const Frame& f, const Over& o) {
    const V3 down = irot(s.q, fromRing(f, o.out));
    const V3 at[] = {{18, 0, 0}, {15.5, 0, 0.5}, {10.6, 0, -1.7}, {9, 0, 1.25}, {-12, 0, 1.25}, {-2, 0, -2.1}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05}, {-14, -9, 0.6}, {-14, 9, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}};
    double low = 1e9;
    for (const V3& p : at) low = std::fmin(low, o.h - dot(p, down));
    return low;
}

// Whether what it takes to stop across the band, once the craft leans to it, is less than there is to the terraces.
bool holdsLane(const State& s, const Over& o) {
    const double ends = arcTo(o, A0) + 1.8 * o.sd + o.sd * std::fabs(o.sd) / 15;
    return std::fabs(o.c + 1.8 * o.cd + o.cd * std::fabs(o.cd) / 14) < OC_RING_LAND_M - 30 && std::fabs(o.cd) < 40 && (ringOpen(s) || std::fabs(ends) < R * BETA - 45);   // and, roofed, along it to the bulkheads
}

// The legs' lowest foot over the floor, m; and whether the floor would bear the craft at its touch, as deck.cpp judges it, with some to spare.
double feet(const State& s, const Frame& f, const Over& o, bool* borne) {
    const V3 down = irot(s.q, fromRing(f, o.out));
    double low = 1e9;
    for (int i = 0; i < 3; ++i) low = std::fmin(low, o.h - dot(GEAR[i], down));
    const V3 nose = toRing(f, rot(s.q, {1, 0, 0})), on = o.spin * o.us + V3{0, o.u.y, 0};
    V3 ahead = nose - o.out * dot(nose, o.out);
    ahead = norm(ahead) > 0.1 ? unit(ahead) : o.spin;
    const double across = norm(on - ahead * dot(on, ahead));
    *borne = -o.hd < 0.8 * OC_DECK_CRASH_SINK && across < 0.7 * OC_DECK_CRASH_DRIFT && std::acos(clampd(down.z, -1, 1)) < 0.8 * OC_DECK_CRASH_TILT_DEG * D2R;
    return low;
}

// Whether the recovery is over: STAND and RISE, the craft lying as its law wants it (askew, rad, how far it does not) with the drive
// under it, and what it takes to stop, down and sideways, less than there is: what is left is only to go on. It may lean a long way
// at that: against the spin it weighs little, and nearly all of the drive is for stopping.
bool stands(const State& s, const Frame& f, const Over& o, double askew) {
    const double weight = o.rho * o.psid * o.psid, spare = 0.6 * (all(s) - weight);
    const V3 swing = s.w - irot(s.q, f.y * o.psid);   // rad/s, and how much further that takes it, with what there is to stop it once the drive points down: the least in pitch
    const double on = swing.x * swing.x / (2 * 0.22) + swing.y * swing.y / (2 * 0.11) + swing.z * swing.z / (2 * 0.3);
    if (askew > 0.2 || askew + on > 0.3 || o.hd > 25 || weight > 0.8 * all(s)) return false;
    if (s.nozzle < 60 * D2R) return false;   // on its tail, or its wing: the swing down to come is where it can still go wrong
    if (o.h - under(s, o) < 14) {            // low, it must be off the floor for good: still, or on its way up, and its feet clear
        bool borne;
        if ((o.hd < 0.5 && std::hypot(o.us, o.u.y) > 1) || (s.gear && feet(s, f, o, &borne) < 0.5 && !borne)) return false;
        const double turns = norm(swing);   // rad/s; with the drive straight down it can take off a tenth of that a second, and the bells are 18 m out
        if (lowest(s, f, o) - under(s, o) < 0.6 + 18 * turns * turns / (2 * 0.1)) return false;
        if (o.h - under(s, o) < 10 && s.nozzle < 85 * D2R && 17.8 * std::cos(s.nozzle) + 1.05 + 1 > o.h - under(s, o)) return false;   // nor with the tail to come down yet, as the drive is stood on
    }
    if (o.hd < -0.4) {   // still going down: only from high enough
        const double sink = -o.hd;
        if (o.h - under(s, o) - 0.8 * sink - sink * sink / (2 * spare) < 24) return false;
    } else if (s.thr * all(s) * dot(rot(s.q, thrustAxis(s.nozzle)), fromRing(f, o.out * -1.0)) < 0.7 * weight - 1) return false;
    if (!holdsLane(s, o)) return false;
    if (ringOpen(s)) {   // through the air no faster than a hover bears, by which way it meets it and how thick it is where the craft stops going down (in whole air the hold goes 98 m/s ahead, 70 back and 51 to the side; faster, the air presses it down)
        const double sink = std::fmax(-o.hd, 0.0);
        double air[OC_AIR_FIELDS];
        oc_ring_air(std::fmax(o.h - 0.8 * sink - sink * sink / (2 * spare), 0.0), o.c, air);
        const V3 way = irot(s.q, fromRing(f, o.spin * o.us + V3{0, o.u.y, 0}));
        if (std::hypot(way.x / (way.x > 0 ? 95 : 65), way.y / 50) * std::sqrt(air[OC_AIR_SIGMA]) > 1) return false;
    }
    const double top = o.h + (o.hd > 0 ? o.hd * o.hd / (2 * std::fmax(0.25 * o.rho * o.psid * o.psid, 0.5)) : 0);   // where it stops going up: it leans to stop, and so pushes up as well
    if (o.hd > 12 && top > R - OC_YOKE_R1_M - ROOM) return false;
    if (ringOpen(s) && top > R - OC_YOKE_R1_M - ROOM) {   // among the yokes: none within the way it takes to stop
        const double step = 2 * PI / OC_RING_SPOKES, stop = o.us * std::fabs(o.us) / 6 + o.us;
        const double a = o.th / step, b = (o.th + stop / o.rho) / step, half = (OC_YOKE_HALF_M + ROOM) / o.rho / step;
        if (std::floor(std::fmax(a, b) + half) != std::floor(std::fmin(a, b) - half)) return false;
    }
    return s.prop > 0.8 * toLand(s, o);
}

// Or WING, flying level on the wing, or up a little, with lift to spare and clear to the sides: it can go on round so.
bool cruises(const State& s, const Local& L, const Over& o) {
    return winging(s, L, o, PI) && L.alpha < 0.21 && o.hd > -1.5 && o.hd < 12 && o.h - under(s, o) > 12 && o.h < 200 && tv::wingsGive(s, L, WING_ALPHA) > 1.3 * o.rho * o.psid * o.psid && norm(s.w) < 0.3 && std::fabs(o.c + 4 * o.cd) < OC_RING_LAND_M - 40;
}

// (Strides of three steps for one, while the craft was high, cost a third and were not the same flight: the pilot was let go on where
// the real one then had no way, and 6 flights in 120 struck something that struck nothing before.)
// The recovery flown from here, on a copy, to where it is over or strikes something. fresh: the state has just been stepped, and
// its contacts are still to be judged. bare: how near the floor the craft was already: lower than FLOOR_M it is only kept from
// going lower.
Look ahead(State s, const Way& w, bool fresh, double bare, bool chosen) {
    Look l{false, false, 1e9, WIDE, OC_DOCK_HIT_NONE, 0};
    const double ease = chosen ? 0.5 : 1, ball = ROOM - (chosen ? EASE : 0), keepFloor = clampd(bare, 0.05, FLOOR_M * ease);
    double keepWall = WALL_M * ease, askew = 1;
    const int most = w.kind == ROLL ? ROLLS : MOST;
    for (int i = 0; i <= most; ++i) {
        l.steps = i;
        const Frame f = frameAt(timeOf(s));
        const Over o = overOf(s.r, s.v, f);
        const bool band = overBand(s, o);
        if (i > 0 || fresh) {
            const double low = band && o.h < 100 ? lowest(s, f, o) : band ? o.h - 20 : 1e9;
            if (band && o.h < 28) {
                deckAfterStep(s);
                if (s.crashed) { l.off = OC_DOCK_HIT_DECK; l.low = std::fmin(l.low, 0.0); return l; }
            }
            l.low = std::fmin(l.low, low);
            if (low < keepFloor) { l.off = OC_DOCK_HIT_DECK; return l; }
            if (band && s.gear && !s.deck.onDeck && o.h < 12) {   // the feet: not nearly touching where a touch would be a crash
                bool borne;
                if (feet(s, f, o, &borne) < FEET_M * ease && !borne) { l.off = OC_DOCK_HIT_DECK; l.low = std::fmin(l.low, FEET_M); return l; }
            }
        }
        const double t = timeOf(s);
        while (l.room > 0 && dockSolidAt(s, t, o.p, ROOM + l.room)) l.room = l.room > 4 ? l.room * 0.6 : 0;
        if (l.room <= 0 && o.p.y < 0 && o.rho < OC_HUB_RADIUS_M + ROOM && o.p.y > -OC_HUB_PORT_M - ROOM && (i > 0 || fresh)) {   // at the port: its spring bears a touch, and its latches may take the craft
            dockAfterStep(s);
            if (s.dock.held) { l.safe = l.clear = !s.crashed; l.off = s.crashed ? OC_DOCK_HIT_PORT : OC_DOCK_HIT_NONE; return l; }
            if (s.crashed) { l.off = OC_DOCK_HIT_PORT; return l; }
        }
        if (l.room <= 0) {
            const double between = 0.6 * norm(o.u) * OC_DT;   // m: how far any of it goes from one look to the next, and a corner it might cut there
            if (i == 0) while (keepWall > (fresh ? 0.3 : 0.01) && dockWithin(s, keepWall + between)) keepWall *= 0.5;   // nearer than that to a wall already, no nearer; but never by the pilot's hands than a quarter of a metre, or they would creep up to it
            if (const int what = dockWithin(s, keepWall + between)) { l.off = what; l.low = std::fmin(l.low, 0.0); return l; }
        }
        const Local L = localOf(s);
        if (w.kind == STAND || w.kind == RISE ? stands(s, f, o, askew) : w.kind == WING ? cruises(s, L, o) : w.kind == SETTLE ? s.deck.onDeck && norm(o.u) < 1 && s.thr < 0.05 : w.kind == ROLL ? s.deck.onDeck && norm(o.u) < 0.4 && s.thr < 0.05
            : (s.n % EVERY == 0 && coasts(s, f, ball) == OC_DOCK_HIT_NONE) || (w.kind == HALT && norm(s.v - f.vc) < 0.05 && dockRests(s) > 0.5)) { l.safe = l.clear = true; return l; }
        if (w.kind == DRIFT) {
            if (i % 5 == 0) {
                l.off = coasts(s, f, ball);
                if (l.off == OC_DOCK_HIT_NONE) { l.safe = l.clear = true; return l; }
            }
            if (!chosen) return l;   // it does nothing, and what it meets it meets; but one that is coasting so already is followed as it lies, part by part, past what the ball about it would touch
        }   // it does nothing: what it meets it meets
        double throttle = 0;
        s.rcs = {0, 0, 0};
        s.nozzleCmd = 0;
        if (o.h > 8) s.deck.near = 0;   // the legs are far from the floor: no need to step finely for them
        askew = fly(s, L, f, o, w, &throttle);
        driveFollows(s, throttle);
        integrate(s);
        ++s.n;
    }
    l.clear = true;
    if (w.kind == SETTLE) { l.safe = true; return l; }
    if (w.kind == ROLL) {   // still rolling: only with room for the rest of it (the brakes take off 3.6 m/s2)
        const Over e = overOf(s.r, s.v, frameAt(timeOf(s)));
        const double rest = norm(e.u) / (2 * 3.0);
        l.safe = s.deck.onDeck && std::fabs(e.c + e.cd * rest) < OC_RING_LAND_M - 30 && (ringOpen(s) || std::fabs(arcTo(e, A0) + e.us * rest) < R * BETA - 60);
        return l;
    }
    const Frame f = frameAt(timeOf(s));
    const Over o = overOf(s.r, s.v, f);
    if (!overBand(s, o)) {   // in the open: with time left to get out of the way of what it still goes toward
        double room, when;
        l.safe = coasts(s, f, ball, &room, &when) == OC_DOCK_HIT_NONE || (when > 10 && followed(s, norm(s.v - f.vc)) == COAST_S);
        return l;
    }
    l.safe = (holdsLane(s, o) && o.h - under(s, o) - 14 > 6 * std::fmax(-o.hd, 0.0) && s.prop > 0.8 * toLand(s, o));
    return l;
}
double bareOf(const State& s) {   // how near the floor the craft's lowest point is, its wheels apart; far, where there is none under it
    const Frame f = frameAt(timeOf(s));
    const Over o = overOf(s.r, s.v, f);
    return overBand(s, o) && o.h < 60 ? lowest(s, f, o) : 1e9;
}


// ---- the ways there are ------------------------------------------------------------------------------------------------------

// A place to rest that nothing sweeps through, from where the craft would come to a stop: dir 0 there itself, 1 and 2 along the
// axis either way, 3 toward it, 4 away from it. False if there is none within reach that way.
bool refuge(const State& s, const Frame& f, int dir, V3* to) {
    const V3 p = s.r - f.c, u = s.v - f.vc;
    const double speed = norm(u);
    const V3 stop = p + u * (speed > 2 ? 1.5 : 0.2) + u * (speed / std::fmax(all(s), RCS_ACC));   // at half the drive
    const double y = dot(stop, ring.axis);
    V3 out = stop - ring.axis * y;
    const double rho = norm(out);
    out = rho > 1 ? out * (1 / rho) : f.x;
    if (dir == 0) { *to = stop; return dockSwept(rho, y, ringOpen(s)) > ROOM || (speed < SLOW && dockRests(s) > 0.5); }
    for (double d = 15; d < 1200; d += 15) {
        const double yy = y + (dir == 1 ? d : dir == 2 ? -d : 0), r = rho + (dir == 4 ? d : dir == 3 ? -d : 0);
        if (r < 0) return false;
        if (dockSwept(r, yy, ringOpen(s)) > ROOM + 10) { *to = ring.axis * yy + out * r; return true; }
    }
    return false;
}

const int WAYS = 27;
int waysFrom(const State& s, const Frame& f, const Over& o, Way* w) {
    int n = 0;
    const bool band = overBand(s, o) && std::fabs(o.us) < 260;
    const Way brakes{ROLL, {0, 0, 0}, 0};
    if (s.deck.onDeck && s.gear && norm(o.u) < 15) w[n++] = brakes;
    if (band && ringOpen(s) && o.us < -55 && o.h < 90) w[n++] = {WING, {0, 0, 0}, 0.35};
    if (band) { w[n++] = {STAND, {0, 0, 0}, 0.35}; w[n++] = {RISE, {0, 0, 0}, 1.0}; w[n++] = {RISE, {0, 0, 0}, 0.35}; w[n++] = {STAND, {0, 0, 0}, 0.0}; }
    if (s.deck.onDeck && s.gear && norm(o.u) >= 15) w[n++] = brakes;
    if (V3 to; norm(s.v - f.vc) < SLOW && refuge(s, f, 0, &to)) w[n++] = {HALT, to, SMALL};
    for (int dir = 0; dir < 5; ++dir) { V3 to; if (refuge(s, f, dir, &to)) { w[n++] = {HALT, to, 0.35}; w[n++] = {HALT, to, 1.0}; } }
    const V3 u = s.v - f.vc;
    const bool fast = !band && (norm(u) > 80 || all(s) <= 0);   // (over the floor every craft goes round at 221 m/s among the stars, and is not to dodge for that)
    if (norm(u) > (all(s) > 0 ? 30 : 0.5)) {   // of the eight ways round, by a quick guess, the two that look clearest: the first of all where it is too fast to stop
        const V3 on = unit(u);
        V3 a = cross(on, ring.axis);
        a = norm(a) > 0.1 ? unit(a) : unit(cross(on, f.x));
        const V3 b = cross(on, a);
        Way first{-1, {0, 0, 0}, 0}, second = first;
        double most = -1, next = -1;
        for (int i = 0; i < 8; ++i) {
            const V3 way = a * std::cos(i * PI / 4) + b * std::sin(i * PI / 4);
            const double angle = std::acos(clampd(dot(rot(s.q, thrustAxis(s.nozzle)), way), -1, 1));
            double room, when;
            const bool drive = all(s) > 0;   // or the small thrusters, that push any way at once
            const int what = meets(s, f, s.r - f.c, u, way * (drive ? 0.9 * all(s) : 0.7 * RCS_ACC), drive ? 0.6 + 1.1 * angle : 0, {0, 0, 0}, ROOM, followed(s, norm(u)), &room, &when);
            const double worth = what ? when * 0.01 : 1 + room;
            if (worth > most) { second = first; next = most; first = {AWAY, way, 1.0}; most = worth; }
            else if (worth > next) { second = {AWAY, way, 1.0}; next = worth; }
        }
        if (fast) { for (int k = n; k > 0; --k) w[k + 1] = w[k - 1]; w[0] = first; w[1] = second; n += 2; }
        else { w[n++] = first; w[n++] = second; }
    }
    return n;
}

Way kept(const RingGuardState& r) { return {r.kind, V3{r.to[0], r.to[1], r.to[2]}, r.turn}; }
// The way it would go on from here: the one it had, but that a craft let down stands on its wheels now, and what stops it there is its
// brakes. (Kept as the way down, which is over, that let hands nudge the craft at a terrace until it struck, and then braked with none.)
Way held(const State& s) { return s.deck.onDeck && s.gear && s.ringGuard.kind == SETTLE ? Way{ROLL, {0, 0, 0}, 0} : kept(s.ringGuard); }
void keep(RingGuardState& r, const Way& w) { r.kind = w.kind; r.to[0] = w.to.x; r.to[1] = w.to.y; r.to[2] = w.to.z; r.turn = w.turn; }

// The way that serves from a state: the one kept, or to coast, or one of the others, TRIES of them a look, in turn; the one that
// strikes last, if none does.
// chosen: the way it has is the guard's own, being flown or about to be, and is judged as that.
bool findWay(const State& s, bool fresh, double bare, bool chosen, int tries, int* turn, Way* way, Look* look) {
    if ((way->kind == STAND || way->kind == RISE) && s.autoMode == OC_AUTO_OFF) {   // on its wing it is to stay there, if that serves: a hover is the end of a flight
        const Frame f = frameAt(timeOf(s));
        const Over o = overOf(s.r, s.v, f);
        const Local L = localOf(s);
        if (L.inRing && L.qbar > 2500 && o.us < -60 && L.alpha > -0.2 && L.alpha < 0.4 && std::fabs(L.beta) < 0.3) {
            const Way on{WING, {0, 0, 0}, 0.35};
            const Look l = ahead(s, on, fresh, bare, false);
            if (l.safe) { *way = on; *look = l; *turn = 0; return true; }
        }
    }
    const Way had = *way;
    Look best = ahead(s, had, fresh, bare, chosen);
    if (best.safe) { *look = best; *turn = 0; return true; }
    int spent = best.steps;
    const auto better = [&](const Way& w) {
        const Look l = ahead(s, w, fresh, bare, false);
        spent += l.steps;
        if (l.safe || (l.clear && !best.clear) || (l.clear == best.clear && l.steps > best.steps)) { best = l; *way = w; }
        return l.safe;
    };
    bool good = had.kind != DRIFT && better({DRIFT, {0, 0, 0}, 0});
    if (!good) {
        Way list[WAYS];
        const Frame f = frameAt(timeOf(s));
        const int n = waysFrom(s, f, overOf(s.r, s.v, f), list);
        for (int i = 0; i < tries && i < n && !good && (spent < BUDGET || i < 1); ++i) good = better(list[(*turn)++ % n]);
    }
    *look = best;
    return good;
}

// How many steps the pilot may be left alone for: what the hands can use up meanwhile is less than there is to spare. In the open by
// how far the nearest of the Ring is. Near anything, by what the recovery left clear, and by how fast that has been going: while it
// goes at all fast, or is not much, every step is looked at. (What the hands take is more than the way they go: the speed they put on
// in a moment lasts as long as the recovery takes to take it off again.)
int leftAlone(const State& s, const Over& o, const Way& w, const Look& l) {
    if (w.kind == DRIFT) {   // a push now is so much further off by the time it is nearest; and the craft must still be able to turn about and stop
        double room, when;
        const Frame f = frameAt(timeOf(s));
        coasts(s, f, ROOM, &room, &when);
        double near = dockSwept(o.rho, o.c, ringOpen(s)) - ROOM;
        if (overBand(s, o)) near = std::fmin(near, o.h - (ringOpen(s) ? OC_AIR_TOP_M + ROOM : 0));
        const double speed = norm(s.v - f.vc);
        int n = (int)clampd(room / (25 * (when + 4)) / OC_DT, 0, 25);
        for (; n > 0; n /= 2) { const double v = speed + 25 * n * OC_DT; if (near > 4 * v + v * v / 16 + 10) break; }
        return n;
    }
    const RingGuardState& r = s.ringGuard;
    const bool floor = w.kind == STAND || w.kind == SETTLE || w.kind == WING || w.kind == RISE;
    if (!floor || r.kind != w.kind || l.room < WIDE - 1 || l.low < 12) return 0;   // out of the way of something, or stopping short of it, every step counts
    const double steps = std::fmax(1.0, (double)(s.n - r.at)), going = (std::fmax(r.lows - l.low, 0.0) + std::fmax((double)(l.steps - r.lasts), 0.0) * 0.1) / steps;   // m of it a step, and as much for ten steps more that it takes
    return (int)clampd((l.low - 6) / 12 / (0.3 + 8 * going), 0, LEAVE);
}

// ---- who flies ------------------------------------------------------------------------------------------------------------------

void handBack(State& s, const Local& L) {
    GuardState& k = s.guard;
    k.flying = 0;
    k.doing = OC_GUARD_DO_NONE;
    k.since = s.n;
    k.next = 0;
    k.hopeless = 0;
    if (!s.tv.on || s.autoMode != OC_AUTO_OFF) tvYield(s, OC_TV_NO_NONE);
    s.thetaT = L.pitch;
    s.phiT = L.roll;
    s.atmoLaw = 0;
    s.holdValid = 0;
}

// The mode the pilot comes back to: over the floor, off the wing, the deck's hold, which stands there with no hand on it.
void leaveIn(State& s, bool band, bool wing) {
    if (band && !wing && !s.tv.on && s.sas != OC_SAS_DECK) { s.sas = OC_SAS_DECK; s.holdValid = 0; }
    if (s.sas == OC_SAS_DECK) s.deck.armed = 0;
}

// The craft in order: stopped on its wheels, hovering, or coasting clear, and not turning. If a crew cannot fly even from there, it
// cannot.
bool orderly(const State& s) {
    const Frame f = frameAt(timeOf(s));
    const Over o = overOf(s.r, s.v, f);
    if (s.deck.onDeck) return norm(o.u) < 0.5 && s.nozzle > 85 * D2R;   // and the drive swung down: a take-off brings it up as it swings, and rolls the craft ahead
    if (!overBand(s, o)) return norm(s.w) < 0.1 && (coasts(s, f) == OC_DOCK_HIT_NONE || (norm(s.v - f.vc) < 0.5 && dockRests(s) > 0.5));
    return norm(s.w - irot(s.q, f.y * o.psid)) < 0.15 && std::fabs(o.hd) < 4 && std::hypot(o.us, o.u.y) < 20 && dot(rot(s.q, {0, 0, 1}), fromRing(f, o.out)) > 0.94 && s.nozzle > 60 * D2R && o.h - under(s, o) > 6;
}

// Whether the crew that is called can fly from here: the core flies it on, on a copy, by its own laws and with its own contacts, for
// CREW_STEPS; what it does there is what it will do. (Judged by how the craft lay, a crew called just off the port was held for ever,
// the hub being so near, and an autoland given back on its way in was held until it fell out.) The autoland looks for itself, all the
// way to the pad, when it is called with the craft in order; called otherwise it leaves the looking to here (autolandEngage), and
// that is as far as it goes: a landing, or it cannot.
const int CREW_STEPS = 1000, WAY_STEPS = 15000;   // 20 s; and at most as long as the autoland looks
const int CREW_AGAIN = 25;     // steps: while it waits it is asked twice a second; the autoland, whose look is long, only with the craft in order
const int CREW_WAITS = 500;    // steps, in order all the while: after that it is the pilot's again
bool crewClears(State s) {
    const bool lands = s.autoMode == OC_AUTO_AUTOLAND && !s.autoland.out;
    if (lands && orderly(s)) return true;
    const int crew = s.autoMode;
    s.guard.on = 0;
    s.fd.on = 0;
    for (int i = 0; i < (lands ? WAY_STEPS : CREW_STEPS); ++i) {
        stepOnce(s);
        if (s.crashed) return false;
        if (s.dock.held) return true;
        if (s.autoMode != crew) return !lands || (s.deck.phase == OC_DECK_PH_LANDED && s.deck.verdict == OC_DECK_V_LANDED);   // there; or let go, and the guard has it again
    }
    return !lands;
}

// A crew that has waited begins from where the craft is now, as if it were called here (oc_auto); refused, the craft is the pilot's.
void crewBegins(State& s, const Local& L) {
    takesUpAfresh(s, L);
    switch (s.autoMode) {
        case OC_AUTO_RETURN: returnEngage(s); break;
        case OC_AUTO_DOCK: dockEngage(s); break;
        case OC_AUTO_DECK: deckEngage(s); break;
        case OC_AUTO_TAKEOFF: deckTakeoff(s); break;
        case OC_AUTO_AUTOLAND: autolandEngage(s, OC_AUTO_OFF); break;
        default: break;
    }
}

int doingOf(const Way& w) { return w.kind == WING ? OC_GUARD_DO_PULL : w.kind == STAND || w.kind == RISE ? OC_GUARD_DO_HOVER : w.kind == SETTLE ? OC_GUARD_DO_FLARE : w.kind == HALT || w.kind == ROLL ? OC_GUARD_DO_BRAKE : OC_GUARD_DO_AWAY; }

// A step of the recovery; and whether it is over, and the pilot can have the craft back.
bool flyOn(State& s, const Local& L, double* throttle) {
    GuardState& k = s.guard;
    RingGuardState& r = s.ringGuard;
    const Frame f = frameAt(timeOf(s));
    const Over o = overOf(s.r, s.v, f);
    Way w = kept(r);
    if (w.kind != SETTLE && dry(s, o) && (s.n - k.since) % AGAIN == 0) {   // down, now: if that way is clear; else first out of what it is in
        const Way down{SETTLE, {0, 0, 0}, 0.35};
        if (ahead(s, down, false, bareOf(s), false).clear) { w = down; keep(r, w); }
    }
    if ((w.kind == AWAY || w.kind == HALT) && s.n % EVERY == 0 && norm(s.v - f.vc) > 0.5 && coasts(s, f) == OC_DOCK_HIT_NONE) { w = {DRIFT, {0, 0, 0}, 0}; keep(r, w); }   // clear from here: as it was looked at, it pushes no further. (Pushing on, it left the way that was clear.)
    const bool waits = s.autoMode != OC_AUTO_OFF;   // a crew does, for a craft in order: not round on the wing for ever, but to a hover
    if ((s.n - k.since) % AGAIN == AGAIN - 1) {
        Look l;
        const Way hover{STAND, {0, 0, 0}, 0.35};
        if (waits && w.kind == WING && ahead(s, hover, false, bareOf(s), false).safe) w = hover;
        const bool good = findWay(s, false, bareOf(s), true, TRIES, &r.looked, &w, &l);
        k.hopeless = !l.clear;
        k.low = std::fmin(l.low, 999);
        keep(r, w);
        // over, and safe in the pilot's hands as they are for half a second?
        const bool band = overBand(s, o), wing = winging(s, L, o, 45 * D2R);
        const bool over = good && (w.kind == STAND || w.kind == RISE ? stands(s, f, o, r.askew) && (o.h - under(s, o) > 9 || o.h > 500) : w.kind == WING ? cruises(s, L, o) : w.kind == SETTLE ? false : coasts(s, f) == OC_DOCK_HIT_NONE || (norm(s.v - f.vc) < 0.5 && dockRests(s) > 0.5));
        if (over && !waits && ahead(s, w, false, bareOf(s), false).safe) {   // and the way it has serves from here as one newly found would have to: it is what the pilot's next step is judged by
            State then = s;
            handBack(then, L);
            leaveIn(then, band, wing);
            for (int i = 0; i < TRUST; ++i) {
                double power = 0;
                const Local M = localOf(then);
                then.rcs = {0, 0, 0};
                then.nozzleCmd = 0;
                whoFlies(then, M, &power);
                driveFollows(then, power);
                integrate(then);
                ++then.n;
            }
            Way next = w;
            Look m;
            if (findWay(then, true, bareOf(s), false, 1, &r.looked, &next, &m)) { handBack(s, L); leaveIn(s, band, wing); return true; }
        }
        if (w.kind == SETTLE && s.deck.onDeck && norm(o.u) < 0.5) { handBack(s, L); leaveIn(s, true, false); return true; }
        if (w.kind == ROLL && s.deck.onDeck && norm(o.u) < 0.6 && s.thr < 0.05 && (!dockWithin(s, OFF_WALL) || s.n - k.since > 500)) { handBack(s, L); return true; }   // (or after ten seconds of trying to back off it)
    }
    k.doing = doingOf(w);
    s.gear = s.gear || o.h < 8 ? s.gear : s.gear;
    r.askew = fly(s, L, f, o, w, throttle);
    k.load = std::fmax(k.load, s.thr * all(s) / G0);
    return false;
}

}   // namespace

bool ringGuardHas(const State& s) {
    if (!ring.valid) return false;
    const double t = timeOf(s);
    const V3 p = s.r - ringPos(t), u = s.v - ringVel(t);
    const double d = norm(p);
    return d < NEAR_M || d < NEAR_M + std::fmin((followed(s, norm(u)) > COAST_S ? FAR_S : COMING_S) * std::fmax(0.0, -dot(p, u) / d), 300000.0);
}

// Whether the craft is out of order, so that a crew called now by the pilot is flown ahead by the guard, and waits for it if it cannot fly
// from here (ringGuardPilot).
bool ringGuardHolds(const State& s) { return s.guard.on && s.guard.minds == 1 && !s.crashed && !s.dock.held && ringGuardHas(s) && !orderly(s); }

void ringGuardPilot(State& s, const Local& L, double* throttle) {
    GuardState& k = s.guard;
    RingGuardState& r = s.ringGuard;
    const bool ends = s.crashed || s.dock.held;
    // A crew a person has called has the craft at once if it can fly from here; if not it waits until the craft is where it can, and
    // begins from there. (Eleven of 130 flights by hands that called crews at random ended in a wreck, each under a crew that had been
    // handed a craft that tumbled or fell.)
    if (s.autoMode == OC_AUTO_OFF) k.minds = 1;
    bool waits = s.autoMode != OC_AUTO_OFF && !ends && k.minds == 1;
    if (waits && !k.flying) waits = !crewClears(s);
    else if (waits && (s.n - k.since) % CREW_AGAIN == CREW_AGAIN - 1) {
        const bool order = orderly(s), asks = order || s.autoMode != OC_AUTO_AUTOLAND;
        State then = s;
        if (asks) { handBack(then, L); crewBegins(then, L); }
        if (asks && then.autoMode != OC_AUTO_OFF && crewClears(then)) { s = then; waits = false; }
        else if (order && (then.autoMode == OC_AUTO_OFF || s.n - k.since > CREW_WAITS)) {   // refused from there, or not to be flown even so
            const Over o = overOf(s.r, s.v, frameAt(timeOf(s)));
            s = then;
            s.autoMode = OC_AUTO_OFF;
            leaveIn(s, overBand(s, o), false);
            waits = false;
        }
    }
    const bool called = s.autoMode != OC_AUTO_OFF;
    k.silent = ends ? OC_GUARD_NO_WRECK : called && !waits ? OC_GUARD_NO_CREW : OC_GUARD_NO_NONE;
    if (k.silent) {
        if (k.flying) handBack(s, L);
        k.minds = 0;
        k.next = 0;
        if (called && s.tv.flying) { if (tvBack(s, L, throttle)) return; takesUpAfresh(s, L); }
        whoFlies(s, L, throttle);
        return;
    }
    if (k.flying && !flyOn(s, L, throttle)) return;
    s.rcs = {0, 0, 0};
    s.nozzleCmd = 0;
    *throttle = 0;
    if (s.n < k.next && !waits) { whoFlies(s, L, throttle); return; }
    const State was = s;
    if (!waits) whoFlies(s, L, throttle);
    if (!waits && s.deck.onDeck && s.gear && *throttle == 0) {   // on the deck and staying there
        const Over o = overOf(s.r, s.v, frameAt(timeOf(s)));
        if (norm(o.u) < 0.5 && !dockWithin(s, 2)) { k.silent = OC_GUARD_NO_GROUND; k.low = 0; return; }
    }
    State then = s;
    driveFollows(then, *throttle);
    integrate(then);
    ++then.n;
    Way w = held(s);
    Look l{false, false, 1e9, WIDE, OC_DOCK_HIT_NONE, 0};
    const Frame f = frameAt(timeOf(then));
    const Over o = overOf(then.r, then.v, f);
    if (!waits && findWay(then, true, bareOf(was), false, TRIES, &r.looked, &w, &l) && !dry(then, o)) {
        k.next = s.n + 1 + leftAlone(then, o, w, l);
        // how much there is to spare, and how fast it goes, for the page's marks: smoothed over a third of a second
        const double spare = w.kind == DRIFT ? 999 : std::fmin(l.room < WIDE - 1 ? l.room : 999, l.low < 999 ? l.low - FLOOR_M : 999), time = (then.n - r.at) * OC_DT;
        const bool goes = r.at > 0 && time < 1 && spare < 998 && r.spare < 998;
        r.going = goes ? r.going + ((r.spare - spare) / std::fmax(time, OC_DT) - r.going) * std::fmin(1.0, time / 0.3) : 0;
        r.spare = spare;
        keep(r, w);
        k.low = std::fmin(l.low, 999);
        k.keep = FLOOR_M;
        k.hopeless = 0;
        r.lows = l.low;
        r.lasts = l.steps;
        r.at = then.n;
        return;
    }
    // That step is the one too many. The recovery from here, found a step ago, instead.
    s = was;
    r.off = l.off ? l.off : coasts(s, frameAt(timeOf(s)));   // what the recovery would have struck a step on; or what lies in the way as the craft goes now
    const Over e = overOf(s.r, s.v, frameAt(timeOf(s)));   // over the floor: a wall, if as the craft goes now it is there before it is down
    const double wall = std::fabs(e.cd) > 3 ? (OC_RING_LAND_M - e.c * (e.cd > 0 ? 1 : -1)) / std::fabs(e.cd) : 1e9, floor = e.hd < -1 ? -e.h / e.hd : 1e9;
    if (overBand(s, e) && wall < 15 && wall < floor) r.off = OC_DOCK_HIT_RIM;
    if (!r.off) r.off = overBand(s, overOf(s.r, s.v, frameAt(timeOf(s)))) ? OC_DOCK_HIT_DECK : OC_DOCK_HIT_NONE;
    w = held(s);
    findWay(s, false, bareOf(s), true, WAYS, &r.looked, &w, &l);
    k.hopeless = !l.clear;
    keep(r, w);
    k.low = std::fmin(l.low, 999);
    k.flying = 1;
    ++k.saves;
    k.since = s.n;
    k.load = 0;
    r.askew = 1;
    flyOn(s, L, throttle);
}

// Which way the recovery bends the path, a unit vector, ECI: over the floor what is asked of the drive, up and off the walls; else the stop
// or the way round.
static V3 bends(const State& s, const Way& w) {
    const Frame f = frameAt(timeOf(s));
    const Over o = overOf(s.r, s.v, f);
    V3 a = fromRing(f, o.out * -1.0), now;
    double high;
    if (w.kind == STAND || w.kind == RISE) a = wantedOver(s, f, o, false, &now, &high);
    else if (w.kind == HALT) a = (w.to - (s.r - f.c)) * 0.3 - (s.v - f.vc);
    else if (w.kind == AWAY) a = w.to;
    return norm(a) > 1e-6 ? unit(a) : fromRing(f, o.out * -1.0);
}

void ringGuardWriteOut(const State& s, double* out) {
    const GuardState& k = s.guard;
    const RingGuardState& r = s.ringGuard;
    out[OC_GUARD_FLYING] = k.flying;
    out[OC_GUARD_DOING] = k.doing;
    out[OC_GUARD_SILENT] = k.silent;
    out[OC_GUARD_LOW_M] = k.low;
    out[OC_GUARD_KEEP_M] = k.keep;
    out[OC_GUARD_LOAD] = k.load;
    out[OC_GUARD_SAVES] = k.saves;
    out[OC_GUARD_SINCE] = (s.n - k.since) * OC_DT;
    out[OC_GUARD_HOPELESS] = k.hopeless;
    out[OC_GUARD_OFF] = k.flying ? r.off : 0;
    out[OC_GUARD_LEFT] = k.flying ? 0 : k.silent || r.spare > 998 || r.going < 0.3 ? OC_GUARD_LEFT_MOST : clampd(r.spare / r.going, 0, OC_GUARD_LEFT_MOST);
    out[OC_GUARD_CLOSE] = clampd(1 - out[OC_GUARD_LEFT] / OC_GUARD_SHOW_S, 0, 1);
    const V3 way = siteDir(bends(s, kept(r)), timeOf(s));
    out[OC_GUARD_WAY_E] = way.x;
    out[OC_GUARD_WAY_N] = way.y;
    out[OC_GUARD_WAY_U] = way.z;
}

void ringGuardHash(const State& s, unsigned& h) {
    const RingGuardState& r = s.ringGuard;
    const double v[] = {(double)r.kind, r.to[0], r.to[1], r.to[2], r.turn, (double)r.off, (double)r.looked, r.askew, r.lows, (double)r.lasts, r.spare, r.going, (double)r.at};
    hashDoubles(h, v, sizeof v / sizeof v[0]);
}

// for tests: a way flown from here for so many steps, or until it is over: how many it took, or -1 if it struck something
int ringGuardTry(State& s, int kind, V3 to, double turn, int steps, bool on) {
    const Way w{kind, to, turn};
    for (int i = 0; i < steps; ++i) {
        const Frame f = frameAt(timeOf(s));
        const Over o = overOf(s.r, s.v, f);
        const Local L = localOf(s);
        if (!on && (kind == STAND || kind == RISE ? stands(s, f, o, s.ringGuard.askew) : kind == WING ? cruises(s, L, o) : i % 10 == 0 && coasts(s, f) == 0)) return i;
        double throttle = 0;
        s.rcs = {0, 0, 0};
        s.nozzleCmd = 0;
        s.ringGuard.askew = fly(s, L, f, o, w, &throttle);
        driveFollows(s, throttle);
        integrate(s);
        ++s.n;
        dockAfterStep(s);
        deckAfterStep(s);
        if (s.crashed) return -1;
    }
    return on ? 0 : -2;
}

// for tests: whether a recovery serves from here, and which
int ringGuardLook(const State& s, double* low, int* off, int* steps) {
    Way w = kept(s.ringGuard);
    Look l;
    int turn = 0;
    const bool good = findWay(s, false, bareOf(s), false, WAYS, &turn, &w, &l);
    if (low) *low = l.low;
    if (off) *off = l.off;
    if (steps) *steps = l.steps;
    return good ? w.kind + 1 : 0;
}

}   // namespace oc
