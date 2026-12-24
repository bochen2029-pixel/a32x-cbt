// autoland_way.cpp — see autoland_way.h: the way down through the Ring's air, found by going over it again and again. MIT.
//
// The craft in it is a point with a nose: the turning frame's own equations (deck.cpp, forceFor turned round), the core's own wing in
// the core's own air (airForce, oc_ring_air), the drive's push in two parts, through the seats and forward; and because the cabin
// turns no faster than passengers like and the drive takes its time, the nose, its rate and the pushes are part of where the craft is, and
// only their changes are done to it. So the wings are free, the drive costs what it burns, and what is smooth is cheap; and out of
// that alone comes the landing: down where the air is thick enough for the speed, the weight on the wings, their drag the brake, the
// nose coming up as the speed goes, and in the last ten seconds onto the jets.
//
// How it is found: iterated linear-quadratic control (Li and Todorov, 2004, on Mayne's differential dynamic programming of 1966), its
// costs all squares (Gauss and Newton's way), its time free. Along the way as it is, what each interval leads to and what it costs is
// differenced; worked back from the touch, that gives what to do otherwise at every place, and how to answer being off it; flown forward
// from where the craft really is, a better way. Each go is a whole way that ends at the pad, or as near as that one comes. A guess need not
// be a motion: its places are given with it, and the first go closes the gaps.

#include "autoland_way.h"

#include "autoland_internal.h"
#include "deck_internal.h"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace oc {

using namespace deck;

