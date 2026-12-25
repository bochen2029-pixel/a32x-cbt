// The audit: the core held to numbers worked out apart from it, by a lane that wrote none of what it checks. Each test says
// where its number comes from: a closed form, an equation solved here, a published table or measurement, another program's
// ephemeris. The state is set through internal.h; what is judged is read through the public calls. handoff/AUDIT.md has the
// whole reckoning. Run one by name (test_audit the_wheel_from_outside) or all; ctest runs each line below that reads
// "// TEST: <name>". A line reading "// DEFECT: <name>" is something the core gets wrong today: ctest does not run it, and it
// fails when run by name, until it is mended or said openly. MIT.
//
// TEST: free_fall_is_keplers
// TEST: the_wheel_from_outside
// TEST: what_the_spin_holds
// TEST: a_glide_pays_for_itself
// TEST: the_glide_path_by_its_own_equation
// TEST: the_air_takes_and_never_gives
// TEST: a_tumble_is_eulers
// TEST: the_flight_home_reckoned_again
// TEST: mach_one_on_the_climb
// TEST: measured_booms
// TEST: who_hears_a_pass
// TEST: the_sky_by_another_ephemeris
// TEST: the_walk_from_outside
// TEST: walls_are_solid_where_drawn
// TEST: the_ring_guard_minds_the_tank
// TEST: no_push_past_the_pitots
// TEST: edge_on_there_is_one_force

#include "../core/boom_ray.h"
#include "../core/internal.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_sky.h"
#include "../core/orbit_walk.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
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

using oc::Q;
using oc::V3;
using oc::cross;
using oc::dot;
using oc::norm;
using oc::unit;

// This program's own numbers, written from their sources and not read from the core.
const double MU = 3.986004418e14, RE = 6371000.0, WE = 7.2921159e-5, G0 = 9.80665, PI = 3.14159265358979323846, W = 0.0443, RF = 5000.0;

void kdfw() { oc_reset(32.91569901, -97.02600098, 180.3); }
void handsOff() { oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0); }

// Where a body falling free goes, by Kepler's equation in the universal variable (Bate, Mueller and White, Fundamentals of
// Astrodynamics, 1971, ch. 4), in long double.
void kepler(V3 r0, V3 v0, double dt, V3* r, V3* v) {
    typedef long double L;
    const L mu = 3.986004418e14L, x = r0.x, y = r0.y, z = r0.z, a = v0.x, b = v0.y, c = v0.z;
    const L R = std::sqrt(x * x + y * y + z * z), rv = (x * a + y * b + z * c) / std::sqrt(mu), al = 2 / R - (a * a + b * b + c * c) / mu;
    L X = std::sqrt(mu) * std::fabs(al) * dt, C = 0.5L, S = 1 / 6.0L, k = 0;
    for (int i = 0; i < 60; ++i) {
        k = al * X * X;
        if (k > 1e-6L) { const L q = std::sqrt(k); C = (1 - std::cos(q)) / k; S = (q - std::sin(q)) / (q * q * q); }
        else { C = 0.5L - k / 24 + k * k / 720; S = 1 / 6.0L - k / 120 + k * k / 5040; }
        const L F = rv * X * X * C + (1 - al * R) * X * X * X * S + R * X - std::sqrt(mu) * dt, D = rv * X * (1 - k * S) + (1 - al * R) * X * X * C + R, d = F / D;
        X -= d;
        if (std::fabs(d) < 1e-12L) break;
    }
    const L f = 1 - X * X * C / R, g = dt - X * X * X * S / std::sqrt(mu), nx = f * x + g * a, ny = f * y + g * b, nz = f * z + g * c, N = std::sqrt(nx * nx + ny * ny + nz * nz);
    const L fd = std::sqrt(mu) / (N * R) * (k * S - 1) * X, gd = 1 - X * X * C / N;
    *r = {(double)nx, (double)ny, (double)nz};
    *v = {(double)(fd * x + gd * a), (double)(fd * y + gd * b), (double)(fd * z + gd * c)};
}

// The push on the craft in the step just flown, m/s2: what its velocity did less what falling free would have done.
V3 pushed(V3 r0, V3 v0) {
    V3 r, v;
    kepler(r0, v0, OC_DT, &r, &v);
    return (oc::g.v - v) * (1 / OC_DT);
}

// The Ring as it stands at t: its middle, how that moves, the axis, and ref, which turns about it.
struct Wheel { V3 c, cv, ax, ref; };
Wheel wheelAt(double t) { return {oc::ringPos(t), oc::ringVel(t), oc::ring.axis, oc::ringRef(t)}; }

// The 1976 standard atmosphere to 86 km, from its definition (NOAA-S/T 76-1562, tables 4 and 5: the layers' lapse rates by geopotential height).
double standard(double z, double* rho, double* p) {
    static const double hb[] = {0, 11000, 20000, 32000, 47000, 51000, 71000, 1e9}, lapse[] = {-6.5e-3, 0, 1e-3, 2.8e-3, 0, -2.8e-3, -2.0e-3};
    const double Rs = 8314.32 / 28.9644, h = 6356766.0 * z / (6356766.0 + z);
    double T = 288.15;
    *p = 101325;
    for (int i = 0; i < 7; ++i) {
        const double d = std::fmin(h, hb[i + 1]) - hb[i], T1 = T + lapse[i] * d;
        *p *= lapse[i] == 0 ? std::exp(-G0 * d / (Rs * T)) : std::pow(T / T1, G0 / (Rs * lapse[i]));
        T = T1;
        if (h <= hb[i + 1]) break;
    }
    *rho = *p / (Rs * T);
    return T;
}

// Hands and settings from a seed (xorshift; Marsaglia 2003).
struct Rng {
    unsigned long long s;
    explicit Rng(unsigned long long k) : s(k * 0x9E3779B97F4A7C15ull + 0x51ull) { for (int i = 0; i < 4; ++i) u(); }
    double u() { s ^= s << 13; s ^= s >> 7; s ^= s << 17; return (double)(s >> 11) / 9007199254740992.0; }
    double r(double a, double b) { return a + (b - a) * u(); }
    int i(int n) { return (int)(u() * n); }
};

