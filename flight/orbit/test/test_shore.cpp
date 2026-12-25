// The island on the Gulf's shore (orbit_shore.h): ground a craft can stand on, solid with all that is on it, the water about it water; the guard keeps a craft
// off it as off any ground; and what the great wave does to it. The craft is thrown about as at the platform (test_rig.cpp). MIT.
//
// TEST: the_lie_of_the_land
// TEST: the_same_land_everywhere
// TEST: the_surf_comes_in
// TEST: one_stands_on_the_beach_and_not_on_the_bay
// TEST: what_stands_on_it_is_solid
// TEST: nor_into_the_dunes
// TEST: the_wave_goes_over_it

#include "../core/orbit_core.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_rig.h"
#include "../core/orbit_sea.h"
#include "../core/orbit_shore.h"
#include "../core/orbit_skyline.h"
#include "../core/orbit_tv.h"
#include "../core/internal.h"
#include "../core/sea.h"
#include "../core/shore.h"
#include "../core/skyline.h"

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

using oc::D2R;
using oc::State;
using oc::V3;

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;

struct Dice {
    unsigned long long a;
    explicit Dice(unsigned long long n) : a(n * 0x9E3779B97F4A7C15ull + 1) {}
    double u() { a ^= a >> 12; a ^= a << 25; a ^= a >> 27; return (double)((a * 0x2545F4914F6CDD1Dull) >> 11) / 9007199254740992.0; }
    double operator()(double p, double q) { return p + (q - p) * u(); }
    double stop() { const double x = u(); return x < 0.33 ? -1 : x < 0.66 ? 0 : 1; }
};

// The Gulf's level, worked out here again from where the header says it is.
struct Level { V3 e, n, u; };
Level gulf() {
    const double la = OC_GULF_LAT * D2R, lo = OC_GULF_LON * D2R;
    const V3 u{std::cos(la) * std::cos(lo), std::cos(la) * std::sin(lo), std::sin(la)}, e{-std::sin(lo), std::cos(lo), 0};
    return {e, oc::cross(u, e), u};
}
V3 fixed(V3 x, double t) {   // Earth-fixed
    const double th = oc::WE * t, c = std::cos(th), n = std::sin(th);
    return {c * x.x + n * x.y, -n * x.x + c * x.y, x.z};
}
V3 stars(V3 x, double t) { return fixed(x, -t); }
void latLon(V3 p, double* lat, double* lon) { *lat = std::asin(p.z / oc::norm(p)) / D2R; *lon = std::atan2(p.y, p.x) / D2R; }

// The outermost points of the craft's drawing, as deck.cpp has them, and its wheels where they are down: m from the lowest of them to the water under it.
const V3 HARD[] = {{18, 0, 0}, {15.5, 0, 0.5}, {10.6, 0, -1.7}, {9, 0, 1.25}, {0, 0, 1.25}, {-12, 0, 1.25}, {-2, 0, -2.1}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05},
                   {-14, -9, 0.6}, {-14, 9, 0.6}, {-2.3, -4.5, 0.6}, {-2.3, 4.5, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}};
double dry(const State& s) {
    double least = 1e9;
    const auto look = [&](V3 h) {
        const V3 p = fixed(s.r + oc::rot(s.q, h), oc::timeOf(s));
        double lat, lon;
        latLon(p, &lat, &lon);
        least = std::fmin(least, oc::norm(p) - oc::RE - oc_sea_at(lat, lon));
    };
    for (const V3& h : HARD) look(h);
    if (s.gear) for (const V3& h : oc::GEAR) look(h);
    return least;
}

State fresh() {
    static State s;
    static bool have = false;
    if (!have) {
        oc_reset(LAT, LON, HDG);
        oc_fd(0);
        oc_auto(OC_AUTO_OFF);
        s = oc::g;
        have = true;
    }
    return s;
}