namespace {

const double SLOPE = std::tan(OC_AL_GLIDE_DEG * D2R);
const int COSTS = 22, ENDS = 11;

// ---- chosen: what a way is to be like -----------------------------------------------------------------------
// The unit is a metre a second of the drive's, about 1.7 kg. Each is per second of what it names, squared where that has a size.
const double USE = 1, TIME = 0.5;                          // the drive's push, m/s2; the time
const double FORWARD = 0.5;                                // a push along the cabin's floor, m/s2
const double TURNS = 0.15, TURNING = 0.05;                 // the nose's rate changed, deg/s2; its rate, deg/s
const double BANKED = 0.02, BANKING = 0.25;                // the bank, deg; its rate, deg/s
const double PUSHES = 0.4, ASIDE = 3.3;                    // the drive's pushes changed, m/s3; the small thrusters across, m/s2
const double FELT = 0.8;                                   // the push through the seats changed, m/s3
const double LINE = 0.0015, ACROSS = 0.004;                // off the glide path's line, m, far out; off the pad's, m
// and past these it costs a great deal
const double ATTACK = 30, NOSE = 27, LOAD = 1.10;          // deg, deg, g: the wing's vortices burst at 34
const double TAIL = 4.0;                                   // m of air under the bells until the last seconds
const double STEEP = 0.5, STEEP_M = 15;                    // over the floor it keeps this much for each metre from the pad, up to so many
const double SINK0 = 0.29, SINK = 0.28, SURE = 1.0;        // m/s: how fast it goes down in the last SURE m, the navigation's error and more, and for
                                                           // each metre over that
const double CEILING = 250, UNDER = 270;                   // m: under the yokes, whose undersides are at 300, and at the very most
const double YOKE_IN = 2160, YOKE_OUT = 3080, RISES = 0.35; // m of arc to the pad: where, for one pad or another, one crosses the way in; and how the ceiling rises further out
const double BRAKE = 0.35;                                 // m/s2 backward, which the small thrusters give and the drive cannot
const double LEAST = 0.3;                                  // s: no first interval shorter than this
const double GUESS_LEAN[WAY_GUESSES] = {20 * D2R, 13 * D2R, 26 * D2R}, GUESS_SINK[WAY_GUESSES] = {3, 1.2, 2};   // the guesses' braking: the thrust, or the wing, leaning back so; m/s down over the pad, at most

double hinge(double x) { return x > 0 ? x : 0; }
double tamed(double x, double at) { return x / std::sqrt(1 + std::fabs(x) / at); }   // its square is a square near nothing, and past `at` grows as the distance does

// The time to go at the grid's i-th place from the touch.
double toGoAt(int i) {
    return i <= 12 ? 0.25 * i : i <= 22 ? 3 + 0.5 * (i - 12) : i <= 32 ? 8 + (i - 22) : i <= 40 ? 18 + 1.5 * (i - 32) : 30 + 2.5 * (i - 40);
}
double lengthOf(int n, int i, double go) { return (i == n - 1 ? go : toGoAt(i + 1)) - toGoAt(i); }   // of the i-th of n intervals, go s before the touch
int intervals(double go) { int n = 1; while (n < WAY_MOST && go > toGoAt(n) + LEAST) ++n; return n; }

// ---- the motion ---------------------------------------------------------------------------------------------

struct Spot { double x[WAY_X]; };

// An interval flown: the midpoint's rule, or Runge and Kutta's for the long ones. felt: at its beginning.
void step(const double* x, const double* u, double dt, const WayAir& air, double* next, WayFelt* felt) {
    double a[WAY_X], b[WAY_X], y[WAY_X];
    wayRates(x, u, air, a, felt);
    for (int i = 0; i < WAY_X; ++i) y[i] = x[i] + a[i] * dt / 2;
    wayRates(y, u, air, b, nullptr);
    if (dt < 0.6) {
        for (int i = 0; i < WAY_X; ++i) next[i] = x[i] + b[i] * dt;
        for (int i = 0; i < 3; ++i) next[i] = x[i] + dt * (x[WX_SD + i] + dt * b[WX_SD + i] / 2);
        return;
    }
    double c[WAY_X], d[WAY_X];
    for (int i = 0; i < WAY_X; ++i) y[i] = x[i] + b[i] * dt / 2;
    wayRates(y, u, air, c, nullptr);
    for (int i = 0; i < WAY_X; ++i) y[i] = x[i] + c[i] * dt;
    wayRates(y, u, air, d, nullptr);
    for (int i = 0; i < WAY_X; ++i) next[i] = x[i] + dt / 6 * (a[i] + 2 * b[i] + 2 * c[i] + d[i]);
}

// ---- what it costs --------------------------------------------------------------------------------------------

// The wing's angle to the air, degrees.
double attackOf(const double* y, const WayAir& air) {
    const double ahead = -y[WX_SD] * (R - y[WX_H]) / R - air.wind[0] * windGrows(y[WX_H]), rise = y[WX_HD], sn = std::sin(y[WX_NOSE]), cs = std::cos(y[WX_NOSE]);
    return std::atan2(ahead * sn - rise * cs, ahead * cs + rise * sn) * R2D;
}

// An interval's costs, from what is felt at its beginning and its end and where it ends, tau s before the touch: r, whose squares add
// up to twice the cost.
void costs(const double* x, const double* u, const double* y, const WayFelt& before, const WayFelt& after, double dt, double tau, const WayAir& air, const WayGoal& goal, double* r) {
    const double d = std::sqrt(2 * dt), s = y[WX_S], h = y[WX_H], nose = y[WX_NOSE];
    const double attack = attackOf(y, air), flying = clampd((-y[WX_SD] - air.wind[0] * windGrows(h) - 8) / 10, 0, 1);
    const double far = clampd(s / 400, 0, 1), over = std::fmax(h - goal.h, 0.0), along = std::hypot(y[WX_SD], y[WX_CD]), soft = 1 / goal.brisk;
    int k = 0;
    r[k++] = d * std::sqrt(USE * std::sqrt(x[WX_UP] * x[WX_UP] + x[WX_ON] * x[WX_ON] + 0.01));
    r[k++] = d * std::sqrt(TIME * goal.brisk * goal.brisk);
    r[k++] = d * std::sqrt(FORWARD) * x[WX_ON];
    r[k++] = d * std::sqrt(TURNS * soft * soft) * u[WU_TURN] * R2D;
    r[k++] = d * std::sqrt(TURNING * soft * soft) * y[WX_TURN] * R2D;
    r[k++] = d * std::sqrt(BANKED) * y[WX_BANK] * R2D;
    r[k++] = d * std::sqrt(BANKING) * u[WU_BANK] * R2D;
    r[k++] = d * std::sqrt(PUSHES * soft) * u[WU_UP];
    r[k++] = d * std::sqrt(PUSHES * soft) * u[WU_ON];
    r[k++] = d * std::sqrt(ASIDE) * u[WU_SIDE];
    r[k++] = d * std::sqrt(FELT * soft) * (after.seat - before.seat) / dt;
    r[k++] = d * std::sqrt(LINE) * far * tamed(h - H_HOVER - SLOPE * std::fmax(s, 0.0) - (goal.down ? 0 : goal.h - H_HOVER), 30);
    r[k++] = d * std::sqrt(ACROSS) * tamed(y[WX_C], 15);
    r[k++] = d * flying * (hinge(attack - ATTACK) + hinge(1 - attack));
    r[k++] = d * 63 * hinge(after.all / G0 - LOAD - 0.1 * (goal.brisk - 1));
    r[k++] = d * (hinge(nose * R2D - NOSE) + hinge(-2 - nose * R2D));
    r[k++] = d * 12 * (hinge(-y[WX_UP]) + hinge(-y[WX_ON] - BRAKE));
    r[k++] = d * 2 * hinge(TAIL - (goal.down ? 1.2 * clampd(1 - tau / 6, 0, 1) : 0) - (h + TAIL_X * std::sin(std::fabs(nose))));
    r[k++] = d * hinge((goal.down ? H_CONTACT + std::fmin(STEEP_M, STEEP * std::fabs(s)) : goal.least) - h);
    r[k++] = goal.down ? d * 8 / (1 + over / 4) * hinge(along - 0.05 - 0.2 * hinge(over - 2 * SURE) - 0.06 * hinge(over - 4) * hinge(over - 4)) : 0;   // straight down in the end
    r[k++] = d * 30 * hinge(-y[WX_HD] - SINK0 - SINK * goal.brisk * hinge(over - SURE));   // dear: every second longer over the pad costs ten
    r[k++] = s > 1800 ? d * hinge(h - CEILING - RISES * hinge(s - YOKE_OUT - 200)) : 0;
}
// And of how far from the goal it ends: still, which matters, and near the middle of the pad, which matters less: held to it as closely as
// still, the last metres went after every third of a metre that the navigation was wrong by, and came down sliding.
void ends(const double* x, const WayGoal& goal, double* r) {
    r[0] = x[WX_S] / 0.3; r[1] = (x[WX_H] - goal.h) / 0.02; r[2] = x[WX_C] / 0.3;
    r[3] = x[WX_SD] / 0.05; r[4] = (x[WX_HD] + goal.sink) / 0.03; r[5] = x[WX_CD] / 0.05;
    r[6] = x[WX_NOSE] * R2D / 0.3; r[7] = x[WX_TURN] * R2D / 0.3; r[8] = x[WX_BANK] * R2D / 0.3;
    // to go on hovering it must have its weight held, too. (Left out, it came to its stop still pulling down, and sank 28 m before the hover's law had it.)
    r[9] = goal.down ? 0 : (x[WX_UP] - (R - x[WX_H]) * W * W) / 0.1; r[10] = goal.down ? 0 : x[WX_ON] / 0.1;
}
double half(const double* r, int n) { double all = 0; for (int i = 0; i < n; ++i) all += r[i] * r[i]; return all / 2; }

// Flown and reckoned: its end into y, its costs into r.
void interval(const double* x, const double* u, double dt, double tau, const WayAir& air, const WayGoal& goal, double* y, double* r) {
    WayFelt before, after;
    double rates[WAY_X];
    step(x, u, dt, air, y, &before);
    wayRates(y, u, air, rates, &after);
    costs(x, u, y, before, after, dt, tau, air, goal, r);
}

// ---- the way dealt out anew ------------------------------------------------------------------------------------

// The way from t on: where it is then (its new beginning), the intervals still ahead, and its places at their ends, at[i] the grid's
// i-th. What is done in the first of them is the mean of what was to be done in all that time. (Dropped with the end of an interval, what
// was to be done in its last tenth of a second was a pitch of the nose, and the way without it ended 400 m under the floor.)
void dealt(WayDown& w, double t, const WayAir& air, double at[][WAY_X]) {
    Spot spots[WAY_MOST + 1], from;
    double sum[WAY_U] = {}, time = 0;
    const double go0 = w.end - w.t0, go = w.end - t;
    const int n = intervals(go);
    std::memcpy(spots[w.n].x, w.from, sizeof w.from);
    from = spots[w.n];
    for (int i = w.n - 1; i >= 0; --i) {
        const double begins = i == w.n - 1 ? go0 : toGoAt(i + 1), stops = toGoAt(i);
        const double* x = spots[i + 1].x;
        step(x, w.u[i], begins - stops, air, spots[i].x, nullptr);
        if (go < begins && go >= stops) step(x, w.u[i], begins - go, air, from.x, nullptr);
        for (int j = i + 1; i == w.n - 1 && j < n; ++j) if (toGoAt(j) < begins) step(x, w.u[i], begins - toGoAt(j), air, at[j], nullptr);
        if (i < n) std::memcpy(at[i], spots[i].x, sizeof from.x);
        const double part = std::fmin(begins, go) - std::fmax(stops, toGoAt(n - 1));
        if (part > 0) { time += part; for (int k = 0; k < WAY_U; ++k) sum[k] += w.u[i][k] * part; }
    }
    for (int i = w.n; i < n; ++i) std::memcpy(w.u[i], w.u[w.n - 1], sizeof w.u[0]);
    if (time > 0) for (int k = 0; k < WAY_U; ++k) w.u[n - 1][k] = sum[k] / time;
    std::memcpy(w.from, from.x, sizeof w.from);
    w.t0 = t;
    w.n = n;
}

}   // namespace