// ---- conservation -----------------------------------------------------------------------------------------------------------

// Free fall for a revolution against Kepler's equation: 2,000 km up, where the core's air is 1e-26 kg/m3, round and not.
void free_fall_is_keplers() {
    for (const double e : {0.0, 0.1}) {
        kdfw();
        handsOff();
        oc_auto(OC_AUTO_OFF);
        oc::State& g = oc::g;
        g.onGround = g.gear = 0;
        const double low = RE + 2.0e6, a = low / (1 - e), v = std::sqrt(MU * (1 + e) / low), inc = 0.5;
        g.r = {low * 0.6, low * 0.8, 0};
        g.v = (V3{-0.8, 0.6, 0} * std::cos(inc) + V3{0, 0, 1} * std::sin(inc)) * v;
        g.w = {0, 0, 0};
        const V3 r0 = g.r, v0 = g.v, h0 = cross(r0, v0);
        const double E0 = dot(v0, v0) / 2 - MU / norm(r0);
        const int n = (int)(2 * PI * std::sqrt(a * a * a / MU) / OC_DT);
        oc_step(n);
        V3 r, u;
        kepler(r0, v0, n * OC_DT, &r, &u);
        const double off = norm(g.r - r), dE = (dot(g.v, g.v) / 2 - MU / norm(g.r)) / E0 - 1, dH = norm(cross(g.r, g.v) - h0) / norm(h0);
        std::printf("  e %.1f, one revolution, %d steps: %.1e m from Kepler's place; energy %.1e, angular momentum %.1e of themselves\n", e, n, off, dE, dH);
        CHECK(off < 1e-3 && std::fabs(dE) < 1e-12 && dH < 1e-12, "off %.2e m, dE %.1e, dH %.1e", off, dE, dH);
    }
}

// Let go inside the wheel, in vacuum, the craft falls round the Earth as the Ring does, and the Ring's readouts of it, in the frame
// that turns, are its place and velocity among the stars turned back by this program's own sums: outward, along and up, with no
// force but the two that turning makes, and no third (the spin is steady).
void the_wheel_from_outside() {
    kdfw();
    handsOff();
    oc_world(OC_WORLD_OPEN);
    oc_scene(OC_SCENE_APPROACH);
    oc_auto(OC_AUTO_OFF);
    oc_sas(OC_SAS_HOLD);
    handsOff();
    oc::State& g = oc::g;
    double worst = 0, fell = 0;
    for (int k = 0; k < 2; ++k) {
        const double t = oc::timeOf(g);
        const Wheel A = wheelAt(t);
        const V3 dv = k ? cross(A.ax, A.ref) * 20.0 + A.ref * 10.0 : V3{0, 0, 0};
        g.r = A.c + A.ref * (k ? 1500.0 : 3000.0) + A.ax * 90.0;
        g.v = A.cv + dv;
        g.w = {0, 0, 0};
        g.thr = 0;
        const V3 r0 = g.r, v0 = g.v;
        for (int i = 0; i < 4000; ++i) {
            oc_step(1);
            const double* d = oc_deck_out();
            const Wheel B = wheelAt(oc::timeOf(g));
            const V3 p = g.r - B.c, z = cross(B.ref, B.ax);
            const double x = dot(p, B.ref), zz = dot(p, z), rho = std::hypot(x, zz);
            const V3 out = (B.ref * x + z * zz) * (1 / rho), u = g.v - B.cv - cross(B.ax * W, p);
            worst = std::max({worst, std::fabs(RF - rho - d[OC_DECK_HEIGHT]), std::fabs(dot(u, cross(B.ax, out)) - d[OC_DECK_ALONG]), std::fabs(-dot(u, out) - d[OC_DECK_VERTICAL]), std::fabs(dot(u, B.ax) - d[OC_DECK_ACROSS])});
        }
        V3 r, v;
        kepler(r0, v0, 4000 * OC_DT, &r, &v);
        fell = std::max(fell, norm(g.r - r));
    }
    std::printf("  80 s in the wheel, twice: %.1e m from a body falling round the Earth; the turning frame's readouts within %.1e of this program's\n", fell, worst);
    CHECK(fell < 1e-3 && worst < 1e-9, "fell %.2e m apart, readouts %.2e", fell, worst);
}

// What the spin holds of the layer, and what the field must. Air of one temperature turning with the Ring thins toward the axis as
// exp(-w^2 (R^2 - r^2) / 2 R T): from the floor to the axis by a quarter, and in 30 m by a third of a per cent. So of the floor's
// 101,325 Pa the spin's pull on the air under 30 m makes 359, and the field, at the foot of its skin, presses down with the rest.
void what_the_spin_holds() {
    double worst = 0, a[OC_AIR_FIELDS];
    const double RT = 287.05287 * 288.15;
    for (double h = 0; h <= 30; h += 0.5) {
        oc_ring_air(h, 0, a);
        const double r = RF - h;
        worst = std::max(worst, std::fabs(a[OC_AIR_PRESSURE] / (101325 * std::exp(-W * W * (RF * RF - r * r) / 2 / RT)) - 1));
    }
    oc_ring_air(30, 0, a);
    const double field = a[OC_AIR_PRESSURE], alone = std::exp(-W * W * RF * RF / 2 / RT);
    oc_ring_air(50, 0, a);
    std::printf("  to 30 m the spin's own air, to %.1e; the field carries %.0f Pa of the floor's 101,325; without it the air would fill the wheel, %.0f %% as thick at the hub\n", worst, field, 100 * alone);
    CHECK(worst < 1e-7, "the plateau is not the spin's own: %.1e", worst);
    CHECK(std::fabs(field - 100966) < 1 && std::fabs(alone - 0.7434) < 1e-3, "%.1f Pa, %.4f", field, alone);
    CHECK(a[OC_AIR_PRESSURE] == 0, "%.3f Pa at 50 m", a[OC_AIR_PRESSURE]);
}