// In the air at x, y on the Gulf's level and h m over the sphere, on a course from its north, at a time of the flight.
void put(double x, double y, double h, double speed, double course, double path, double bank, double prop, double t) {
    oc::g = fresh();
    oc::hands = oc::Controls{};
    State& s = oc::g;
    s.n = std::llround(t / OC_DT);
    t = oc::timeOf(s);
    s.prop = prop;
    s.thr = 0.5;
    s.gear = 0;
    s.onGround = 0;
    const Level g = gulf();
    const V3 at = oc::unit(g.u * std::sqrt(oc::RE * oc::RE - x * x - y * y) + g.e * x + g.n * y);   // straight up off that level
    const V3 e0 = oc::unit(g.e - at * oc::dot(g.e, at)), up = stars(at, t), e = stars(e0, t), n = oc::cross(up, e);
    const V3 ahead = e * std::sin(course) + n * std::cos(course), way = ahead * std::cos(path) + up * std::sin(path);
    const V3 lift = oc::rotateAbout(up * std::cos(path) - ahead * std::sin(path), way, bank), right = oc::cross(way, lift);
    const double attack = std::fmin(0.2, oc::G0 * (oc::M_DRY + prop) / (0.6 * std::fmax(speed * speed, 1) * oc::S_REF * 2.4)), ca = std::cos(attack), sa = std::sin(attack);
    s.r = up * (oc::RE + h);
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + way * speed;
    s.q = oc::fromAxes(way * ca + lift * sa, right, way * sa - lift * ca);
    s.w = {0, 0, 0};
}

void level(double h, double speed) {   // a steady hand: level at a height, on a speed, the wings level
    const oc::Local L = oc::localOf(oc::g);
    const double climb = oc::clampd(0.3 * (h - L.alt), -3, 3), qS = L.qbar * oc::S_REF, need = (oc::M_DRY + oc::g.prop) * (oc::G0 + oc::clampd(0.8 * (climb - L.vs), -4, 6));
    double lo = -5 * D2R, hi = 25 * D2R, cl, cd;
    for (int i = 0; i < 25; ++i) {
        const double a = (lo + hi) / 2;
        oc::liftDrag(a, L.mach, &cl, &cd);
        (qS * cl < need ? lo : hi) = a;
    }
    const double want = std::asin(oc::clampd(L.vs / std::fmax(L.tas, 1), -1, 1)) + (lo + hi) / 2;
    oc::hands.pitch = oc::clampd((want - oc::g.thetaT) / (12 * D2R * OC_DT), -1, 1);
    oc::hands.roll = oc::clampd(-L.roll * 3, -1, 1);
    oc::hands.throttle = oc::clampd(0.35 + 0.03 * (speed - L.tas), 0, 1);
}
struct Child {   // at the keys: something else every so often
    double next = 0;
    void plays(Dice& d, double t) {
        if (t < next) return;
        next = t + d(0.1, 2.5);
        oc::Controls& h = oc::hands;
        h.pitch = d.u() < 0.35 ? -1 : d.stop();
        h.roll = d.u() < 0.5 ? 0 : d.stop();
        h.yaw = d.u() < 0.8 ? 0 : d.stop();
        if (d.u() < 0.5) h.throttle = d.u();
        if (d.u() < 0.03) oc_tv(!oc::g.tv.on);
        if (d.u() < 0.04) h.gearDown = !h.gearDown;
    }
};

struct Tally { int flights = 0, crashed = 0, wet = 0, taken = 0; double least = 1e9, minutes = 0, held = 0, longest = 0; };
template <class Hand>
void fly(Tally& f, double secs, Hand hand) {
    State& s = oc::g;
    double least = 1e9, held = 0;
    const int before = s.guard.saves;
    for (int k = 0; k < secs * 50 && !s.crashed; ++k) {
        hand(k * OC_DT);
        oc::stepOnce(s);
        if (oc::norm(s.r) - oc::RE < (s.sea.wave ? 220 : 60)) least = std::fmin(least, dry(s));
        held = s.guard.flying ? held + OC_DT : 0;
        f.longest = std::fmax(f.longest, held);
        f.held += s.guard.flying ? OC_DT / 60 : 0;
        f.minutes += OC_DT / 60;
    }
    ++f.flights;
    f.crashed += s.crashed != 0;
    f.wet += least < 0;
    f.taken += s.guard.saves > before;
    f.least = std::fmin(f.least, least);
}
void say(const char* what, const Tally& f) {
    std::printf("  %s: %d flights, %.0f minutes: %d wrecked, %d wet; %.2f m from the water at the least; taken in %d, held %.0f %% of the time, %.1f s at the longest\n", what, f.flights, f.minutes,
                f.crashed, f.wet, f.least, f.taken, 100 * f.held / f.minutes, f.longest);
}