// ---- what others may ask --------------------------------------------------------------------------------------

double windGrows(double h) {
    static const double ten = std::log(10 / 0.1 + 1);
    return std::log(std::fmax(h, 0.0) / 0.1 + 1) / ten;
}

void wayRates(const double* x, const double* u, const WayAir& air, double* rates, WayFelt* felt) {
    const double h = x[WX_H], rho = R - h, turn = W + x[WX_SD] / R;
    const double cn = std::cos(x[WX_NOSE]), sn = std::sin(x[WX_NOSE]), cb = std::cos(x[WX_BANK]), sb = std::sin(x[WX_BANK]);
    // the nose's way, the craft's up and its right: ahead over the floor (against the spin), up from it, across (+ the axis's way)
    const double on[3] = {cn, sn, 0}, up[3] = {-sn * cb, cn * cb, -sb}, right[3] = {sn * sb, -cn * sb, -cb};
    const double blows = windGrows(h);
    const double v[3] = {-x[WX_SD] * rho / R - air.wind[0] * blows, x[WX_HD], x[WX_CD] - air.wind[1] * blows};
    double f[3] = {0, 0, u[WU_SIDE]}, wing = 0, skin = 0;
    const double fast2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
    if (h < OC_AIR_TOP_M && fast2 > 1e-6) {
        double a[OC_AIR_FIELDS];
        oc_ring_air(std::fmax(h, 0.0), x[WX_C], a);
        const double fast = std::sqrt(fast2), q = 0.5 * a[OC_AIR_RHO] * fast2 * S_REF / air.mass;
        const V3 b{(v[0] * on[0] + v[1] * on[1]) / fast, (v[0] * right[0] + v[1] * right[1] + v[2] * right[2]) / fast, -(v[0] * up[0] + v[1] * up[1] + v[2] * up[2]) / fast};
        const V3 push = airForce(std::atan2(b.z, b.x), std::asin(clampd(b.y, -1, 1)), fast / a[OC_AIR_SOUND], b) * q;
        for (int i = 0; i < 3; ++i) f[i] += push.x * on[i] + push.y * right[i] - push.z * up[i];
        wing = -push.z;
        skin = push.x;
    }
    for (int i = 0; i < 3; ++i) f[i] += x[WX_UP] * up[i] + x[WX_ON] * on[i];
    for (int i = 0; i < 3; ++i) rates[i] = x[WX_SD + i];
    rates[WX_SD] = (2 * x[WX_HD] * turn - f[0]) * R / rho;
    rates[WX_HD] = f[1] - rho * turn * turn;
    rates[WX_CD] = f[2];
    rates[WX_NOSE] = x[WX_TURN];
    rates[WX_TURN] = u[WU_TURN];
    rates[WX_BANK] = u[WU_BANK];
    rates[WX_UP] = u[WU_UP];
    rates[WX_ON] = u[WU_ON];
    if (felt) *felt = {wing, wing + x[WX_UP], skin + x[WX_ON], std::sqrt(f[0] * f[0] + f[1] * f[1] + f[2] * f[2])};
}