// Ten seconds of gliding in the layer, 110 m/s against the spin, the drive off: in the frame that turns, the energy u^2/2 - w^2 r^2/2
// changes by the air's work and by the work of the Earth's tide across the wheel, and by nothing else. And the air's work is the
// drag's alone, the drag of the speed through air that goes round with the floor: the lift, four tenths of a g of it, does none.
void a_glide_pays_for_itself() {
    kdfw();
    handsOff();
    oc_world(OC_WORLD_OPEN);
    oc_scene(OC_SCENE_HOVER);
    oc_auto(OC_AUTO_OFF);
    oc_sas(OC_SAS_HOLD);
    handsOff();
    oc::State& g = oc::g;
    const Wheel A = wheelAt(oc::timeOf(g));
    const V3 out = A.ref * std::sin(0.9) + cross(A.ref, A.ax) * std::cos(0.9), on = cross(A.ax, out) * -1.0, p = out * (RF - 25);
    const V3 nose = on * std::cos(0.05) - out * std::sin(0.05), wing = unit(cross(nose, out * -1.0));
    g.r = A.c + p;
    g.v = A.cv + cross(A.ax * W, p) + on * 110.0;
    g.q = oc::fromAxes(nose, wing, cross(nose, wing));
    g.w = {0, 0, 0};
    g.thr = 0;
    g.nozzle = g.nozzleCmd = 0;
    g.gear = 0;
    const auto turning = [&](const Wheel& B) { return g.v - B.cv - cross(B.ax * W, g.r - B.c); };
    const auto energy = [&](const Wheel& B) { const V3 q = g.r - B.c, u = turning(B); const double y = dot(q, B.ax); return dot(u, u) / 2 - W * W * (dot(q, q) - y * y) / 2; };
    const double J0 = energy(A);
    double air = 0, tide = 0, drag = 0;
    for (int i = 0; i < 500; ++i) {
        const Wheel B = wheelAt(oc::timeOf(g));
        const V3 r0 = g.r, v0 = g.v, u0 = turning(B);
        oc_step(1);
        const Wheel C = wheelAt(oc::timeOf(g));
        const V3 um = (u0 + turning(C)) * 0.5, rm = (r0 + g.r) * 0.5, cm = (B.c + C.c) * 0.5;
        const V3 mid = (r0 + g.r) * 0.5 - (B.c + C.c) * 0.5, wind = oc::irot(g.q, um);
        const double h = RF - norm(mid - B.ax * dot(mid, B.ax)), U = norm(um);
        double a[OC_AIR_FIELDS], cl, cd;
        oc_ring_air(h, 0, a);
        oc::liftDrag(std::atan2(wind.z, wind.x), U / 340.29, &cl, &cd);
        drag += 0.5 * a[OC_AIR_RHO] * U * U * U * cd * 150 / (30000 + g.prop) * OC_DT;
        air += dot(pushed(r0, v0), um) * OC_DT;
        tide += dot(rm * (-MU / std::pow(norm(rm), 3)) - cm * (-MU / std::pow(norm(cm), 3)), um) * OC_DT;
    }
    const double left = energy(wheelAt(oc::timeOf(g))) - J0 - air - tide;
    std::printf("  the air took %.2f J/kg, the drag's own work is %.2f; the tide gave %.2f; %.1e is not accounted for\n", -air, drag, tide, left);
    CHECK(air < -300 && std::fabs(air + drag) < 5e-3 * drag && std::fabs(left) < 2e-3, "air %.2f, drag %.2f, tide %.2f, left %.2e J/kg", air, drag, tide, left);
}

// The descent as an equation of this program's: polar coordinates among the stars, a straight line of 3 degrees in the floor's own
// metres, the thrust leaning back from the vertical by the 13 degrees the design holds, all the way. From 80 m/s at 3,435 m it must
// come to rest at the pad, and pass 763 m at the decision point's speed. And then the core's own flight, clocked by its readouts.
void the_glide_path_by_its_own_equation() {
    const double slope = std::tan(3 * PI / 180), lean = std::tan(13 * PI / 180);
    const auto slowing = [&](double s, double u) {   // of the floor's arc: r Om' + 2 r' Om = lean (r Om^2 - r'')
        const double r = RF - 20 - s * slope, Om = W - u / RF, rd = u * slope;
        return (lean * r * Om * Om - 2 * rd * Om) / (r / RF - lean * slope);
    };
    const auto along = [&](double s, double u) { return u * std::hypot((RF - 20 - s * slope) / RF, slope); };
    double s = 3435, u = 80 / std::hypot((RF - 200) / RF, slope), t = 0, at763 = 0, t763 = 0;
    while (u > 0.01 && t < 200) {
        const double h = 0.005, a = slowing(s, u), um = u - a * h / 2;
        s -= um * h;
        u -= slowing(s + um * h / 2, um) * h;
        t += h;
        if (at763 == 0 && s <= 763) { at763 = along(s, u); t763 = t; }
    }
    std::printf("  leaning back 13 degrees all the way: %.2f m/s at 763 m after %.1f s; at rest %.1f m from the pad after %.1f s\n", at763, t763, s, t);
    CHECK(std::fabs(at763 - OC_AL_DECIDE_SPEED) < 0.15 && std::fabs(s) < 15, "%.2f m/s, %.1f m", at763, s);
    kdfw();
    handsOff();
    oc_world(OC_WORLD_OPEN);
    CHECK(oc_scene(OC_SCENE_APPROACH) == 1, "no such scene");
    const double* al = oc_autoland_out();
    const oc::State& g = oc::g;
    const double t0 = oc::timeOf(g);
    const Wheel A = wheelAt(t0);
    const double stars = norm(g.v - A.cv);
    double tD = 0, vD = 0;
    for (int i = 0; i < 6000 && al[OC_AL_PHASE] != OC_AL_PH_LANDED; ++i) {
        oc_step(1);
        if (tD == 0 && al[OC_AL_PHASE] == OC_AL_PH_CONVERT) { tD = oc::timeOf(g) - t0; vD = al[OC_AL_SPEED]; }
    }
    const double* d = oc_deck_out();
    std::printf("  the core: %.2f m/s among the stars at the fix; %.2f m/s at the decision point after %.1f s; down at %.2f m/s\n", stars, vD, tD, d[OC_DECK_TD_SINK]);
    CHECK(std::fabs(stars - std::hypot(W * 4800 - 80 * std::cos(3 * PI / 180), 80 * std::sin(3 * PI / 180))) < 0.1, "%.2f m/s among the stars at the fix", stars);   // the floor there goes round at 212.6
    CHECK(std::fabs(vD - at763) < 0.15 && std::fabs(tD - t763) < 0.5, "decision point: %.2f m/s after %.2f s", vD, tD);
    CHECK(d[OC_DECK_TD_VERDICT] == OC_DECK_V_LANDED, "verdict %.0f", d[OC_DECK_TD_VERDICT]);
}