// ---- the platform ----------------------------------------------------------------------------------------------------

const double SHORE = OC_GULF_SHORE_DEG * D2R;
const double* box(int i) { return oc_rig_boxes_out() + i * OC_BOX_FIELDS; }

void level(double along, double aside, double* x, double* y) { *x = along * std::sin(SHORE) + aside * std::cos(SHORE); *y = along * std::cos(SHORE) - aside * std::sin(SHORE); }
void putBy(double along, double aside, double h, double speed, double course, double prop, double t = 14000) {   // the course from the way to the shore
    double x, y;
    level(along, aside, &x, &y);
    put(x, y, h, speed, SHORE + course, 0, 0, prop, t);
}
// On its wheels at a place, still, its nose to the shore.
void standAt(double along, double aside, double ground) {
    putBy(along, aside, ground + 2.95, 0, 0, 6000);
    State& s = oc::g;
    const V3 up = oc::unit(s.r), ahead = oc::rot(s.q, {1, 0, 0}), way = oc::unit(ahead - up * oc::dot(ahead, up)), down = up * -1.0;
    s.q = oc::fromAxes(way, oc::cross(down, way), down);
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r);
    s.thr = 0;
    s.gear = oc::hands.gearDown = 1;
    oc::hands.brake = 1;
}

void theLieOfTheLand() {
    double top = 0, steepest = 0, beach = 0, wide = 0;
    int land = 0, n = 0, dunes = 0;
    for (double aside = -16000; aside <= 16000; aside += 40) {
        double sea = 0, bay = 0, was = oc_shore_land(59500, aside);
        for (double along = 59500; along < 63200; along += 4) {
            const double h = oc_shore_land(along, aside);
            if (h > 0 && sea == 0) sea = along;
            if (h > 0) { bay = along; ++land; }
            top = std::fmax(top, h);
            if (h > -5 && was > -5) steepest = std::fmax(steepest, std::fabs(h - was) / 4);
            was = h;
            ++n;
        }
        if (sea > 0) {
            wide = std::fmax(wide, bay - sea);
            beach = std::fmax(beach, oc_shore_land(sea + 60, aside));
            bool dune = false;
            for (double in = 90; in < 300; in += 5) dune = dune || oc_shore_land(sea + in, aside) > 5;
            dunes += dune;
        }
        CHECK((sea > 0) == (std::fabs(aside) < 14400) || std::fabs(std::fabs(aside) - 14400) < 200, "at %.0f m aside there is %sland", aside, sea > 0 ? "" : "no ");
    }
    std::printf("  29 km long and up to %.0f m wide; the highest dune %.1f m, dunes behind %.0f %% of the beach, nowhere steeper than %.0f in a hundred; sixty metres up the beach no more than %.1f m\n", wide, top, 100.0 * dunes / 721, 100 * steepest, beach);
    CHECK(top > 6 && top < oc::SHORE_MOST && steepest < 0.6 && beach < 3.2 && beach > 0.6 && wide > 1200 && wide < 2200 && dunes > 300, "%.1f m, %.2f, %.1f m, %.0f m, %d", top, steepest, beach, wide, dunes);
    CHECK(oc_shore_land(0, 0) < -900 && oc_shore_land(60600, 20000) < -900, "there is some of it out at sea");
}

