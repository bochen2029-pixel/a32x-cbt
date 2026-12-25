// The sound barrier's tests (orbit_boom.h): Mach 1 is the air's, the buffet is where it should be, the rays bend as
// Snell's law says, a listener hears the shocks when a fine integration of the ray equations says they arrive, the
// strength is the published method's, and watching it all changes nothing of the flight. Run one by name or all; ctest
// runs each line below that reads "// TEST: <name>". Like the invariants' tests this program reads the state through
// internal.h, and it flies the craft by hand along paths of its own: put() places it, see() lets the observer look. MIT.
//
// TEST: mach_one_is_the_airs
// TEST: a_gusts_flutter_counts_once
// TEST: it_only_looks
// TEST: buffet_where_it_should_be
// TEST: the_sound_is_the_standards
// TEST: rays_in_two_layers
// TEST: rays_in_a_gradient
// TEST: cut_off
// TEST: figure_two
// TEST: the_equal_area_rule
// TEST: carlsons_charts
// TEST: carlsons_samples
// TEST: a_focus_where_theory_puts_it
// TEST: ears_against_a_fine_integration
// TEST: a_low_pass
// TEST: speeding_up_is_heard_twice
// TEST: near_the_craft
// TEST: whitham_in_uniform_air
// TEST: air_that_moves_as_a_whole
// TEST: the_rates_against_differences
// TEST: a_fold_is_held
// TEST: lift_and_exhaust
// TEST: the_ground_and_a_listener
// TEST: another_air_is_no_barrier
// TEST: a_jerk_is_not_a_focus
// TEST: carpet
// TEST: refused_ears
// TEST: hash_covers_the_boom
// TEST: heard_the_same_in_any_pieces
// TEST: the_crews_climb

#include "../core/orbit_core.h"
#include "../core/orbit_boom.h"
#include "../core/orbit_return.h"
#include "../core/orbit_wind.h"
#include "../core/boom_ray.h"
#include "../core/internal.h"

#include <cmath>
#include <cstdio>
#include <cstring>
#include <initializer_list>
#include <limits>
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

using oc::V3;

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C, docs/provenance.md 1f
const double PI = 3.14159265358979323846, D2R = PI / 180, RE = 6371000.0, WE = 7.2921159e-5;

double get(int i) { return oc_out()[i]; }
double boom(int i) { return oc_boom_out()[i]; }
double ear(int e, int i) { return oc_boom_ears_out()[e * OC_BOOM_EAR_COUNT + i]; }

V3 turned(V3 x, double t) { const double c = std::cos(WE * t), s = std::sin(WE * t); return {c * x.x - s * x.y, s * x.x + c * x.y, x.z}; }   // Earth-fixed -> ECI
V3 upAt(double lat, double lon) { return {std::cos(lat) * std::cos(lon), std::cos(lat) * std::sin(lon), std::sin(lat)}; }

// A craft flown by hand: its nose at a place over the ground, moving so, pointed along its way, at step n.
struct Kin { double lat, lon, h, ve, vn, vu, alpha; };   // rad, m, m/s; alpha: the nose over its way, rad
void put(const Kin& k, long long n) {
    using namespace oc;
    const double t = n * OC_DT;
    const V3 up = upAt(k.lat, k.lon), e{-std::sin(k.lon), std::cos(k.lon), 0}, no = cross(up, e);
    const V3 v = e * k.ve + no * k.vn + up * k.vu, way = unit(v), y = unit(cross(up * -1.0, way)), under = cross(way, y);
    const V3 x = way * std::cos(k.alpha) - under * std::sin(k.alpha), z = cross(x, y);
    g.n = n;
    g.r = turned(up * (RE + k.h) - x * 16, t);
    g.v = turned(v, t) + cross(V3{0, 0, WE}, g.r);
    g.q = fromAxes(turned(x, t), turned(y, t), turned(z, t));
    g.w = {0, 0, 0};
    g.onGround = 0;
    g.crashed = 0;
}
void see() { oc::boomSee(oc::g, oc::localOf(oc::g)); }
Kin on(Kin k, double dt) {   // on along the ground and up, dt later
    k.lat += k.vn * dt / (RE + k.h);
    k.lon += k.ve * dt / ((RE + k.h) * std::cos(k.lat));
    k.h += k.vu * dt;
    return k;
}

// ---- Mach 1 -------------------------------------------------------------------------------------

// The crew's climb goes up through Mach 1 once, and the speed it does it at is the speed of sound in the air there: the
// square root of gamma R T, with T the standard's at that height, 288.15 K less 6.5 a kilometre to 11 km.
void machOneIsTheAirs() {
    oc_reset(LAT, LON, HDG);
    for (int i = 0; i < 20000 && boom(OC_BOOM_CROSSINGS) == 0; ++i) oc_step(1);
    const double alt = boom(OC_BOOM_CROSS_ALT), tas = boom(OC_BOOM_CROSS_TAS);
    const double hp = 6356766.0 * alt / (6356766.0 + alt), T = hp < 11000 ? 288.15 - 0.0065 * hp : 216.65;   // the standard's own height
    const double want = std::sqrt(1.4 * 287.05287 * T);
    std::printf("  Mach 1 at %.2f s, %.0f m up, %.2f m/s (sound there %.2f; at sea level 340.29), %.1f K, %.1f kPa\n", boom(OC_BOOM_CROSS_T), alt, tas, want,
                boom(OC_BOOM_CROSS_TEMP), boom(OC_BOOM_CROSS_QBAR) / 1000);
    CHECK(boom(OC_BOOM_CROSS_UP) == 1 && alt > 1000, "crossed at %g m, way %g", alt, boom(OC_BOOM_CROSS_UP));
    CHECK(tas >= want && tas < want + 0.5, "%.3f m/s against %.3f: a step's gain at most", tas, want);
    CHECK(std::fabs(boom(OC_BOOM_CROSS_TEMP) - T) < 0.01, "%.3f K against %.3f", boom(OC_BOOM_CROSS_TEMP), T);
    CHECK(std::fabs(boom(OC_BOOM_CONE_DEG) - 90) < 5, "at Mach 1 the cone is %.1f degrees, nearly flat", boom(OC_BOOM_CONE_DEG));
    oc_step(1000);
    CHECK(boom(OC_BOOM_MACH) > 1 && std::fabs(std::sin(boom(OC_BOOM_CONE_DEG) * D2R) * boom(OC_BOOM_MACH) - 1) < 1e-9, "the cone's angle is not asin(1/M)");
    CHECK(boom(OC_BOOM_CROSSINGS) == 1 && boom(OC_BOOM_DOWNS) == 0, "%g crossings in the climb", boom(OC_BOOM_CROSSINGS));
}

// In gusts the airspeed flutters about Mach 1. A flutter within a fiftieth of a Mach number is one crossing, with the
// hour Mach 1 was first passed; a real return through it counts, and has the hour it was last passed.
void aGustsFlutterCountsOnce() {
    oc_reset(LAT, LON, HDG);
    const double a = oc::atmosphere(10000).sound;
    double up = 0, down = 0;
    int passes = 0;
    double was = 0;
    for (int i = 0; i <= 3000; ++i) {
        const double t = i * OC_DT, s = t / 60;   // 0.97 up to 1.03 and back down, with a gust of 0.006 twice a second
        const double mach = 0.97 + 0.06 * std::sin(PI * s) + 0.006 * std::sin(2 * PI * 2 * t);
        put({LAT * D2R, LON * D2R, 10000, 0, mach * a, 0, 0}, i);
        see();
        const double M = oc::localOf(oc::g).mach;
        if (i > 0 && (was < 1) != (M < 1)) { ++passes; if (up == 0) up = t; down = t; }
        was = M;
    }
    oc::writeOut();
    std::printf("  Mach 1 passed %d times, first at %.2f s and last at %.2f: %g up and %g down counted, the last at %.2f\n", passes, up, down, boom(OC_BOOM_CROSSINGS),
                boom(OC_BOOM_DOWNS), boom(OC_BOOM_CROSS_T));
    CHECK(passes >= 6, "the gusts passed it only %d times: no test", passes);
    CHECK(boom(OC_BOOM_CROSSINGS) == 1 && boom(OC_BOOM_DOWNS) == 1 && boom(OC_BOOM_CROSS_UP) == 0, "%g up, %g down", boom(OC_BOOM_CROSSINGS), boom(OC_BOOM_DOWNS));
    CHECK(boom(OC_BOOM_CROSS_T) <= down && boom(OC_BOOM_CROSS_T) > 40, "counted down at %.2f s", boom(OC_BOOM_CROSS_T));
}

// It only looks: whatever is in its state and wherever its listeners are, the flight and its hash are the same, and the
// copies the core flies ahead (the Ring's placing, a flight to orbit at every reset) are not watched at all, at what it costs.
void itOnlyLooks() {
    unsigned hash[2];
    double flown[2][OC_COUNT];
    for (int stirred = 0; stirred < 2; ++stirred) {
        const long long before = oc::boomWatched;
        oc_reset(LAT, LON, HDG);
        CHECK(oc::boomWatched == before && oc::g.boom.valid == 0, "%lld steps of the copy flown to orbit at the reset were watched", oc::boomWatched - before);
        for (int k = 0; k < 40; ++k) {
            oc_step(250);
            if (stirred) { oc::g.boom.machLast = k % 2 ? 3 : 0.1; oc::g.boom.crossings = 7 * k; oc::g.boom.crossT = -k; oc::g.boom.ae = 1e3 * k; oc_boom_ear(1 + k % 2, LAT + 0.1 * k, LON + 1, 2); }
        }
        hash[stirred] = oc_hash();
        std::memcpy(flown[stirred], oc_out(), sizeof flown[stirred]);
    }
    CHECK(hash[0] == hash[1] && std::memcmp(flown[0], flown[1], sizeof flown[0]) == 0, "%08x against %08x", hash[0], hash[1]);
}

// The buffet: none below Mach 0.85, none from 1.1, none on the ground; at one Mach number in proportion to the dynamic
// pressure, so that Mach 0.97 at 300 m shakes the craft as much harder than at 10 km as the air there is thicker.
void buffetWhereItShouldBe() {
    oc_reset(LAT, LON, HDG);
    double most = 0, at = 0;
    for (int m = 0; m <= 300; ++m) {
        const double mach = m * 0.01;
        put({LAT * D2R, LON * D2R, 5000, std::fmax(mach, 0.01) * oc::atmosphere(5000).sound, 0, 0}, 1);
        oc::writeOut();
        const double b = boom(OC_BOOM_BUFFET), g = boom(OC_BOOM_BUFFET_G), M = boom(OC_BOOM_MACH);
        if (M < 0.849 || M > 1.101) CHECK(b == 0 && g == 0 && boom(OC_BOOM_ONSET) == 0, "%.3f of buffet at Mach %.3f", b, M);
        if (M > 0.86 && M < 1.09) CHECK(b > 0 && g > 0, "none at Mach %.3f", M);
        CHECK(b >= 0 && b <= 1 && boom(OC_BOOM_ONSET) <= 1, "%g", b);
        if (g > most) { most = g; at = M; }
    }
    double g[2], q[2], mass = get(OC_MASS);
    for (int i = 0; i < 2; ++i) {
        const double h = i ? 300 : 10000;
        put({LAT * D2R, LON * D2R, h, 0.97 * oc::atmosphere(h).sound, 0, 0}, 1);
        oc::writeOut();
        g[i] = boom(OC_BOOM_BUFFET_G);
        q[i] = get(OC_QBAR);
    }
    std::printf("  at 5 km worst at Mach %.2f, %.3f g; at Mach 0.97 %.3f g at 10 km and %.3f at 300 m (%.0f and %.0f kPa, %.0f t)\n", at, most, g[0], g[1], q[0] / 1000, q[1] / 1000, mass / 1000);
    CHECK(at > 0.93 && at < 1.03, "worst at Mach %.2f", at);
    CHECK(std::fabs(g[1] / g[0] / (q[1] / q[0]) - 1) < 0.01, "%.3f g against %.3f: %.2f times, where the pressure is %.2f times", g[1], g[0], g[1] / g[0], q[1] / q[0]);
    CHECK(g[1] > 0.12 && g[1] < 0.4, "%.3f g low down: heavy buffet is 0.1 to 0.3 g", g[1]);
    oc::g.onGround = 1;
    oc::writeOut();
    CHECK(boom(OC_BOOM_BUFFET) == 0 && boom(OC_BOOM_BUFFET_G) == 0, "a buffet on the ground");
}

