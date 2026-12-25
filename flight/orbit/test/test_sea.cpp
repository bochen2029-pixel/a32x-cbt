// The Gulf (orbit_sea.h): water that moves as deep water does, the same at the same place and time whatever was flown before, solid,
// and the guard keeps a craft off it. How far the craft is from the water is measured here by oc_sea_at, point by point of its
// outline, and by nothing of the guard's own. MIT.
//
// TEST: the_waves_go_as_deep_water_goes
// TEST: the_surface_they_make
// TEST: the_same_everywhere_it_is_built
// TEST: still_everywhere_else
// TEST: a_craft_in_it_is_a_wreck
// TEST: thrown_about_over_it
// TEST: held_down_at_it
// TEST: low_over_it_is_the_pilots
// TEST: its_replays
// TEST: the_start_point
// TEST: the_great_wave_goes_as_one_does
// TEST: it_comes_when_it_is_told_to
// TEST: it_breaks_on_the_shore
// TEST: the_other_waves_ride_on_it
// TEST: nor_into_the_great_wave
// TEST: thrown_about_by_it
// TEST: the_wave_replays

#include "../core/orbit_core.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_return.h"
#include "../core/orbit_scene.h"
#include "../core/orbit_sea.h"
#include "../core/orbit_skyline.h"
#include "../core/orbit_tv.h"
#include "../core/internal.h"
#include "../core/sea.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <utility>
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

// ---- the water -----------------------------------------------------------------------------------------------------

void theWavesGoAsDeepWaterGoes() {
    const double* w = oc_sea_waves_out();
    CHECK(oc_sea_waves_out_len() == OC_SEA_WAVES * OC_WAVE_FIELDS, "%d numbers", oc_sea_waves_out_len());
    double before = 0, tall = 0, energy = 0, last = 1e9;
    for (int i = 0; i < OC_SEA_WAVES; ++i, w += OC_WAVE_FIELDS) {
        const double k = std::hypot(w[OC_WAVE_EAST], w[OC_WAVE_NORTH]), length = 2 * oc::PI / k, speed = w[OC_WAVE_TURNS] / k, way = std::atan2(w[OC_WAVE_EAST], w[OC_WAVE_NORTH]) / D2R;
        const double water = std::sqrt(oc::G0 / k * std::tanh(k * OC_GULF_DEPTH_M));   // Airy's
        CHECK(std::fabs(speed - water) < 1e-9 * water, "a wave %.0f m long goes at %.3f m/s, water's at %.3f", length, speed, water);
        CHECK(length < last && (i == 0 || speed < before), "wave %d, %.0f m at %.1f m/s, after %.0f at %.1f", i, length, speed, last, before);
        CHECK(std::cos((way - OC_GULF_SHORE_DEG) * D2R) > 0.5, "a wave %.0f m long goes to %.0f degrees, off the shore", length, way);
        CHECK(k * w[OC_WAVE_TALL] < 0.06, "a wave %.0f m long is as steep as %.3f", length, k * w[OC_WAVE_TALL]);
        before = speed;
        last = length;
        tall += w[OC_WAVE_TALL];
        energy += w[OC_WAVE_TALL] * w[OC_WAVE_TALL] / 2;
    }
    std::printf("  %d waves, %.1f m trough to crest as the highest third is reckoned, %.2f m if all their crests met\n", OC_SEA_WAVES, 4 * std::sqrt(energy), tall);
    CHECK(4 * std::sqrt(energy) > 3 && 4 * std::sqrt(energy) < 4.5, "%.2f m", 4 * std::sqrt(energy));
    // a wave is followed at its own speed: where the whole sea is seen moving at a crest's pace, it moves with it; so the surface's own pattern goes toward the shore
    double toward = 0, away = 0;
    for (int i = 0; i < 4000; ++i) {
        const double s = 7.0 * i, x = std::sin(OC_GULF_SHORE_DEG * D2R), y = std::cos(OC_GULF_SHORE_DEG * D2R), c = 16.5;
        toward += oc_sea_level_at(s * x, s * y, 100) * oc_sea_level_at((s + 2 * c) * x, (s + 2 * c) * y, 102);
        away += oc_sea_level_at(s * x, s * y, 100) * oc_sea_level_at((s - 2 * c) * x, (s - 2 * c) * y, 102);
    }
    std::printf("  against itself two seconds on, shifted by the swell's pace shoreward %.2f, seaward %.2f\n", toward / 4000 / energy, away / 4000 / energy);
    CHECK(toward > 0.7 * 4000 * energy && away < 0.5 * toward, "%.2f and %.2f", toward / 4000 / energy, away / 4000 / energy);
}