void theSameLandEverywhere() {   // written down: the page and the core built otherwise are held to these
    const double told[][3] = {{60040.00, 0.00, -1.487059004438}, {60187.50, 412.00, 1.315806401730}, {60263.00, -2210.00, 2.984142925571}, {60155.00, 5120.25, 1.205269838736}, {60480.00, -7777.00, 2.019215352098}, {61010.00, 9300.00, 2.129820520109}, {60301.00, 13500.00, -7.263347300597}, {59980.00, -300.00, -2.022879925211}, {61900.00, 100.00, -0.907057295206}, {60350.00, -850.00, 2.692372424714}};
    const double surf[][4] = {{60000.00, 0.00, 100.00, 0.000000000000}, {59900.00, 412.00, 5000.50, 0.000000000000}, {59953.50, -2210.00, 12600.00, 1.045301084845}, {59700.00, 5120.25, 86399.00, 0.000000000000}, {60005.00, -850.00, 3333.25, 0.790910627138}, {59400.00, 900.00, 777.00, 1.320856970617}};
    double worst = 0;
    for (const auto& p : told) worst = std::fmax(worst, std::fabs(oc_shore_land(p[0], p[1]) - p[2]));
    for (const auto& p : surf) worst = std::fmax(worst, std::fabs(oc_shore_surf(p[0], p[1], p[2]) - p[3]));
    std::printf("  %d heights of the ground and %d of the surf: %.1e m off at the most\n", (int)(sizeof told / sizeof told[0]), (int)(sizeof surf / sizeof surf[0]), worst);
    CHECK(worst < 1e-9, "%.3e m", worst);
}

// Rows of crests that go in at the pace the depth allows, stand up on the bars, are lower behind them, and lie along the beach; without a jump anywhere, from one crest to the next least of all.
void theSurfComesIn() {
    double jump = 0, most = 0, high[6] = {}, pace[2] = {}, edge0 = 60000;
    while (oc_shore_land(edge0, 1500) < 0) edge0 += 0.5;
    const double at[6] = {700, 205, 150, 96, 50, 8};
    for (double t = 40000; t < 40600; t += 0.05) for (int i = 0; i < 6; ++i) high[i] = std::fmax(high[i], oc_shore_surf(edge0 - at[i], 1500, t));
    for (double aside = -15000; aside < 15000; aside += 37) for (double t = 9000; t < 9009; t += 0.9) for (double out = -4; out < 1500; out += 7) {
        const double h = oc_shore_surf(60200 - out, aside, t), along = std::fabs(oc_shore_surf(60200.05 - out, aside, t) - h), by = std::fabs(oc_shore_surf(60200 - out, aside + 0.05, t) - h), then = std::fabs(oc_shore_surf(60200 - out, aside, t + 0.01) - h);
        jump = std::fmax(jump, std::fmax(along, std::fmax(by, then)));
        most = std::fmax(most, h);
        CHECK(h >= 0, "%.2f m", h);
    }
    // a crest timed past two places five metres apart, far out and near in
    for (int i = 0; i < 2; ++i) {
        const double from = i ? 60 : 500;
        const auto when = [&](double out, double t0, double long_) { double best = -1, at = t0; for (double t = t0; t < t0 + long_; t += 0.002) { const double h = oc_shore_surf(edge0 - out, 1500, t); if (h > best) { best = h; at = t; } } return at; };
        const double t0 = when(from, 40000, OC_SURF_S);
        pace[i] = 5 / (when(from - 5, t0, 0.4 * OC_SURF_S) - t0);
    }
    std::printf("  crests at their highest %.1f m far out, %.1f on the outer bar, %.1f behind it, %.1f on the inner, %.1f behind that, %.1f at the edge; none over %.1f; in at %.1f m/s half a kilometre out and %.1f near the beach\n", high[0], high[1], high[2], high[3], high[4], high[5], most, pace[0], pace[1]);
    CHECK(high[1] > 1.4 * high[0] && high[3] < high[1] && high[4] < 0.75 * high[1] && high[5] < 0.5 && most < 2.45, "it does not stand up and break");
    CHECK(pace[0] > 8.5 && pace[0] < 10.5 && pace[1] > 3 && pace[1] < 6.5, "%.1f and %.1f m/s", pace[0], pace[1]);
    CHECK(jump < 0.12, "it jumps %.2f m", jump);
}

