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
const double BELL_AFT = 16.3, BELL_OUT = 1.35;
const double GIMBAL_MAX = OC_TV_GIMBAL_DEG * D2R, GIMBAL_RATE = OC_TV_GIMBAL_DPS * D2R;
// With the swivel out, the lift nozzle, LIFT_AHEAD in front, carries the part of the thrust that is down, and the bells
// the rest, so that the two together push through the centre of mass, as deck.cpp has it: the bells' share of the down part.
const double LIFT_AHEAD = 10.0, BELL_DOWN = LIFT_AHEAD / (LIFT_AHEAD + BELL_AFT);
const double CARRY_MAX = 60 * D2R;   // the furthest the swivel goes in this mode: past it the bells no longer turn the craft

// ---- the law's numbers --------------------------------------------------------------------------
const double RATE_X = 180 * D2R, RATE_Y = 60 * D2R, RATE_Z = 60 * D2R;   // what the stick asks for at its stop
const double HALT_X = 30 * D2R, HALT_YZ = 15 * D2R;   // and no faster than the craft could stop within this angle, if its bells turned at once
const double RATE_HANG = 35 * D2R;             // in the hang, gently
const double GAIN = 8.0, GAIN_HOLD = 2.5;      // 1/s, of the rates, and of the attitude it keeps
const double STICK_RISE = 10.0;                // 1/s: a key is all or nothing, so it comes on over a tenth of a second
const double NUDGE = 8 * D2R;                  // let go this near to what the stick asked for, the craft goes on to it exactly
const double LOAD_MAX = OC_TV_LOAD_G, LOAD_SIDE = 4.0;   // g: the attack has no limit, the wing's load has
const double THROTTLE_OUT = OC_TV_THROTTLE_OUT, THROTTLE_IN = OC_TV_THROTTLE_IN;   // under the first the mode lets go, and from the second takes up again
const double CLEAR_M = 13.0;                   // m of height before it takes up: the wheels ten metres off the runway
const double AIR_TOP = 60000, BACK_TOP = 18000;   // m: above these there is no weight to carry, and no falling out of the sky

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