// ---- rays ---------------------------------------------------------------------------------------

// boom_ray.cpp's own speed of sound, asked for at every point of every ray, is the atmosphere's (orbit_core.cpp).
void theSoundIsTheStandards() {
    const oc::Column c = oc::standardColumn(oc::WindState{}, 0, 0, 0);
    double worst = 0;
    for (double z = 0; z < 120000; z += 97) {
        double a, e, n;
        c.air(c, z, &a, &e, &n);
        worst = std::fmax(worst, std::fabs(a - oc::atmosphere(z).sound));
        CHECK(e == 0 && n == 0, "a wind with none set");
    }
    CHECK(worst < 1e-9, "%g m/s off", worst);
}

// Two layers: own = {boundary, a below, a above, wind east below, above}.
void twoAir(const oc::Column& c, double z, double* a, double* we, double* wn) {
    const bool up = z >= c.own[0];
    *a = up ? c.own[2] : c.own[1];
    *we = up ? c.own[4] : c.own[3];
    *wn = 0;
}
void evenGas(const oc::Column&, double, double* p, double* rho) { *p = 101325; *rho = 1.225; }
void gas340(const oc::Column&, double, double* p, double* rho) { *p = 101325; *rho = 1.4 * 101325 / (340.0 * 340); }   // the gas in which sound goes 340 m/s
void evenAir(const oc::Column& c, double, double* a, double* we, double* wn) { *a = c.own[0]; *we = *wn = 0; }
void slopeAir(const oc::Column& c, double z, double* a, double* we, double* wn) { *a = c.own[0] - c.own[1] * z; *we = *wn = 0; }
oc::Column flat(void (*air)(const oc::Column&, double, double*, double*, double*), const double* own, const double* kinks, int n) {
    oc::Column c{};
    c.air = air;
    c.gas = evenGas;
    c.kinks = kinks;
    c.nKinks = n;
    c.flat = 1;
    c.own = own;
    return c;
}

// In two still layers a ray is two straight lines, bent at the boundary as sin / a says. Its reach, its time and how its
// reach grows with its slowness are closed forms; it comes down only while a_below / a_above sin(angle) < 1, so that a
// craft flying level in the upper layer is not heard below Mach a_below / a_above. And with the lower layer blowing, a
// ray across it is carried by the wind for as long as it is in it.
void raysInTwoLayers() {
    const double own[5] = {3000, 340, 300, 0, 0}, kinks[1] = {3000};
    const oc::Column c = flat(twoAir, own, kinks, 1);
    oc::Path p;
    CHECK(oc::pathDown(c, 8000, 0, &p), "no way down");
    double worst = 0, worstT = 0, worstD = 0;
    for (double deg = 5; deg < 61.5; deg += 5) {   // off the vertical, in the upper layer
        const double s = std::sin(deg * D2R) / 300, st = 340 * s, ct = std::sqrt(1 - st * st), cu = std::cos(deg * D2R);
        const double x = 5000 * std::tan(deg * D2R) + 3000 * st / ct, t = 5000 / (300 * cu) + 3000 / (340 * ct);
        const double dx = 5000 * 300 / (cu * cu * cu) + 3000 * 340 / (ct * ct * ct);   // d tan / d s = a / cos^3
        const oc::Carried r = oc::carry(p, 0, s);
        CHECK(r.through, "turned back at %g degrees", deg);
        worst = std::fmax(worst, std::fabs(r.y - x) / x);
        worstT = std::fmax(worstT, std::fabs(r.t - t) / t);
        worstD = std::fmax(worstD, std::fabs(r.dyy - dx) / dx);
        double sx = 0, sy = 0;
        oc::Carried a;
        CHECK(oc::aimAt(p, 0, x, &sx, &sy, &a) && std::fabs(sy - s) < 1e-6 * s && std::fabs(sx) < 1e-15, "aimed %g m away: slowness %g, not %g", x, sy, s);
    }
    std::printf("  reach, time and spread off the closed forms by %.1e, %.1e and %.1e at most\n", worst, worstT, worstD);
    CHECK(worst < 1e-10 && worstT < 1e-10 && worstD < 1e-9, "off");
    // the last ray grazes the boundary: Mach 340 / 300
    const double lim = oc::slownessLimit(p, 0, 1);
    CHECK(std::fabs(lim - 1 / 340.0) < 1e-15, "the limit is %g", 1 / lim);
    oc::Source s{};
    s.z = 8000;
    double sx, sy;
    for (int k = -1; k <= 1; k += 2) {
        s.vn = 300 * (340.0 / 300 + 1e-4 * k);
        CHECK(oc::coneRay(c, s, 0, &sx, &sy) && oc::carry(p, sx, sy).through == (k > 0), "Mach %.5f, the cut-off being %.5f", s.vn / 300, 340.0 / 300);
    }
    // and in the lower layer the last rays run on level for ever: there is no shadow, however far
    double qx = 0, qy = 0;
    oc::Carried a;
    CHECK(oc::aimAt(p, 0, 100000, &qx, &qy, &a), "100 km away is not within reach");
    // the wind in the lower layer, across: u stays 1 for a ray going north, so it is blown w t east and slowed by nothing
    const double windy[5] = {3000, 340, 300, 20, 0};
    const oc::Column cw = flat(twoAir, windy, kinks, 1);
    oc::Path pw;
    oc::pathDown(cw, 8000, 0, &pw);
    const double s1 = std::sin(30 * D2R) / 300, c1 = std::sqrt(1 - 340 * 340 * s1 * s1);
    const oc::Carried b = oc::carry(pw, 0, s1);
    CHECK(std::fabs(b.x - 20 * 3000 / (340 * c1)) < 1e-6 && std::fabs(b.y - oc::carry(p, 0, s1).y) < 1e-6, "blown %.4f m east, not %.4f", b.x, 20 * 3000 / (340 * c1));
    // and along it: the slowness downwind, 1 / (a / sin + w), is kept through the boundary, so the angle is Snell's with the wind
    const double s2 = std::sin(40 * D2R) / 300, u = 1 - 20 * s2, q = std::sqrt(u * u / (340.0 * 340) - s2 * s2);
    const oc::Carried d = oc::carry(pw, s2, 0);
    CHECK(std::fabs(d.x - (5000 * std::tan(40 * D2R) + 3000 * (s2 + 20 * u / (340.0 * 340)) / q)) < 1e-6, "downwind %.4f m", d.x);
    CHECK(std::fabs(oc::slownessLimit(pw, 1, 0) - 1 / 360.0) < 1e-15 && std::fabs(oc::slownessLimit(pw, -1, 0) - 1 / 320.0) < 1e-15, "the limits with and against the wind");
}

// Where the speed of sound falls steadily with height a ray is the arc of a circle, of radius 1 / (s g). So is its reach
// and time, right down to the ray that grazes the ground, and past that lies the shadow.
void raysInAGradient() {
    const double own[2] = {340, 0.004};
    const oc::Column c = flat(slopeAir, own, nullptr, 0);
    oc::Path p;
    oc::pathDown(c, 10000, 0, &p);
    const double a1 = 300, a0 = 340, g = 0.004;
    double worst = 0, worstT = 0;
    for (double f : {0.1, 0.5, 0.9, 0.99, 0.9999}) {
        const double s = f / a0, c1 = std::sqrt(1 - s * s * a1 * a1), c0 = std::sqrt(1 - s * s * a0 * a0);
        const double x = (c1 - c0) / (s * g), t = std::log(a0 / a1 * (1 + c1) / (1 + c0)) / g;
        const oc::Carried r = oc::carry(p, s, 0);
        CHECK(r.through, "turned back at %g of the last ray", f);
        worst = std::fmax(worst, std::fabs(r.x - x) / x);
        double sx = 0, sy = 0;   // the time, to a place, as an ear asks for it
        oc::Carried to;
        CHECK(oc::aimAt(p, x, 0, &sx, &sy, &to), "no ray to %.1f km", x / 1000);
        worstT = std::fmax(worstT, std::fabs(to.t - t));
    }
    const double reach = std::sqrt(1 - a1 * a1 / (a0 * a0)) / (1 / a0 * g);
    double sx = 0, sy = 0;
    oc::Carried r;
    const bool in = oc::aimAt(p, 0.995 * reach, 0, &sx, &sy, &r);
    sx = sy = 0;
    const bool out = oc::aimAt(p, 1.005 * reach, 0, &sx, &sy, &r);
    std::printf("  reach off the circle's by %.1e of itself, the time to a place by %.1e s, at most; the shadow begins at %.2f km: %s inside, %s past it\n", worst, worstT, reach / 1000, in ? "a ray" : "none", out ? "a ray" : "none");
    CHECK(worst < 1e-5 && worstT < 1e-6, "off");
    CHECK(in && !out, "the shadow's edge");
}

// The cut-off Mach number in the standard atmosphere, the speed of sound at the ground over the speed at the craft, is
// TP-1122's figure 7(a); a craft flying level just faster is heard on the ground, and just slower is not.
void cutOff() {
    const double h[] = {5000, 11019, 15000, 20000, 32162}, chart[] = {1.060, 1.153, 1.153, 1.153, 1.121};
    oc_reset(LAT, LON, HDG);
    for (int i = 0; i < 5; ++i) {
        const double a = oc::atmosphere(h[i]).sound;
        put({LAT * D2R, LON * D2R, h[i], 0, 1.5 * a, 0}, 1);
        oc::writeOut();
        const double mc = boom(OC_BOOM_CUTOFF), curve = 1 + h[i] / RE;   // the Earth's curve puts the ground that much shorter
        CHECK(std::fabs(mc / curve - oc::atmosphere(0).sound / a) < 1e-9, "at %.0f m %.4f, not %.4f", h[i], mc / curve, oc::atmosphere(0).sound / a);
        CHECK(std::fabs(mc - chart[i]) < 0.008, "at %.0f m %.4f, where figure 7(a) has %.3f", h[i], mc, chart[i]);
        for (int k = -1; k <= 1; k += 2) {
            put({LAT * D2R, LON * D2R, h[i], 0, (mc + 0.001 * k) * a, 0}, 1);
            oc::writeOut();
            CHECK(boom(OC_BOOM_REACHES) == (k > 0), "at %.0f m, Mach %.4f, reaches %g", h[i], mc + 0.001 * k, boom(OC_BOOM_REACHES));
        }
    }
    // in a wind: the fastest layer below, sound and wind together, against the craft's own; a wind behind it up there helps
    put({LAT * D2R, LON * D2R, 11019, 300, 0, 0}, 1);
    oc::writeOut();
    const double still = boom(OC_BOOM_CUTOFF);
    oc_wind(3, 2.0);
    double here = 0, fastest = 0, gust[3], mean[3];
    for (double z = 0; z <= 11019; z += 5) {
        oc_wind_at(LAT, LON, z, OC_DT, mean, gust);
        fastest = std::fmax(fastest, (oc::atmosphere(z).sound + mean[0]) * RE / (RE + z));
        here = mean[0];
    }
    const double a = oc::atmosphere(11019).sound, across = mean[1], want = std::hypot(fastest * (RE + 11019) / RE - here, across) / a;
    std::printf("  at 11 km, flying east, %.4f in still air and %.4f with %.0f m/s behind the craft; worked out layer by layer %.4f\n", still, boom(OC_BOOM_CUTOFF), here, want);
    CHECK(here > 10 && std::fabs(boom(OC_BOOM_CUTOFF) - want) < 1e-4 && boom(OC_BOOM_CUTOFF) < still - 0.02, "%.4f, not %.4f", boom(OC_BOOM_CUTOFF), want);
    // And across it, where the craft's own speed through the air has the wind's in it: found by flying faster and faster until
    // a ray comes down, whichever side of straight under that is.
    const double hd = std::atan2(mean[0], mean[1]) + PI / 2, w = std::hypot(mean[0], mean[1]);
    double first = 0, says = 0;
    for (double vg = a; first == 0 && vg < 1.4 * a; vg += 0.05) {
        put({LAT * D2R, LON * D2R, 11019, vg * std::sin(hd), vg * std::cos(hd), 0, 0}, 1);
        oc::writeOut();
        if (boom(OC_BOOM_REACHES) > 0) { first = std::hypot(vg * std::sin(hd) - mean[0], vg * std::cos(hd) - mean[1]) / a; says = boom(OC_BOOM_CUTOFF); }   // by the mean wind: a gust is not the column's
    }
    std::printf("  and %.0f m/s of it across the way: %.4f; the first ray down at Mach %.4f\n", w, says, first);
    CHECK(w > 40 && first > 0 && std::fabs(says - first) < 0.0015, "it says %.4f, and the first is heard at %.4f", says, first);
}