void theSurfaceTheyMake() {
    oc_reset(LAT, LON, HDG);
    const double most = oc_sea_out()[OC_SEA_MOST];
    double high = -1e9, low = 1e9, sum = 0, sq = 0, cube = 0, steep = 0, fast = 0;
    const int n = 400000;
    Dice d(7);
    for (int i = 0; i < n; ++i) {
        const double x = d(-1e5, 1e5), y = d(-1e5, 2e4), t = d(0, 80000), h = oc_sea_level_at(x, y, t);
        high = std::fmax(high, h);
        low = std::fmin(low, h);
        sum += h;
        sq += h * h;
        cube += h * h * h;
        steep = std::fmax(steep, std::hypot(oc_sea_level_at(x + 0.01, y, t) - h, oc_sea_level_at(x, y + 0.01, t) - h) / 0.01);
        fast = std::fmax(fast, std::fabs(oc_sea_level_at(x, y, t + 0.001) - h) / 0.001);
    }
    const double rms = std::sqrt(sq / n), lean = cube / n / (rms * rms * rms);
    std::printf("  %d places and times: from %.2f to %.2f m, none over %.2f; %.2f m trough to crest; its mean %.4f m; its crests sharper than its troughs by a skewness of %.3f; never steeper than %.2f, nor rising faster than %.1f m/s\n", n, low, high, most, 4 * rms, sum / n, lean, steep, fast);
    CHECK(high <= most && low >= -most, "%.2f to %.2f, over %.2f", low, high, most);
    CHECK(high > 2.8 && high < most - 0.5, "the highest %.2f m", high);
    CHECK(4 * rms > 3 && 4 * rms < 4.5 && std::fabs(sum / n) < 0.02, "%.2f m, mean %.4f", 4 * rms, sum / n);
    CHECK(lean > 0.02 && lean < 0.4, "%.3f", lean);
    CHECK(steep > 0.1 && steep < 0.4 && fast > 1 && fast < 5, "as steep as %.2f, rising at %.1f m/s: it breaks, or jumps", steep, fast);
}

// Heights written down from the native build: every build must give them, to a thousandth of a millimetre.
void theSameEverywhereItIsBuilt() {
    struct Known { double x, y, t, h; };
    const Known known[] = {
        {0, 0, 0, 0.029739367736},
        {1234.5, -678.9, 1000, 0.215863398395},
        {-40000, -52000, 12780, -1.223687840074},
        {25000, -9000, 43210.98, 0.522443382422},
        {-20000, 24000, 777.7, -1.012440673058},
        {180000, -240000, 5000, -0.613279535063},
        {-240000, -250000, 64000, 0.395827223213},
        {52.5, 17.25, 71400, -0.510461003767},
    };
    double worst = 0;
    for (const Known& k : known) worst = std::fmax(worst, std::fabs(oc_sea_level_at(k.x, k.y, k.t) - k.h));
    std::printf("  %d heights: %.1e m off at the most\n", (int)(sizeof known / sizeof known[0]), worst);
    CHECK(sizeof known / sizeof known[0] >= 6 && worst < 1e-6, "%.3e m", worst);
    // by latitude and longitude and by the level the same
    oc_reset(LAT, LON, HDG);
    oc_step(1234);
    const Level g = gulf();
    double apart = 0;
    for (int i = 0; i < 50; ++i) {
        const double x = 900.0 * i - 20000, y = 1300 - 700.0 * i;
        double lat, lon;
        latLon(g.u * std::sqrt(oc::RE * oc::RE - x * x - y * y) + g.e * x + g.n * y, &lat, &lon);
        apart = std::fmax(apart, std::fabs(oc_sea_at(lat, lon) - oc_sea_level_at(x, y, oc::timeOf(oc::g))));
    }
    CHECK(apart < 1e-4, "%.2e m apart", apart);
}

void stillEverywhereElse() {
    oc_reset(LAT, LON, HDG);
    oc_step(500);
    const double places[][2] = {{LAT, LON}, {32.78, -96.8}, {29.9, -95.4}, {30.3, -91}, {25.9, -97.4}, {21, -97}, {25, -80}, {40, -70}, {0, 0}, {-OC_GULF_LAT, OC_GULF_LON + 180}};
    for (const auto& p : places) CHECK(oc_sea_at(p[0], p[1]) == 0, "%.2f m at %.2f, %.2f", oc_sea_at(p[0], p[1]), p[0], p[1]);
    double off = 0;   // it dies away toward the shore, and is gone at the beach
    for (int i = 0; i < 2000; ++i) off = std::fmax(off, std::fabs(oc_sea_level_at((OC_GULF_SHORE_M + i) * std::sin(OC_GULF_SHORE_DEG * D2R), (OC_GULF_SHORE_M + i) * std::cos(OC_GULF_SHORE_DEG * D2R), 1.7 * i)));
    CHECK(off == 0, "%.3f m at the beach", off);
    // on a host's Earth, which has a ground of its own, there is no Gulf of this one's; and it is back with this Earth
    const double lat = OC_GULF_LAT, lon = OC_GULF_LON;
    const auto moves = [&] { double most = 0; for (int i = 0; i < 40; ++i) { most = std::fmax(most, std::fabs(oc_sea_at(lat, lon + 0.003 * i))); } return most; };
    const double ours = moves();
    oc_ground_by([](double, double, void*) { return 0.0; }, nullptr, 0);
    const double hosts = moves();
    oc_ground_by(nullptr, nullptr, 0);
    const double again = moves();
    oc_begin(lat, lon, 90, 300, 150, 9000);
    const double begun = moves();
    oc_reset(LAT, LON, HDG);
    oc_step(500);
    std::printf("  the highest wave of forty places: %.2f m; %.2f over a host's ground; %.2f once it is gone; %.2f in a flight begun on a host's Earth; %.2f after a reset\n", ours, hosts, again, begun, moves());
    CHECK(ours > 0.5 && hosts == 0 && again == ours && begun == 0 && moves() == ours, "%.2f, %.2f, %.2f, %.2f", ours, hosts, again, begun);
    CHECK(oc_sea_out()[OC_SEA_NEAR] == 0 && oc_sea_out()[OC_SEA_HEIGHT] == 0 && std::fabs(oc_sea_out()[OC_SEA_OVER] - oc_out()[OC_ALT]) < 1e-6, "17C is in the sea");
}