// In still air the air can only take: at every attack, slip and Mach number its push has a part against the way the craft goes,
// at least the skin's drag, a fiftieth of the dynamic pressure on the wing. (No other source: the second law.)
void the_air_takes_and_never_gives() {
    Rng R(20261224);
    double least = 1e9;
    for (int i = 0; i < 400000; ++i) {
        const double c = R.r(-1, 1), az = R.r(0, 2 * PI), s = std::sqrt(1 - c * c), mach = i % 2 ? R.r(0, 2) : R.r(0, 25);
        const V3 along{c, s * std::cos(az), s * std::sin(az)};
        const double alpha = std::atan2(along.z, along.x), beta = std::asin(oc::clampd(along.y, -1, 1));
        least = std::min(least, -dot(oc::airForce(alpha, beta, mach, along), along));
    }
    std::printf("  400,000 ways through the air: the drag coefficient never under %.4f\n", least);
    CHECK(least > 0.0199, "%.4f", least);
}

// A craft tumbling in a vacuum, hands and drive off, against Euler's equations solved here in steps forty times finer: its attitude,
// and its angular momentum among the stars, which nothing may change. About its middle axis it turns over, again and again.
void a_tumble_is_eulers() {
    kdfw();
    handsOff();
    oc_auto(OC_AUTO_OFF);
    oc::State& g = oc::g;
    g.onGround = g.gear = 0;
    g.r = {RE + 2.0e6, 0, 0};
    g.v = {0, std::sqrt(MU / g.r.x), 0};
    g.q = {1, 0, 0, 0};
    g.w = {0.05, 1.2, 0.02};
    const V3 I{oc::IXX, oc::IYY, oc::IZZ};
    const auto rate = [&](V3 w) { return V3{(I.y - I.z) * w.y * w.z / I.x, (I.z - I.x) * w.z * w.x / I.y, (I.x - I.y) * w.x * w.y / I.z}; };
    Q q = g.q;
    V3 w = g.w;
    const V3 H0 = oc::rot(q, V3{I.x * w.x, I.y * w.y, I.z * w.z});
    int over = 0;
    double sign = 1;
    for (int i = 0; i < 6000; ++i) {
        g.torque = g.rcs = {0, 0, 0};
        oc::integrate(g);   // the step's own integrator, with nothing asked of the craft
        ++g.n;
        for (int k = 0; k < 40; ++k) {   // midpoint
            const double h = OC_DT / 40;
            const V3 m = w + rate(w) * (h / 2);
            const V3 turn = m * h;
            const double a = norm(turn), sn = a > 0 ? std::sin(a / 2) / a : 0.5;
            q = oc::qunit(oc::qmul(q, Q{std::cos(a / 2), turn.x * sn, turn.y * sn, turn.z * sn}));
            w = w + rate(m) * h;
        }
        if (g.w.y * sign < 0) { sign = -sign; ++over; }
    }
    const V3 H = oc::rot(g.q, V3{I.x * g.w.x, I.y * g.w.y, I.z * g.w.z});
    const Q e = oc::qmul(oc::qconj(g.q), q);
    const double off = 2 * std::sqrt(e.x * e.x + e.y * e.y + e.z * e.z), dH = norm(H - H0) / norm(H0);
    std::printf("  two minutes tumbling, turned over %d times: %.1e rad from this program's attitude, angular momentum %.1e of itself\n", over, off, dH);
    CHECK(off < 1e-3 && dH < 1e-7 && over >= 4, "%.2e rad, %.1e, %d times", off, dH, over);
}

// ---- the air, the flight home, the sound barrier ----------------------------------------------------------------------------