// ---- the shape and the shocks -------------------------------------------------------------------

// TP-1122's figure 2, the shape-factor parameter K_S l^3/4 le^1/4 / sqrt(Amax) against A1 / Amax, read off the chart to
// 0.01, is the closed form shapeOf holds; and the F-function's integral is the F-function's.
void figureTwo() {
    const double ratio[] = {0, 0.1, 0.26, 0.4, 0.5, 0.61, 0.79, 0.93, 1.0}, read[] = {0.78, 0.75, 0.70, 0.65, 0.61, 0.555, 0.60, 0.65, 0.675};
    double worst = 0;
    for (int i = 0; i < 9; ++i) {
        const oc::BoomShape b = oc::shapeOf(15, 24, ratio[i]);
        const double par = oc::shapeFactor(b, 32.7) * std::pow(32.7, 0.75) * std::pow(24, 0.25) / std::sqrt(15);
        worst = std::fmax(worst, std::fabs(par - read[i]));
        CHECK(std::fabs(par - read[i]) < 0.013, "at %.2f %.4f, where the chart has %.3f", ratio[i], par, read[i]);
        double sum = 0;   // the F-function's area, by hand: v = sqrt(y) takes the root at the nose away
        const int n = 4000;
        for (int k = 0; k < n; ++k) { const double v = std::sqrt(b.y0) * (k + 0.5) / n; sum += oc::fOf(b, v * v) * 2 * v * std::sqrt(b.y0) / n; }
        CHECK(std::fabs(sum - b.impulse) < 1e-6 * std::fabs(b.impulse) + 1e-9, "the F-function's area %g, not %g", sum, b.impulse);
    }
    std::printf("  within %.3f of the chart's readings\n", worst);
}

// The equal-area rule: far off the bow shock falls as Whitham's, F = sqrt(2 impulse / age), and the wave's length is twice
// sqrt(2 impulse age); near by the length is the craft's own, and the shock is weaker than the far field's rule would
// have it (Carlson: near-field effects make his prediction conservative).
void theEqualAreaRule() {
    const oc::BoomShape b = oc::shapeOf(18.4, 26, 0.81);
    const oc::Shocks far = oc::shocksOf(b, 1e7, 34.3), near = oc::shocksOf(b, 1e-6, 34.3);
    CHECK(std::fabs(far.bow / std::sqrt(2 * b.impulse / 1e7) - 1) < 1e-3, "far off %g, not %g", far.bow, std::sqrt(2 * b.impulse / 1e7));
    CHECK(std::fabs(far.length / (2 * std::sqrt(2 * b.impulse * 1e7)) - 1) < 1e-3, "far off %g m long", far.length);
    CHECK(std::fabs(near.length - 34.3) < 0.1, "at the craft %g m long", near.length);
    double was = 1e9, len = 0, worst = 0;
    for (double k = 0.1; k < 1e6; k *= 1.3) {
        const oc::Shocks s = oc::shocksOf(b, k, 34.3);
        // the rule itself: the shock stands where F is s.bow, and has cut off half its age times that squared of the F-function's area
        double lo = 1e-12, hi = b.y0, area = 0;
        for (int i = 0; i < 80; ++i) { const double y = 0.5 * (lo + hi); if (oc::fOf(b, y) > s.bow) lo = y; else hi = y; }
        for (int i = 0; i < 2000; ++i) { const double v = std::sqrt(lo) * (i + 0.5) / 2000; area += oc::fOf(b, v * v) * 2 * v * std::sqrt(lo) / 2000; }
        worst = std::fmax(worst, std::fabs(area / (0.5 * k * s.bow * s.bow) - 1));
        CHECK(s.bow < was && s.length >= len, "age %g: %g and %g m", k, s.bow, s.length);
        CHECK(s.bow <= std::sqrt(2 * b.impulse / k) * (1 + 1e-9), "age %g: stronger than the far field's rule", k);
        was = s.bow;
        len = s.length;
    }
    std::printf("  the areas balance within %.1e over seven decades of age\n", worst);
    CHECK(worst < 1e-5, "the areas are %g apart", worst);
}

// The far field's part of what hear() gives: Carlson's charts are of it.
struct Factors { double kp, kt, kd; };
Factors factors(double mach, double gamma, double theta, double hv, double* me = nullptr, double* he = nullptr, double* dx = nullptr, double* dy = nullptr) {
    const oc::Column c = oc::standardColumn(oc::WindState{}, 0, 0, 0);
    const oc::Air v = oc::atmosphere(hv), gr = oc::atmosphere(0);
    oc::Source s{};
    s.z = hv;
    s.vn = mach * v.sound * std::cos(gamma);
    s.vu = mach * v.sound * std::sin(gamma);
    oc::Path p;
    double sx, sy;
    if (!oc::pathDown(c, hv, 0, &p) || !oc::coneRay(c, s, theta, &sx, &sy)) return {0, 0, 0};
    const oc::Carried r = oc::carry(p, sx, sy);
    if (!r.through) return {0, 0, 0};
    const oc::Heard h = oc::hear(c, p, s, sx, sy, r);
    const double l = OC_BOOM_LENGTH_M, q = 0.7 * v.p * mach * mach;
    const oc::BoomShape b = oc::craftShape(mach, q, 0);
    const double KS = oc::shapeFactor(b, l), m2 = mach * mach - 1;
    const oc::Shocks k = oc::shocksOf(b, h.age, l);
    const double farP = h.dp * std::sqrt(2 * b.impulse / h.age) / k.bow, farT = h.dur * 2 * std::sqrt(2 * b.impulse * h.age) / k.length;
    const double eff = std::sqrt(r.x * r.x + std::pow(hv * std::cos(gamma) + r.y * std::sin(gamma), 2));   // his equation (5): the ray's way square to the flight
    const double sn = std::hypot(sx, sy) * v.sound * p.top.m, Me = 1 / sn;
    if (me) *me = Me;
    if (he) *he = eff;
    if (dx) *dx = r.y;
    if (dy) *dy = r.x;
    return {farP / (std::sqrt(v.p * gr.p) * std::pow(m2, 0.125) * std::pow(eff, -0.75) * std::pow(l, 0.75) * KS),
            farT / (3.42 / v.sound * mach / std::pow(m2, 0.375) * std::pow(eff, 0.25) * std::pow(l, 0.75) * KS), std::hypot(r.x, r.y) * std::sqrt(Me * Me - 1) / hv};
}

// TP-1122's atmospheric factors, which his program worked out for the 1962 standard atmosphere and these ray tubes work
// out afresh: the pressure's K_p and the duration's K_t against his figures 7(d) and 7(e), and the distance's K_d
// against 7(b), as read off the charts, at 10 to 40 km. No number of his is in the core's atmosphere; only the shape's.
void carlsonsCharts() {
    const double hv[4] = {10000, 20000, 30000, 40000}, me[5] = {1.2, 1.3, 1.5, 2, 30};
    const double kp[4][5] = {{1.10, 1.07, 1.055, 1.045, 1.035}, {1.385, 1.255, 1.195, 1.165, 1.14}, {1.50, 1.38, 1.31, 1.275, 1.24}, {1.56, 1.475, 1.42, 1.38, 1.35}};
    const double kt[4][3] = {{0.955, 0.89, 0.865}, {0.845, 0.81, 0.80}, {0.765, 0.76, 0.755}, {0.725, 0.72, 0.715}};   // Mach 1.2, 1.5 and very fast
    const double kd[5] = {1.23, 1.14, 1.10, 1.07, 1.04};   // at 20 km
    double worstP = 0, worstT = 0, worstD = 0;
    for (int i = 0; i < 4; ++i) {
        for (int j = 0; j < 5; ++j) {
            const Factors f = factors(me[j], 0, 0, hv[i]);
            const double off = std::fabs(f.kp / kp[i][j] - 1);
            worstP = std::fmax(worstP, off);
            CHECK(off < (me[j] < 1.25 ? 0.065 : 0.03), "K_p at %.0f km, Mach %.1f: %.3f, where the chart has %.3f", hv[i] / 1000, me[j], f.kp, kp[i][j]);
            const int t = j == 0 ? 0 : j == 2 ? 1 : j == 4 ? 2 : -1;
            if (t >= 0) {
                const double o = std::fabs(f.kt / kt[i][t] - 1);
                worstT = std::fmax(worstT, o);
                CHECK(o < 0.035, "K_t at %.0f km, Mach %.1f: %.3f, where the chart has %.3f", hv[i] / 1000, me[j], f.kt, kt[i][t]);
            }
            if (i == 1) {
                const double o = std::fabs(f.kd / kd[j] - 1);
                worstD = std::fmax(worstD, o);
                CHECK(o < 0.03, "K_d at 20 km, Mach %.1f: %.3f, where the chart has %.3f", me[j], f.kd, kd[j]);
            }
        }
    }
    std::printf("  K_p within %.1f %%, K_t within %.1f %%, K_d within %.1f %% of the charts, 10 to 40 km, Mach 1.2 up\n", 100 * worstP, 100 * worstT, 100 * worstD);
}