void oneStandsOnTheBeach() {
    struct { const char* what; double in, aside; bool stands; } places[] = {{"on the beach", 40, 3000, true}, {"on the flat behind the dunes", 420, 3000, true}, {"on the street", 565, 200, true}, {"in the surf", -60, 3000, false}, {"in the bay", 3000, 3000, false}, {"behind the bay", 13000, 3000, true}, {"out at sea", -20000, 0, false}};
    for (const auto& p : places) {
        double sea = 59500;
        while (oc_shore_land(sea, p.aside) < 0) sea += 1;
        const double g = std::fmax(0.0, oc_shore_land(sea + p.in, p.aside));
        standAt(sea + p.in, p.aside, g);
        oc_step(50 * 20);
        const bool stands = !oc::g.crashed && oc::g.onGround;
        std::printf("  %s, %.1f m up: %s\n", p.what, g, stands ? "it stands" : "a wreck");
        CHECK(stands == p.stands, "%s it %s", p.what, stands ? "stands" : "is a wreck");
    }
}

void whatStandsOnItIsSolid() {
    fresh();
    const int n = oc_shore_boxes_out_len() / OC_BOX_FIELDS;
    int wrecks = 0, kinds[7] = {}, over = 0;
    double tall = 0;
    for (int i = 0; i < n; ++i) {
        const double* b = oc_shore_boxes_out() + i * OC_BOX_FIELDS;
        ++kinds[(int)b[OC_BOX_KIND]];
        tall = std::fmax(tall, b[OC_BOX_TOP]);
        const double along = OC_SHORE_ALONG_M + b[OC_BOX_ALONG], aside = b[OC_BOX_ASIDE], g = oc_shore_land(along, aside);
        CHECK(b[OC_BOX_KIND] == OC_SHORE_PIER || b[OC_BOX_KIND] == OC_SHORE_BOAT || b[OC_BOX_KIND] == OC_SHORE_LIGHT || b[OC_BOX_KIND] == OC_SHORE_TANK ? true : b[OC_BOX_LOW] < g && b[OC_BOX_LOW] > g - 1.5 && g > 0.4, "box %d hangs in the air, or stands in the water: %.1f over %.1f", i, b[OC_BOX_LOW], g);
        putBy(along, aside, std::fmax((b[OC_BOX_LOW] + b[OC_BOX_TOP]) / 2, 0.0), 300, 0, 9000);
        oc::g.gear = 0;
        bool hit = oc::hitsTower(oc::g) || oc::hitsHill(oc::g);
        if (!hit) { putBy(along - 9, aside, std::fmax((b[OC_BOX_LOW] + b[OC_BOX_TOP]) / 2, 0.0) + 1.2, 300, 0, 9000); hit = oc::hitsTower(oc::g); }   // a thin one, with the nose
        wrecks += hit;
        putBy(along, aside, b[OC_BOX_TOP] + 24, 300, 0, 9000);
        over += !oc::hitsTower(oc::g);
    }
    std::printf("  %d boxes: %d of the lighthouse, %d houses, %d sheds, %d of the water tower, %d of the harbour, %d boats, %d palms; the highest %.0f m\n", n, kinds[0], kinds[1], kinds[2], kinds[3], kinds[4], kinds[5], kinds[6], tall);
    CHECK(wrecks == n && over >= n - 4 && kinds[1] > 25 && kinds[5] >= 6 && kinds[6] > 20 && tall > 40 && tall < 60, "%d of %d solid, %d clear over it", wrecks, n, over);
}