// Rates in; the bells, the surfaces and the thrusters out. The torque is what gives the wanted angular acceleration, less
// what the air and the spin already give, as rateLoop has it. The bells take the share of it that they have of the whole,
// so that nothing is spent before the rest; they move at their own rate, and the others make up what they have not reached.
void vectorLoop(State& s, const Local& L, const Reach& r, V3 wc) {
    TvState& k = s.tv;
    const V3 air = L.tas > 0.5 && L.qbar > 1e-6 ? airMoment(L.qbar, L.tas, L.alpha, L.beta, L.mach, s.w - L.airTurn) : V3{0, 0, 0};
    const V3 gyro = cross(s.w, V3{IXX * s.w.x, IYY * s.w.y, IZZ * s.w.z});
    const V3 need = V3{IXX * GAIN * (wc.x - s.w.x), IYY * GAIN * (wc.y - s.w.y), IZZ * GAIN * (wc.z - s.w.z)} + gyro - air;
    const V3 m{clampd(need.x, -r.all.x, r.all.x), clampd(need.y, -r.all.y, r.all.y), clampd(need.z, -r.all.z, r.all.z)};
    const double T = thrustNow(s);
    double up = 0, side = 0, twist = 0;
    if (T > 0.02 * T_MAX) {
        const V3 b{m.x * r.bells.x / r.all.x, m.y * r.bells.y / r.all.y, m.z * r.bells.z / r.all.z};
        const double fwd = T * std::cos(s.nozzle), dn = BELL_DOWN * T * std::sin(s.nozzle), F = std::hypot(fwd, dn), out0 = std::atan2(dn, fwd);
        const double cs = std::cos(k.side);
        side = std::asin(clampd(b.z / (BELL_AFT * F), -std::sin(GIMBAL_MAX), std::sin(GIMBAL_MAX)));
        up = clampd(out0 - std::asin(clampd((dn - b.y / BELL_AFT) / (F * cs), -1, 1)), -GIMBAL_MAX, GIMBAL_MAX);
        const double left = GIMBAL_MAX - std::fabs(up);   // the pitch first: what is left of the travel sets the bells apart
        twist = clampd(std::asin(clampd(b.x / (BELL_OUT * F * cs * std::fmax(0.2, std::cos(out0 - k.up))), -1, 1)), -left, left);
    }
    k.up = slew(k.up, up, GIMBAL_RATE * OC_DT);
    k.side = slew(k.side, side, GIMBAL_RATE * OC_DT);
    k.twist = slew(k.twist, twist, GIMBAL_RATE * OC_DT);
    V3 push, turn;
    tvDrive(s, T, &push, &turn);
    const V3 rest = m - turn, most = r.fins + r.jets;
    s.torque = {clampd(rest.x, -most.x, most.x), clampd(rest.y, -most.y, most.y), clampd(rest.z, -most.z, most.z)};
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

double normalAt(double alpha, double mach) {   // the wing's push square to itself, by its coefficient
    double cl, cd, cl0, cd0;
    liftDrag(alpha, mach, &cl, &cd);
    liftDrag(0, mach, &cl0, &cd0);
    return cl * std::cos(alpha) + (cd - cd0) * std::sin(alpha);
}

// Takes off a rate what it adds to an excess, as far as the excess goes. lever: how much of it a unit of the rate makes.
void takeOff(double* rate, double lever, double* over) {
    const double makes = *rate * lever;
    if (*over <= 0 || makes <= 0) return;
    const double cut = std::fmin(makes, *over);
    *rate -= cut / lever;
    *over -= cut;
}

// The attack is the pilot's to choose; two things are not. The wing bears LOAD_MAX: above about 150 m/s near the ground the
// stick held back pulls that, and as the speed goes the attack runs on past the stall by itself. And the sideslip stops
// where the roll and the yaw can still be held against the fins. Each takes away from what the stick asks before it asks
// for anything itself, and neither ever asks for a roll. (Two fast rates at once are not a third: the moment they make about
// the other axis is in the torque asked for, and what is left of it when the bells are at their stops turned the craft at
// most 10 degrees a second, measured; held to what they could answer in full, it rolled at 108 for 144.)
V3 bounded(const State& s, const Local& L, const Reach& r, const Pulls& a, V3 wc, double load) {
    if (L.tas < 30) return wc;
    const double mass = M_DRY + s.prop, kq = L.qbar * S_REF;
    const V3 v = L.vAirBody * (1 / L.tas), bend = (a.all - v * dot(a.all, v)) * (1 / L.tas);   // the way through the air, and how fast it turns by itself
    const double bears = load * G0 * mass / kq;
    if (normalAt(ALPHA_BURST, L.mach) > bears) {   // the push is most at the burst: if the wing bears that it bears any attack
        double lo = 0, hi = ALPHA_BURST;
        for (int i = 0; i < 24; ++i) { const double mid = 0.5 * (lo + hi); (normalAt(mid, L.mach) < bears ? lo : hi) = mid; }
        const double sign = v.z >= 0 ? 1 : -1, pitch = sign * v.x, roll = -sign * v.y;   // what a unit of each adds to the attack's sine
        double over = wc.y * pitch + wc.x * roll + sign * bend.z - 4.0 * (std::sin(lo) - std::fabs(v.z));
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
        double over = wc.z * yaw + wc.x * roll + sign * bend.y - 2.5 * (std::sin(most) - std::fabs(v.y));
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

bool wingborne(const State& s, const Local& L) {
    return std::fabs(L.alpha) < 20 * D2R && std::fabs(L.beta) < 12 * D2R && norm(s.w) < 0.5 && wingsGive(s, L, 14 * D2R) > 0.95 * gravity(s) &&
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
    const double goal = lit ? 2 * D2R : -10 * D2R;   // a little up on the drive; without it, about the craft's best glide
    if (L.alt > BACK_TOP || (wingborne(s, L) && path > goal - 5 * D2R && std::fabs(L.roll) < 12 * D2R)) return false;
    const V3 v = L.tas > 1 ? L.vAirBody * (1 / L.tas) : V3{1, 0, 0}, up = irot(s.q, L.up);
    const double holds = L.tas * std::sqrt(g0 / std::fmax(1e-3, wingsGive(s, L, 14 * D2R)));   // m/s: where the wings carry the craft
    V3 wc;
    if (lit) *throttle = 1;
    if (L.tas > 0.75 * holds && v.x > 0.88) {   // the wings bite: the lift upward, and pull, hard until the path is nearly there
        const V3 lift = up - v * dot(up, v);
        const double bank = norm(lift) > 0.2 ? std::atan2(lift.y, -lift.z) : 0;   // straight down, any way out will do
        // up to four g toward the goal from under it, and from over it a push, or a craft left climbing steeply, with thrust to
        // spare, would climb for ever
        const double pull = std::fabs(bank) < PI / 3 ? g0 * std::cos(path) + clampd((goal - path) / 0.2, lit ? -0.6 : 0, 1) * 4 * G0 : 0;
        // With no drive the speed has to pay for the pull: all of it in a steep dive, and as the path comes up no more than
        // still leaves the craft gaining, or it would mush down at a great attack and never fly again.
        const double pays = path < -45 * D2R ? 1 : clampd((L.tas / holds - 1) / 0.25, 0, 1);
        double lo = lit && path > goal ? -16 * D2R : 0, hi = (lit ? 28 : 8 + 14 * pays) * D2R;
        for (int i = 0; i < 20; ++i) { const double mid = 0.5 * (lo + hi); (wingsGive(s, L, mid) < pull ? lo : hi) = mid; }
        const double turns = (wingsGive(s, L, L.alpha) - g0 * std::cos(path) * std::cos(bank)) / L.tas;
        wc = {clampd(2.0 * bank, -1.5, 1.5), 2.0 * (lo - L.alpha) + turns, 1.5 * L.beta};
        if (lit && L.tas > 1.3 * holds && (path < -8 * D2R || path > 25 * D2R)) *throttle = THROTTLE_IN;   // fast enough: more speed only makes the way round longer
    } else if (lit) {
        wc = ratesToward(s, levelNear(s, L, clampd(15 - 0.6 * L.vs, 12, 32) * D2R, 3.0 / holds), 1.2, 0.9);
    } else {
        const V3 wind = L.tas > 8 ? v : up * -1.0, axis = cross(V3{1, 0, 0}, wind);
        const double k = norm(axis), off = std::atan2(k, wind.x);
        wc = k > 1e-6 ? axis * (std::fmin(1.5 * off, 0.9) / k) : V3{0, off > 1 ? -0.9 : 0, 0};
    }
    s.nozzleCmd = lit ? swivelFor(s, L, g0 + clampd(-0.6 * L.vs, -g0, 6) - wingsGive(s, L, 12 * D2R)) : 0;
    const Reach r = reachOf(s, L);
    const V3 most = fastest(r);
    wc = {clampd(wc.x, -most.x, most.x), clampd(wc.y, -most.y, most.y), clampd(wc.z, -most.z, most.z)};
    vectorLoop(s, L, r, bounded(s, L, r, pullsOn(s, L), wc, 5));
    return true;
}

// ---- the law ------------------------------------------------------------------------------------

void fly(State& s, const Local& L, const Controls& h, double* throttle) {
    TvState& k = s.tv;
    const double mass = M_DRY + s.prop, g0 = gravity(s);
    const double want[3] = {h.roll, h.pitch, h.yaw};
    double* has[3] = {&k.stick.x, &k.stick.y, &k.stick.z};
    for (int i = 0; i < 3; ++i) {
        const double w = std::fabs(want[i]) < 0.02 ? 0 : clampd(want[i], -1, 1);
        if (w * *has[i] <= 0) *has[i] = 0;   // let go, or thrown over: the old way goes at once
        *has[i] = slew(*has[i], w, STICK_RISE * OC_DT);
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
    const V3 most = fastest(r);
    const Pulls pulls = pullsOn(s, L);
    const V3 up = irot(s.q, L.up);
    // The yaw turns the craft about its own upright axis; slow and the right way up, about the vertical instead, or the nose,
    // held a little high, would go round a tilted circle and come out as far below the horizon.
    const double level = eased((-up.z - 0.35) / 0.35) * (1 - eased((L.tas - 60) / 40));
    const V3 about = unit(V3{0, 0, 1} * (1 - level) + up * -level);
    V3 wc = V3{k.stick.x * most.x, k.stick.y * most.y, 0} + about * (k.stick.z * most.z);

    // The hang. The nose high enough for the thrust to point straight up and the throttle near the weight, and the craft
    // slow, or left with its nose up: then the law has the throttle, keeps the height, stops the drift and turns about the
    // vertical for the yaw, so that a person on a keyboard can stand the craft on its thrust and look about with its nose.
    // Left with its nose up it may be going fast yet: a thrust that is the weight would let it climb for ever, so the law
    // brings it to a stand. Moving the throttle away ends it, and so, while it is still fast, does the stick.
    const double straight = std::atan2(-up.z, up.x), hover = mass * g0 / T_MAX;   // the swivel that points the thrust up; the throttle that carries the weight
    const bool was = k.hang != 0, heavy = L.alt < AIR_TOP;
    const bool slow = L.tas < (was ? 70 : 55) || (k.held == 1 && straight < 30 * D2R && L.tas < 160);
    k.hang = heavy && slow && straight > -14 * D2R && straight < CARRY_MAX + 2 * D2R && std::fabs(up.y) < 0.26 && std::fabs(*throttle - hover) < (was ? 0.16 : 0.12) ? 1 : 0;
    if (k.hang) {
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
        if (k.held == 1) wc = heavy ? ratesToward(s, k.hold, GAIN_HOLD, quick) : holdRates(s, L, k.hold, GAIN_HOLD, quick);
        else if (!k.held && norm(s.w) < 0.06) { k.hold = s.q; k.held = 1; }
    }
    wc = bounded(s, L, r, pulls, wc, LOAD_MAX);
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
    oc::fly(s, L, h, throttle);
}

void steer(State& s, const Local& L, V3 rates, double load) {
    has(s);
    s.tv.hang = s.tv.held = 0;
    s.tv.stick = {0, 0, 0};
    const Reach r = reachOf(s, L);
    const V3 most = fastest(r);
    s.nozzleCmd = swivelFor(s, L, gravity(s) + clampd(-0.6 * L.vs, -gravity(s), 5) - wingsGive(s, L, 12 * D2R));
    rates = {clampd(rates.x, -most.x, most.x), clampd(rates.y, -most.y, most.y), clampd(rates.z, -most.z, most.z)};
    vectorLoop(s, L, r, bounded(s, L, r, pullsOn(s, L), rates, load));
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

bool tvPilot(State& s, const Local& L, double* throttle) {
    TvState& k = s.tv;
    if (k.flying && k.step != s.n - 1) tvYield(s, OC_TV_NO_NONE);   // docked since, or wrecked: the hold it had is no longer the craft's
    const bool was = k.flying != 0;
    int why = OC_TV_NO_NONE;
    if (s.onGround || s.deck.onDeck || (!was && L.alt < CLEAR_M)) why = OC_TV_NO_GROUND;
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
        fly(s, L, hands, throttle);
        s.rcs = V3{clampd(hands.tx, -1, 1), clampd(hands.ty, -1, 1), clampd(hands.tz, -1, 1)} * RCS_ACC;
        return true;
    }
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
    const int on = s.tv.on;
    s.tv = TvState{};
    s.tv.on = on;
    if (on) s.tv.why = why;
}

void tvWriteOut(const State& s) {
    const TvState& k = s.tv;
    const Local L = localOf(s);
    const bool flying = k.flying && k.step == s.n - 1;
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
    out[OC_TV_LOAD] = L.tas > 1 ? -airForce(L.alpha, L.beta, L.mach, L.vAirBody * (1 / L.tas)).z * L.qbar * S_REF / ((M_DRY + s.prop) * G0) : 0;
}

void tvHash(const State& s, unsigned& h) {
    const TvState& k = s.tv;
    if (!k.on && !k.flying) return;
    const double v[] = {(double)k.on, (double)k.flying, (double)k.why, (double)k.back, (double)k.hang, (double)k.held, (double)k.step, k.up, k.side, k.twist,
                        k.stick.x, k.stick.y, k.stick.z, k.hold.w, k.hold.x, k.hold.y, k.hold.z, k.hangAlt};
    hashDoubles(h, v, sizeof v / sizeof v[0]);
}

}   // namespace oc

extern "C" {

void oc_tv(int on) {
    oc::g.tv.on = on ? 1 : 0;   // switched off past the stall, the way back flies on (tvBack)
    if (!oc::g.tv.flying) { oc::g.tv = oc::TvState{}; oc::g.tv.on = on ? 1 : 0; }
    oc::writeOut();
}

const double* oc_tv_out(void) { return oc::out; }
int oc_tv_out_len(void) { return OC_TV_COUNT; }

}   // extern "C"