// TP-1122's three worked examples: his shapes through shapeOf, and his weights, lengths and places, against his answers:
// 74 Pa and 0.17 s under a reconnaissance aircraft, 36.1 Pa and 0.19 s 30 km to the side of a bomber, 184 Pa and 3.90 s
// from the Apollo launch vehicle, whose exhaust is the body. Twice: by his recipe, his factors for a level flight at the
// effective Mach number but worked out here; and straight through this core's ray tubes, which need no such notion. The
// two part by his presumption that a ray to the side, or off a climb, spreads as a level flight's of the same slope; and
// his bomber's ray grazes, its effective Mach number 1.182 where the cut-off is 1.153, and K_p there climbs like a wall.
void carlsonsSamples() {
    struct Sample { const char* what; double mach, gamma, theta, hv, hg, l, le, amax, ratio, ks, dp, dt; };
    const Sample S[] = {
        {"a reconnaissance aircraft", 1.99, 0, 0, 15240, 760, 32.7, 24, 15.0, 0.29, 0.087, 74, 0.17},
        {"a bomber, off its track", 2.0, 0, 52, 18600, 760, 30, 0, 0, 0, 0.088, 36.1, 0.19},
        {"the Apollo launch vehicle", 4.08, 31.6, 0, 36100, 0, 104.5, 160, 14700, 0.39, 0.68, 184, 3.90},
    };
    for (const Sample& s : S) {
        double ks = s.ks;
        if (s.le > 0) {
            ks = oc::shapeFactor(oc::shapeOf(s.amax, s.le, s.ratio), s.l);
            CHECK(std::fabs(ks / s.ks - 1) < 0.02, "%s: K_S %.4f, not %.3f", s.what, ks, s.ks);
        }
        double me, he, dx, dy;
        const Factors own = factors(s.mach, s.gamma * D2R, s.theta * D2R, s.hv, &me, &he, &dx, &dy);
        const Factors level = factors(me, 0, 0, s.hv), fast = factors(s.mach, 0, 0, s.hv);
        const oc::Air v = oc::atmosphere(s.hv), g = oc::atmosphere(s.hg);
        // his effective altitude counts from the ground's height; the tubes here go to sea level
        const double shrink = (s.hv - s.hg) / s.hv, h = he * shrink, m2 = s.mach * s.mach - 1;
        const double dp = 2 * std::sqrt(v.p * g.p) * std::pow(m2, 0.125) * std::pow(h, -0.75) * std::pow(s.l, 0.75) * ks;
        const double dt = 3.42 / v.sound * s.mach / std::pow(m2, 0.375) * std::pow(h, 0.25) * std::pow(s.l, 0.75) * ks;
        std::printf("  %s: %.1f Pa and %.3f s by his recipe, %.1f and %.3f straight through the tubes; TP-1122 has %.1f and %.2f (M_e %.3f, %.1f km along, %.1f to the side)\n", s.what,
                    level.kp * dp, fast.kt * dt, own.kp * dp, own.kt * dt, s.dp, s.dt, me, dx * shrink / 1000, std::fabs(dy) * shrink / 1000);
        CHECK(std::fabs(level.kp * dp / s.dp - 1) < 0.09 && std::fabs(fast.kt * dt / s.dt - 1) < 0.06, "by his recipe %.1f Pa, %.3f s", level.kp * dp, fast.kt * dt);
        CHECK(std::fabs(own.kp * dp / s.dp - 1) < 0.12 && std::fabs(own.kt * dt / s.dt - 1) < 0.06, "through the tubes %.1f Pa, %.3f s", own.kp * dp, own.kt * dt);
    }
}

// A craft that speeds up at A in still, uniform air brings its own shocks to a focus where t'' = 0: with M its Mach
// number, a beta^2 / R = A / (a M), at R = a^2 M beta^2 / A along the ray. Short of it the waves are N-waves; past it
// they have folded. Straight and steady there is none, and the spread is the plain distance.
void aFocusWhereTheoryPutsIt() {
    const double own[1] = {340};
    const oc::Column c = flat(evenAir, own, nullptr, 0);
    const double M = 1.3, A = 5, b2 = M * M - 1, R = 340.0 * 340 * M * b2 / A;
    double curve[3], focus[3];
    const double at[3] = {0.95, 1.0, 1.05};
    for (int i = 0; i < 3; ++i) {
        const double r = at[i] * R, z = r * std::sqrt(1 - 1 / (M * M));   // the ray straight down off the cone goes down at acos(1 / M)
        oc::Source s{};
        s.z = z;
        s.vn = 340 * M;
        s.an = A;
        oc::Path p;
        oc::pathDown(c, z, 0, &p);
        double sx, sy;
        CHECK(oc::coneRay(c, s, 0, &sx, &sy), "no ray");
        const oc::Carried k = oc::carry(p, sx, sy);
        const oc::Heard h = oc::hear(c, p, s, sx, sy, k);
        CHECK(std::fabs(h.spread / r - 1) < 1e-9, "spread as over %.1f m, not %.1f", h.spread, r);
        CHECK(std::fabs(h.close) < 1e-12, "on the cone the arrival goes by at %g", h.close);
        curve[i] = h.curve;
        focus[i] = h.focus;
        s.an = 0;
        const oc::Heard still = oc::hear(c, p, s, sx, sy, k);
        CHECK(std::fabs(still.curve * r / (340 * b2) - 1) < 1e-9 && std::fabs(still.focus - 1) < 1e-9, "steady: %g and a focus of %g", still.curve, still.focus);
    }
    std::printf("  speeding up at %.0f m/s2 at Mach %.1f: the focus %.2f km along the ray, t'' %.2e, %.2e, %.2e at 0.95, 1 and 1.05 of it; %.2f times there\n", A, M, R / 1000, curve[0], curve[1], curve[2], focus[1]);
    CHECK(curve[0] > 0 && curve[2] < 0 && std::fabs(curve[1]) < 1e-3 * curve[0], "t'' does not go through nought there");
    CHECK(focus[1] > 2 && focus[1] < 5, "%.2f times at the focus: flights have measured two to five", focus[1]);
}

// ---- what an ear hears --------------------------------------------------------------------------

// The ray equations themselves (Pierce, Acoustics, 1981, 8-1.10): dx/dt = a^2 p / O + w, dp/dt = -O / a grad a - grad (w . p), with
// O = 1 - w . p, integrated by Runge and Kutta in 25 ms steps round a round Earth, with nothing of boom_ray.cpp in it
// but the air's own table; and turned until it comes down on the ear. The time it takes, from x to e, both Earth-fixed.
struct Fine {
    oc::WindState wind;
    double lat, lon, t;
    void air(V3 x, double* a, V3* w) const {
        const double r = oc::norm(x), h = r - RE;
        const V3 up = x * (1 / r), e = oc::unit(oc::cross(V3{0, 0, 1}, up)), n = oc::cross(up, e);
        double we, wn;
        oc::windMean(wind, lat, lon, h, t, &we, &wn);
        *a = std::sqrt(1.4 * 287.05287 * oc::atmosphere(h).temp);
        *w = e * we + n * wn;
    }
    void rate(V3 x, V3 p, V3* dx, V3* dp) const {
        double a;
        V3 w;
        air(x, &a, &w);
        const double O = 1 - oc::dot(w, p), d = 0.5;
        *dx = p * (a * a / O) + w;
        double g[3];
        for (int i = 0; i < 3; ++i) {
            V3 lo = x, hi = x;
            (i == 0 ? lo.x : i == 1 ? lo.y : lo.z) -= d;
            (i == 0 ? hi.x : i == 1 ? hi.y : hi.z) += d;
            double al, ah;
            V3 wl, wh;
            air(lo, &al, &wl);
            air(hi, &ah, &wh);
            g[i] = -(O / a) * (ah - al) / (2 * d) - (oc::dot(wh, p) - oc::dot(wl, p)) / (2 * d);
        }
        *dp = {g[0], g[1], g[2]};
    }
    // from x along n until it is as high as rEar: where, and when
    bool shoot(V3 x, V3 n, double rEar, V3* at, double* took) const {
        double a, T = 0;
        V3 w;
        air(x, &a, &w);
        V3 p = n * (1 / (a + oc::dot(n, w)));
        const double dt = 0.025;
        for (int i = 0; i < 40000; ++i) {
            V3 k1, k2, k3, k4, q1, q2, q3, q4;
            rate(x, p, &k1, &q1);
            rate(x + k1 * (dt / 2), p + q1 * (dt / 2), &k2, &q2);
            rate(x + k2 * (dt / 2), p + q2 * (dt / 2), &k3, &q3);
            rate(x + k3 * dt, p + q3 * dt, &k4, &q4);
            const V3 y = x + (k1 + k2 * 2 + k3 * 2 + k4) * (dt / 6);
            const double r0 = oc::norm(x), r1 = oc::norm(y);
            if (r1 <= rEar) {
                const double f = (r0 - rEar) / (r0 - r1);
                *at = x + (y - x) * f;
                *took = T + f * dt;
                return true;
            }
            p = p + (q1 + q2 * 2 + q3 * 2 + q4) * (dt / 6);
            x = y;
            T += dt;
        }
        return false;
    }
    double time(V3 x, V3 e) const {
        V3 n = oc::unit(e - x);
        const double rEar = oc::norm(e);
        double took = 0;
        for (int i = 0; i < 12; ++i) {
            V3 at;
            if (!shoot(x, n, rEar, &at, &took)) return -1;
            const V3 miss = e - at;
            if (oc::norm(miss) < 0.02) return took;
            // turn it: how the place moves for a little turn each way
            const V3 s1 = oc::unit(oc::cross(n, oc::unit(x))), s2 = oc::cross(s1, n);
            const double d = 1e-4;
            V3 a1, a2;
            double z;
            if (!shoot(x, oc::unit(n + s1 * d), rEar, &a1, &z) || !shoot(x, oc::unit(n + s2 * d), rEar, &a2, &z)) return -1;
            const V3 g1 = (a1 - at) * (1 / d), g2 = (a2 - at) * (1 / d);
            const double A = oc::dot(g1, g1), B = oc::dot(g1, g2), C = oc::dot(g2, g2), D = A * C - B * B;
            const double r1 = oc::dot(g1, miss), r2 = oc::dot(g2, miss);
            n = oc::unit(n + s1 * ((C * r1 - B * r2) / D) + s2 * ((A * r2 - B * r1) / D));
        }
        return took;
    }
};

// A craft past Mach 1 at 9 km, climbing a little and speeding up, through a windy day, and a listener 26 km ahead and 6 to
// the side: the boom queued for them left the craft, and comes, when the fine integration says the earliest sound does.
void earsAgainstAFineIntegration() {
    for (int day = 0; day < 2; ++day) {
        oc_reset(LAT, LON, HDG);
        if (day) oc_wind(3, 2.0);
        const double a = oc::atmosphere(9000).sound, v0 = 1.35 * a;
        const Kin start{33.0 * D2R, -97.5 * D2R, 9000, 0.8 * v0, 0.6 * v0, 12};
        // the ear: 26 km ahead of the start along the track, 6 km to its right
        const double eE = 0.8 * 26000 + 0.6 * 6000, eN = 0.6 * 26000 - 0.8 * 6000;
        const double lat = start.lat + eN / RE, lon = start.lon + eE / (RE * std::cos(start.lat + 0.5 * eN / RE));
        oc_boom_ear(1, lat / D2R, lon / D2R, 1.7);
        std::vector<Kin> path;
        Kin k = start;
        for (int i = 0; i <= 3000; ++i) {
            put(k, i);
            see();
            path.push_back(k);
            k.ve += 0.8 * 3 * OC_DT;   // 3 m/s2
            k.vn += 0.6 * 3 * OC_DT;
            k = on(k, OC_DT);
        }
        const oc::BoomEar& e = oc::g.boom.ear[1];
        const oc::BoomArrival& w = e.heard ? e.last : e.next[0];
        CHECK(e.heard + e.waiting == 1 && w.kind == OC_BOOM_KIND_N, "%d heard, %d waiting, of kind %d", e.heard, e.waiting, w.kind);
        if (e.heard + e.waiting != 1) continue;
        // the earliest arrival, over the moments it might have left at, by the fine rays; its hour from a parabola through the least three
        const V3 to = upAt(lat, lon) * (RE + 1.7);
        double least = 1e9, left = 0;
        std::vector<double> ts, as;
        for (int i = (int)(w.left / OC_DT) - 40; i <= (int)(w.left / OC_DT) + 40; i += 20) {
            const Kin& q = path[(size_t)i];
            Fine f{oc::g.wind, q.lat, q.lon, i * OC_DT};
            const double T = f.time(upAt(q.lat, q.lon) * (RE + q.h), to);
            CHECK(T > 0, "the fine ray missed");
            ts.push_back(i * OC_DT);
            as.push_back(i * OC_DT + T);
        }
        for (size_t j = 1; j + 1 < ts.size(); ++j) {
            const double y0 = as[j - 1], y1 = as[j], y2 = as[j + 1], d = (y0 - y2) / (2 * (y0 - 2 * y1 + y2));
            if (y1 <= y0 && y1 <= y2) { least = y1 - 0.25 * (y0 - y2) * d; left = ts[j] + d * (ts[1] - ts[0]); }
        }
        const double sound = w.t + w.lead;
        std::printf("  %s: %.1f Pa, %.3f s long, left at %.2f s, its sound at %.4f s, the bow shock %.3f s before; the fine integration: %.2f and %.4f\n", day ? "through the wind" : "still air", w.dp, w.dur,
                    w.left, sound, w.lead, left, least);
        CHECK(std::fabs(sound - least) < 0.002, "%.4f s apart", sound - least);
        CHECK(std::fabs(w.left - left) < 0.03, "left %.3f s apart", w.left - left);
        CHECK(w.lead > 0 && w.lead < 0.5 * w.dur, "the bow shock leads by %g s", w.lead);
    }
}