// The flight home from the entry, reckoned from its places alone: dynamic pressure and Sutton and Graves's heating (NASA TR R-376,
// 1971: 1.7415e-4 sqrt(rho / r) V^3 for air, r = 1 m) in this program's own standard atmosphere, the load from its velocities.
void the_flight_home_reckoned_again() {
    kdfw();
    handsOff();
    CHECK(oc_scene(OC_SCENE_ENTRY) == 1, "no such scene");
    const oc::State& g = oc::g;
    const double* R = oc_return_out();
    double q = 0, heat = 0, load = 0, sum = 0, best = 0;
    for (int i = 0; i < 200000 && g.crashed == 0 && R[OC_RET_TOUCHED] == 0; ++i) {
        const V3 r0 = g.r, v0 = g.v;
        oc_step(1);
        const double z = norm(g.r) - RE, V = norm(g.v - cross(V3{0, 0, WE}, g.r));
        if (z >= 86000 || g.onGround) continue;
        double rho, p;
        standard(z, &rho, &p);
        const double h = 1.7415e-4 * std::sqrt(rho) * V * V * V;
        const V3 f = pushed(r0, v0), u = unit(g.v - cross(V3{0, 0, WE}, g.r));
        q = std::max(q, 0.5 * rho * V * V);
        heat = std::max(heat, h);
        sum += h * OC_DT;
        load = std::max(load, norm(f) / G0);
        if (V > 5000 && z < 80000) best = std::max(best, norm(f - u * dot(f, u)) / -dot(f, u));
    }
    std::printf("  peaks: %.0f Pa (the core says %.0f), %.1f kW/m2 (%.1f), %.3f g (%.3f); %.0f MJ/m2 in all; lift over drag %.2f at 40 degrees, past 5 km/s\n", q, R[OC_RET_QBAR_PEAK], heat / 1e3, R[OC_RET_HEAT_PEAK] / 1e3, load, R[OC_RET_LOAD_PEAK], sum / 1e6, best);
    CHECK(std::fabs(q / R[OC_RET_QBAR_PEAK] - 1) < 1e-3 && std::fabs(heat / R[OC_RET_HEAT_PEAK] - 1) < 1e-3 && std::fabs(load / R[OC_RET_LOAD_PEAK] - 1) < 2e-3, "q %.1f, heat %.1f, load %.4f", q, heat, load);
    CHECK(best > 1.0 && best < 1.2, "%.3f", best);   // Newton's flat plate at 40 degrees has cot 40 = 1.19 with no skin friction; the Shuttle flew at about 1.1
    CHECK(R[OC_RET_TOUCHED] > 0, "not down");
}

// Where the crew's climb goes through the speed of sound, by the readouts of the flight itself and this program's own air.
void mach_one_on_the_climb() {
    kdfw();
    const double* o = oc_out();
    double before = 0, at = 0, z = 0;
    while (o[OC_T] < 150 && at == 0) {
        oc_step(1);
        double rho, p;
        const double T = standard(o[OC_ALT], &rho, &p), m = o[OC_TAS] / std::sqrt(1.4 * 8314.32 / 28.9644 * T);
        if (before < 1 && m >= 1) { at = o[OC_T]; z = o[OC_ALT]; }
        before = m;
    }
    oc_step(2);   // the core looks at the start of its next step
    const double* b = oc_boom_out();
    std::printf("  through Mach 1 at %.2f s and %.0f m by this program; the core says %.2f s, %.0f m, %.1f m/s\n", at, z, b[OC_BOOM_CROSS_T], b[OC_BOOM_CROSS_ALT], b[OC_BOOM_CROSS_TAS]);
    CHECK(std::fabs(at - b[OC_BOOM_CROSS_T]) < 0.05 && std::fabs(z - b[OC_BOOM_CROSS_ALT]) < 10, "%.2f s, %.0f m", at, z);
}

// Aircraft whose booms were measured, flown on the core's own rays. NASA's fact sheet FS-016-DFRC gives 0.8 lb/ft2 for an F-104 at Mach
// 1.93 and 48,000 ft, and 1.94 for Concorde at Mach 2 and 52,000. The core knows one craft, so its boom there is scaled by Carlson's
// shape factor and length to theirs, K_S l^(3/4) (TP-1122): K_S of a smooth body, 0.685 sqrt(A) / (l^(3/4) le^(1/4)), for the area
// their lift takes up, beta W / 2 q, and their own. Their lengths and weights are published; their own areas, 2.3 and 13 m2, are
// this program's estimates.
void measured_booms() {
    kdfw();
    const struct { const char* name; double mach, z, length, eff, mass, area, measured; } craft[] = {
        {"F-104", 1.93, 14630, 16.7, 15.5, 8200, 2.3, 0.80}, {"Concorde", 2.0, 15850, 61.7, 59, 150000, 13.0, 1.94}};
    for (const auto& k : craft) {
        double rho, p;
        const double T = standard(k.z, &rho, &p), V = k.mach * std::sqrt(1.4 * 287.053 * T), q = 0.5 * rho * V * V, weight = 33000 * G0;
        const oc::Column c = oc::standardColumn(oc::WindState{}, 33 * PI / 180, -97 * PI / 180, 0);
        oc::Source s{};
        s.z = k.z;
        s.ve = V;
        s.lift[2] = weight;
        oc::Path path;
        double sx = 0, sy = 0;
        CHECK(oc::pathDown(c, k.z, 0, &path) && oc::coneRay(c, s, 0, &sx, &sy), "%s: no ray", k.name);
        const oc::Heard h = oc::hear(c, path, s, sx, sy, oc::carry(path, sx, sy));
        const double own = oc::shapeFactor(oc::craftShape(k.mach, q, weight), OC_BOOM_LENGTH_M) * std::pow(OC_BOOM_LENGTH_M, 0.75);
        const double theirs = 0.685 * std::sqrt(std::sqrt(k.mach * k.mach - 1) * k.mass * G0 / (2 * q) + k.area) / std::pow(k.eff, 0.25);
        const double dp = 2 * h.dp * theirs / own / 47.880, ms = 1e3 * h.dur * theirs / own;   // the ground doubles it; lb/ft2
        std::printf("  %-8s %.2f lb/ft2 and %.0f ms; measured %.2f\n", k.name, dp, ms, k.measured);
        CHECK(std::fabs(dp / k.measured - 1) < 0.15, "%s: %.2f lb/ft2 against %.2f", k.name, dp, k.measured);
    }
}