void wayAt(const WayDown& w, double t, const WayAir& air, double* x, double* u) {
    double left = t - w.t0;
    std::memcpy(x, w.from, sizeof w.from);
    std::memcpy(u, w.u[w.n - 1], sizeof w.u[0]);
    for (int i = w.n - 1; i >= 0 && left > 0; --i) {   // and what is done then: the interval's it is in, not the next one's
        const double dt = lengthOf(w.n, i, w.end - w.t0);
        double y[WAY_X];
        std::memcpy(u, w.u[i], sizeof w.u[0]);
        step(x, u, std::fmin(left, dt), air, y, nullptr);
        std::memcpy(x, y, sizeof y);
        left -= dt;
    }
}

int wayFault(const WayDown& w, const WayAir& air, const WayGoal& goal) {
    double x[WAY_X], y[WAY_X], rates[WAY_X];
    std::memcpy(x, w.from, sizeof x);
    for (int i = w.n - 1; i >= 0; --i) {
        WayFelt felt;
        step(x, w.u[i], lengthOf(w.n, i, w.end - w.t0), air, y, nullptr);
        for (const double at : {YOKE_IN, YOKE_OUT}) {   // how high it passes both sides of where the yokes are
            const double on = clampd(at, std::fmin(x[WX_S], y[WX_S]), std::fmax(x[WX_S], y[WX_S])), share = std::fabs(y[WX_S] - x[WX_S]) > 1 ? (on - x[WX_S]) / (y[WX_S] - x[WX_S]) : 1;
            if (on > YOKE_IN - 1 && on < YOKE_OUT + 1 && !(x[WX_H] + (y[WX_H] - x[WX_H]) * share < UNDER)) return WAY_YOKE;
        }
        std::memcpy(x, y, sizeof x);
        wayRates(x, w.u[i], air, rates, &felt);
        const double tail = x[WX_H] + TAIL_X * std::sin(std::fabs(x[WX_NOSE]));
        if (!(attackOf(x, air) < 36 || -x[WX_SD] - air.wind[0] * windGrows(x[WX_H]) < 15)) return WAY_BURST;
        if (!(felt.all < (1.3 + 0.1 * (goal.brisk - 1)) * G0)) return WAY_HEAVY;
        if (!(std::fmin(x[WX_UP], x[WX_ON]) > -1)) return WAY_PULLED;
        if (!(std::fmin(tail, x[WX_H] - (goal.down ? 0 : goal.least - 4)) > 1.5)) return WAY_LOW;
    }
    const bool there = std::hypot(x[WX_S], x[WX_C]) < 1.5 && std::fabs(x[WX_H] - goal.h) < 0.25 && std::hypot(x[WX_SD], x[WX_CD]) < 0.15 && std::fabs(x[WX_HD] + goal.sink) < 0.15;
    return there ? WAY_FIT : WAY_MISSES;
}