// ---- solid ---------------------------------------------------------------------------------------------------------

void aCraftInItIsAWreck() {
    fresh();
    int struck = 0, clear = 0, wheels = 0, n = 0;
    double worst = 0;
    for (int i = 0; i < 60; ++i) {
        Dice d(50 + i);
        const double x = d(-40000, 40000), y = d(-40000, 20000), t = d(1000, 60000), course = d(0, 2 * oc::PI);
        const double at = oc_sea_level_at(x, y, std::llround(t / OC_DT) * OC_DT);
        const auto sits = [&](double off, int gear, bool flown) {   // the craft so far over the water, by its lowest part, level at 200 m/s: whether it is a wreck there and then, or a step on
            double h = at + 6;
            for (int k = 0; k < 6; ++k) { put(x, y, h, 200, course, 0, 0, 9000, t); oc::g.gear = oc::hands.gearDown = gear; h += off - dry(oc::g); }
            put(x, y, h, 200, course, 0, 0, 9000, t);
            oc::g.gear = oc::hands.gearDown = gear;
            worst = std::fmax(worst, std::fabs(dry(oc::g) - off));
            if (!flown) return oc::seaTakes(oc::g);
            oc_step(1);
            return oc::g.crashed != 0;
        };
        struck += sits(-0.6, 0, false) && sits(-1.6, 0, true);
        clear += !sits(-0.4, 0, false) && !sits(1.9, 0, true);
        wheels += sits(-0.1, 1, false) && sits(-1.1, 1, true) && !sits(0.1, 1, false) && !sits(1.9, 1, true);
        ++n;
    }
    std::printf("  of %d places: a wing or its belly six tenths of a metre in the water a wreck in %d, four tenths, a crest cut, in none in %d; its wheels a hand's breadth in it, and out, %d\n", n, struck, clear, wheels);
    CHECK(worst < 0.01, "not where the test put it, by %.3f m", worst);
    CHECK(struck == n && clear == n && wheels == n, "%d, %d, %d of %d", struck, clear, wheels, n);
}

void thrownAboutOverIt() {
    for (int on = 0; on < 2; ++on) {
        Tally f;
        for (int i = 0; i < (on ? 160 : 30); ++i) {
            Dice d(4000 + i);
            put(d(-60000, 60000), d(-60000, 30000), d(40, 260), d(70, 340), d(0, 2 * oc::PI), 0, d(-1, 1), d(5000, 30000), d(1000, 70000));
            if (i % 4 == 0) oc_tv(1);
            oc_guard(on);
            Child child;
            const int was = f.crashed;
            fly(f, 40, [&](double at) { child.plays(d, at); });
            if (on && f.crashed > was) std::printf("  flight %d wrecked at %.1f s, hopeless %d\n", i, f.minutes * 60, oc::g.guard.hopeless);
        }
        say(on ? "a child at the keys over it, with the guard" : "a child at the keys over it, without", f);
        if (on) CHECK(f.crashed == 0 && f.wet == 0, "%d wrecked, %d wet", f.crashed, f.wet);
        else CHECK(f.crashed >= 15, "only %d of %d went in: the test asks nothing", f.crashed, f.flights);
    }
}