void norIntoTheDunes() {
    for (int on = 1; on >= 0; --on) {
        Tally f;
        for (int i = 0; f.flights < (on ? 40 : 20) && i < 400; ++i) {
            Dice d(41000 + i);
            const double from = d(1500, 4000), aside = i % 2 ? d(-1400, 1600) : d(-12000, 12000), speed = d(80, 320), h = d(8, 16), way = d(-0.5, 0.5);   // in from the sea, over the village or anywhere
            putBy(60200 - from * std::cos(way), aside - from * std::sin(way), h, speed, way, d(3000, 25000), 20000 + d(0, 9000));
            State s = oc::g;
            s.guard.on = 1;
            if (dry(oc::g) < 5 || oc::guardLook(s) < 4) continue;
            oc_guard(on);
            fly(f, 45, [&](double) { level(h - 9, speed); });
        }
        say(on ? "flown in low from the sea, with the guard" : "flown in low from the sea, without", f);
        if (on) CHECK(f.crashed == 0, "%d wrecked", f.crashed);
        else CHECK(f.crashed >= 8, "only %d of %d: the test asks nothing", f.crashed, f.flights);
    }
}

void theWaveGoesOverIt() {
    oc_reset(LAT, LON, HDG);
    oc_wave(60);
    double came = 0, high = 0;
    for (double t = 1200; t < 2400; t += 2) {
        double x, y;
        level(60600, 0, &x, &y);
        const double h = oc_sea_level_at(x, y, t);
        if (h > oc_shore_land(60600, 0) + 1 && !came) came = t - 60;
        high = std::fmax(high, h);
    }
    std::printf("  over its middle %.1f minutes after the platform, %.0f m deep at the most\n", came / 60, high);
    CHECK(came > 1100 && came < 1600 && high > 15 && high < 30, "%.0f s, %.0f m", came, high);
    const oc::SeaState sea = {1, 20000, 20060};
    const int n = oc_shore_boxes_out_len() / OC_BOX_FIELDS;
    for (int after = 0; after < 2; ++after) {
        int solid = 0, stay = 0, swept = 0, houses = 0;
        for (int i = 0; i < n; ++i) {
            const double* b = oc_shore_boxes_out() + i * OC_BOX_FIELDS;
            putBy(OC_SHORE_ALONG_M + b[OC_BOX_ALONG], b[OC_BOX_ASIDE], std::fmax((b[OC_BOX_LOW] + b[OC_BOX_TOP]) / 2, 0.0), 300, 0, 9000, after ? 24500 : 20500);
            oc::g.sea = sea;
            const bool alone = b[OC_BOX_KIND] == OC_SHORE_HOUSE && std::hypot(OC_SHORE_ALONG_M + b[OC_BOX_ALONG] - 60350, b[OC_BOX_ASIDE] + 850) > 90;   // the keeper's house stands in the lighthouse's lee, and a craft reaches from one to the other
            bool hit = oc::hitsTower(oc::g);
            if (!hit) { putBy(OC_SHORE_ALONG_M + b[OC_BOX_ALONG] - 9, b[OC_BOX_ASIDE], std::fmax((b[OC_BOX_LOW] + b[OC_BOX_TOP]) / 2, 0.0) + 1.2, 300, 0, 9000, after ? 24500 : 20500); oc::g.sea = sea; hit = oc::hitsTower(oc::g); }
            solid += hit;
            swept += alone && !hit;
            houses += alone;
            stay += b[OC_BOX_KIND] == OC_SHORE_LIGHT || b[OC_BOX_KIND] == OC_SHORE_PIER;
        }
        CHECK(after ? solid >= stay && swept == houses : solid > n - 4 && swept == 0, "%s it %d of %d stand, and of %d houses %d are gone", after ? "after" : "before", solid, n, houses, swept);
        if (after) std::printf("  behind it the lighthouse stands, and the harbour's walls; of %d houses none\n", houses);
    }
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"the_lie_of_the_land", theLieOfTheLand},
    {"the_same_land_everywhere", theSameLandEverywhere},
    {"the_surf_comes_in", theSurfComesIn},
    {"one_stands_on_the_beach_and_not_on_the_bay", oneStandsOnTheBeach},
    {"what_stands_on_it_is_solid", whatStandsOnItIsSolid},
    {"nor_into_the_dunes", norIntoTheDunes},
    {"the_wave_goes_over_it", theWaveGoesOverIt},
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