// Someone on the ground under a craft that is carried along a level line, so that its motion is known exactly. A shock reaches them when
// the sound of two moments arrives together: where t + |ear - nose(t)| / a stands still (Whitham, Linear and Nonlinear Waves, 1974,
// ch. 9), counted here along straight rays at the mean of the speeds of sound above and below. Steady and faster than sound, one;
// slower, none; speeding up through Mach 1, two, the cone's and the wave that left before it; slowing down, one.
void who_hears_a_pass() {
    const struct { const char* name; double mach, h, gains, ahead; int booms; } pass[] = {
        {"Mach 1.2 at 300 m", 1.2, 300, 0, 6000, 1}, {"Mach 1.5 at 1,000 m", 1.5, 1000, 0, 9000, 1}, {"Mach 0.98 at 300 m", 0.98, 300, 0, 6000, 0},
        {"from Mach 0.95, gaining 6 m/s2", 0.95, 1000, 6, 9000, 2}, {"from Mach 1.3, losing 8 m/s2", 1.3, 1000, -8, 12000, 1}};
    const double* ear = oc_boom_ears_out() + OC_BOOM_EAR_COUNT;
    const double lat0 = 32.9 * PI / 180, lon = -97 * PI / 180;
    for (const auto& c : pass) {
        kdfw();
        handsOff();
        oc_scene(OC_SCENE_AEROBATICS);
        oc_auto(OC_AUTO_OFF);
        oc::State& g = oc::g;
        double rho, p;
        const double a = std::sqrt(1.4 * 287.053 * standard(c.h, &rho, &p)), low = 340.29, t0 = oc::timeOf(g), lasts = 1.6 * c.ahead / (c.mach * a) + 12;
        oc_boom_ear(1, (lat0 + c.ahead / RE) * 180 / PI, -97, 0);
        std::vector<double> heard, due;
        double way = 0, V = c.mach * a, count = 0;
        for (int i = 0; i < (int)(lasts / OC_DT); ++i) {
            const double th = WE * oc::timeOf(g), at = lat0 + way / (RE + c.h);   // due north
            const auto turned = [&](V3 x) { return V3{std::cos(th) * x.x - std::sin(th) * x.y, std::sin(th) * x.x + std::cos(th) * x.y, x.z}; };
            const V3 up = turned({std::cos(at) * std::cos(lon), std::cos(at) * std::sin(lon), std::sin(at)}), on = turned({-std::sin(at) * std::cos(lon), -std::sin(at) * std::sin(lon), std::cos(at)}), wing = unit(cross(on, up));
            g.r = up * (RE + c.h);
            g.v = on * V + cross(V3{0, 0, WE}, g.r);
            g.q = oc::fromAxes(on, wing, cross(on, wing));
            g.w = {0, 0, 0};
            g.gear = g.onGround = 0;
            oc_step(1);
            way += V * OC_DT;
            V += c.gains * OC_DT;
            if (ear[OC_BOOM_EAR_HEARD] > count) { count = ear[OC_BOOM_EAR_HEARD]; heard.push_back(ear[OC_BOOM_EAR_LAST_T] - t0); }
        }
        double last = 0, goes = 0;
        for (double t = 0; t < lasts; t += 0.0005) {   // the shocks' sound is counted from the nose, 16 m ahead
            const double x = c.mach * a * t + c.gains * t * t / 2 + 16 - c.ahead, now = t + std::sqrt(x * x + c.h * c.h) / ((a + low) / 2);
            if (goes != 0 && (now - last) * goes < 0) due.push_back(last);
            if (t > 0) goes = now - last;
            last = now;
        }
        std::sort(due.begin(), due.end());
        std::printf("  %-32s %d heard, %d due", c.name, (int)heard.size(), (int)due.size());
        for (size_t i = 0; i < heard.size() && i < due.size(); ++i) std::printf("; at %.2f s, for %.2f", heard[i], due[i]);
        std::printf("\n");
        CHECK((int)heard.size() == c.booms && (int)due.size() == c.booms, "%s: %d heard, %d due", c.name, (int)heard.size(), (int)due.size());
        for (size_t i = 0; i < heard.size() && i < due.size(); ++i) CHECK(std::fabs(heard[i] - due[i]) < 0.12, "%s: at %.2f s, not %.2f", c.name, heard[i], due[i]);
    }
}

// The Sun and the Moon as another program has them: astropy 8.0.3's apparent places (ERFA, the IAU's own routines), turned to the
// Earth's axes by its apparent sidereal time, with UT1 taken for UTC. The core's directions, from its site frame at t = 0.
void the_sky_by_another_ephemeris() {
    const struct { double jd; V3 sun, moon; } at[] = {
        {2461357.291666667, {-0.3091795, -0.9002558, -0.3065087}, {0.3358343, -0.8201107, -0.4632858}},   // 2026-11-12 19:00
        {2460409.279861111, {-0.1779678, -0.9751124, 0.1322240}, {-0.1767831, -0.9743046, 0.1395644}},    // 2024-04-08 18:43, the eclipse
        {2470000.1, {0.7642493, -0.5264192, 0.3725667}, {-0.3891547, -0.8863725, 0.2508035}}};            // 2050-07-12 14:24
    const double lat = 32.91569901 * PI / 180, lon = -97.02600098 * PI / 180;
    const V3 E{-std::sin(lon), std::cos(lon), 0}, N{-std::sin(lat) * std::cos(lon), -std::sin(lat) * std::sin(lon), std::cos(lat)}, U{std::cos(lat) * std::cos(lon), std::cos(lat) * std::sin(lon), std::sin(lat)};
    for (const auto& a : at) {
        CHECK(oc_sky_set_epoch(a.jd) == 1, "epoch refused");
        kdfw();
        const double* k = oc_sky_out();
        const V3 s = E * k[OC_SKY_SUN_E] + N * k[OC_SKY_SUN_N] + U * k[OC_SKY_SUN_U], m = E * k[OC_SKY_MOON_E] + N * k[OC_SKY_MOON_N] + U * k[OC_SKY_MOON_U];
        const double ds = std::asin(norm(cross(s, unit(a.sun)))) * 206265, dm = std::asin(norm(cross(m, unit(a.moon)))) * 206265;
        std::printf("  JD %.2f: the Sun %.0f\", the Moon %.0f\" from astropy's\n", a.jd, ds, dm);
        CHECK(ds < 40 && dm < 40 && dot(s, a.sun) > 0 && dot(m, a.moon) > 0, "Sun %.1f\", Moon %.1f\"", ds, dm);
    }
    oc_sky_set_epoch(OC_SKY_DEFAULT_EPOCH);
}