void heldDownAtIt() {   // the stick forward for two minutes, wheels up and wheels down
    Tally f;
    for (int i = 0; i < 16; ++i) {
        Dice d(80 + i);
        put(d(-60000, 60000), d(-60000, 30000), d(60, 400), d(90, 300), d(0, 2 * oc::PI), 0, 0, 24000, d(1000, 70000));
        oc::g.gear = oc::hands.gearDown = i % 2;
        oc_guard(1);
        const double lever = i % 3 == 0 ? 1 : i % 3 == 1 ? 0.45 : 0.1;
        fly(f, 120, [&](double) { oc::hands.pitch = -1; oc::hands.throttle = lever; });
    }
    say("the stick held forward over it", f);
    CHECK(f.crashed == 0 && f.wet == 0, "%d wrecked, %d wet", f.crashed, f.wet);
    CHECK(f.least < 9, "never nearer than %.1f m: it is kept off more than it need be", f.least);
    // what that rests on, for no flight meets the highest crest there can be: the level it takes the sea for and what it keeps over any ground are together more
    const double kept = oc::seaKept(gulf().u * oc::RE, 0), keeps = 3.0;
    oc::writeOut();
    CHECK(kept + keeps > oc_sea_out()[OC_SEA_MOST] + 0.3 && oc_guard_out()[OC_GUARD_KEEP_M] >= keeps, "%.2f and %.2f under a crest of %.2f", kept, oc_guard_out()[OC_GUARD_KEEP_M], oc_sea_out()[OC_SEA_MOST]);
    // let down onto it as onto a runway, on its wheels, with a steady hand: a landing anywhere else, and none here
    Tally g;
    for (int i = 0; i < 12; ++i) {
        Dice d(300 + i);
        const double sinks = d(0.8, 3.5), speed = d(72, 100), from = d(15, 40);
        put(d(-60000, 60000), d(-60000, 30000), from, speed, d(0, 2 * oc::PI), 0, 0, 6000, d(1000, 70000));
        oc::g.gear = oc::hands.gearDown = 1;
        oc_guard(1);
        fly(g, 45, [&](double at) { level(from - sinks * at, speed); });
    }
    say("let down onto it on its wheels", g);
    CHECK(g.crashed == 0 && g.wet == 0 && g.taken == g.flights, "%d wrecked, %d wet, taken in %d", g.crashed, g.wet, g.taken);
}

// Ten metres over it at two hundred metres a second, on purpose, by a hand that can: a stunt, and nobody's business.
void lowOverItIsThePilots() {
    Tally f;
    double mean = 0;
    for (int i = 0; i < 18; ++i) {
        Dice d(600 + i);
        const double h = 10 + i % 3, speed = 130 + 25.0 * (i % 7);
        put(d(-60000, 60000), d(-60000, 30000), h, speed, d(0, 2 * oc::PI), 0, 0, 12000, d(1000, 70000));
        oc_guard(1);
        fly(f, 40, [&](double) { level(h, speed); mean += oc_out()[OC_ALT]; });
    }
    say("level ten to twelve metres over it", f);
    CHECK(f.crashed == 0 && f.wet == 0 && f.taken == 0, "%d wrecked, %d wet, taken in %d", f.crashed, f.wet, f.taken);
    CHECK(f.least < 6.5, "never nearer than %.1f m", f.least);
}

// The same hands from the same place: in one go, in pieces with everything read between, and after another flight, the same to the bit.
void itsReplays() {
    const auto flown = [](int piece, bool other) {
        fresh();
        if (other) { oc_reset(LAT, LON, HDG); oc_step(700); }
        put(3000, -8000, 60, 180, 1.0, 0, 0, 15000, 12000);
        oc_guard(1);
        Dice d(5);
        std::vector<unsigned> marks;   // the flight's hash, and the water's own readouts, for the flight alone would not tell
        for (int k = 0; k < 60; ++k) {
            oc::hands.pitch = d.stop();
            oc::hands.roll = d.stop();
            oc::hands.throttle = d.u();
            for (int left = 50; left > 0; left -= piece) { oc_step(std::min(piece, left)); if (piece < 50) { oc::writeOut(); oc_sea_at(28.8, -94.5); } }
            marks.push_back(oc_hash());
            unsigned h = 2166136261u;
            oc::hashDoubles(h, oc_sea_out(), oc_sea_out_len());
            marks.push_back(h);
        }
        return marks;
    };
    const auto a = flown(50, false), b = flown(7, false), c = flown(50, true);
    CHECK(a == b && a == c, "the marks part");
    CHECK(oc::g.crashed == 0 && oc_sea_out()[OC_SEA_NEAR] == 1 && std::fabs(oc_sea_out()[OC_SEA_HEIGHT]) > 0.001, "it was not flown over the sea at all");
}