double wayGives(const WayDown& w, const WayAir& air) {
    double x[WAY_X], y[WAY_X], all = 0;
    std::memcpy(x, w.from, sizeof x);
    for (int i = w.n - 1; i >= 0; --i) {
        const double dt = lengthOf(w.n, i, w.end - w.t0);
        step(x, w.u[i], dt, air, y, nullptr);
        all += dt * (std::hypot(x[WX_UP], x[WX_ON]) + std::hypot(y[WX_UP], y[WX_ON])) / 2;
        std::memcpy(x, y, sizeof x);
    }
    return all;
}

bool wayImprove(WayDown& w, double t, const double* now, const WayAir& air, const WayGoal& goal, double* moved, const double at[][WAY_X]) {
    // Room to work in, filled afresh by every go: nothing in it is read before it is written.
    static double X[WAY_MOST + 1][WAY_X], gap[WAY_MOST][WAY_X], A[WAY_MOST][WAY_X][WAY_X], B[WAY_MOST][WAY_X][WAY_U + 1];
    static double L[WAY_MOST][COSTS], Lx[WAY_MOST][COSTS][WAY_X], Lu[WAY_MOST][COSTS][WAY_U + 1], K[WAY_MOST][WAY_U + 1][WAY_X], k0[WAY_MOST][WAY_U + 1];
    static const double ex[WAY_X] = {1e-3, 1e-3, 1e-3, 1e-4, 1e-4, 1e-4, 1e-5, 1e-5, 1e-5, 1e-4, 1e-4}, eu[WAY_U] = {1e-5, 1e-5, 1e-4, 1e-4, 1e-4};
    static const double size[WAY_U + 1] = {3000, 3000, 1, 1, 1, 1};   // of what is done, for the stiffness: radians, and metres
    if (at) for (int i = 0; i < w.n; ++i) std::memcpy(X[i], at[i], sizeof X[i]);
    else dealt(w, t, air, X);
    const int n = w.n;
    const double go = w.end - t;
    const WayDown was = w;
    std::memcpy(X[n], w.from, sizeof X[n]);

    // along it: where each interval leads and what it costs, and how those change with where it begins and what is done
    for (int i = n - 1; i >= 0; --i) {
        const double dt = lengthOf(n, i, go), tau = toGoAt(i);
        double x[WAY_X], u[WAY_U], y0[WAY_X], y[WAY_X], r[COSTS], rates[WAY_X];
        WayFelt before, after;
        std::memcpy(x, X[i + 1], sizeof x);
        std::memcpy(u, w.u[i], sizeof u);
        step(x, u, dt, air, y0, &before);
        wayRates(y0, u, air, rates, &after);
        costs(x, u, y0, before, after, dt, tau, air, goal, L[i]);
        for (int k = 0; k < WAY_X; ++k) gap[i][k] = y0[k] - X[i][k];
        auto into = [&](double e, int j, bool done) {
            for (int k = 0; k < WAY_X; ++k) (done ? B[i][k][j] : A[i][k][j]) = (y[k] - y0[k]) / e;
            for (int k = 0; k < COSTS; ++k) (done ? Lu[i][k][j] : Lx[i][k][j]) = (r[k] - L[i][k]) / e;
        };
        for (int j = 0; j < WAY_X; ++j) {
            if (j == WX_S || j == WX_C) {   // the same motion there as here
                std::memcpy(y, y0, sizeof y);
                y[j] += ex[j];
                costs(x, u, y, before, after, dt, tau, air, goal, r);
            } else {
                x[j] += ex[j];
                interval(x, u, dt, tau, air, goal, y, r);
                x[j] = X[i + 1][j];
            }
            into(ex[j], j, false);
        }
        for (int j = 0; j < WAY_U; ++j) {
            u[j] += eu[j];
            interval(x, u, dt, tau, air, goal, y, r);
            u[j] = w.u[i][j];
            into(eu[j], j, true);
        }
        if (i == n - 1) {   // the first may be longer or shorter: that is what moves the touch
            interval(x, u, dt + 1e-4, tau, air, goal, y, r);
            into(1e-4, WAY_U, true);
        }
    }

    // back from the touch: V, what it costs from there on, to the second order, and what to do otherwise
    double V[WAY_X][WAY_X] = {}, Vx[WAY_X] = {};
    {
        double r[ENDS], r2[ENDS], E[ENDS][WAY_X], x[WAY_X];
        std::memcpy(x, X[0], sizeof x);
        ends(x, goal, r);
        for (int j = 0; j < WAY_X; ++j) {
            x[j] += ex[j];
            ends(x, goal, r2);
            x[j] = X[0][j];
            for (int k = 0; k < ENDS; ++k) E[k][j] = (r2[k] - r[k]) / ex[j];
        }
        for (int k = 0; k < ENDS; ++k) for (int p = 0; p < WAY_X; ++p) {
            Vx[p] += E[k][p] * r[k];
            for (int q = 0; q < WAY_X; ++q) V[p][q] += E[k][p] * E[k][q];
        }
    }
    for (int i = 0; i < n; ++i) {
        const int m = i == n - 1 ? WAY_U + 1 : WAY_U;
        double VA[WAY_X][WAY_X], VB[WAY_X][WAY_U + 1], Qx[WAY_X], Qu[WAY_U + 1], Qxx[WAY_X][WAY_X], Qux[WAY_U + 1][WAY_X], C[WAY_U + 1][WAY_U + 1];
        for (int p = 0; p < WAY_X; ++p) for (int k = 0; k < WAY_X; ++k) Vx[p] += V[p][k] * gap[i][k];
        for (int p = 0; p < WAY_X; ++p) {
            for (int q = 0; q < WAY_X; ++q) { double v = 0; for (int k = 0; k < WAY_X; ++k) v += V[p][k] * A[i][k][q]; VA[p][q] = v; }
            for (int q = 0; q < m; ++q) { double v = 0; for (int k = 0; k < WAY_X; ++k) v += V[p][k] * B[i][k][q]; VB[p][q] = v; }
        }
        for (int p = 0; p < WAY_X; ++p) {
            Qx[p] = 0;
            for (int k = 0; k < COSTS; ++k) Qx[p] += Lx[i][k][p] * L[i][k];
            for (int k = 0; k < WAY_X; ++k) Qx[p] += A[i][k][p] * Vx[k];
            for (int q = 0; q <= p; ++q) {
                double v = 0;
                for (int k = 0; k < COSTS; ++k) v += Lx[i][k][p] * Lx[i][k][q];
                for (int k = 0; k < WAY_X; ++k) v += A[i][k][p] * VA[k][q];
                Qxx[p][q] = Qxx[q][p] = v;
            }
        }
        for (int p = 0; p < m; ++p) {
            Qu[p] = 0;
            for (int k = 0; k < COSTS; ++k) Qu[p] += Lu[i][k][p] * L[i][k];
            for (int k = 0; k < WAY_X; ++k) Qu[p] += B[i][k][p] * Vx[k];
            for (int q = 0; q < WAY_X; ++q) {
                double v = 0;
                for (int k = 0; k < COSTS; ++k) v += Lu[i][k][p] * Lx[i][k][q];
                for (int k = 0; k < WAY_X; ++k) v += B[i][k][p] * VA[k][q];
                Qux[p][q] = v;
            }
            for (int q = 0; q <= p; ++q) {   // and at once its root, Cholesky's
                double v = p == q ? w.stiff * size[p] : 0;
                for (int k = 0; k < COSTS; ++k) v += Lu[i][k][p] * Lu[i][k][q];
                for (int k = 0; k < WAY_X; ++k) v += B[i][k][p] * VB[k][q];
                for (int k = 0; k < q; ++k) v -= C[p][k] * C[q][k];
                C[p][q] = p == q ? std::sqrt(std::fmax(v, 1e-12)) : v / C[q][q];
            }
        }
        auto solved = [&](double* b) {   // C C' b' = -b
            for (int p = 0; p < m; ++p) { b[p] = -b[p]; for (int k = 0; k < p; ++k) b[p] -= C[p][k] * b[k]; b[p] /= C[p][p]; }
            for (int p = m - 1; p >= 0; --p) { for (int k = p + 1; k < m; ++k) b[p] -= C[k][p] * b[k]; b[p] /= C[p][p]; }
        };
        double b[WAY_U + 1];
        std::memcpy(b, Qu, sizeof b);
        solved(b);
        std::memcpy(k0[i], b, sizeof b);
        for (int q = 0; q < WAY_X; ++q) {
            for (int p = 0; p < m; ++p) b[p] = Qux[p][q];
            solved(b);
            for (int p = 0; p < m; ++p) K[i][p][q] = b[p];
        }
        for (int p = 0; p < WAY_X; ++p) {
            Vx[p] = Qx[p];
            for (int k = 0; k < m; ++k) Vx[p] += Qux[k][p] * k0[i][k];
            for (int q = 0; q <= p; ++q) {
                double v = Qxx[p][q];
                for (int k = 0; k < m; ++k) v += (Qux[k][p] * K[i][k][q] + Qux[k][q] * K[i][k][p]) / 2;
                V[p][q] = V[q][p] = v;
            }
        }
    }

    // and forward, from where the craft is: first only answering that, then as much of what is better as is
    double least = 1e12;
    bool better = false;   // (and if nothing comes of it at all, the way is as it was)
    for (const double share : {0.0, 1.0, 0.5, 0.2, 0.05, 0.01}) {
        if (at && share == 0) continue;   // a guess's gaps are closed by the whole of it
        WayDown to = was;
        double x[WAY_X], y[WAY_X], r[COSTS], all = 0, left = go, most = 0;
        std::memcpy(to.from, now, sizeof to.from);
        std::memcpy(x, now, sizeof x);
        for (int i = n - 1; i >= 0; --i) {
            auto done = [&](int p) { double v = share * k0[i][p]; for (int k = 0; k < WAY_X; ++k) v += K[i][p][k] * (x[k] - X[i + 1][k]); return v; };
            for (int p = 0; p < WAY_U; ++p) to.u[i][p] = was.u[i][p] + done(p);
            if (i == n - 1) {
                left = go + clampd(done(WAY_U), std::fmin(0.0, 0.15 - lengthOf(n, i, go)), 2);
                to.end = t + left;
            }
            interval(x, to.u[i], lengthOf(n, i, left), toGoAt(i), air, goal, y, r);
            all += half(r, COSTS);
            std::memcpy(x, y, sizeof x);
            most = std::fmax(most, std::hypot(x[WX_H] - X[i][WX_H], x[WX_C] - X[i][WX_C]));
            if (!(all < 1e9)) break;
        }
        ends(x, goal, r);
        all += half(r, ENDS);
        if (share == 0 && !(all < 1e12)) continue;
        if (share != 0 && !(all < (at ? 1e9 : least))) continue;
        w = to;
        w.cost = least = all;
        if (moved) *moved = most;
        if (share != 0) { better = true; break; }
    }
    w.stiff = better ? std::fmax(was.stiff / 4, 1e-6) : std::fmin(was.stiff * 8 + 1e-6, 0.1);
    return better;
}