// Low and fast over a listener: silence until the cone comes over them. At Mach 1.3, 300 m up, in air as good as uniform,
// that is h beta / (M a) after the craft was overhead, and it comes from ahead: from where the craft was. The two shocks
// are the craft's length apart and a little more. How hard, is what Whitham's cylinder gives at that distance, twice.
void aLowPass() {
    oc_reset(LAT, LON, HDG);
    const double h = 300, a = oc::atmosphere(h).sound, M = 1.3, beta = std::sqrt(M * M - 1), v = M * a;
    const double lat = 33.0 * D2R, lon = -97.0 * D2R;
    oc_boom_ear(1, lat / D2R, lon / D2R, 0);
    oc_boom_ear(2, lat / D2R, lon / D2R, 11);
    const double t0 = 20;   // overhead, flying north
    double silent = 0, overhead = 0, first = 0;
    for (int i = 0; i < 1500; ++i) {
        const double t = i * OC_DT;
        put({lat + v * (t - t0) / (RE + h), lon, h, 0, v, 0}, i);
        see();
        oc::writeOut();
        if (t <= t0 && t > t0 - OC_DT) overhead = ear(1, OC_BOOM_EAR_HEARD);
        if (ear(1, OC_BOOM_EAR_HEARD) == 0) silent = t; else if (first == 0) first = t;
    }
    double near4[4];
    oc_boom_near(h, near4);
    const double want = t0 + h * beta / (M * a), dp = ear(1, OC_BOOM_EAR_LAST_DP), dur = ear(1, OC_BOOM_EAR_LAST_DUR), lead = oc::g.boom.ear[1].last.lead;
    std::printf("  overhead at %.0f s, heard at %.3f s: %.0f Pa and %.3f s from bow to tail, from bearing %.0f, %.0f degrees up; the cone alone: %.3f s\n", t0, ear(1, OC_BOOM_EAR_LAST_T), dp, dur,
                ear(1, OC_BOOM_EAR_LAST_AZ_DEG), ear(1, OC_BOOM_EAR_LAST_EL_DEG), want);
    CHECK(overhead == 0, "heard before the craft was overhead");
    CHECK(std::fabs(ear(1, OC_BOOM_EAR_LAST_T) + lead - want) < 0.004, "at %.4f s, its sound at %.4f", ear(1, OC_BOOM_EAR_LAST_T), ear(1, OC_BOOM_EAR_LAST_T) + lead);
    CHECK(silent < ear(1, OC_BOOM_EAR_LAST_T) && first < ear(1, OC_BOOM_EAR_LAST_T) + 2 * OC_DT, "silent until %.2f, heard from %.2f", silent, first);
    const double thicker = std::sqrt(oc::atmosphere(0).p / oc::atmosphere(h).p);   // the ground's air: Carlson's sqrt(p_v p_g) over p_v
    CHECK(std::fabs(dp / (2 * near4[0] * thicker) - 1) < 0.02, "%.0f Pa, where the uniform air's cylinder has %.0f", dp, 2 * near4[0] * thicker);
    CHECK(dur > OC_BOOM_LENGTH_M / v && dur < 2.5 * OC_BOOM_LENGTH_M / v, "%.3f s", dur);
    // on the ground the wave and its reflection are one; 11 m over it they are apart, and each is half
    CHECK(ear(2, OC_BOOM_EAR_HEARD) == 1 && std::fabs(ear(2, OC_BOOM_EAR_LAST_DP) / dp - 0.5) < 0.02, "%.0f Pa 11 m up", ear(2, OC_BOOM_EAR_LAST_DP));
    CHECK(std::fabs(ear(1, OC_BOOM_EAR_LAST_AZ_DEG) - 180) < 0.1, "from bearing %.1f: it came from the south", ear(1, OC_BOOM_EAR_LAST_AZ_DEG));
    CHECK(std::fabs(ear(1, OC_BOOM_EAR_LAST_EL_DEG) - std::acos(1 / M) / D2R) < 0.5, "%.2f degrees up, where the cone's normal is %.2f", ear(1, OC_BOOM_EAR_LAST_EL_DEG), std::acos(1 / M) / D2R);
}

// Someone far ahead of a craft speeding up through Mach 1 hears it twice: the cone's own boom, and then the wave that left
// earlier, folded at its focus on the way (an N-wave, then a U-wave). A craft slower than its own sound all the way is
// never heard so.
void speedingUpIsHeardTwice() {
    for (int fast = 0; fast < 2; ++fast) {
        oc_reset(LAT, LON, HDG);
        const double lat = 33.0 * D2R, lon = -97.0 * D2R, h = 4000, a = oc::atmosphere(h).sound;
        oc_boom_ear(1, lat / D2R, lon / D2R, 1.7);
        Kin k{lat - 22000 / RE, lon, h, 0, (fast ? 0.95 : 0.80) * a, 0};
        double times[2] = {0, 0};
        int kinds[2] = {0, 0}, n = 0;
        for (int i = 0; i < 9000 && k.lat < lat + 60000 / RE; ++i) {
            put(k, i);
            see();
            const oc::BoomEar& e = oc::g.boom.ear[1];
            if (e.heard > n && n < 2) { times[n] = e.last.t; kinds[n] = e.last.kind; ++n; }
            k.vn = std::fmin(k.vn + (fast ? 4 : 1) * OC_DT, (fast ? 1.6 : 0.98) * a);
            k = on(k, OC_DT);
        }
        for (int i = 0; i < 6000; ++i) { oc::g.n = 9000 + i; see(); const oc::BoomEar& e = oc::g.boom.ear[1]; if (e.heard > n && n < 2) { times[n] = e.last.t; kinds[n] = e.last.kind; ++n; } }
        std::printf("  %s: %d heard%s", fast ? "from Mach 0.95 to 1.6" : "never past Mach 0.98", n, n ? "" : "\n");
        if (n == 2) std::printf(", an N-wave at %.1f s and a U-wave at %.1f\n", times[0], times[1]);
        if (fast) CHECK(n == 2 && kinds[0] == OC_BOOM_KIND_N && kinds[1] == OC_BOOM_KIND_U && times[1] > times[0], "%d heard, kinds %d and %d", n, kinds[0], kinds[1]);
        else CHECK(n == 0, "%d heard", n);
    }
}

// Near the craft: nothing below Mach 1; past it the bow shock's jump falls with the distance, faster than the far field's
// three quarters' power never, and is a few hundred to a few thousand pascals at the chase camera's 70 m, not a blast.
void nearTheCraft() {
    oc_reset(LAT, LON, HDG);
    double o[4];
    put({LAT * D2R, LON * D2R, 7455, 0, 0.99 * oc::atmosphere(7455).sound, 0}, 1);
    oc_boom_near(70, o);
    CHECK(o[0] == 0 && o[1] == 0, "a shock below Mach 1");
    put({LAT * D2R, LON * D2R, 7455, 0, 1.05 * oc::atmosphere(7455).sound, 0}, 1);
    double was = 1e9, last = 0;
    for (double r : {10.0, 20.0, 70.0, 300.0, 3000.0, 30000.0}) {
        oc_boom_near(r, o);
        CHECK(o[0] > 0 && o[0] < was && o[1] >= OC_BOOM_LENGTH_M - 1e-9, "%g Pa and %g m at %g", o[0], o[1], r);
        if (last > 0) { const double power = -std::log(o[0] / was) / std::log(r / last); CHECK(power > 0.5 && power < 0.7501, "it falls as the %.3f power from %g to %g m", power, last, r); }
        was = o[0];
        last = r;
        if (r == 70) { std::printf("  Mach 1.05 at 7,455 m, 70 m off: %.0f Pa, the shocks %.1f m apart, the bow's %.1f m ahead of the nose's Mach line\n", o[0], o[1], o[2]); CHECK(o[0] > 300 && o[0] < 5000, "%g Pa", o[0]); }
    }
    // with the drive full, high up, where the exhaust begins to count: still a wave as long as the craft, and no weaker for it
    for (double h : {11000.0, 16000.0, 30000.0}) for (double r : {10.0, 70.0, 1000.0}) {
        put({LAT * D2R, LON * D2R, h, 0, 1.05 * oc::atmosphere(h).sound, 0, 0}, 1);
        oc::g.thr = 0;
        oc_boom_near(r, o);
        const double off = o[0];
        oc::g.thr = 1;
        oc_boom_near(r, o);
        CHECK(o[1] >= OC_BOOM_LENGTH_M - 1e-9 && o[0] >= off, "%.1f m long and %g Pa at %g m, %g up; %g with the drive off", o[1], o[0], r, h, off);
    }
    for (double bad : {0.5, -1.0, std::numeric_limits<double>::quiet_NaN(), std::numeric_limits<double>::infinity()}) { oc_boom_near(bad, o); CHECK(o[0] == 0, "%g m taken", bad); }
}

