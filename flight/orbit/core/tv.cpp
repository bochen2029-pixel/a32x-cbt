// tv.cpp — see orbit_tv.h. Thrust vectoring: the drive's bells as forces on an arm, a law that gives the stick body rates
// and holds nothing else back, the hang on the thrust, and the way back to ordinary flight. The air past the stall is
// orbit_core.cpp's and does not know this mode is there. Every number is chosen unless it says otherwise. MIT.

#include "tv_internal.h"

#include <cmath>
#include <cstring>

namespace oc {

namespace {

double out[OC_TV_COUNT];

// ---- the drive on its gimbals -------------------------------------------------------------------
// Two bells, BELL_AFT behind the centre of mass and BELL_OUT to each side of it (where web/src/craft-shape.js draws them).
// Each turns GIMBAL_MAX any way at GIMBAL_RATE; hardware that has flown does as much (docs/provenance.md, 1h). What they
// give is the thrust's own moment on that arm: at full thrust 1.57 rad/s2 in pitch and 1.41 in yaw, against the
// TVC_ANG of 0.35 the normal law allows itself, and, set apart, 0.82 in roll.
using tv::BELL_AFT;
using tv::BELL_OUT;
using tv::GIMBAL_MAX;
using tv::GIMBAL_RATE;
// With the swivel out, the lift nozzle, LIFT_AHEAD in front, carries the part of the thrust that is down, and the bells
// the rest, so that the two together push through the centre of mass, as deck.cpp has it: the bells' share of the down part.
using tv::BELL_DOWN;
using tv::LIFT_AHEAD;
using tv::TWIST_KEPT;
const double CARRY_MAX = 60 * D2R;   // the furthest the swivel goes in this mode: past it the bells no longer turn the craft

// ---- the law's numbers --------------------------------------------------------------------------
const double RATE_X = 180 * D2R, RATE_Y = 60 * D2R, RATE_Z = 60 * D2R;   // what the stick asks for at its stop
const double HALT_X = 30 * D2R, HALT_YZ = 15 * D2R;   // and no faster than the craft could stop within this angle, if its bells turned at once
const double RATE_HANG = 35 * D2R;             // in the hang, gently
const double GAIN = 8.0, GAIN_HOLD = 2.5;      // 1/s, of the rates, and of the attitude it keeps
const double STICK_RISE = 10.0;                // 1/s: a key is all or nothing, so it comes on over a tenth of a second
const double NUDGE = 8 * D2R;                  // let go this near to what the stick asked for, the craft goes on to it exactly
const double LOAD_MAX = 0.97 * OC_TV_LOAD_G, LOAD_SIDE = 4.0;   // g: the attack has no limit, the wing's load has; aimed a little under, for what the limit lets by
const double THROTTLE_OUT = OC_TV_THROTTLE_OUT, THROTTLE_IN = OC_TV_THROTTLE_IN;   // under the first the mode lets go, and from the second takes up again
const double AIR_TOP = 60000;                  // m: above this there is too little air to fall out of
const double HOLDS_SOON = 500;                 // m/s: the way back, on the drive, waits for the wings to carry the craft level if they will by this

const double ANSWER = 0.9;                     // of the moment two rates make together, the part of what there is to answer it that it may take
const double LEAD = 0.10;                      // s: the limits look this far ahead at how fast the craft is coming up to them, for it answers an eighth of a second late

// ---- free hands (orbit_tv.h) --------------------------------------------------------------------
const double ONSET = 14 * D2R;                 // rad/s: how much faster than the way can turn at the most load the stick turns the nose, on the wing: how the load comes on
const double RISE_LATE = 3.0;                  // 1/s: the stick's second half comes on slower than its first, so that a tap at speed is a nudge and not a jolt
const double WALL_FROM = 16 * D2R, WALL_END = 37 * D2R, WALL_GAIN = 5.0;   // the stick heavy at the stall: the attack brought up to the first, and from there to the second only so fast:
const double WALL_CREEP = 0.5 * D2R, WALL_SLOW = 9 * D2R, WALL_GIVES = 2.0;   // rad/s, while the wing has a g more than the last to give, and when it has no more than that
const double RUDDER = 12 * D2R, RUDDER_GAIN = 2.5, SLIP_OUT = 1.2;   // the slip the pedals ask for on the wing, how fast it comes, and how fast it goes when they are let go, 1/s
const double DRIVE_OPEN = 0.02;                // a lever under this is shut, and the drive makes nothing good
const double CALM_ALT = 800, CALM_TAS = 160;   // m, m/s: with the wheels down, under both of these and the right way up, free hands are calm; and until a quarter over them

double slew(double from, double to, double by) { return from + clampd(to - from, -by, by); }
double eased(double x) { x = clampd(x, 0, 1); return x * x * (3 - 2 * x); }

double thrustNow(const State& s) { return s.prop > 0 ? s.thr * T_MAX : 0; }

double gravity(const State& s) { const double r = norm(s.r); return MU / (r * r); }

// What each can give about x, y and z, N m, as the craft is: the surfaces, the bells, and the thrusters with the wings'
// roll posts, which bleed the drive here as they do jet-borne (internal.h).
struct Reach { V3 fins, bells, jets, all; };
Reach reachOf(const State& s, const Local& L) {
    const double kq = L.qbar * S_REF, T = thrustNow(s), k = std::sin(GIMBAL_MAX);
    const double fwd = std::cos(s.nozzle), dn = BELL_DOWN * std::sin(s.nozzle);
    const V3 grip = surfaceGrip(L.alpha, L.beta, L.mach);
    Reach r;
    r.fins = {kq * SPAN * CL_CTRL * grip.x, kq * CHORD * CM_CTRL * grip.y, kq * SPAN * CN_CTRL * grip.z};
    r.bells = {BELL_OUT * T * fwd * k, BELL_AFT * T * fwd * k, BELL_AFT * T * std::hypot(fwd, dn) * k};
    r.jets = {IXX * (RCS_ANG[0] + ROLL_POST_ANG * s.thr), IYY * (RCS_ANG[1] + LIFT_JET_ANG * s.thr * std::sin(s.nozzle)), IZZ * RCS_ANG[2]};
    r.all = r.fins + r.bells + r.jets;
    return r;
}

// The fastest it may turn about x, y and z: what it can stop inside HALT_X and HALT_YZ.
V3 fastest(const Reach& r) {
    return {std::fmin(RATE_X, std::sqrt(2 * HALT_X * r.all.x / IXX)), std::fmin(RATE_Y, std::sqrt(2 * HALT_YZ * r.all.y / IYY)),
            std::fmin(RATE_Z, std::sqrt(2 * HALT_YZ * r.all.z / IZZ))};
}

// The same for the way a stick asks to turn, against the air: a moment of its own that way would carry the nose on, and
// what stops the turn is what is left after it. A quarter of the reach is counted on however hard it pushes.
V3 fastest(const Reach& r, const Local& L, V3 way) {
    const V3 air = L.tas > 1 ? airMoment(L.qbar, L.tas, L.alpha, L.beta, L.mach, V3{0, 0, 0}) : V3{0, 0, 0};
    auto left = [](double reach, double air, double way) { return std::fmax(0.25 * reach, reach - std::fmax(0.0, way > 0 ? air : way < 0 ? -air : 0.0)); };
    Reach has = r;
    has.all = {left(r.all.x, air.x, way.x), left(r.all.y, air.y, way.y), left(r.all.z, air.z, way.z)};
    return fastest(has);
}

// A moment in; the bells, the surfaces and the thrusters out. The bells take the share of it that they have of the whole, so
// that nothing is spent before the rest; they move at their own rate, and the others make up what they have not reached.
void shareOut(State& s, const Reach& r, V3 need) {
    TvState& k = s.tv;
    const V3 m{clampd(need.x, -r.all.x, r.all.x), clampd(need.y, -r.all.y, r.all.y), clampd(need.z, -r.all.z, r.all.z)};
    const double T = thrustNow(s);
    double up = 0, side = 0, twist = 0;
    if (T > 0.02 * T_MAX) {
        const V3 b{m.x * r.bells.x / r.all.x, m.y * r.bells.y / r.all.y, m.z * r.bells.z / r.all.z};
        const double fwd = T * std::cos(s.nozzle), dn = BELL_DOWN * T * std::sin(s.nozzle), F = std::hypot(fwd, dn), out0 = std::atan2(dn, fwd);
        const double cs = std::cos(k.side);
        side = std::asin(clampd(b.z / (BELL_AFT * F), -std::sin(GIMBAL_MAX), std::sin(GIMBAL_MAX)));
        up = clampd(out0 - std::asin(clampd((dn - b.y / BELL_AFT) / (F * cs), -1, 1)), -GIMBAL_MAX, GIMBAL_MAX);
        twist = std::asin(clampd(b.x / (BELL_OUT * F * cs * std::fmax(0.2, std::cos(out0 - k.up))), -1, 1));
        // Each bell goes no further than GIMBAL_MAX off its axis, whichever way: the pitch and the yaw have all of that but what
        // the roll wants, up to TWIST_KEPT; and it has what they leave.
        const double off = std::hypot(up, side), room = GIMBAL_MAX - std::fmin(std::fabs(twist), TWIST_KEPT), in = off > room ? room / off : 1;
        up *= in;
        side *= in;
        const double left = std::sqrt(GIMBAL_MAX * GIMBAL_MAX - side * side) - std::fabs(up);
        twist = clampd(twist, -left, left);
    }
    // nor, the one of them that has further to go, faster than GIMBAL_RATE
    const double dUp = up - k.up, dSide = side - k.side, dTwist = twist - k.twist, far = std::hypot(std::fabs(dUp) + std::fabs(dTwist), dSide);
    const double go = std::fmin(1.0, GIMBAL_RATE * OC_DT / std::fmax(1e-12, far));
    k.up += dUp * go;
    k.side += dSide * go;
    k.twist += dTwist * go;
    V3 push, turn;
    tvDrive(s, T, &push, &turn);
    const V3 rest = m - turn, most = r.fins + r.jets;
    s.torque = {clampd(rest.x, -most.x, most.x), clampd(rest.y, -most.y, most.y), clampd(rest.z, -most.z, most.z)};
}

// Rates in. The moment is what gives the wanted angular acceleration, less what the air and the spin already give, as
// rateLoop has it.
void vectorLoop(State& s, const Local& L, const Reach& r, V3 wc) {
    const V3 air = L.tas > 0.5 && L.qbar > 1e-6 ? airMoment(L.qbar, L.tas, L.alpha, L.beta, L.mach, s.w - L.airTurn) : V3{0, 0, 0};
    const V3 gyro = cross(s.w, V3{IXX * s.w.x, IYY * s.w.y, IZZ * s.w.z});
    shareOut(s, r, V3{IXX * GAIN * (wc.x - s.w.x), IYY * GAIN * (wc.y - s.w.y), IZZ * GAIN * (wc.z - s.w.z)} + gyro - air);
}

// ---- what holds the stick back ------------------------------------------------------------------

struct Pulls { V3 air, all; };   // m/s2 in the body: the air's, and the air's, the drive's and gravity's together
Pulls pullsOn(const State& s, const Local& L) {
    const double mass = M_DRY + s.prop;
    Pulls p;
    p.air = L.tas > 1 ? airForce(L.alpha, L.beta, L.mach, L.vAirBody * (1 / L.tas)) * (L.qbar * S_REF / mass) : V3{0, 0, 0};
    V3 push, turn;
    tvDrive(s, thrustNow(s), &push, &turn);
    p.all = p.air + push * (1 / mass);
    if (!L.inRing) p.all = p.all - irot(s.q, L.up) * gravity(s);   // the Ring's air falls round the Earth as the craft does
    return p;
}

// The least attack at which the wing's push square to itself is this much, by its coefficient; or none, 90 degrees and over.
// Below Mach 1 the push is most at the burst; faster, with less and less of a burst, it grows on to 70 degrees and more.
double attackFor(double push, double mach) {
    double cl, cd, cl0, cd0;
    liftDrag(0, mach, &cl0, &cd0);
    auto at = [&](double a) { liftDrag(a, mach, &cl, &cd); return cl * std::cos(a) + (cd - cd0) * std::sin(a); };
    if (push > 3.5) return PI;   // at no attack, at any speed, does it push so hard
    const double by = 2 * D2R;
    double hi = by;
    while (at(hi) < push) if ((hi += by) > PI / 2 + 0.01) return PI;
    double lo = hi - by;
    for (int i = 0; i < 16; ++i) { const double mid = 0.5 * (lo + hi); (at(mid) < push ? lo : hi) = mid; }
    return lo;
}

// What a rate adds to an excess, a unit of it making `lever`: the worse of the one asked for and the one the craft still has,
// for it does not lose a rate at once. A roll that takes off the excess counts for nothing: the other limit may refuse it,
// and the slip it does it by can be gone in half a second.
double adds(double asked, double has, double lever) { return std::fmax(0.0, std::fmax(asked * lever, has * lever)); }

// Takes off a rate what it adds to an excess, as far as the excess goes. lever: how much of it a unit of the rate makes.
void takeOff(double* rate, double lever, double* over) {
    const double makes = *rate * lever;
    if (*over <= 0 || makes <= 0) return;
    const double cut = std::fmin(makes, *over);
    *rate -= cut / lever;
    *over -= cut;
}

// Two fast rates at once make a moment about the third axis, for the craft is long and narrow. What of it the bells and the
// surfaces cannot answer turns it that way unasked: so at a low throttle, with little to answer with, both are held back.
void answered(const Reach& r, V3* wc) {
    auto hold = [](double* a, double* b, double inertia, double reach) {
        const double makes = std::fabs(inertia * *a * *b);
        if (makes <= ANSWER * reach) return;
        const double k = std::sqrt(ANSWER * reach / makes);
        *a *= k;
        *b *= k;
    };
    hold(&wc->x, &wc->y, IYY - IXX, r.all.z);
    hold(&wc->x, &wc->z, IZZ - IXX, r.all.y);
    hold(&wc->y, &wc->z, IZZ - IYY, r.all.x);
}

// The attack is the pilot's to choose; two things are not. The wing bears LOAD_MAX: above about 150 m/s near the ground the
// stick held back pulls that, and as the speed goes the attack runs on past the stall by itself. And the sideslip stops
// where the roll and the yaw can still be held against the fins. Each takes away from what the stick asks before it asks
// for anything itself, and neither ever asks for a roll.
V3 bounded(const State& s, const Local& L, const Reach& r, const Pulls& a, V3 wc, double up, double down) {   // up, down: g, the most from below and from above
    if (L.tas < 30) return wc;
    const double mass = M_DRY + s.prop, kq = L.qbar * S_REF;
    const V3 v = L.vAirBody * (1 / L.tas), bend = (a.all - v * dot(a.all, v)) * (1 / L.tas);   // the way through the air, and how fast it turns by itself
    const double sign = v.z >= 0 ? 1 : -1, bears = attackFor((sign > 0 ? up : down) * G0 * mass / kq, L.mach);
    if (bears < PI / 2) {
        // what a unit of each adds to the air's way across the wing, the sine of the attack by the cosine of the sideslip
        const double pitch = sign * v.x, roll = -sign * v.y;
        const double soon = LEAD * std::fmax(0.0, s.w.y * pitch + s.w.x * roll + sign * bend.z);
        double over = wc.y * pitch + adds(wc.x, s.w.x, roll) + sign * bend.z - 4.0 * (std::sin(bears) * std::hypot(v.x, v.z) - std::fabs(v.z) - soon);
        takeOff(&wc.y, pitch, &over);
        takeOff(&wc.x, roll, &over);
        if (over > 0) wc.y -= over * pitch / (pitch * pitch + 0.05);
    }
    double most = 0;
    for (int i = 5; i <= 90; i += 5) {
        const double b = i * D2R;
        const V3 grip = surfaceGrip(L.alpha, b, L.mach), m = airMoment(L.qbar, L.tas, L.alpha, b, L.mach, V3{0, 0, 0});
        if (std::fabs(m.x) > 0.75 * (kq * SPAN * CL_CTRL * grip.x + r.bells.x + r.jets.x) || std::fabs(m.z) > 0.75 * (kq * SPAN * CN_CTRL * grip.z + r.bells.z + r.jets.z) ||
            -CY_BETA * std::sin(b) * kq > LOAD_SIDE * G0 * mass) break;
        most = b;
    }
    if (most < 89 * D2R) {
        const double sign = v.y >= 0 ? 1 : -1, yaw = -sign * v.x, roll = sign * v.z;
        double over = wc.z * yaw + adds(wc.x, s.w.x, roll) + sign * bend.y - 2.5 * (std::sin(most) - std::fabs(v.y));
        takeOff(&wc.z, yaw, &over);
        takeOff(&wc.x, roll, &over);
        if (over > 0) wc.z -= over * yaw / (yaw * yaw + 0.05);
    }
    return wc;
}

// ---- the swivel, carrying the craft -------------------------------------------------------------

double wingsGive(const State& s, const Local& L, double alpha) {   // m/s2 of lift at this attack
    double cl, cd;
    liftDrag(alpha, L.mach, &cl, &cd);
    return cl * L.qbar * S_REF / (M_DRY + s.prop);
}

// The least swivel whose thrust gives this much push up, m/s2; none where the nose or the bank puts it out of reach.
double swivelFor(const State& s, const Local& L, double lack) {
    const double a = thrustNow(s) / (M_DRY + s.prop);
    if (a < 1 || lack <= 0) return 0;
    const V3 up = irot(s.q, L.up);
    const double plane = std::hypot(up.x, up.z), straight = std::atan2(-up.z, up.x);   // the swivel that would point the thrust straight up
    if (plane < 0.4 || straight <= 0) return 0;
    return clampd(straight - std::acos(clampd(lack / (a * plane), -1, 1)), 0, CARRY_MAX);
}

// ---- the way back -------------------------------------------------------------------------------
// The mode can end with the craft on its tail, flat in a spin or flying backward: the pilot switches it off, or shuts the
// throttle, or calls the crew. The normal law keeps a pitch and a bank, and would keep those all the way to the ground. So
// this flies first, to wings level and a path that no longer falls, and only then hands over. With the drive lit it goes
// to full thrust, level, with the swivel carrying the weight while the speed builds; without, it puts the nose to the
// wind, lets the craft fall until its wings hold it, and pulls out.

// Whether the normal law, which will hold the pitch it is handed at the pilot's lever, can hold that one: the craft flies at
// eight degrees of attack or so for a drag of 0.19 of its weight, and the climb or the glide it keeps so is what its thrust
// leaves. Held a few degrees higher, with nothing to spare, it slows, and mushes up to the stall it was brought back from.
bool keeps(const State& s, const Local& L, double lever) {
    const double thrust = s.prop > 0 ? clampd(lever, 0, 1) * T_MAX : 0, drag = 0.19;
    return L.pitch < std::asin(clampd(thrust / ((M_DRY + s.prop) * gravity(s)) - drag, -1, 1)) + 8.5 * D2R;
}

bool wingborne(const State& s, const Local& L) {
    return std::fabs(L.alpha) < 20 * D2R && std::fabs(L.beta) < 12 * D2R && norm(s.w) < 0.2 && wingsGive(s, L, 14 * D2R) > 0.95 * gravity(s) &&
           std::fabs(L.roll) < 75 * D2R && std::fabs(L.pitch) < 75 * D2R;
}

// The attitude with wings level at a pitch that is the least turn from the one the craft has, leaning to the way it goes.
Q levelNear(const State& s, const Local& L, double pitch, double lean) {
    const V3 x = rot(s.q, {1, 0, 0}), y = rot(s.q, {0, 1, 0}), z = rot(s.q, {0, 0, 1}), going = rot(s.q, L.vAirBody);
    const double c = std::cos(pitch), sn = std::sin(pitch);
    const double n = c * dot(x, L.north) + dot(y, L.east) + sn * dot(z, L.north) + lean * dot(going, L.north);
    const double e = c * dot(x, L.east) - dot(y, L.north) + sn * dot(z, L.east) + lean * dot(going, L.east);
    const double psi = std::atan2(e, n);
    return attitudeToward((L.north * std::cos(psi) + L.east * std::sin(psi)) * c + L.up * sn, L.up, 0, s.q);
}

bool bringBack(State& s, const Local& L, double* throttle) {
    const double g0 = gravity(s);
    const V3 going = rot(s.q, L.vAirBody);
    const bool lit = *throttle >= THROTTLE_OUT && s.prop > 0;
    const double path = L.tas > 5 ? std::asin(clampd(dot(going, L.up) / L.tas, -1, 1)) : -PI / 2;
    const double goal = (lit ? 2 : -11) * D2R;   // a little up on the drive; without it, about the craft's best glide
    if (L.alt > AIR_TOP || (wingborne(s, L) && path > goal - 5 * D2R && std::fabs(L.roll) < 12 * D2R && keeps(s, L, *throttle))) return false;
    const V3 v = L.tas > 1 ? L.vAirBody * (1 / L.tas) : V3{1, 0, 0}, up = irot(s.q, L.up);
    const double holds = L.tas * std::sqrt(g0 / std::fmax(1e-3, wingsGive(s, L, 14 * D2R)));   // m/s: where the wings carry the craft
    const bool thin = L.tas > 1 && holds > HOLDS_SOON;   // too high to be carried level at any speed it will have soon: it comes down to where it can be
    V3 wc;
    if (lit) *throttle = 1;
    if (L.tas > 0.75 * holds && v.x > 0.88) {   // the wings bite: the lift upward, and pull, hard until the path is nearly there
        const V3 lift = up - v * dot(up, v);
        const double bank = norm(lift) > 0.2 ? std::atan2(lift.y, -lift.z) : 0;   // straight down, any way out will do
        double lo = path > goal ? -16 * D2R : 0, hi;
        if (lit) {
            // up to four g toward the goal from under it, and from over it a push, or a craft left climbing steeply, with thrust
            // to spare, would climb for ever
            const double pull = std::fabs(bank) < PI / 3 ? g0 * std::cos(path) + clampd((goal - path) / 0.2, -0.6, 1) * 4 * G0 : 0;
            hi = 28 * D2R;
            for (int i = 0; i < 20; ++i) { const double mid = 0.5 * (lo + hi); (wingsGive(s, L, mid) < pull ? lo : hi) = mid; }
        } else {
            // With no drive the nose is put four degrees under the horizon, where the glide it settles in is a good one, and the
            // attack is whatever that makes it, as far as the speed can pay for: all of it in a steep dive, and as the path comes
            // up no more than still leaves the craft gaining, or it would mush down at a great attack and never fly again.
            const double pays = path < -45 * D2R ? 1 : clampd((L.tas / holds - 1) / 0.25, 0, 1);
            lo = std::fabs(bank) < PI / 3 ? clampd(-4 * D2R - path, -16 * D2R, (8 + 14 * pays) * D2R) : 0;
        }
        const double turns = (wingsGive(s, L, L.alpha) - g0 * std::cos(path) * std::cos(bank)) / L.tas;
        wc = {clampd(2.0 * bank, -1.5, 1.5), 2.0 * (lo - L.alpha) + turns, 1.5 * L.beta};
        if (lit && L.tas > 1.3 * holds && (path < -8 * D2R || path > 25 * D2R)) *throttle = THROTTLE_IN;   // fast enough: more speed only makes the way round longer
    } else if (lit && !thin) {
        wc = ratesToward(s, levelNear(s, L, clampd(15 - 0.6 * L.vs, 12, 32) * D2R, 3.0 / holds), 1.2, 0.9);
    } else {
        const V3 wind = L.tas > 8 ? v : up * -1.0, axis = cross(V3{1, 0, 0}, wind);
        const double k = norm(axis), off = std::atan2(k, wind.x);
        wc = k > 1e-6 ? axis * (std::fmin(1.5 * off, 0.9) / k) : V3{0, off > 1 ? -0.9 : 0, 0};
        if (lit) *throttle = THROTTLE_IN;   // enough to turn it by
    }
    s.nozzleCmd = lit && !thin ? swivelFor(s, L, g0 + clampd(-0.6 * L.vs, -g0, 6) - wingsGive(s, L, 12 * D2R)) : 0;
    const Reach r = reachOf(s, L);
    const V3 most = fastest(r);
    wc = {clampd(wc.x, -most.x, most.x), clampd(wc.y, -most.y, most.y), clampd(wc.z, -most.z, most.z)};
    vectorLoop(s, L, r, bounded(s, L, r, pullsOn(s, L), wc, 5, 5));
    return true;
}

// ---- free hands' part ---------------------------------------------------------------------------

// How far the craft flies on its wing: whole up to 24 degrees of attack, not at all from 34, where its lift ends, nor under
// some 45 m/s.
double onWing(const Local& L) {
    if (L.tas < 1) return 0;
    const double attack = std::atan2(std::hypot(L.vAirBody.y, L.vAirBody.z), L.vAirBody.x);
    return eased((L.tas - 45) / 25) * (1 - eased((attack - 24 * D2R) / (10 * D2R)));
}

// The turning that a craft on its wing does by itself, hands off, rad/s, body axes: banked, either way up, it goes round about the
// vertical in balance, as fast as its lift would turn it with its weight held, up to a bank of sixty degrees; and a slip goes.
// On its side or on its tail it does neither, and keeps the attitude it was left in, or there would be no knife edge.
V3 withTheWay(const Local& L, V3 up, double wing) {
    const double flat = wing * eased((std::fabs(up.z) - 0.15) / 0.25);
    if (flat <= 0) return {0, 0, 0};
    const double tilt = clampd(up.y / up.z, -std::sqrt(3.0), std::sqrt(3.0)), level = std::sqrt(up.y * up.y + up.z * up.z);
    return up * (-flat * clampd(L.pull * tilt / std::fmax(40.0, L.tas * level), -0.4, 0.4)) + V3{0, 0, flat * SLIP_OUT * L.beta};
}

// The stick heavy, well before the wing lets go. Brought up to there a pull all but stays there, where the wing gives the most for
// what it costs, for as long as it has the lift: so a loop with the stick held back is a loop, and not a flop at the top of
// one. Slower, where the wing has less than WALL_GIVES g to give at its best, the nose goes on through, and the wing lets go.
// It takes only from what the stick asks.
void stiffen(const State& s, const Local& L, const Pulls& a, V3* wc) {
    const V3 v = L.vAirBody * (1 / std::fmax(1.0, L.tas));
    if (L.tas < 45 || v.x <= 0) return;
    const double at = std::atan2(std::fabs(v.z), v.x), sign = v.z >= 0 ? 1 : -1;
    if (at > WALL_END) return;
    const double pitch = sign * v.x, bend = sign * (a.all.z - v.z * dot(a.all, v)) / L.tas;
    const double gives = wingsGive(s, L, 33 * D2R) / G0, slow = WALL_CREEP + (WALL_SLOW - WALL_CREEP) * (1 - eased((gives - WALL_GIVES) / 1.0));
    double over = wc->y * pitch + adds(wc->x, s.w.x, -sign * v.y) + bend - std::fmax(slow, WALL_GAIN * (WALL_FROM - at));
    takeOff(&wc->y, pitch, &over);
}

// What a pull costs in speed the drive makes good, up to all it has, as long as it is open at all: so the lever says how hard the
// craft is driven, a loop from level flight comes round, and nobody has to think of the throttle to fly one. It keeps the
// speed the pull began with; let go, the lever is all there is. Shut, the drive is shut.
double forThePull(const State& s, const Local& L, double wing, double lever) {
    if (lever < DRIVE_OPEN || s.tv.stick.y <= 0) return lever;
    const double attack = std::atan2(std::fabs(L.vAirBody.z), L.vAirBody.x), costs = wingsGive(s, L, attack) * std::sin(attack) * (M_DRY + s.prop) / T_MAX;
    const double lost = s.tv.pace - L.tas;
    return std::fmin(1.0, lever + wing * (costs * eased(lost / 10 + 1) + clampd(lost / 30, 0, 1)));
}

// ---- the tail, taking off -----------------------------------------------------------------------

const double TAIL_BACK = 17.8, TAIL_DOWN = 1.05, TAIL_SIDE = 1.3;   // m: the bells' mouths, behind the centre of mass, under it and to each side (deck.cpp's hard points)
const double TAIL_KEEPS = 0.12, TAIL_GAIN = 4.0, TAIL_SOON = 0.25;  // m over the runway, 1/s, and s: how long the nose goes on turning once it is asked to stop
const double TAIL_CLEAR = 6.0;                                      // m: with the bells this high the craft has left

// How high the bells are over the ground.
double tailOver(const State& s, const Local& L) {
    const V3 up = irot(s.q, L.up);
    return L.alt - hillAt(s.r, timeOf(s)) - TAIL_BACK * up.x + TAIL_DOWN * up.z - TAIL_SIDE * std::fabs(up.y);
}

}   // namespace

// A person takes off: the drive opened on the wheels, until the bells are clear or the drive is shut again. A landing is not one, nor a
// bounce: there a flare needs the nose as high as it goes.
void tvLeaves(State& s, const Local& L) {
    TvState& k = s.tv;
    if (!k.free) return;
    if (s.onGround && hands.throttle > 0.4 && !s.deck.onDeck) k.leaves = 1;
    else if (k.leaves && (hands.throttle < 0.2 || L.inRing || tailOver(s, L) > TAIL_CLEAR)) k.leaves = 0;
}

// The nose let up no faster than the bells have room to come down for, by the climb there is and the turning it has already. It never
// asks the nose down: only that it wait.
double tvTailLets(const State& s, const Local& L, double rate) {
    if (!s.tv.leaves || rate <= 0) return rate;
    const double lever = TAIL_BACK * std::cos(L.pitch), room = tailOver(s, L) + TAIL_SOON * (L.vs - lever * std::fmax(0.0, s.w.y)) - TAIL_KEEPS;
    return std::fmin(rate, std::fmax(0.0, (TAIL_GAIN * room + std::fmax(0.0, L.vs)) / lever));
}

namespace {

// ---- the law ------------------------------------------------------------------------------------

// The mode's, or free hands': what is said of the wing in it is for those alone, and slow, or past the stall, they are one.
void fly(State& s, const Local& L, const Controls& h, double* throttle, bool free) {
    TvState& k = s.tv;
    const double mass = M_DRY + s.prop, g0 = gravity(s);
    const double want[3] = {h.roll, h.pitch, h.yaw};
    double* has[3] = {&k.stick.x, &k.stick.y, &k.stick.z};
    for (int i = 0; i < 3; ++i) {
        const double w = std::fabs(want[i]) < 0.02 ? 0 : clampd(want[i], -1, 1);
        if (w * *has[i] <= 0) *has[i] = 0;   // let go, or thrown over: the old way goes at once
        *has[i] = slew(*has[i], w, (free && std::fabs(*has[i]) >= 0.5 ? RISE_LATE : STICK_RISE) * OC_DT);
    }
    const bool handsOff = k.stick.x == 0 && k.stick.y == 0 && k.stick.z == 0;
    // The stick leads the attitude to keep along at the rates it asks for (below), and the craft follows as it can. Let go
    // after a tap, the craft is near it, and finishes the turn it was asked for to the degree; after a long turn it is well
    // behind, and stops where it stops.
    if (!handsOff && k.held != 2) { if (!k.held) k.hold = s.q; k.held = 2; }
    else if (handsOff && k.held == 2) {
        const Q off = qmul(qconj(s.q), k.hold);
        k.held = 2 * std::asin(clampd(std::sqrt(off.x * off.x + off.y * off.y + off.z * off.z), 0, 1)) < NUDGE ? 1 : 0;
    }
    const Reach r = reachOf(s, L);
    V3 most = fastest(r, L, k.stick);
    const Pulls pulls = pullsOn(s, L);
    const V3 up = irot(s.q, L.up);
    const double wing = free ? onWing(L) : 0, down = free ? OC_HANDS_LOAD_DOWN_G : LOAD_MAX;
    const V3 along = free ? withTheWay(L, up, wing) : V3{0, 0, 0};
    if (k.stick.y <= 0 || L.tas > k.pace) k.pace = L.tas;
    if (free) *throttle = forThePull(s, L, wing, *throttle);
    // On the wing the nose is asked round as fast as the way can be turned at the most load, and a little over, which is how
    // fast the load comes on: at speed that is slower than the craft can.
    if (wing > 0) most.y += wing * (std::fmin(most.y, ((k.stick.y < 0 ? down : LOAD_MAX) * G0 + g0) / L.tas + ONSET) - most.y);
    // The yaw turns the craft about its own upright axis; by itself, slow and the right way up, about the vertical instead, or
    // the nose, held a little high, would go round a tilted circle and come out as far below the horizon. With another key each
    // is about its own axis, or the one would turn the craft about the other's. In the Ring's air up is not the Earth's.
    const double alone = 1 - eased(std::fmax(std::fabs(k.stick.x), std::fabs(k.stick.y)) / 0.4);
    const double level = L.inRing ? 0 : alone * eased((-up.z - 0.35) / 0.35) * (1 - eased((L.tas - 100) / 50));
    const V3 about = unit(V3{0, 0, 1} * (1 - level) + up * -level);
    const double pedals = wing * eased((L.tas - 110) / 40);   // on the wing and fast the yaw is a rudder; slow, it swings the nose round
    V3 wc = V3{k.stick.x * most.x, k.stick.y * most.y, 0} + about * (k.stick.z * most.z * (1 - pedals));
    if (k.stick.z != 0) wc.z += pedals * clampd(RUDDER_GAIN * (L.beta + k.stick.z * RUDDER), -most.z, most.z);
    else if (k.stick.y != 0) wc.z += wing * (pulls.all.y / std::fmax(30.0, L.tas) + SLIP_OUT * L.beta);   // pulled, it follows its way whichever way up it is

    // The hang. The nose high enough for the thrust to point straight up and the throttle near the weight, and the craft
    // slow, or left with its nose up: then the law has the throttle, keeps the height, stops the drift and turns about the
    // vertical for the yaw, so that a person on a keyboard can stand the craft on its thrust and look about with its nose.
    // Left with its nose up it may be going fast yet: a thrust that is the weight would let it climb for ever, so the law
    // brings it to a stand. Moving the throttle away ends it, and so, while it is still fast, does the stick.
    const bool was = k.hang != 0, heavy = L.alt < AIR_TOP;
    const V3 keep = was && k.held == 1 ? irot(k.hold, L.up) : up;   // standing, by the attitude it keeps: it leans from that by itself, to stop its drift
    const double straight = std::atan2(-keep.z, keep.x), hover = mass * g0 / T_MAX;   // the swivel that points the thrust up; the throttle that carries the weight
    const bool slow = L.tas < (was ? 70 : 55) || (k.held == 1 && straight < 30 * D2R && L.tas < 160);
    // Once standing, two things do not end it: the lever left where it was, though the weight has gone down from under it with
    // the propellant; and the nose let go a little too low to stand by, on its way to where the stick had sent it.
    const double furthest = CARRY_MAX + (was && handsOff ? 15 : 2) * D2R;
    const bool weighs = std::fabs(*throttle - hover) < (was ? 0.16 : 0.12) || (was && std::fabs(*throttle - k.lever) < 0.03);
    k.hang = heavy && slow && straight > -14 * D2R && straight < furthest && std::fabs(keep.y) < 0.26 && weighs ? 1 : 0;
    if (k.hang) {
        if (!was) k.lever = *throttle;
        const V3 going = rot(s.q, L.vAirBody), drift = going - L.up * dot(going, L.up);
        if (!was || std::fabs(L.vs) > 6) k.hangAlt = L.alt;
        const double climb = clampd(clampd(0.5 * (k.hangAlt - L.alt), -4, 4) - L.vs, -8, 5);
        V3 back = drift * -0.45;
        if (norm(back) > 5) back = back * (5 / norm(back));
        const V3 a = L.up * (g0 + climb) + back - rot(s.q, pulls.air), body = irot(s.q, a);   // what is left for the thrust to give
        s.nozzleCmd = clampd(std::atan2(-body.z, body.x), 0, CARRY_MAX);
        *throttle = clampd(mass * dot(a, L.up) / std::fmax(0.5, dot(thrustAxis(s.nozzle), up)) / T_MAX, THROTTLE_IN, 1);
        wc = V3{k.stick.x * std::fmin(most.x, 2 * RATE_HANG), k.stick.y * std::fmin(most.y, RATE_HANG), 0} + up * (-k.stick.z * std::fmin(most.z, RATE_HANG));
        if (k.held == 1) {   // the attitude it was left in, leaned up to 14 degrees to put the thrust where it is wanted
            // Left with a bank, its nose past the vertical or too low, no swivel points the thrust straight up, and leaning from
            // there it would slide off for ever: so what it keeps comes round, over a few seconds, to where one does.
            const V3 u = irot(k.hold, L.up), round = cross(thrustAxis(clampd(std::atan2(-u.z, u.x), 0, CARRY_MAX)), u) * (0.5 * OC_DT / 2);
            k.hold = qunit(qmul(k.hold, Q{1, round.x, round.y, round.z}));
            const V3 d = unit(irot(k.hold, a));
            V3 lean = cross(thrustAxis(clampd(std::atan2(-d.z, d.x), 0, CARRY_MAX)), d);
            const double t = norm(lean), far = std::sin(14 * D2R);
            if (t > far) lean = lean * (far / t);
            wc = ratesToward(s, qmul(k.hold, qunit(Q{1, lean.x / 2, lean.y / 2, lean.z / 2})), 1.2, std::fmin(most.y, most.z));
        } else if (!k.held && norm(s.w) < 0.12) { k.hold = s.q; k.held = 1; }
    } else {
        // The swivel carries what the wings cannot at 12 degrees of attack, against a sink; with the nose down the craft is
        // meant to go down, and goes as steeply as it points.
        const double sinks = L.tas * std::fmin(0.0, std::sin(L.pitch));
        s.nozzleCmd = heavy ? swivelFor(s, L, g0 + clampd(0.4 * (sinks - L.vs), -g0, 5) - std::fmax(dot(pulls.air, up), wingsGive(s, L, 12 * D2R))) : 0;
        // hands off, the attitude it was left in; above the air, what the pilot's hold points at
        const double quick = std::fmin(most.x, std::fmin(most.y, most.z));
        if (k.held == 1) wc = (heavy ? ratesToward(s, k.hold, GAIN_HOLD, quick) : holdRates(s, L, k.hold, GAIN_HOLD, quick)) + along;
        else if (!k.held) { wc = wc + along; if (norm(s.w - along) < 0.06) { k.hold = s.q; k.held = 1; } }
        if (free && k.held == 1) k.hold = qunit(qmul(k.hold, Q{1, along.x * OC_DT / 2, along.y * OC_DT / 2, along.z * OC_DT / 2}));   // what it keeps goes with its way
    }
    answered(r, &wc);
    if (free) stiffen(s, L, pulls, &wc);
    wc = bounded(s, L, r, pulls, wc, LOAD_MAX, down);
    if (free) wc.y = tvTailLets(s, L, wc.y);
    if (k.held == 2) k.hold = qunit(qmul(k.hold, Q{1, wc.x * OC_DT / 2, wc.y * OC_DT / 2, wc.z * OC_DT / 2}));
    if (L.inRing) {   // in the open Ring's air everything turns with the Ring: so does the attitude to keep, and the craft with it
        const V3 turn = rot(s.q, L.airTurn) * (OC_DT / 2);
        k.hold = qunit(qmul(Q{1, turn.x, turn.y, turn.z}, k.hold));
        wc = wc + L.airTurn;
    }
    vectorLoop(s, L, r, wc);
}

}   // namespace

// ---- under another hand (tv_internal.h) ----------------------------------------------------------

namespace tv {

static void has(State& s) {   // the mode's law flies this step, whoever's stick it is
    s.tv.flying = 1;
    s.tv.back = 0;
    s.tv.why = OC_TV_NO_NONE;
    s.tv.step = s.n;
    s.atmoLaw = 0;
    s.holdValid = 0;
}

void fly(State& s, const Local& L, const Controls& h, double* throttle) {
    has(s);
    oc::fly(s, L, h, throttle, false);
}

void steer(State& s, const Local& L, V3 rates, double load) {
    has(s);
    s.tv.hang = s.tv.held = 0;
    s.tv.stick = {0, 0, 0};
    const Reach r = reachOf(s, L);
    const V3 most = fastest(r);
    s.nozzleCmd = swivelFor(s, L, gravity(s) + clampd(-0.6 * L.vs, -gravity(s), 5) - wingsGive(s, L, 12 * D2R));
    rates = {clampd(rates.x, -most.x, most.x), clampd(rates.y, -most.y, most.y), clampd(rates.z, -most.z, most.z)};
    vectorLoop(s, L, r, bounded(s, L, r, pullsOn(s, L), rates, load, load));
}

void turn(State& s, const Local& L, V3 moment) {
    has(s);
    s.tv.hang = s.tv.held = 0;
    s.tv.stick = {0, 0, 0};
    shareOut(s, reachOf(s, L), moment);
}

bool bringBack(State& s, const Local& L, double* throttle) {
    if (!oc::bringBack(s, L, throttle)) return false;
    has(s);
    s.tv.hang = s.tv.held = 0;
    return true;
}

double wingsGive(const State& s, const Local& L, double alpha) { return oc::wingsGive(s, L, alpha); }
double hover(const State& s) { return (M_DRY + s.prop) * gravity(s) / T_MAX; }

}   // namespace tv

void tvDrive(const State& s, double thrust, V3* push, V3* turn) {
    const double cs = std::cos(s.tv.side), ss = std::sin(s.tv.side);
    const double fwd = thrust * std::cos(s.nozzle), down = thrust * std::sin(s.nozzle), dn = BELL_DOWN * down, F = std::hypot(fwd, dn);
    *push = V3{0, 0, dn - down};   // the lift nozzle's part
    *turn = cross(V3{LIFT_AHEAD, 0, 0}, *push);
    for (int i = -1; i <= 1; i += 2) {   // the left bell, the right bell
        const double a = s.tv.up + i * s.tv.twist, c = std::cos(a), k = std::sin(a);
        const V3 f = V3{(fwd * c + dn * k) * cs, -F * ss, (fwd * k - dn * c) * cs} * 0.5;
        *push = *push + f;
        *turn = *turn + cross(V3{-BELL_AFT, i * BELL_OUT, 0}, f);
    }
}

void tvReset(State& s) { s.tv = TvState{}; }

// A person's step with free hands: or false, where the calm law has it. On the runway, at the Ring and above the air, and low
// and slow with the wheels down: coming in to land, or off the runway until the wheels come up or it is fast.
static bool freely(State& s, const Local& L, double* throttle) {
    TvState& k = s.tv;
    const bool ground = s.onGround || L.wheels || s.deck.onDeck;
    const double yet = k.calm ? 1.25 : 1;   // so that it does not go to and fro
    const V3 up = irot(s.q, L.up);
    k.calm = ground || (s.gear && L.alt < CALM_ALT * yet && L.tas < CALM_TAS * yet && (k.calm ? -up.z > 0.1 || std::fabs(up.x) > 0.7 : -up.z > 0.7 && std::fabs(L.pitch) < 25 * D2R));
    if (k.calm || L.inRing || L.alt > AIR_TOP) {
        if (k.flying) tvYield(s, OC_TV_NO_NONE);
        return false;
    }
    if (k.back) {   // the mode switched off: brought back to level flight, unless a hand is on the stick
        const bool still = std::fabs(hands.pitch) < 0.02 && std::fabs(hands.roll) < 0.02 && std::fabs(hands.yaw) < 0.02;
        if (still && bringBack(s, L, throttle)) { k.hang = k.held = 0; k.flying = 1; k.step = s.n; s.atmoLaw = s.holdValid = 0; return true; }
        k.back = k.held = 0;
        k.stick = {0, 0, 0};
    }
    if (!k.flying) { k.held = 0; k.stick = {0, 0, 0}; }
    k.flying = 1;
    k.why = OC_TV_NO_NONE;
    k.step = s.n;
    s.atmoLaw = 0;   // the calm law takes the craft afresh when it has it again
    s.holdValid = 0;
    fly(s, L, hands, throttle, true);
    s.rcs = V3{clampd(hands.tx, -1, 1), clampd(hands.ty, -1, 1), clampd(hands.tz, -1, 1)} * RCS_ACC;
    return true;
}

bool tvPilot(State& s, const Local& L, double* throttle) {
    TvState& k = s.tv;
    if (k.flying && k.step != s.n - 1) tvYield(s, OC_TV_NO_NONE);   // docked since, or wrecked: the hold it had is no longer the craft's
    const bool was = k.flying != 0;
    int why = OC_TV_NO_NONE;
    if (s.onGround || s.deck.onDeck || (!was && L.alt < tv::CLEAR_M)) why = OC_TV_NO_GROUND;
    else if (s.prop <= 0) why = OC_TV_NO_PROP;
    else if (*throttle < (was && !k.back ? THROTTLE_OUT : THROTTLE_IN)) why = OC_TV_NO_THRUST;
    k.why = why;
    if (k.on && !why) {
        if (!was || k.back) { k.held = 0; k.stick = {0, 0, 0}; }
        k.back = 0;
        k.flying = 1;
        k.step = s.n;
        s.atmoLaw = 0;   // the normal law takes the craft afresh when it has it again
        s.holdValid = 0;
        fly(s, L, hands, throttle, false);
        s.rcs = V3{clampd(hands.tx, -1, 1), clampd(hands.ty, -1, 1), clampd(hands.tz, -1, 1)} * RCS_ACC;
        return true;
    }
    if (k.free == OC_HANDS_FREE) return freely(s, L, throttle);   // nothing to be brought back from: they have it as it is
    return tvBack(s, L, throttle);
}

bool tvBack(State& s, const Local& L, double* throttle) {
    TvState& k = s.tv;
    if (!k.flying) return false;
    if (!s.onGround && !s.deck.onDeck && bringBack(s, L, throttle)) {
        k.back = 1;
        k.hang = k.held = 0;
        k.step = s.n;
        return true;
    }
    tvYield(s, k.why);   // flying again, or on the ground
    return false;
}

void tvYield(State& s, int why) {
    const int on = s.tv.on, free = s.tv.free, calm = s.tv.calm, leaves = s.tv.leaves;
    s.tv = TvState{};
    s.tv.on = on;
    s.tv.free = free;
    s.tv.calm = calm;
    s.tv.leaves = leaves;
    if (on) s.tv.why = why;
}

void tvWriteOut(const State& s) {
    const TvState& k = s.tv;
    const Local L = localOf(s);
    const bool flying = k.flying && k.step == s.n - 1 && !(s.guard.flying && !k.on);   // the guard turns the craft on its bells whether the mode is on or not
    std::memset(out, 0, sizeof out);
    out[OC_TV_ON] = k.on;
    out[OC_TV_FLYING] = flying;
    if (k.on && (!flying || k.back)) out[OC_TV_WHY] = s.autoMode != OC_AUTO_OFF ? OC_TV_NO_CREW : k.why;
    out[OC_TV_GIMBAL_PITCH_DEG] = k.up * R2D;
    out[OC_TV_GIMBAL_YAW_DEG] = k.side * R2D;
    if (L.tas > 1) out[OC_TV_ATTACK_DEG] = std::atan2(std::hypot(L.vAirBody.y, L.vAirBody.z), L.vAirBody.x) * R2D;
    out[OC_TV_BURST] = burstShare(L.alpha, L.mach);
    out[OC_TV_GRIP] = surfaceGrip(L.alpha, L.beta, L.mach).y;
    out[OC_TV_ROLL_RATE_DEG] = s.w.x * R2D;
    out[OC_TV_PITCH_RATE_DEG] = s.w.y * R2D;
    out[OC_TV_YAW_RATE_DEG] = s.w.z * R2D;
    out[OC_TV_HANG] = flying && k.hang;
    out[OC_TV_BACK] = flying && k.back;
    out[OC_TV_GIMBAL_ROLL_DEG] = k.twist * R2D;
    out[OC_TV_SWIVEL_DEG] = s.nozzle * R2D;
    out[OC_TV_HOVER] = tv::hover(s);
    out[OC_TV_HANDS] = k.free;
    out[OC_TV_FREE] = flying && k.free == OC_HANDS_FREE && !k.on && !k.back && s.autoMode == OC_AUTO_OFF;
    out[OC_TV_WING] = L.inRing ? 1 : onWing(L);
    const double at = out[OC_TV_ATTACK_DEG];
    out[OC_TV_SHAKE] = L.inRing || L.mach > MACH_WHOLE ? 0 : eased((at - 25) / 9) * (1 - 0.7 * eased((at - 50) / 40)) * clampd(L.qbar / 6000, 0, 1);
    out[OC_TV_LOAD] = L.tas > 1 ? -airForce(L.alpha, L.beta, L.mach, L.vAirBody * (1 / L.tas)).z * L.qbar * S_REF / ((M_DRY + s.prop) * G0) : 0;
}

void tvHash(const State& s, unsigned& h) {
    const TvState& k = s.tv;
    if (!k.on && !k.flying && !k.free) return;
    const double v[] = {(double)k.on, (double)k.flying, (double)k.why, (double)k.back, (double)k.hang, (double)k.held, (double)k.free, (double)k.calm, (double)k.leaves, k.pace, (double)k.step, k.up, k.side, k.twist,
                        k.stick.x, k.stick.y, k.stick.z, k.hold.w, k.hold.x, k.hold.y, k.hold.z, k.hangAlt, k.lever};
    hashDoubles(h, v, sizeof v / sizeof v[0]);
}

}   // namespace oc

extern "C" {

void oc_tv(int on) {
    oc::TvState& k = oc::g.tv;
    if (k.on && !on && k.flying && k.free == OC_HANDS_FREE) k.back = 1;   // free hands need no way back: but the key is how one is asked for
    k.on = on ? 1 : 0;   // switched off past the stall, the way back flies on (tvBack)
    if (!k.flying) oc::tvYield(oc::g, OC_TV_NO_NONE);
    oc::writeOut();
}

void oc_hands(int law) {
    oc::g.tv.free = law == OC_HANDS_FREE || law == OC_HANDS_EASY ? law : OC_HANDS_CALM;   // calm again past the stall, the craft is brought back first (tvBack)
    if (law != OC_HANDS_FREE) oc::g.tv.calm = 0;
    if (!oc::g.tv.free) oc::g.tv.leaves = 0;
    oc::writeOut();
}

const double* oc_tv_out(void) { return oc::out; }
int oc_tv_out_len(void) { return OC_TV_COUNT; }

}   // extern "C"