// Low over it in late light, the platform ahead; left alone it goes on as it is; and the crew, asked, flies it home from there.
void theStartPoint() {
    oc_reset(LAT, LON, HDG);
    CHECK(oc_scene(OC_SCENE_GULF) == 1, "there is none");
    const double* o = oc_out();
    const double* w = oc_sea_out();
    const State& s = oc::g;
    const V3 up = oc::unit(s.r), sun = oc::sunEci;
    const double high = std::asin(oc::dot(up, sun)) / D2R, alt = o[OC_ALT], tas = o[OC_TAS], hdg = o[OC_HDG_DEG], away = std::hypot(w[OC_SEA_X], w[OC_SEA_Y]), to = std::fmod(std::atan2(-w[OC_SEA_X], -w[OC_SEA_Y]) / D2R + 360, 360);
    const V3 east = oc::unit(oc::cross(V3{0, 0, 1}, up)), north = oc::cross(up, east);
    const double sunAt = std::fmod(std::atan2(oc::dot(sun, east), oc::dot(sun, north)) / D2R + 360, 360);
    std::printf("  %.1f m over the sphere at %.1f m/s, heading %.1f, the platform %.1f km off at %.1f degrees; the Sun %.1f degrees up at %.1f\n", alt, tas, hdg, away / 1000, to, high, sunAt);
    CHECK(std::fabs(alt - 50) < 0.1 && std::fabs(tas - 200) < 0.1 && std::fabs(hdg - to) < 2 && away > 5000 && away < 15000, "%.1f m, %.1f m/s, %.1f km", alt, tas, away / 1000);
    CHECK(high > 5 && high < 13, "the Sun is %.1f degrees up: that is no late light", high);
    CHECK(o[OC_AUTO] == OC_AUTO_OFF && o[OC_GEAR] == 0 && w[OC_SEA_NEAR] == 1 && o[OC_CRASHED] == 0, "flown by %.0f", o[OC_AUTO]);
    double worst = 0;
    for (int i = 0; i < 500; ++i) { oc_step(1); worst = std::fmax(worst, std::fabs(o[OC_G] - 1)); }
    std::printf("  ten seconds with the hands off: %+.3f m, %+.3f m/s, %+.3f degrees, within %.4f of one g\n", o[OC_ALT] - alt, o[OC_TAS] - tas, o[OC_HDG_DEG] - hdg, worst);
    CHECK(std::fabs(o[OC_ALT] - alt) < 1 && std::fabs(o[OC_TAS] - tas) < 0.3 && std::fabs(o[OC_HDG_DEG] - hdg) < 0.05 && worst < 0.01 && o[OC_CRASHED] == 0, "%+.2f m, %+.2f m/s", o[OC_ALT] - alt, o[OC_TAS] - tas);
    oc_scene(OC_SCENE_GULF);
    oc_auto(OC_AUTO_RETURN);
    const double from = o[OC_T];
    while (o[OC_T] - from < 5000 && o[OC_CRASHED] == 0 && oc_return_out()[OC_RET_STOPPED] == 0) oc_step(10);
    std::printf("  the crew, asked to fly it home: %s after %.0f s, %.1f t left\n", oc_return_out()[OC_RET_STOPPED] > 0 ? "stopped on 17C" : o[OC_CRASHED] > 0 ? "wrecked" : "still flying", o[OC_T] - from, o[OC_PROP] / 1000);
    CHECK(oc_return_out()[OC_RET_STOPPED] > 0 && o[OC_CRASHED] == 0, "it did not get there");
}

// ---- the great wave ------------------------------------------------------------------------------------------------

const double SHORE = OC_GULF_SHORE_DEG * D2R;
void shoreward(double along, double aside, double* x, double* y) { *x = along * std::sin(SHORE) + aside * std::cos(SHORE); *y = along * std::cos(SHORE) - aside * std::sin(SHORE); }

// In the deep: the third-order solitary wave's profile and pace, worked out here again; one hill, without a jump, the same all the way in.
void theGreatWaveGoesAsOneDoes() {
    oc_reset(LAT, LON, HDG);
    CHECK(oc_wave(1200) == 1, "it is not let go");
    const double e = OC_GREAT_M / OC_GULF_DEPTH_M, pace = std::sqrt(oc::G0 * OC_GULF_DEPTH_M * (1 + e - e * e / 20 - 3 * e * e * e / 70)), length = OC_GULF_DEPTH_M / (std::sqrt(0.75 * e) * (1 - 5 * e / 8 + 71 * e * e / 128));
    const auto top = [](double t, double from, double to) {   // where its crest is, at the middle, and how high
        double at = from, high = -1e9;
        for (double s = from; s <= to; s += 1) { const double h = oc_wave_at(s, 0, t); if (h > high) { high = h; at = s; } }
        return std::pair<double, double>(at, high);
    };
    const auto a = top(600, -pace * 600 - 400, -pace * 600 + 400), b = top(1200, -400, 400), c = top(1800, pace * 600 - 400, pace * 600 + 400);
    std::printf("  its crest goes at %.2f and %.2f m/s, where water %.0f m deep has it at %.2f; %.1f m high, then %.1f, then %.1f\n", (b.first - a.first) / 600, (c.first - b.first) / 600, OC_GULF_DEPTH_M, pace, a.second, b.second, c.second);
    CHECK(std::fabs((b.first - a.first) / 600 - pace) < 0.01 && std::fabs((c.first - b.first) / 600 - pace) < 0.01, "%.3f, %.3f, not %.3f", (b.first - a.first) / 600, (c.first - b.first) / 600, pace);
    CHECK(std::fabs(a.second - b.second) < 0.01 && std::fabs(b.second - c.second) < 0.01 && b.second > OC_GREAT_M && b.second < 1.08 * OC_GREAT_M, "%.2f, %.2f, %.2f m", a.second, b.second, c.second);
    // its back, where no trough lies, is the profile
    double off = 0;
    for (double x = 0; x < 900; x += 10) {
        const double u = x / length, s2 = 1 / (std::cosh(u) * std::cosh(u)), t2 = 1 - s2, want = s2 - 0.75 * e * s2 * t2 + e * e * (0.625 * s2 * t2 - 1.2625 * s2 * s2 * t2);
        off = std::fmax(off, std::fabs(oc_wave_at(b.first - x, 0, 1200) / b.second - want));
    }
    CHECK(off < 0.002, "its back is off the third order's by %.4f of its height", off);
    double steep = 0, low = 0, lowAt = 0, jump = 0, before = oc_wave_at(-3000, 0, 1200), slope = 0;
    for (double s = -2999; s < 5000; s += 1) {
        const double h = oc_wave_at(s, 0, 1200);
        if (s > -2990) jump = std::fmax(jump, std::fabs(h - before - slope));
        slope = h - before;
        steep = std::fmax(steep, std::fabs(slope));
        if (h < low) { low = h; lowAt = s; }
        before = h;
    }
    std::printf("  no steeper than %.2f; before it the sea stands %.1f m low, most of all %.0f m ahead of its crest, %.0f s before that comes\n", steep, -low, lowAt - b.first, (lowAt - b.first) / pace);
    CHECK(steep > 0.35 && steep < 0.6 && jump < 0.01, "%.3f steep, its slope jumps by %.4f", steep, jump);
    CHECK(low < -0.9 * OC_GREAT_DRAW_M && low > -1.1 * OC_GREAT_DRAW_M && lowAt - b.first > 700 && lowAt - b.first < 1600, "%.1f m, %.0f m ahead", low, lowAt - b.first);
    // from side to side: whole in the middle, gone at its ends, the middle ahead
    CHECK(oc_wave_at(b.first, OC_GREAT_GONE_M, 1200) == 0 && oc_wave_at(b.first, -OC_GREAT_GONE_M, 1200) == 0, "it does not end");
    double aside = -1e9, high = 0;
    for (double s = -900; s < 100; s += 1) if (oc_wave_at(s, 6000, 1200) > high) { high = oc_wave_at(s, 6000, 1200); aside = s; }
    CHECK(b.first - aside > 250 && b.first - aside < 550 && high > 60, "6 km to the side it is %.0f m high and %.0f m behind", high, b.first - aside);
}