// The carpet: in still air as wide to the left as to the right, its edge where TP-1122 puts it for level flight; the ray
// straight down lands ahead of the craft by his K_d h / sqrt(M^2 - 1); and a wind across the track moves it.
void carpet() {
    oc_reset(LAT, LON, HDG);
    const double h = 15240, a = oc::atmosphere(h).sound, M = 2, mc = 340.294 / a;
    put({33 * D2R, -97 * D2R, h, 0, M * a, 0}, 1);
    see();
    oc::writeOut();
    const double l = boom(OC_BOOM_CARPET_LEFT), r = boom(OC_BOOM_CARPET_RIGHT);
    const double edge = 1.83 * h / M * std::sqrt((M * M - mc * mc) / (mc * mc - 1));   // his lateral cut-off, K_d,c 1.83 at 15.24 km (figure 7(c))
    const double ahead = (boom(OC_BOOM_GROUND_LAT_DEG) - 33) * D2R * RE;
    std::printf("  Mach 2 at 15.24 km: %.1f km to each side (TP-1122: %.1f), the middle %.1f km ahead, %.0f Pa, %.0f s later\n", l / 1000, edge / 1000, ahead / 1000, boom(OC_BOOM_GROUND_DP), boom(OC_BOOM_GROUND_T));
    CHECK(std::fabs(l - r) < 0.001 * l, "%.0f m left, %.0f right", l, r);
    CHECK(std::fabs(l / edge - 1) < 0.04, "%.1f km, where TP-1122 has %.1f", l / 1000, edge / 1000);
    CHECK(std::fabs(ahead / (1.085 * h / std::sqrt(M * M - 1)) - 1) < 0.02, "%.2f km ahead", ahead / 1000);
    CHECK(std::fabs(boom(OC_BOOM_EFFECTIVE) - 2) < 1e-6, "level, its effective Mach number is its own, not %.3f", boom(OC_BOOM_EFFECTIVE));
    oc_wind(3, 3.0);
    see();
    oc::writeOut();
    std::printf("  through a severe day's wind: %.1f km left, %.1f right\n", boom(OC_BOOM_CARPET_LEFT) / 1000, boom(OC_BOOM_CARPET_RIGHT) / 1000);
    // which side is which: of two listeners as far out, left and right, between the two edges, only the wide side's hears
    const double wl = boom(OC_BOOM_CARPET_LEFT), wr = boom(OC_BOOM_CARPET_RIGHT), mid = 0.5 * (wl + wr), v = M * a;
    CHECK(std::fabs(wl - wr) > 5000, "the wind moved it from %.1f to %.1f km", wl / 1000, wr / 1000);
    oc_reset(LAT, LON, HDG);
    oc_wind(3, 3.0);
    const double lat = 33.4 * D2R, lon = -97 * D2R, off = mid / (RE * std::cos(lat));
    oc_boom_ear(1, lat / D2R, (lon - off) / D2R, 0);
    oc_boom_ear(2, lat / D2R, (lon + off) / D2R, 0);
    Kin k{33 * D2R - 60000 / RE, lon, h, 0, v, 0, 0};
    for (int i = 0; i < 20000; ++i) { put(k, i); see(); k = on(k, OC_DT); }
    const oc::BoomEar *left = &oc::g.boom.ear[1], *right = &oc::g.boom.ear[2];
    std::printf("  of two %.0f km out to either side the left heard %d and the right %d\n", mid / 1000, left->heard, right->heard);
    CHECK((left->heard > 0) == (wl > wr) && (right->heard > 0) == (wr > wl), "%d left, %d right", left->heard, right->heard);
    // on no windy day does an edge run away: a ray that hovers where the wind and the sound's speed together are greatest
    // is nobody's boom
    double most = 0;
    int none = 0;
    for (int d = 0; d < 300; ++d) {
        oc_wind((unsigned)(1 + d), 0.5 + 2.5 * ((d * 37) % 100) / 100.0);
        const double z = 8000 + 17000.0 * ((d * 61) % 100) / 100, mach = 1.25 + 1.1 * ((d * 17) % 100) / 100, hd = 2 * PI * ((d * 29) % 100) / 100, vg = mach * oc::atmosphere(z).sound;
        put({33 * D2R, -97 * D2R, z, vg * std::sin(hd), vg * std::cos(hd), 0, 0}, 1);
        oc::writeOut();
        if (boom(OC_BOOM_REACHES) == 0) { ++none; continue; }
        most = std::fmax(most, std::fmax(boom(OC_BOOM_CARPET_LEFT), boom(OC_BOOM_CARPET_RIGHT)));
    }
    std::printf("  over 300 windy days no edge is farther than %.0f km (%d without a boom on the ground)\n", most / 1000, none);
    CHECK(most < 250000 && none < 100, "%.0f km, %d without", most / 1000, none);
    // and in a steep dive, where the last ray round the cone comes down near under it, the widest is an earlier one
    oc_reset(LAT, LON, HDG);
    for (double steep : {70.0, 80.0}) {
        const double vd = 1.5 * oc::atmosphere(15000).sound;
        put({33 * D2R, -97 * D2R, 15000, 0, vd * std::cos(steep * D2R), -vd * std::sin(steep * D2R), 0}, 1);
        oc::writeOut();
        std::printf("  diving at %.0f degrees from 15 km: %.1f km to each side\n", steep, boom(OC_BOOM_CARPET_RIGHT) / 1000);
        CHECK(boom(OC_BOOM_CARPET_RIGHT) > 15000 && std::fabs(boom(OC_BOOM_CARPET_RIGHT) - boom(OC_BOOM_CARPET_LEFT)) < 200, "%.1f and %.1f km", boom(OC_BOOM_CARPET_LEFT) / 1000, boom(OC_BOOM_CARPET_RIGHT) / 1000);
    }
}

// ---- how hard ----------------------------------------------------------------------------------

// The same wave by hear(), with nothing in the way of its focus's hold: an air, a flight, and the ray at an angle round the cone.
oc::Heard heardFrom(const oc::Column& c, const oc::Source& s, double around, double* sx, double* sy, oc::Carried* k) {
    oc::Path p;
    oc::Heard h{};
    if (!oc::pathDown(c, s.z, 0, &p) || !oc::coneRay(c, s, around, sx, sy)) return h;
    *k = oc::carry(p, *sx, *sy);
    return k->through ? oc::hear(c, p, s, *sx, *sy, *k) : h;
}

// Still, uniform air has the whole of it in closed form (Whitham): an age of (gamma + 1) / sqrt(2) M^4 beta^(-3/2) sqrt(r), and
// p_a gamma M^2 F / sqrt(2 beta r) for the pressure. However near or far, whatever the Mach number.
void whithamInUniformAir() {
    const double own[1] = {340}, kinks[3] = {100, 1000, 2900};
    double age = 0, dp = 0, dur = 0;
    for (int n = 0; n <= 3; n += 3) for (double M : {1.02, 1.1, 1.3, 2.0, 4.0}) for (double z : {300.0, 3000.0, 15000.0}) {
        oc::Column c = flat(evenAir, own, kinks, n);
        c.gas = gas340;
        oc::Source s{};
        s.z = z;
        s.vn = 340 * M;
        double sx, sy;
        oc::Carried k;
        const oc::Heard h = heardFrom(c, s, 0, &sx, &sy, &k);
        const double beta = std::sqrt(M * M - 1), r = z * M / beta;   // the ray's own length down, and across the way z
        const double A = 2.4 / std::sqrt(2.0) * M * M * M * M / std::pow(beta, 1.5) * std::sqrt(z), P = 101325 * 1.4 * M * M;
        const oc::Shocks w = oc::shocksOf(oc::craftShape(M, 0.7 * 101325 * M * M, 0), A, OC_BOOM_LENGTH_M);
        CHECK(std::fabs(h.spread / r - 1) < 1e-9, "it spreads as over %.1f m, not %.1f", h.spread, r);
        age = std::fmax(age, std::fabs(h.age / A - 1));
        dp = std::fmax(dp, std::fabs(h.dp / (P * w.bow / std::sqrt(2 * beta * z)) - 1));
        dur = std::fmax(dur, std::fabs(h.dur / (w.length / (340 * M)) - 1));
    }
    std::printf("  the age, the pressure and the length within %.1e, %.1e and %.1e\n", age, dp, dur);
    CHECK(age < 1e-9 && dp < 1e-9 && dur < 1e-9, "%g, %g, %g", age, dp, dur);
}

// Air that moves as a whole carries the craft, the shocks and whoever drifts with it: the wave is as strong as in still air, to
// the last figure that can be asked for, however hard the wind and from wherever; only to someone standing on the ground it goes
// by faster or slower. Speeding up, turning and lifting, on any side.
void movingAir(const oc::Column& c, double, double* a, double* we, double* wn) { *a = c.own[0]; *we = c.own[1]; *wn = c.own[2]; }
void airThatMovesAsAWhole() {
    double worst = 0, length = 0;
    int n = 0;
    for (double w : {15.0, 60.0, 110.0}) for (double from : {0.3, 1.9, 4.4}) for (double M : {1.15, 1.6, 3.0}) for (double around : {-0.9, 0.0, 0.6}) {
        const double still[3] = {320, 0, 0}, blown[3] = {320, w * std::cos(from), w * std::sin(from)};
        oc::Source s{};
        s.z = 9000;
        s.vn = 320 * M * std::cos(0.1);
        s.vu = -320 * M * std::sin(0.1);
        s.ae = 1.5; s.an = -2; s.au = 1;
        s.lift[0] = 60000; s.lift[2] = 420000;
        oc::Source b = s;
        b.ve += blown[1];
        b.vn += blown[2];
        double ax, ay, bx, by;
        oc::Carried ka, kb;
        const oc::Heard p = heardFrom(flat(movingAir, still, nullptr, 0), s, around, &ax, &ay, &ka), q = heardFrom(flat(movingAir, blown, nullptr, 0), b, around, &bx, &by, &kb);
        CHECK(p.dp > 0 && q.dp > 0, "no wave at Mach %.2f, %.1f round", M, around);
        const double u = 1 - bx * blown[1] - by * blown[2];
        CHECK(std::fabs(kb.x - ka.x - blown[1] * ka.t) < 1e-6 && std::fabs(kb.y - ka.y - blown[2] * ka.t) < 1e-6, "it is not carried by the wind");
        worst = std::fmax(worst, std::fmax(std::fabs(q.dp / p.dp - 1), std::fabs(q.spread / p.spread - 1)));
        length = std::fmax(length, std::fabs(q.dur / (p.dur * u) - 1));
        ++n;
    }
    std::printf("  %d waves: as strong within %.1e, and going by as much faster as the wind has it within %.1e\n", n, worst, length);
    CHECK(worst < 1e-6 && length < 1e-6, "%g and %g", worst, length);
}

// How the hour a sound arrives changes as the craft flies on, and how that changes, are worked out from one ray; here they are
// held to differences of the hours of the rays themselves, to one place, a little before and after: in the standard air and a
// day's wind, climbing, diving, turning and speeding up.
void theRatesAgainstDifferences() {
    oc::WindState day{};
    day.seed = 11;
    day.strength = 2;
    double first = 0, second = 0;
    int n = 0;
    for (int blows = 0; blows < 2; ++blows) for (double z : {6200.0, 14000.0, 27000.0, 41000.0}) for (int f = 0; f < 6; ++f) {
        const oc::Column c = oc::standardColumn(blows ? day : oc::WindState{}, LAT * D2R, LON * D2R, 0);
        const double a = oc::atmosphere(z).sound, M = 1.5 + 0.35 * f, climb = (f - 2.5) * 0.10, hd = 1.1 * f;
        oc::Source s{};
        s.z = z;
        s.ve = M * a * std::cos(climb) * std::sin(hd);
        s.vn = M * a * std::cos(climb) * std::cos(hd);
        s.vu = M * a * std::sin(climb);
        s.ae = 3 - f; s.an = 2 * std::cos(2.0 * f); s.au = 4 * std::sin(1.3 * f + 0.5);
        oc::Path p;
        double sx, sy;
        if (!oc::pathDown(c, z, 0, &p) || !oc::coneRay(c, s, 0.4 * std::sin(1.7 * f), &sx, &sy)) continue;
        const oc::Carried k = oc::carry(p, sx, sy);
        if (!k.through) continue;
        const oc::Heard h = oc::hear(c, p, s, sx, sy, k);
        const double dt = 0.1, m = RE / (RE + z);
        double at[2];
        bool lit = true;
        for (int i = 0; i < 2; ++i) {   // the craft dt before and after, the place kept
            const double d = i ? dt : -dt, zz = z + s.vu * d + 0.5 * s.au * d * d, mm = 0.5 * (m + RE / (RE + zz));
            oc::Path q;
            oc::Carried to;
            double ax = sx, ay = sy;
            lit = lit && oc::pathDown(c, zz, 0, &q) && oc::aimAt(q, k.x - mm * (s.ve * d + 0.5 * s.ae * d * d), k.y - mm * (s.vn * d + 0.5 * s.an * d * d), &ax, &ay, &to);
            at[i] = d + to.t;
        }
        if (!lit) continue;
        const double rate = (at[1] - at[0]) / (2 * dt), bend = (at[1] - 2 * k.t + at[0]) / (dt * dt), size = std::fabs(bend) + 2e-4;
        first = std::fmax(first, std::fabs(rate - h.close));
        second = std::fmax(second, std::fabs(bend - h.curve) / size);
        ++n;
    }
    std::printf("  %d rays: d(arriving)/d(leaving) within %.1e, and how it changes within %.3f %%\n", n, first, 100 * second);
    CHECK(n >= 24 && first < 2e-4 && second < 0.001, "%d rays, %g, %g", n, first, second);
}