// ---- the walk, the walls, the guard -----------------------------------------------------------------------------------------

// A jump and a thrown ball, under the roof, against straight lines: seen from outside nothing pushes them while they are up.
void the_walk_from_outside() {
    kdfw();
    handsOff();
    oc_world(OC_WORLD_ROOFED);
    oc_walk_reset(OC_WALK_AT_FLOOR);
    const double* o = oc_walk_out();
    oc_walk_controls(0, 0, 0, 0, 0, 1, 0);
    for (int i = 0; i < 200 && o[OC_WALK_JUMPS] == 0; ++i) oc_walk_step(1);
    {
        const double r = RF - OC_WALK_CM_M, up = OC_WALK_JUMP, on = W * r, t = 2 * r * up / (on * on + up * up), th = std::atan2(on * t, r - up * t) - W * t;
        std::printf("  a jump: %.4f m spinward in %.4f s; a straight line has %.4f and %.4f\n", o[OC_WALK_JUMP_DS], o[OC_WALK_JUMP_T], th * RF, t);
        CHECK(std::fabs(o[OC_WALK_JUMP_DS] - th * RF) < 1e-6 && std::fabs(o[OC_WALK_JUMP_T] - t) < 1e-6, "%.6f m, %.6f s", o[OC_WALK_JUMP_DS], o[OC_WALK_JUMP_T]);
    }
    oc_walk_reset(OC_WALK_AT_FLOOR);
    oc_walk_controls(0, 0, 0.7, 0.5, 0, 0, 0);
    oc_walk_step(5);
    oc_walk_ball(10, 20);
    const double x0 = o[OC_WALK_BALL_X], z0 = o[OC_WALK_BALL_Z], th = std::atan2(x0, z0), r = std::hypot(x0, z0);
    const double along = 20 * std::cos(0.5) * std::cos(0.7) + W * r, up = 20 * std::sin(0.5), vx = along * std::cos(th) - up * std::sin(th), vz = -along * std::sin(th) - up * std::cos(th);
    const double a = vx * vx + vz * vz, b = 2 * (x0 * vx + z0 * vz), c = r * r - (RF - OC_WALK_BALL_M) * (RF - OC_WALK_BALL_M), t = (-b + std::sqrt(b * b - 4 * a * c)) / (2 * a);
    const double ds = RF * oc::wrap(std::atan2(x0 + vx * t, z0 + vz * t) - W * t - th), dc = 20 * std::cos(0.5) * std::sin(0.7) * t;
    for (int i = 0; i < 500 && o[OC_WALK_BALL_FALLS] == 0; ++i) oc_walk_step(1);
    std::printf("  a ball thrown at 20 m/s: %.4f m along, %.4f across; a straight line has %.4f and %.4f\n", o[OC_WALK_BALL_DS], o[OC_WALK_BALL_DC], ds, dc);
    CHECK(std::fabs(o[OC_WALK_BALL_DS] - ds) < 1e-6 && std::fabs(o[OC_WALK_BALL_DC] - dc) < 1e-6, "%.6f, %.6f m", o[OC_WALK_BALL_DS], o[OC_WALK_BALL_DC]);
}

// The open Ring's walls and terraces stop a craft where they are drawn: the walls' faces 470 m from the plane, three steps of 8 m up and
// 12 m wide at their feet, from 434 (ring-wall-plan.js and orbit_core.h; two documents said that a craft flew through them).
void walls_are_solid_where_drawn() {
    kdfw();
    oc_world(OC_WORLD_OPEN);
    const auto solid = [](double c, double h) { return oc::dockTouches(oc::g, V3{std::sin(2.0) * (RF - h), c, std::cos(2.0) * (RF - h)}, 0.1) != 0; };
    int wrong = 0;
    for (int side = -1; side <= 1; side += 2)
        for (double c = 400; c < 499; c += 1.5)
            for (double h = 1; h < 100; h += 1.7) {
                const double tall = c > 470 ? 380 : c > 458 ? 24 : c > 446 ? 16 : c > 434 ? 8 : 0;
                if (std::fabs(c - 470) < 0.3 || std::fabs(c - 458) < 0.3 || std::fabs(c - 446) < 0.3 || std::fabs(c - 434) < 0.3 || std::fabs(h - tall) < 0.3) continue;
                wrong += solid(side * c, h) != (h < tall);
            }
    CHECK(wrong == 0, "%d places are not as they are drawn", wrong);
}