void itComesWhenItIsToldTo() {
    oc_reset(LAT, LON, HDG);
    oc_step(1000);
    const unsigned none = oc_hash();
    CHECK(oc_sea_out()[OC_SEA_WAVE] == 0 && oc_wave_at(0, 0, 20) == 0, "there is one before any is let go");
    const double bad[] = {-5, 1, 29.9, 3601, 1e9, NAN, INFINITY, -INFINITY};
    for (double b : bad) CHECK(oc_wave(b) == 0 && oc_hash() == none, "%g s: taken", b);
    CHECK(oc_wave(300) == 1 && oc_hash() != none, "300 s: refused, or in no hash");
    CHECK(std::fabs(oc_sea_out()[OC_SEA_WAVE_ETA] - 300) < 1e-9, "%.3f s", oc_sea_out()[OC_SEA_WAVE_ETA]);
    double rise = 0, before = 0;
    for (int i = 0; i <= 60; ++i) {   // out of the sea, by itself and without a start
        const double h = oc_sea_out()[OC_SEA_WAVE_HIGH];
        rise = std::fmax(rise, h - before);
        before = h;
        oc_step(50);
    }
    const double most = oc_sea_out()[OC_SEA_MOST];
    std::printf("  let go 300 s before it is to come, it stands %.1f m high after a minute, rising at %.1f m/s at the most; none may stand over %.0f m now\n", before, rise, most);
    CHECK(std::fabs(before - OC_GREAT_M) < 0.01 && rise < 8, "%.1f m, %.1f m/s", before, rise);
    double high = 0, when = 0;   // and at the platform its crest is there when it was said, to the second
    for (double t = 250; t < 380; t += 0.1) { const double h = oc_sea_level_at(0, 0, t); if (h > high) { high = h; when = t; } }
    CHECK(std::fabs(when - 320) < 1.5 && high < most, "%.1f m at %.1f s", high, when);
    double soon = 0;
    for (double t = 300; t < 320; t += 0.1) if (oc_wave_at(0, 0, t) < 30) soon = t;
    std::printf("  at the platform: %.1f m, at %.1f s; it is over thirty metres, a deck's height, %.1f s before that\n", high, when, 320 - soon);
    CHECK(oc_wave(0) == 1 && oc_hash() == [] { State s = oc::g; oc_reset(LAT, LON, HDG); oc_step(1000 + 61 * 50); const unsigned h = oc_hash(); oc::g = s; return h; }(), "taken away, something of it is left");
    oc_wave(300);
    oc_reset(LAT, LON, HDG);
    CHECK(oc_sea_out()[OC_SEA_WAVE] == 0 && oc_sea_out()[OC_SEA_MOST] < 6, "a new flight begins with it");
}