// Where t'' goes to nought the pressure is held, by the third derivative that is left: the caustic's cube-root law, 1.285
// spike^(-1/6) t3^(-1/3) for 1 / sqrt(t''), the spike being 10 ms. Whatever made the fold: flying level a hair over the cut-off, or
// climbing just so steeply, or speeding up; in the standard air. The third derivative here is by third differences of the hours.
void aFoldIsHeld() {
    const oc::Column c = oc::standardColumn(oc::WindState{}, 0, 0, 0);
    oc::Path ten;
    oc::pathDown(c, 10000, 0, &ten);
    const double mc = 1 / (oc::slownessLimit(ten, 0, 1) * ten.top.m) / oc::atmosphere(10000).sound;
    struct Way { const char* what; double z, M, climb, push; };
    double level[3] = {0, 0, 0};
    int i = 0;
    for (const Way& w : {Way{"level at 10 km, 1e-5 of Mach over the cut-off", 10000, mc + 1e-5, 0, 0}, Way{"1e-6 over it", 10000, mc + 1e-6, 0, 0}, Way{"1e-7 over it", 10000, mc + 1e-7, 0, 0}, Way{"climbing at 37.14 degrees, 40 km, Mach 2", 40000, 2, 37.1404, 0}}) {
        const double a = oc::atmosphere(w.z).sound, V = w.M * a;
        oc::Source s{};
        s.z = w.z;
        s.vn = V * std::cos(w.climb * D2R);
        s.vu = V * std::sin(w.climb * D2R);
        s.an = w.push;
        s.lift[2] = 400000;
        double sx, sy;
        oc::Carried k;
        const oc::Heard h = heardFrom(c, s, 0, &sx, &sy, &k);
        CHECK(h.dp > 0, "%s: nothing comes down", w.what);
        // the hour of the sound that leaves t later, to the same place
        auto hour = [&](double t, bool* lit) {
            const double z = w.z + s.vu * t, m = 0.5 * (RE / (RE + w.z) + RE / (RE + z));
            oc::Path q;
            oc::Carried to;
            double ax = sx, ay = sy;
            *lit = oc::pathDown(c, z, 0, &q) && oc::aimAt(q, 0, k.y - s.vn * t * m, &ax, &ay, &to);
            return t + to.t;
        };
        const double d = 0.3;
        bool on[4], back[4];
        double f[4], b[4];
        for (int j = 0; j < 4; ++j) { f[j] = hour(d * j, &on[j]); b[j] = hour(-d * j, &back[j]); }
        const bool ahead = on[1] && on[2] && on[3], behind = back[1] && back[2] && back[3];
        const double third = ahead && behind ? (f[2] - 2 * f[1] + 2 * b[1] - b[2]) / (2 * d * d * d) : ahead ? (f[3] - 3 * f[2] + 3 * f[1] - f[0]) / (d * d * d) : (b[0] - 3 * b[1] + 3 * b[2] - b[3]) / (d * d * d);
        const double most = 1.28493 * std::pow(0.01, -1 / 6.0) * std::pow(std::fabs(third), -1 / 3.0), free = 1 / std::sqrt(std::fabs(h.curve));
        const double held = std::fmin(most, free);
        const oc::Air v = oc::atmosphere(w.z);
        const oc::Shocks k1 = oc::shocksOf(oc::craftShape(w.M, 0.7 * v.p * w.M * w.M, 400000 * std::cos(w.climb * D2R)), h.age, OC_BOOM_LENGTH_M);
        const double want = v.p * 1.4 * w.M * w.M * std::sqrt(V / 2) * k1.bow * held / h.spread;
        std::printf("  %s: %.0f Pa on the ground; the law has %.0f, and with nothing to hold it it would be %.0f\n", w.what, 2 * h.dp, 2 * want, 2 * want * free / held);
        CHECK(ahead || behind, "%s: no differences", w.what);
        CHECK(free > 1.5 * most, "%s: there is no fold there to hold: %.3g, held at %.3g", w.what, free, most);
        CHECK(std::fabs(h.dp / want - 1) < 0.02, "%s: %.1f Pa, where the cube-root law has %.1f", w.what, h.dp, want);
        CHECK(h.focus > 0.5 && h.focus < 1.5, "%s: %.3g times a steady craft's, and it is one", w.what, h.focus);
        if (i < 3) level[i++] = h.dp;
    }
    CHECK(std::fabs(level[1] / level[0] - 1) < 0.01 && std::fabs(level[2] / level[0] - 1) < 0.01, "nearer the cut-off it is another: %.1f, %.1f, %.1f Pa", level[0], level[1], level[2]);
}

// The lift is part of the shape: a craft held up by the air pushes it down, and is heard harder below for it, by what
// Carlson's area for the lift makes of the shape factor. And high up its exhaust is: never low down, where it is less than
// the craft; taking over without a step; and at 36 km and Mach 4 for most of it, as Apollo's was.
void liftAndExhaust() {
    oc_reset(LAT, LON, HDG);
    double got[3];
    for (int i = 0; i < 3; ++i) {   // the state's own lift, by its angle to the air: pushed down, not at all, held up
        const double a = oc::atmosphere(12000).sound;
        put({33 * D2R, -97 * D2R, 12000, 0, 1.8 * a, 0, (i - 1) * 5 * D2R}, 1);
        oc::g.thr = 0;
        oc::writeOut();
        got[i] = boom(OC_BOOM_GROUND_DP);
    }
    std::printf("  at 12 km, Mach 1.8, the nose 5 degrees under its way, on it, and over it: %.1f, %.1f and %.1f Pa on the ground\n", got[0], got[1], got[2]);
    CHECK(got[2] > 1.08 * got[1] && got[0] < 0.95 * got[1], "%.1f, %.1f, %.1f Pa", got[0], got[1], got[2]);
    const oc::Column c = oc::standardColumn(oc::WindState{}, 0, 0, 0);
    double was[2] = {0, 0}, step = 0, less = 1e9, first = 0, low = 1e9, high = 0;
    for (double z = 3000; z < 60000; z += 20) {
        const double a = oc::atmosphere(z).sound;
        oc::Source s{};
        s.z = z;
        s.vn = 2.2 * a;
        double sx, sy;
        oc::Carried k;
        const oc::Heard off = heardFrom(c, s, 0, &sx, &sy, &k);
        s.thrust = 706e3;
        const oc::Heard on = heardFrom(c, s, 0, &sx, &sy, &k);
        if (was[0] > 0) step = std::fmax(step, std::fabs(on.dp / was[0] - 1));
        was[0] = on.dp;
        less = std::fmin(less, on.dp / off.dp);
        low = std::fmin(low, on.dur * 2.2 * a);
        if (first == 0 && on.dp > 1.0001 * off.dp) first = z;
        if (z > 47000) high = std::fmax(high, on.dp / off.dp);
    }
    std::printf("  the drive full: its exhaust is the stronger from %.1f km up, the pressure goes over in steps of %.2f %% at most in 20 m, and is %.1f times the craft's alone by 50 km\n", first / 1000, 100 * step, high);
    CHECK(less > 0.9999 && first > 9000 && first < 25000 && step < 0.01 && high > 2, "%.4f of it at least, from %.0f m, %.3g a step, %.2f times", less, first, step, high);
    CHECK(low >= OC_BOOM_LENGTH_M - 1e-6, "a wave of %.1f m from a craft %.1f m long", low, OC_BOOM_LENGTH_M);
}

// What the readouts say of the ground is what a listener put there hears: when, how hard and how long, in still air and through
// a day's wind, straight under and where the lowest ray to come down is off to a side.
void theGroundAndAListener() {
    double when = 0, hard = 0, longer = 0;
    int n = 0;
    for (int f = 0; f < 8; ++f) {
        oc_reset(LAT, LON, HDG);
        if (f & 1) oc_wind((unsigned)(20 + f), 1.5);
        const double h = 7000 + 4500 * f, a = oc::atmosphere(h).sound, M = 1.5 + 0.2 * f, hd = 0.9 * f;
        Kin k{33.2 * D2R, -97.3 * D2R, h, M * a * std::sin(hd), M * a * std::cos(hd), f % 3 == 2 ? -40.0 : 0.0, 2 * D2R};
        for (int i = 0; i <= 200; ++i) { put(k, i); see(); if (i < 200) k = on(k, OC_DT); }
        oc::writeOut();
        CHECK(boom(OC_BOOM_REACHES) == 1, "nothing comes down at Mach %.1f, %.0f m", M, h);
        const double t = boom(OC_BOOM_GROUND_T), dp = boom(OC_BOOM_GROUND_DP), dur = boom(OC_BOOM_GROUND_DUR);
        oc_boom_ear(1, boom(OC_BOOM_GROUND_LAT_DEG), boom(OC_BOOM_GROUND_LON_DEG), 0);
        // the ear is asked after from a little before that ray left
        for (int i = 200; i > 60; --i) k = on(k, -OC_DT);
        for (int i = 60; i <= 340; ++i) { put(k, i); see(); k = on(k, OC_DT); }
        const oc::BoomEar& e = oc::g.boom.ear[1];
        CHECK(e.waiting + e.heard == 1, "%d waves at Mach %.1f, %.0f m", e.waiting + e.heard, M, h);
        if (e.waiting + e.heard != 1) continue;
        const oc::BoomArrival& w = e.waiting ? e.next[0] : e.last;
        when = std::fmax(when, std::fabs(w.t - t));
        hard = std::fmax(hard, std::fabs(w.dp / dp - 1));
        longer = std::fmax(longer, std::fabs(w.dur / dur - 1));
        ++n;
    }
    std::printf("  %d places: %.1f ms, %.1f %% and %.1f %% apart at most\n", n, 1000 * when, 100 * hard, 100 * longer);
    CHECK(n == 8 && when < 0.02 && hard < 0.05 && longer < 0.05, "%.4f s, %.3f, %.3f", when, hard, longer);
}

// The open Ring's air is another air, and where the Earth's is none to speak of there is no sound: a craft that comes in to
// the Ring at a walking pace, having been at Mach 25 by the last of the Earth's air, has broken nothing.
void anotherAirIsNoBarrier() {
    oc_reset(LAT, LON, HDG);
    put({LAT * D2R, LON * D2R, 500000, 0, 7600, 0, 0}, 1);
    oc::Local L = oc::localOf(oc::g);
    auto look = [&](int ring, double mach) { L.inRing = ring; L.mach = mach; ++oc::g.n; oc::boomSee(oc::g, L); };
    for (int i = 0; i < 3; ++i) look(0, 24);
    for (int i = 0; i < 3; ++i) look(1, 0.07);
    for (int i = 0; i < 3; ++i) look(0, 24);
    for (int i = 0; i < 3; ++i) look(1, 0.07);
    CHECK(oc::g.boom.crossings == 0 && oc::g.boom.downs == 0, "%d up and %d down through Mach 1, going in and out of the Ring", oc::g.boom.crossings, oc::g.boom.downs);
    // but in the one air it still counts
    put({LAT * D2R, LON * D2R, 9000, 0, 250, 0, 0}, 40);
    L = oc::localOf(oc::g);
    look(0, 0.97);
    look(0, 1.03);
    CHECK(oc::g.boom.crossings == 1 && oc::g.boom.downs == 0, "%d up and %d down", oc::g.boom.crossings, oc::g.boom.downs);
}

// A gust jerks the craft by a metre a second in a step, fifty metres a second a second: sound that leaves within about a second
// of it adds up, and cannot be brought to a focus by a fiftieth. A push that goes on is felt in full.
void aJerkIsNotAFocus() {
    oc_reset(LAT, LON, HDG);
    const double a = oc::atmosphere(8000).sound;
    double dp[2] = {0, 0}, push = 0;
    for (int i = 0; i < 200; ++i) {
        const Kin k{33 * D2R, -97 * D2R, 8000, 0, 1.5 * a + (i >= 150 ? 1 : 0), 0, 0};
        put(k, i);
        see();
        oc::writeOut();
        if (i == 149) dp[0] = boom(OC_BOOM_GROUND_DP);
        if (i == 150) { dp[1] = boom(OC_BOOM_GROUND_DP); push = oc::g.boom.an; }
    }
    CHECK(push > 0 && push < 5 && std::fabs(dp[1] / dp[0] - 1) < 0.25, "a jerk is taken for %.1f m/s2, and %.0f Pa become %.0f", push, dp[0], dp[1]);
    oc_reset(LAT, LON, HDG);
    for (int i = 0; i < 200; ++i) { put({33 * D2R, -97 * D2R, 8000, 0, 1.5 * a + 4 * i * OC_DT, 0, 0}, i); see(); }
    CHECK(std::fabs(oc::g.boom.an - 4) < 0.02, "4 m/s2 for four seconds are felt as %.3f", oc::g.boom.an);
}