// Over the open Ring by hand with the guard on from the start, and the stick, the lever, the thrusters, the gear, thrust vectoring and the
// holds thrown about from a seed until the tank runs low. These four ended dry and wrecked until 2026-12-24: the guard called the
// craft down without counting how high the climb it was in would take it, let it down at 8 m/s from a kilometre and a half, and
// brought back to land one that was leaving the wheel.
void the_ring_guard_minds_the_tank() {
    const struct { unsigned seed; int scene; double secs; } flight[] = {{10000, OC_SCENE_APPROACH, 200}, {30002, OC_SCENE_APPROACH, 180}, {100009, OC_SCENE_HOVER, 180}, {100012, OC_SCENE_APPROACH, 180}};
    for (const auto& f : flight) {
        Rng R(f.seed);
        (void)R.u();
        kdfw();
        handsOff();
        oc_world(OC_WORLD_OPEN);
        CHECK(oc_scene(f.scene) == 1, "no such scene");
        oc_auto(OC_AUTO_OFF);
        if (R.u() < 0.8) oc_sas(OC_SAS_HOLD);
        if (R.u() < 0.35) oc_tv(1);
        oc::g.prop = R.r(1200, 2600);
        if (R.u() < 0.3) oc_ring_wind(f.seed, R.r(0, 3));
        oc_guard(1);
        const double* o = oc_out();
        const double began = oc::g.prop;
        double p = 0, r = 0, y = 0, t = R.u(), tx = 0, ty = 0, tz = 0, next = 0;
        int gear = R.u() < 0.5;
        const int style = R.i(4);
        for (int k = 0; k < (int)(f.secs / OC_DT) && o[OC_CRASHED] == 0 && oc_dock_out()[OC_DOCK_HIT] == 0; ++k) {
            const double T = k * OC_DT;
            if (T >= next) {
                const auto key = [&] { return (double)(R.i(3) - 1); };
                if (style == 3) { p = R.r(-1, 1); r = R.r(-1, 1); y = R.r(-1, 1); }
                else { p = key(); r = key(); y = R.u() < 0.5 ? key() : 0; }
                t = R.u() < 0.3 ? 0 : R.u() < 0.5 ? 1 : R.u();
                if (style == 1) { tx = key(); ty = key(); tz = key(); }
                if (R.u() < 0.1) gear = !gear;
                next = T + (style == 2 ? R.r(2, 12) : R.r(0.1, 2.5));
                if (R.u() < 0.05) oc_tv(R.i(2));
                if (R.u() < 0.08) oc_sas(R.i(6));
            }
            oc_controls(p, r, y, t, tx, ty, tz, gear, 0);
            oc_step(1);
        }
        std::printf("  seed %u: %.0f kg, then %.0f after %.0f s; %s\n", f.seed, began, o[OC_PROP], f.secs, o[OC_CRASHED] > 0 ? "WRECKED" : oc_deck_out()[OC_DECK_ON_DECK] > 0 ? "on the floor" : "flying");
        CHECK(o[OC_CRASHED] == 0 && oc_dock_out()[OC_DOCK_HIT] == 0, "seed %u: wrecked, with %.0f kg left", f.seed, o[OC_PROP]);
    }
}

// ---- what the core got wrong, and has right ----------------------------------------------------------------------------------

// The most a stream can push square to a plate: the stagnation pressure behind a normal shock on all of its face (Rayleigh's pitot formula;
// Ames, NACA Report 1135, equation 100) and vacuum at its back. Measured plates come to four fifths of that. The core kept a slender
// wing's low-speed vortex lift, 3 sin^2 of the attack, whole up to Mach 1.5 at any attack: 3.4 at Mach 1.5 and 75 degrees.
void no_push_past_the_pitots() {
    for (const double M : {1.5, 2.0, 3.0, 4.0}) {
        const double g = 1.4, q = g * M * M / 2, pitot = std::pow((g + 1) * (g + 1) * M * M / (4 * g * M * M - 2 * (g - 1)), g / (g - 1)) * (1 - g + 2 * g * M * M) / (g + 1);
        const double most = (pitot - 1) / q + 1 / q;
        double worst = 0, where = 0;
        for (double a = 30; a <= 90; a += 1) {
            const double al = a * PI / 180, n = -oc::airForce(al, 0, M, V3{std::cos(al), 0, std::sin(al)}).z;
            if (n > worst) { worst = n; where = a; }
        }
        std::printf("  Mach %.1f: %.2f of its dynamic pressure at %.0f degrees of attack; no stream can give more than %.2f\n", M, worst, where, most);
        CHECK(worst <= most, "Mach %.1f: %.2f against %.2f", M, worst, most);
    }
}

// Flying sideways past the speed of sound, a hair's turn of the wind from the belly's side to the nose's cannot change the push on the
// craft: the air does not know the angle of attack, which has no meaning edge-on. (It jumped by 2 to 3 of a coefficient.)
void edge_on_there_is_one_force() {
    for (const double M : {0.8, 1.5, 3.0, 8.0}) {
        const double b = 89.95 * PI / 180;
        const V3 a = oc::airForce(0, b, M, V3{std::cos(b), std::sin(b), 0}), c = oc::airForce(PI / 2, b, M, V3{0, std::sin(b), std::cos(b)});
        std::printf("  Mach %.1f: %.2f of a coefficient between two winds 0.07 degrees apart\n", M, norm(a - c));
        CHECK(norm(a - c) < 0.05, "Mach %.1f: %.2f", M, norm(a - c));
    }
}

struct Test { const char* name; void (*run)(); bool defect; };
const Test tests[] = {
    {"free_fall_is_keplers", free_fall_is_keplers, false},
    {"the_wheel_from_outside", the_wheel_from_outside, false},
    {"what_the_spin_holds", what_the_spin_holds, false},
    {"a_glide_pays_for_itself", a_glide_pays_for_itself, false},
    {"the_glide_path_by_its_own_equation", the_glide_path_by_its_own_equation, false},
    {"the_air_takes_and_never_gives", the_air_takes_and_never_gives, false},
    {"a_tumble_is_eulers", a_tumble_is_eulers, false},
    {"the_flight_home_reckoned_again", the_flight_home_reckoned_again, false},
    {"mach_one_on_the_climb", mach_one_on_the_climb, false},
    {"measured_booms", measured_booms, false},
    {"who_hears_a_pass", who_hears_a_pass, false},
    {"the_sky_by_another_ephemeris", the_sky_by_another_ephemeris, false},
    {"the_walk_from_outside", the_walk_from_outside, false},
    {"walls_are_solid_where_drawn", walls_are_solid_where_drawn, false},
    {"the_ring_guard_minds_the_tank", the_ring_guard_minds_the_tank, false},
    {"no_push_past_the_pitots", no_push_past_the_pitots, false},
    {"edge_on_there_is_one_force", edge_on_there_is_one_force, false},
};

}   // namespace

int main(int argc, char** argv) {
    int ran = 0;
    for (const Test& t : tests) {
        const bool named = argc > 1 && std::strcmp(argv[1], t.name) == 0;
        if (argc > 1 ? !named && !(t.defect && std::strcmp(argv[1], "defects") == 0) : t.defect) continue;
        std::printf("%s\n", t.name);
        t.run();
        ++ran;
    }
    if (ran == 0) { std::printf("no test named %s\n", argc > 1 ? argv[1] : ""); return 2; }
    std::printf(failures ? "%d FAILED\n" : "ok\n", failures);
    return failures ? 1 : 0;
}