void itBreaksOnTheShore() {
    oc_reset(LAT, LON, HDG);
    oc_wave(30);
    double before = 0, last = 0, tallest = 0, high = 0, steepest = 0, atBeach = 0, highAtBeach = 0, slowest = 99;
    const double start = 30;
    double spent = 0;
    for (double t = 60; t < 6000; t += 2) {
        // its crest by looking for it, from where it was
        double at = before, top = -1;
        for (double s = before; s < before + 220; s += 1) { const double h = oc_wave_at(s, 0, t); if (h > top) { top = h; at = s; } }
        if (t == 60) { top = -1; for (double s = 0; s < 4000; s += 1) { const double h = oc_wave_at(s, 0, t); if (h > top) { top = h; at = s; } } }
        if (top <= 0.01) { spent = t; break; }
        const double pace = (at - before) / 2;
        if (t > 62 && at < OC_GULF_SHORE_M) slowest = std::fmin(slowest, pace);
        CHECK(t < 64 || at > before, "it goes back at %.0f s", t);
        double steep = 0;
        for (double s = at; s < at + 400; s += 1) steep = std::fmax(steep, oc_wave_at(s, 0, t) - oc_wave_at(s + 1, 0, t));
        if (at < 49000) CHECK(steep < 0.6 && std::fabs(top - 111.5) < 1, "%.1f m and %.2f steep, %.0f m from the shore", top, steep, OC_GULF_SHORE_M - at);
        if (top > tallest) { tallest = top; high = at; }
        steepest = std::fmax(steepest, steep);
        if (atBeach == 0 && at >= OC_GULF_SHORE_M) { atBeach = t - start; highAtBeach = top; }
        before = at;
        last = at;
    }
    std::printf("  highest %.0f m, %.1f km from the beach; as steep as %.2f; on the beach %.1f min after the platform, %.0f m high; spent %.1f km inland after %.1f min; never slower at sea than %.1f m/s\n", tallest, (OC_GULF_SHORE_M - high) / 1000, steepest, atBeach / 60, highAtBeach,
                (last - OC_GULF_SHORE_M) / 1000, (spent - start) / 60, slowest);
    CHECK(tallest > 120 && tallest < 135 && high > 50000 && high < 55000, "%.0f m at %.0f", tallest, high);
    CHECK(steepest > 0.9, "%.2f: it does not steepen", steepest);
    CHECK(highAtBeach > 18 && highAtBeach < 32 && atBeach > 1000 && atBeach < 1700, "%.0f m at %.0f s", highAtBeach, atBeach);
    CHECK(spent > 0 && last < OC_GULF_SHORE_M + 15000 && slowest > 10 && slowest < 40, "spent at %.0f s, %.0f m; %.1f m/s", spent, last, slowest);
}

// The water it passes is lifted and carried on: the small waves are where that water was, so they are drawn together on its face and are as they were, further on, behind it.
void theOtherWavesRideOnIt() {
    oc_reset(LAT, LON, HDG);
    oc_wave(1000);
    double worst = 0, moved = 0;
    const double e = 296;   // m: the wave's own volume over the depth
    for (int i = 0; i < 400; ++i) {
        const double s = -2500 - 4.0 * i, aside = 30.0 * (i % 7) - 90;   // well behind it, and near its middle
        double x, y, u, v;
        shoreward(s, aside, &x, &y);
        const double with = oc_sea_level_at(x, y, 1000) - oc_wave_at(s, aside, 1000);
        double best = 1e9, by = 0;
        for (double back = 200; back < 420; back += 1) {
            shoreward(s - back, aside, &u, &v);
            const oc::SeaState was = oc::g.sea;
            oc::g.sea.wave = 0;
            const double off = std::fabs(oc_sea_level_at(u, v, 1000) - with);
            oc::g.sea = was;
            if (off < best && std::fabs(back - 353) < 12) { best = off; by = back; }
        }
        worst = std::fmax(worst, best);
        moved += by / 400;
    }
    std::printf("  behind it the other waves are those that were %.0f m back, to %.3f m (its volume over the depth is %.0f m)\n", moved, worst, e);
    CHECK(worst < 0.12 && std::fabs(moved - e) < 0.25 * e, "%.3f m, %.0f m", worst, moved);
}