// ---- the contract -------------------------------------------------------------------------------

void refusedEars() {
    oc_reset(LAT, LON, HDG);
    CHECK(ear(0, OC_BOOM_EAR_ON) == 1 && ear(1, OC_BOOM_EAR_ON) == 0, "the reset's ears");
    const V3 e = upAt(ear(0, OC_BOOM_EAR_LAT_DEG) * D2R, ear(0, OC_BOOM_EAR_LON_DEG) * D2R) * RE, s = upAt(LAT * D2R, LON * D2R) * RE;
    CHECK(std::fabs(oc::norm(e - s) - 1805) < 5, "ear 0 stands %.0f m from the runway's start", oc::norm(e - s));
    oc_boom_ear(1, 33, -97, 2);
    const unsigned h = oc_boom_hash();
    const double nan = std::numeric_limits<double>::quiet_NaN(), inf = std::numeric_limits<double>::infinity();
    oc_boom_ear(-1, 33, -97, 2); oc_boom_ear(OC_BOOM_EARS, 33, -97, 2); oc_boom_ear(1, nan, -97, 2); oc_boom_ear(1, 91, -97, 2); oc_boom_ear(1, 33, inf, 2); oc_boom_ear(1, 33, nan, 2);
    oc_boom_ear(1, 33, -97, -1); oc_boom_ear(1, 33, -97, 10001); oc_boom_ear(1, 33, -97, nan); oc_boom_ear_off(-1); oc_boom_ear_off(OC_BOOM_EARS);
    CHECK(oc_boom_hash() == h, "a place that is none was taken");
    oc_boom_ear_off(1);
    CHECK(ear(1, OC_BOOM_EAR_ON) == 0 && oc_boom_hash() != h, "the ear is still there");
}

// oc_boom_hash covers every field: each changed alone by the least that changes it changes the hash; and none of them is
// in the flight's.
void hashCoversTheBoom() {
    static_assert(sizeof(oc::BoomArrival) == 72 && sizeof(oc::BoomEar) == 512 && sizeof(oc::BoomState) == 1752, "boom_state.h has changed: list its fields below");
    oc_reset(LAT, LON, HDG);
    oc_boom_ear(1, 32.7, -95.6, 2);
    oc_boom_ear(2, 32.7, -95.5, 2);
    oc_step(12000);
    oc::BoomState& B = oc::g.boom;
    std::vector<double*> d = {&B.machLast, &B.veLast, &B.vnLast, &B.vuLast, &B.ae, &B.an, &B.au, &B.crossT, &B.crossAlt, &B.crossTas, &B.crossLat, &B.crossLon, &B.crossTemp, &B.crossSound, &B.crossQbar};
    std::vector<int*> n = {&B.valid, &B.air, &B.super, &B.armed, &B.crossings, &B.downs, &B.crossUp};
    for (double& x : B.pass) d.push_back(&x);
    auto wave = [&](oc::BoomArrival& a) { for (double* x : {&a.t, &a.dur, &a.dp, &a.lead, &a.focus, &a.left, &a.az, &a.el}) d.push_back(x); n.push_back(&a.kind); };
    for (oc::BoomEar& e : B.ear) {
        for (double* x : {&e.lat, &e.lon, &e.h, &e.t, &e.at, &e.close, &e.sx, &e.sy, &e.x, &e.y, &e.z, &e.ve, &e.vn, &e.vu, &e.spread, &e.az, &e.el}) d.push_back(x);
        for (int* x : {&e.on, &e.lit, &e.heard, &e.waiting}) n.push_back(x);
        wave(e.last);
        for (oc::BoomArrival& a : e.next) wave(a);
    }
    const unsigned h = oc_boom_hash(), f = oc_hash();
    int missed = 0, flown = 0;
    for (double* x : d) { const double v = *x; *x = std::nextafter(v, 1e300); missed += oc_boom_hash() == h; flown += oc_hash() != f; *x = v; }
    for (int* x : n) { const int v = *x; *x = v ^ 1; missed += oc_boom_hash() == h; flown += oc_hash() != f; *x = v; }
    std::printf("  %zu numbers and %zu counts changed alone: %d left its hash as it was, %d changed the flight's\n", d.size(), n.size(), missed, flown);
    CHECK(missed == 0 && flown == 0 && oc_boom_hash() == h, "%d not in its hash, %d in the flight's", missed, flown);
}

// A flight stepped one step at a time, and in pieces of any size, hears the same: the same waves, to the bit.
void heardTheSameInAnyPieces() {
    unsigned h[2];
    std::vector<double> out[2];
    for (int k = 0; k < 2; ++k) {
        oc_reset(LAT, LON, HDG);
        oc_wind(5, 1.0);
        oc_boom_ear(1, 32.70, -95.50, 2);
        for (int i = 0, piece = 1; i < 20000; i += piece) { piece = k ? 1 + (i * 7 + 3) % 97 : 1; if (i + piece > 20000) piece = 20000 - i; oc_step(piece); }
        h[k] = oc_boom_hash();
        out[k].assign(oc_boom_ears_out(), oc_boom_ears_out() + oc_boom_ears_out_len());
        out[k].insert(out[k].end(), oc_boom_out(), oc_boom_out() + oc_boom_out_len());
    }
    CHECK(h[0] == h[1] && out[0] == out[1], "%08x and %08x", h[0], h[1]);
    CHECK(ear(1, OC_BOOM_EAR_WAITING) + ear(1, OC_BOOM_EAR_HEARD) > 0, "nothing to hear: no test");
}

// The crew's climb, as it is: so steep at Mach 1 that its shocks go up and forward, and nothing comes down until it is past
// Mach 2 and 40 km up. The first ray to come down lands farther on than those that leave a little later: the footprint runs back
// toward the runway to the place where the two families of rays meet, and there is the focus, minutes after; nearer than that
// nobody hears anything, a little farther they hear it twice. No readout is ever anything but a number.
void theCrewsClimb() {
    oc_reset(LAT, LON, HDG);
    double began = 0, mach = 0, alt = 0, lands = 0, most = 0, arrives = 0, least = 1e9, loud = 0, loudAt = 0;
    const V3 home = upAt(LAT * D2R, LON * D2R);
    V3 meet = home;
    long bad = 0;
    while (get(OC_T) < 300) {
        oc_step(1);
        for (int i = 0; i < oc_boom_out_len(); ++i) bad += !std::isfinite(boom(i));
        for (int i = 0; i < oc_boom_ears_out_len(); ++i) bad += !std::isfinite(oc_boom_ears_out()[i]);
        if (boom(OC_BOOM_REACHES) == 0) continue;
        const V3 to = upAt(boom(OC_BOOM_GROUND_LAT_DEG) * D2R, boom(OC_BOOM_GROUND_LON_DEG) * D2R);
        const double range = RE * std::atan2(oc::norm(oc::cross(home, to)), oc::dot(home, to));   // from the runway
        if (began == 0) { began = get(OC_T); mach = boom(OC_BOOM_MACH); alt = get(OC_ALT); lands = range; arrives = boom(OC_BOOM_GROUND_T); }
        most = std::fmax(most, boom(OC_BOOM_GROUND_FOCUS));
        if (range < least) { least = range; meet = to; }
        if (boom(OC_BOOM_GROUND_DP) > loud) { loud = boom(OC_BOOM_GROUND_DP); loudAt = range; }
    }
    std::printf("  the first ray down leaves at %.1f s, Mach %.2f, %.1f km up, and lands %.1f km from the runway at %.0f s; the nearest to it %.1f km; hardest %.0f Pa, %.1f km from it, %.1f times a steady craft's\n", began, mach,
                alt / 1000, lands / 1000, arrives, least / 1000, loud, loudAt / 1000, most);
    CHECK(bad == 0, "%ld readouts not finite", bad);
    CHECK(began > boom(OC_BOOM_CROSS_T) + 60 && mach > 1.5 && alt > 30000, "the first ray down at %.1f s, Mach %.2f, %.0f m", began, mach, alt);
    CHECK(arrives > began + 200 && lands > least + 2000 && most > 2 && most < 5, "it lands %.0f m from the runway, %.0f s later, the nearest %.0f, with a focus of %.2f", lands, arrives - began, least, most);
    CHECK(std::fabs(loudAt - least) < 300, "the hardest is %.0f m from where the families meet", loudAt - least);
    // whom it reaches: nobody 3 km short of there; twice, somebody 3 km past it
    oc_reset(LAT, LON, HDG);
    const V3 way = oc::unit(meet - home * oc::dot(meet, home));
    const double at[2] = {least - 3000, least + 3000};
    for (int i = 0; i < 2; ++i) {
        const V3 p = home * std::cos(at[i] / RE) + way * std::sin(at[i] / RE);
        oc_boom_ear(1 + i, std::asin(p.z) / D2R, std::atan2(p.y, p.x) / D2R, 0);
    }
    oc_step(10000);
    oc_step(9000);
    const double short_ = ear(1, OC_BOOM_EAR_HEARD) + ear(1, OC_BOOM_EAR_WAITING), past = ear(2, OC_BOOM_EAR_HEARD) + ear(2, OC_BOOM_EAR_WAITING);
    std::printf("  of two under the track, 3 km short of the meeting and 3 km past it: %.0f and %.0f waves\n", short_, past);
    CHECK(short_ == 0 && past == 2, "%g and %g waves", short_, past);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"mach_one_is_the_airs", machOneIsTheAirs},
    {"a_gusts_flutter_counts_once", aGustsFlutterCountsOnce},
    {"it_only_looks", itOnlyLooks},
    {"buffet_where_it_should_be", buffetWhereItShouldBe},
    {"the_sound_is_the_standards", theSoundIsTheStandards},
    {"rays_in_two_layers", raysInTwoLayers},
    {"rays_in_a_gradient", raysInAGradient},
    {"cut_off", cutOff},
    {"figure_two", figureTwo},
    {"the_equal_area_rule", theEqualAreaRule},
    {"carlsons_charts", carlsonsCharts},
    {"carlsons_samples", carlsonsSamples},
    {"a_focus_where_theory_puts_it", aFocusWhereTheoryPutsIt},
    {"ears_against_a_fine_integration", earsAgainstAFineIntegration},
    {"a_low_pass", aLowPass},
    {"speeding_up_is_heard_twice", speedingUpIsHeardTwice},
    {"near_the_craft", nearTheCraft},
    {"whitham_in_uniform_air", whithamInUniformAir},
    {"air_that_moves_as_a_whole", airThatMovesAsAWhole},
    {"the_rates_against_differences", theRatesAgainstDifferences},
    {"a_fold_is_held", aFoldIsHeld},
    {"lift_and_exhaust", liftAndExhaust},
    {"the_ground_and_a_listener", theGroundAndAListener},
    {"another_air_is_no_barrier", anotherAirIsNoBarrier},
    {"a_jerk_is_not_a_focus", aJerkIsNotAFocus},
    {"carpet", carpet},
    {"refused_ears", refusedEars},
    {"hash_covers_the_boom", hashCoversTheBoom},
    {"heard_the_same_in_any_pieces", heardTheSameInAnyPieces},
    {"the_crews_climb", theCrewsClimb},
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