// The guess: flown in the model a tenth of a second at a time by simple rules: down the glide path's line, as fast as a brake that
// leans back by its GUESS_LEAN can still stop in time, the nose where the push wants it, the drive for what the wings do not give; over the pad,
// down.
bool wayGuess(WayDown& w, double t, const double* from, const WayAir& air, const WayGoal& goal, double at[][WAY_X], int which) {
    const double DT = 0.1;
    const int MOST = 1500;
    static double places[MOST + 1][WAY_X], done[MOST][WAY_U];   // filled as far as it is read, every time
    double x[WAY_X], y[WAY_X];
    std::memcpy(x, from, sizeof x);
    int n = 0;
    for (; n < MOST; ++n) {
        std::memcpy(places[n], x, sizeof x);
        const double s = x[WX_S], h = x[WX_H], rho = R - h, turn = W + x[WX_SD] / R, fast = -x[WX_SD], aside = std::hypot(s, x[WX_C]);
        if (n > 0 && std::fabs(s) < 1.5 && std::fabs(x[WX_C]) < 1.5 && std::fabs(h - goal.h) < 0.2 && std::fabs(fast) < 0.5 && std::fabs(x[WX_HD]) < 0.6) break;
        // what brakes at a lean gives, a = g tan(lean) with the weight g there is at each speed, stops it in about this
        const double weigh = rho * turn * turn, brake = clampd(weigh * std::tan(GUESS_LEAN[which % WAY_GUESSES]), 0.8, 3.5);
        const double to = std::copysign(std::fmin(std::sqrt(2 * 0.85 * brake * std::fabs(s)), 0.16 * std::fabs(s)), s);
        const double high = goal.h + (goal.down && aside > 4 ? H_HOVER - H_CONTACT : 0) + SLOPE * std::fmax(s, 0.0);
        const double sink = clampd(0.4 * (high - h), -9, 6) - (s > 5 ? SLOPE * fast : 0);
        // over the pad, down; and at the bottom it waits there until it is still. (Not waiting, one that came down still sliding went on through the floor.)
        const double rise = !goal.down || aside > 4 ? sink : h > goal.h + 0.1 ? -clampd(0.1 * GUESS_SINK[which % WAY_GUESSES] * (h - goal.h) + goal.sink, goal.sink, GUESS_SINK[which % WAY_GUESSES]) : clampd(goal.h + 0.1 - h, 0, 1);
        const double ahead = clampd(0.6 * (to - fast), -4, 2), up = clampd(rise - x[WX_HD], -3, 4), across = clampd(0.6 * (clampd(-0.15 * x[WX_C], -6, 6) - x[WX_CD]), -2, 2);
        // the push that takes, all of it, which the seats are turned to; and what of it the air does not give, sitting as the craft
        // sits now, which the drive and the small thrusters do
        const double fa = ahead * rho / R + 2 * x[WX_HD] * turn, fu = up + weigh;
        double bare[WAY_X], none[WAY_U] = {}, rates[WAY_X];
        std::memcpy(bare, x, sizeof bare);
        bare[WX_UP] = bare[WX_ON] = 0;
        wayRates(bare, none, air, rates, nullptr);
        const double cn = std::cos(x[WX_NOSE]), sn = std::sin(x[WX_NOSE]);
        const double wantA = ahead * rho / R + rates[WX_SD] * rho / R, wantU = up - rates[WX_HD], wantC = across - rates[WX_CD], small = clampd(wantC, -0.3, 0.3);
        const double lean = clampd(std::atan2(-fa, std::fmax(fu, 0.5)), -5 * D2R, 26 * D2R), bank = clampd(std::atan2(small - wantC, std::fmax(fu, 1.0)), -0.35, 0.35);
        double* u = done[n];
        u[WU_TURN] = clampd(1.2 * (clampd(0.9 * (lean - x[WX_NOSE]), -0.1, 0.1) - x[WX_TURN]), -0.1, 0.1);
        u[WU_BANK] = clampd(bank - x[WX_BANK], -0.14, 0.14);
        u[WU_UP] = clampd(2 * (std::fmax(0.0, wantU * cn - wantA * sn) - x[WX_UP]), -4, 4);
        u[WU_ON] = clampd(2 * (clampd(wantA * cn + wantU * sn, -0.3, 3) - x[WX_ON]), -4, 4);
        u[WU_SIDE] = small;
        step(x, u, DT, air, y, nullptr);
        std::memcpy(x, y, sizeof x);
    }
    w = WayDown{};
    if (n == MOST) return false;
    std::memcpy(places[n], x, sizeof x);
    w.t0 = t;
    w.end = t + n * DT;
    w.n = intervals(n * DT);
    w.stiff = 1e-3;
    std::memcpy(w.from, from, sizeof w.from);
    for (int i = 0; i < w.n; ++i) {
        const int last = clampd(std::lround((n * DT - toGoAt(i)) / DT), 0, n), first = i == w.n - 1 ? 0 : (int)clampd(std::lround((n * DT - toGoAt(i + 1)) / DT), 0, n);
        std::memcpy(at[i], places[last], sizeof x);
        for (int k = 0; k < WAY_U; ++k) { double all = 0; for (int j = first; j < last; ++j) all += done[j][k]; w.u[i][k] = last > first ? all / (last - first) : 0; }
    }
    return true;
}

}   // namespace oc