// Whoever flies at it, before it, along it or all but stands before it, by hands that do not know it is there.
struct Before { const char* name; double x0, x1, h0, h1, v0, v1, way0, way1; bool child; };   // m ahead of its crest; m up; m/s; the course from the way it goes, rad
int byTheWave(const Before& c, int on, int n, Tally* f) {
    int begun = 0;
    for (int i = 0; f->flights < n && i < 4 * n; ++i) {
        Dice d(9000 + i);
        const double eta = d(-300, 400), aside = d(-4000, 4000), before = d(c.x0, c.x1), h = d(c.h0, c.h1), speed = d(c.v0, c.v1), course = SHORE + d(c.way0, c.way1), t = 20000 + d(0, 40000);
        double x, y;
        shoreward(-49.85 * eta + before, aside, &x, &y);
        put(x, y, h, speed, course, 0, 0, d(3000, 25000), t);
        oc::g.sea = {1, t - 900, t + eta};
        if (speed < 55) oc_tv(1);
        State s = oc::g;
        s.guard.on = 1;
        if (dry(oc::g) < 6 || oc::guardLook(s) < 4) continue;   // no way out from where it begins
        ++begun;
        oc_guard(on);
        Child child;
        const int was = f->crashed;
        fly(*f, 50, [&](double at) { if (c.child) child.plays(d, at); else if (speed > 55) level(h, speed); else { oc::hands.pitch = 0; oc::hands.throttle = 0.55; } });
        if (on && f->crashed > was) std::printf("  flight %d wrecked, %.0f m from its crest, hopeless %d\n", i, oc_sea_out()[OC_SEA_WAVE_AWAY], oc::g.guard.hopeless);
    }
    return begun;
}
void against(const Before* cases, int count, int n) {
    for (int k = 0; k < count; ++k) {
        Tally with, without;
        byTheWave(cases[k], 1, n, &with);
        byTheWave(cases[k], 0, n / 2, &without);
        char words[96];
        std::snprintf(words, sizeof words, "%s, with the guard", cases[k].name);
        say(words, with);
        std::snprintf(words, sizeof words, "%s, without", cases[k].name);
        say(words, without);
        CHECK(with.crashed == 0 && with.wet == 0 && with.flights >= n * 2 / 3, "%s: %d wrecked, %d wet, of %d", cases[k].name, with.crashed, with.wet, with.flights);
        CHECK(without.crashed >= 1, "%s: none of %d went in without it: the test asks nothing", cases[k].name, without.flights);
    }
}
void norIntoTheGreatWave() {
    const Before cases[] = {{"flown at it", 1500, 6000, 15, 90, 60, 330, 2.7, 3.6, false}, {"flown through it from behind", -6000, -1500, 15, 90, 80, 330, -0.4, 0.4, false},
                            {"before it, slower than it", 500, 2500, 12, 60, 30, 48, -0.6, 0.6, false}, {"along it", 100, 900, 20, 120, 70, 250, 1.2, 1.9, false}, {"all but still before it", 600, 3000, 10, 60, 0.5, 20, 0, 6.28, false}};
    against(cases, 5, 24);
}
void thrownAboutByIt() {
    const Before cases[] = {{"a child at the keys before it", 200, 2500, 40, 250, 70, 300, 0, 6.28, true}, {"a child at the keys over it", -900, 400, 130, 300, 70, 300, 0, 6.28, true}};
    against(cases, 2, 40);
}

void theWaveReplays() {
    const auto flown = [](int piece) {
        put(3000, -8000, 160, 180, SHORE + oc::PI, 0, 0, 15000, 12000);
        oc_wave(120);
        oc_guard(1);
        Dice d(5);
        std::vector<unsigned> marks;
        for (int k = 0; k < 90; ++k) {
            oc::hands.pitch = d.stop();
            oc::hands.roll = d.stop();
            oc::hands.throttle = d.u();
            for (int left = 50; left > 0; left -= piece) {
                oc_step(std::min(piece, left));
                if (piece < 50) { oc_wave_at(500, 5, oc::timeOf(oc::g) + 40); oc_sea_at(28.8, -94.5); }   // asked for other times and places in between
            }
            unsigned h = oc_hash();
            oc::hashDoubles(h, oc_sea_out(), oc_sea_out_len());
            marks.push_back(h);
        }
        return marks;
    };
    CHECK(flown(50) == flown(7), "the marks part");
    CHECK(oc::g.crashed == 0 && oc_sea_out()[OC_SEA_WAVE] == 1, "the flight was not by the wave");
    // every field of its state is in the hash
    const unsigned h = oc_hash();
    int told = 0;
    { State s = oc::g; oc::g.sea.waveAt += 1; told += oc_hash() != h; oc::g = s; oc::g.sea.waveFrom += 1; told += oc_hash() != h; oc::g = s; oc::g.sea.wave = 0; told += oc_hash() != h; oc::g = s; }
    CHECK(told == 3, "%d of 3 fields in the hash", told);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"the_waves_go_as_deep_water_goes", theWavesGoAsDeepWaterGoes},
    {"the_surface_they_make", theSurfaceTheyMake},
    {"the_same_everywhere_it_is_built", theSameEverywhereItIsBuilt},
    {"still_everywhere_else", stillEverywhereElse},
    {"a_craft_in_it_is_a_wreck", aCraftInItIsAWreck},
    {"thrown_about_over_it", thrownAboutOverIt},
    {"held_down_at_it", heldDownAtIt},
    {"low_over_it_is_the_pilots", lowOverItIsThePilots},
    {"its_replays", itsReplays},
    {"the_start_point", theStartPoint},
    {"the_great_wave_goes_as_one_does", theGreatWaveGoesAsOneDoes},
    {"it_comes_when_it_is_told_to", itComesWhenItIsToldTo},
    {"it_breaks_on_the_shore", itBreaksOnTheShore},
    {"the_other_waves_ride_on_it", theOtherWavesRideOnIt},
    {"nor_into_the_great_wave", norIntoTheGreatWave},
    {"thrown_about_by_it", thrownAboutByIt},
    {"the_wave_replays", theWaveReplays},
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
