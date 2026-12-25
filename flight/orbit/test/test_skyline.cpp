// What stands on the Earth (orbit_skyline.h) is solid, and the guard keeps a craft off it: towers, at them, between them and among them, and a
// host's hills. How far the craft is from a wall is measured here from the numbers oc_towers gives, by nothing of the guard's own. MIT.
//
// TEST: the_towers_there_are
// TEST: a_tower_is_solid
// TEST: not_into_a_tower
// TEST: between_them_is_the_pilots
// TEST: thrown_about_among_them
// TEST: slowly_among_them
// TEST: what_it_promises_there
// TEST: it_says_so_before
// TEST: over_the_treetops
// TEST: nor_into_a_hill
// TEST: standing_on_a_hill
// TEST: no_hills_change_nothing

#include "../core/orbit_core.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_skyline.h"
#include "../core/orbit_tv.h"
#include "../core/internal.h"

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
const int FIRST[] = {0, 74, 110}, COUNT[] = {74, 36, 26};   // Dallas, Fort Worth, Las Colinas

struct Dice {
    unsigned long long a;
    explicit Dice(unsigned long long n) : a(n * 0x9E3779B97F4A7C15ull + 1) {}
    double u() { a ^= a >> 12; a ^= a << 25; a ^= a >> 27; return (double)((a * 0x2545F4914F6CDD1Dull) >> 11) / 9007199254740992.0; }
    double operator()(double p, double q) { return p + (q - p) * u(); }
    double stop() { const double x = u(); return x < 0.33 ? -1 : x < 0.66 ? 0 : 1; }
};

std::vector<double> towers;
const double* tower(int i) { return &towers[(size_t)i * OC_TOWER_FIELDS]; }
double top(const double* t) { return t[OC_TOWER_TALL] - (t[0] * t[0] + t[1] * t[1]) / (2 * oc::RE); }   // over the start point's level

// The outermost points of the craft's drawing, as deck.cpp has them.
const V3 HARD[] = {{18, 0, 0}, {15.5, 0, 0.5}, {10.6, 0, -1.7}, {9, 0, 1.25}, {0, 0, 1.25}, {-12, 0, 1.25}, {-2, 0, -2.1}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05},
                   {-14, -9, 0.6}, {-14, 9, 0.6}, {-2.3, -4.5, 0.6}, {-2.3, 4.5, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}};
V3 fixed(const State& s, V3 x) {   // Earth-fixed
    const double th = oc::WE * oc::timeOf(s), c = std::cos(th), n = std::sin(th);
    return {c * x.x + n * x.y, -n * x.x + c * x.y, x.z};
}
// The least way from any of them to a wall or a roof, under nought inside; and to the ground, or whatever `hills` says that is.
double hills(double lat, double lon, void*);
double clear(const State& s, double* ground, bool hilly = false) {
    double best = 1e9;
    *ground = 1e9;
    for (const V3& h : HARD) {
        const V3 p = fixed(s, s.r + oc::rot(s.q, h));
        const double x = oc::dot(p, oc::site.e), y = oc::dot(p, oc::site.n), z = oc::dot(p, oc::site.u) - oc::RE, r = oc::norm(p);
        *ground = std::fmin(*ground, r - oc::RE - (hilly ? hills(std::asin(p.z / r) / D2R, std::atan2(p.y, p.x) / D2R, nullptr) : 0));
        for (size_t i = 0; i < towers.size() / OC_TOWER_FIELDS; ++i) {
            const double* t = tower((int)i);
            const double dx = x - t[0], dy = y - t[1];
            if (dx * dx + dy * dy > 1e6) continue;
            const double c = std::cos(t[OC_TOWER_TURN]), n = std::sin(t[OC_TOWER_TURN]);
            const double u = std::fabs(c * dx + n * dy) - t[OC_TOWER_WIDE] / 2, v = std::fabs(-n * dx + c * dy) - t[OC_TOWER_DEEP] / 2, w = z - top(t);
            const double a = std::fmax(u, 0), b = std::fmax(v, 0), d = std::fmax(w, 0);
            best = std::fmin(best, std::sqrt(a * a + b * b + d * d) + std::fmin(0.0, std::fmax(u, std::fmax(v, w))));
        }
    }
    return best;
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
        towers.resize((size_t)oc_towers(nullptr, 0) * OC_TOWER_FIELDS);
        oc_towers(towers.data(), (int)(towers.size() / OC_TOWER_FIELDS));
    }
    return s;
}

// In the air x m east and y m north of the start point and h m over the sphere, on a course by the start point's own north, the wings rolled by `bank`.
void put(double x, double y, double h, double speed, double course, double path, double bank, double prop) {
    oc::g = fresh();
    oc::hands = oc::Controls{};
    State& s = oc::g;
    s.prop = prop;
    s.thr = 0.5;
    s.gear = 0;
    s.onGround = 0;
    s.w = {0, 0, 0};
    const V3 up = oc::unit(oc::site.u * oc::RE + oc::site.e * x + oc::site.n * y), e = oc::unit(oc::site.e - up * oc::dot(oc::site.e, up)), n = oc::cross(up, e);
    const V3 ahead = e * std::sin(course) + n * std::cos(course), way = ahead * std::cos(path) + up * std::sin(path);
    const V3 lift = oc::rotateAbout(up * std::cos(path) - ahead * std::sin(path), way, bank), right = oc::cross(way, lift);
    const double attack = std::fmin(0.2, oc::G0 * (oc::M_DRY + prop) / (0.6 * speed * speed * oc::S_REF * 2.4)), ca = std::cos(attack), sa = std::sin(attack);
    s.r = up * (oc::RE + h);
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + way * speed;
    s.q = oc::fromAxes(way * ca + lift * sa, right, way * sa - lift * ca);
}
// Toward the middle of a tower from so far away.
void putAt(const double* t, double away, double aside, double h, double speed, double course, double prop) {
    put(t[0] - std::sin(course) * away + std::cos(course) * aside, t[1] - std::cos(course) * away - std::sin(course) * aside, h, speed, course, 0, 0, prop);
}

// A steady hand: level at a height, on a speed, the wings level.
void level(double h, double speed) {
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
// A child at the keys: something else every so often.
struct Child {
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
    }
};

struct Tally {
    int flights = 0, crashed = 0, inWall = 0, taken = 0;
    double wall = 1e9, ground = 1e9, minutes = 0, held = 0, longest = 0;
};
template <class Hand>
void fly(Tally& f, double secs, Hand hand, bool hilly = false) {
    State& s = oc::g;
    double wall = 1e9, held = 0;
    const int before = s.guard.saves;
    for (int k = 0; k < secs * 50 && !s.crashed; ++k) {
        hand(k * OC_DT);
        oc::stepOnce(s);
        double ground;
        wall = std::fmin(wall, clear(s, &ground, hilly));
        f.ground = std::fmin(f.ground, ground);
        held = s.guard.flying ? held + OC_DT : 0;
        f.longest = std::fmax(f.longest, held);
        f.held += s.guard.flying ? OC_DT / 60 : 0;
        f.minutes += OC_DT / 60;
    }
    ++f.flights;
    f.crashed += s.crashed != 0;
    f.inWall += wall < 0;
    f.taken += s.guard.saves > before;
    f.wall = std::fmin(f.wall, wall);
}
// Whether there was a way out where a flight was begun: a craft set down a wing's length from a wall and going at it is nobody's to save.
bool canBeSaved() {
    double ground;
    if (clear(oc::g, &ground) < 12) return false;
    State s = oc::g;
    s.guard.on = 1;
    return oc::guardLook(s) > 6;
}
void say(const char* what, const Tally& f) {
    std::printf("  %s: %d flights, %.0f minutes: %d crashed, %d in a wall; %.2f m from one at the least, %.2f m over the ground; taken in %d, held %.0f %% of the time, %.1f s at the longest\n", what, f.flights,
                f.minutes, f.crashed, f.inWall, f.wall, f.ground, f.taken, 100 * f.held / f.minutes, f.longest);
}

void theTowersThereAre() {
    fresh();
    CHECK(towers.size() / OC_TOWER_FIELDS == 136, "%d", (int)(towers.size() / OC_TOWER_FIELDS));
    CHECK(oc_towers_out_len() == 136 * OC_TOWER_FIELDS && std::memcmp(oc_towers_out(), towers.data(), towers.size() * sizeof(double)) == 0, "the two ways of asking differ");
    const char* names[] = {"Dallas", "Fort Worth", "Las Colinas"};
    const double tallest[] = {250, 165, 105};
    for (int i = 0; i < 3; ++i) {
        double high = 0, low = 1e9, near = 1e9;
        for (int k = FIRST[i]; k < FIRST[i] + COUNT[i]; ++k) {
            high = std::fmax(high, tower(k)[OC_TOWER_TALL]);
            low = std::fmin(low, tower(k)[OC_TOWER_TALL]);
            near = std::fmin(near, std::hypot(tower(k)[0], tower(k)[1]));
            for (int j = FIRST[i]; j < k; ++j) CHECK(std::hypot(tower(k)[0] - tower(j)[0], tower(k)[1] - tower(j)[1]) > 94, "two on one block: %d and %d", k, j);
        }
        std::printf("  %s: %d towers, %.0f to %.0f m, the nearest %.1f km from 17C\n", names[i], COUNT[i], low, high, near / 1000);
        CHECK(low >= 22 && high <= tallest[i] && high > 0.6 * tallest[i], "%s: %.1f to %.1f m", names[i], low, high);
        CHECK(near > 8000, "%s stands %.0f m from the runway", names[i], near);
    }
    // another start point, and back: they stand where they stand, and out of its sight there are none
    const std::vector<double> here = towers;
    oc_reset(28.5, -80.6, 90);
    CHECK(oc_towers(nullptr, 0) == 0, "%d towers in Florida", oc_towers(nullptr, 0));
    oc_reset(LAT, LON, HDG);
    CHECK(oc_towers(nullptr, 0) == 136 && std::memcmp(oc_towers_out(), here.data(), here.size() * sizeof(double)) == 0, "not the same towers again");
}

void aTowerIsSolid() {
    fresh();
    int struck = 0, over = 0, beside = 0, n = 0;
    double ground;
    for (int k = 0; k < 136; k += 5) {
        const double* t = tower(k);
        const double c = std::cos(t[OC_TOWER_TURN]), s = std::sin(t[OC_TOWER_TURN]), h = 0.5 * t[OC_TOWER_TALL] + 6;
        put(t[0], t[1], h, 100, 0, 0, 0, 9000);   // in the middle of it
        CHECK(clear(oc::g, &ground) < 0, "tower %d: not in it", k);
        oc_step(1);
        struck += oc::g.crashed;
        const double out = t[OC_TOWER_WIDE] / 2 + 10;   // past its side, wings level, a metre off
        put(t[0] + c * out, t[1] + s * out, h, 100, -t[OC_TOWER_TURN], 0, 0, 9000);
        const double off = clear(oc::g, &ground);
        oc_step(1);
        beside += !oc::g.crashed && off > 0.4 && off < 1.6;
        put(t[0], t[1], top(t) + (t[0] * t[0] + t[1] * t[1]) / (2 * oc::RE) + 6, 100, 0.3, 0, 0, 9000);   // over its roof
        oc_step(1);
        over += !oc::g.crashed && clear(oc::g, &ground) > 0;
        ++n;
    }
    std::printf("  of %d towers: in it a wreck %d, a metre from its wall none %d, over its roof none %d\n", n, struck, beside, over);
    CHECK(struck == n && beside == n && over == n, "%d, %d, %d of %d", struck, beside, over, n);
}

void notIntoATower() {
    for (int on = 0; on < 2; ++on) {
        Tally f;
        double room = 0, secs = 0;
        int met = 0;
        for (int i = 0; i < (on ? 60 : 30); ++i) {
            Dice d(i);
            const double course = d(0, 2 * oc::PI), speed = d(60, 460);
            fresh();
            const double *t = tower(FIRST[i % 3] + (int)(d.u() * COUNT[i % 3])), h = std::fmax(30, d(0.35, 0.8) * t[OC_TOWER_TALL]);
            putAt(t, speed * 7 + 500, 0, h, speed, course, d(3000, 30000));
            oc_guard(on);
            bool seen = false;
            fly(f, 9 + 1300 / speed, [&](double) {
                level(h, speed);
                if (oc::g.guard.flying && !seen) {   // how near it lets one come
                    double ground;
                    const double w = clear(oc::g, &ground);
                    if (ground > 25) { room += w; secs += w / oc_out()[OC_TAS]; ++met; }
                    seen = true;
                }
            });
        }
        say(on ? "flown at, with the guard" : "flown at, without", f);
        if (on) {
            std::printf("  taken %.0f m from the wall on the mean, %.1f s before it\n", room / std::fmax(met, 1), secs / std::fmax(met, 1));
            CHECK(f.crashed == 0 && f.inWall == 0, "%d crashed, %d in a wall", f.crashed, f.inWall);
            CHECK(met >= 8 && secs / met < 4, "taken %d times, %.1f s before the wall", met, secs / met);
        } else CHECK(f.crashed >= 10, "only %d of %d hit one: the test asks nothing", f.crashed, f.flights);
    }
}

// Down the streets, wall to wall some forty metres apart, by a hand that can: it is a stunt, and nobody's business.
void betweenThem() {
    fresh();
    const double turn = tower(0)[OC_TOWER_TURN], c = std::cos(turn), s = std::sin(turn), K = 111195;
    const double x = (-96.7995 - LON) * K * std::cos(LAT * D2R), y = (32.7815 - LAT) * K;   // the middle of Dallas
    Tally f;
    for (int i = 0; i < 24; ++i) {
        const bool north = i % 2;
        const double street = (i / 2 % 8 - 3.5) * 95, back = -1900, speed = 90 + 12.0 * (i % 13), h = 45 + 9.0 * (i % 11);
        const double u = north ? street : back, v = north ? back : street;
        put(x + u * c - v * s, y + u * s + v * c, h, speed, north ? -turn : oc::PI / 2 - turn, 0, 0, 12000);
        oc_guard(1);
        fly(f, 3800 / speed, [&](double) { level(h, speed); });
    }
    say("down the streets", f);
    CHECK(f.crashed == 0 && f.inWall == 0 && f.taken == 0, "%d crashed, %d in a wall, taken in %d", f.crashed, f.inWall, f.taken);
    CHECK(f.wall < 25, "never nearer than %.0f m: not between them at all", f.wall);
}

void thrownAboutAmongThem() {
    for (int on = 0; on < 2; ++on) {
        Tally f;
        for (int i = 0; f.flights < (on ? 48 : 24) && i < 400; ++i) {
            Dice d(700 + i);
            fresh();
            const double* t = tower(FIRST[i % 3] + (int)(d.u() * COUNT[i % 3]));
            putAt(t, d(-600, 900), d(-300, 300), d(60, 330), d(80, 330), d(0, 2 * oc::PI), d(2000, 30000));
            if (i % 4 == 0) oc_tv(1);
            if (!canBeSaved()) continue;
            oc_guard(on);
            Child child;
            fly(f, 25, [&](double at) { child.plays(d, at); });
        }
        say(on ? "a child at the keys among them, with the guard" : "a child at the keys among them, without", f);
        if (on) CHECK(f.crashed == 0 && f.inWall == 0, "%d crashed, %d in a wall", f.crashed, f.inWall);
        else CHECK(f.crashed >= 8, "only %d of %d crashed: the test asks nothing", f.crashed, f.flights);
    }
}

void slowlyAmongThem() {
    Tally f;
    for (int i = 0; f.flights < 30 && i < 300; ++i) {
        Dice d(900 + i);
        fresh();
        const double* t = tower(FIRST[i % 3] + (int)(d.u() * COUNT[i % 3]));
        putAt(t, d(0, 200), d(-200, 200), top(t) + d(40, 90), d(5, 70), d(0, 2 * oc::PI), d(2000, 30000));
        oc_tv(1);
        if (!canBeSaved()) continue;
        oc_guard(1);
        Child child;
        const int was = f.crashed;
        fly(f, 25, [&](double at) { child.plays(d, at); });
        if (f.crashed > was) std::printf("  flight %d crashed at %.1f s, hopeless %d\n", i, oc::timeOf(oc::g), oc::g.guard.hopeless);
    }
    say("slowly, on the drive", f);
    CHECK(f.crashed == 0 && f.inWall == 0, "%d crashed, %d in a wall", f.crashed, f.inWall);
}

// The clearance a look promises, against what the same recovery leaves flown by the core.
void whatItPromises() {
    std::vector<double> less;
    for (int i = 0; i < 700; ++i) {
        Dice d(i);
        fresh();
        const double* t = tower(FIRST[i % 3] + (int)(d.u() * COUNT[i % 3]));
        const double course = d(0, 2 * oc::PI), away = d(60, 900), aside = d(-60, 60);
        put(t[0] - std::sin(course) * away + std::cos(course) * aside, t[1] - std::cos(course) * away - std::sin(course) * aside, d(40, 230), d(70, 330), course, d(-0.3, 0.3), d(-1.2, 1.2), d(3000, 30000));
        State& s = oc::g;
        double ground;
        if (clear(s, &ground) < 5) continue;
        oc_guard(1);
        const double said = oc::guardLook(s);
        if (said < 0.5 || said > 60) continue;
        oc::guardTake(s, oc::localOf(s));
        double low = 1e9;
        for (int k = 0; k < 50 * 14 && s.guard.flying && !s.crashed; ++k) {
            oc::stepOnce(s);
            const double wall = clear(s, &ground);
            low = std::fmin(low, std::fmin(wall, ground));
        }
        less.push_back(said - low);
    }
    std::sort(less.begin(), less.end());
    const int n = (int)less.size(), over = (int)(less.end() - std::upper_bound(less.begin(), less.end(), 3.0));
    std::printf("  %d recoveries near a wall: in %d the core kept less than was promised by more than the 3 m in hand; at 99 %% %.1f m less\n", n, over, less[(size_t)(n * 99 / 100)]);
    CHECK(n > 60 && over <= n / 50, "%d of %d", over, n);
}

// The seconds left run out before the wall as they do over the ground, for the page to show them closing; and what it kept the craft off has a name.
void itSaysSoBefore() {
    int met = 0, warned = 0, named = 0;
    double soonest = 99, last = 0;
    for (int i = 0; i < 12; ++i) {
        Dice d(60 + i);
        fresh();
        const double *t = tower((int)(d.u() * 74)), speed = d(120, 260), h = 0.6 * t[OC_TOWER_TALL];
        if (h < 35) continue;
        putAt(t, speed * 9, 0, h, speed, d(0, 2 * oc::PI), 12000);
        oc_guard(1);
        double seen = 0, before = 99;
        for (int k = 0; k < 50 * 12 && !oc::g.crashed; ++k) {
            level(h, speed);
            oc_step(1);
            const double* o = oc_guard_out();
            if (o[OC_GUARD_FLYING] > 0.5) {
                ++met;
                named += o[OC_GUARD_OFF] == OC_GUARD_OFF_TOWER;
                warned += seen > 1;
                soonest = std::fmin(soonest, seen);
                last = std::fmax(last, before);
                break;
            }
            if (o[OC_GUARD_CLOSE] > 0) seen += OC_DT;
            before = o[OC_GUARD_LEFT];
        }
    }
    std::printf("  taken %d times: a warning of over a second before %d, the shortest %.1f s; %.2f s left at the most in the step before; %d called a tower\n", met, warned, soonest, last, named);
    CHECK(met >= 5 && warned == met && named == met, "%d, %d, %d", met, warned, named);
    CHECK(last < 0.6, "%.2f s left, and taken", last);
}

// Out of a dive with the wheels up it pulls over the trees and the houses, which stand 13 m high at the most, if not over the last twig of the tallest; on the
// field's own ground, over the ground. Who flies among them on purpose does.
void overTheTreetops() {
    for (int field = 0; field < 2; ++field) {
        Tally f;
        for (int i = 0; i < 12; ++i) {
            Dice d(40 + i);
            fresh();
            put(field ? d(-1500, 500) : d(5500, 7500), field ? d(1500, 3000) : d(8000, 16000), d(60, 200), d(90, 160), oc::PI, 0, 0, d(3000, 30000));
            oc_guard(1);
            fly(f, field ? 25 : 40, [&](double) { oc::hands.pitch = -1; oc::hands.throttle = 0.6; });
        }
        say(field ? "the stick held forward over the field" : "the stick held forward over the country", f);
        CHECK(f.crashed == 0, "%d", f.crashed);
        if (field) CHECK(f.ground < 10, "%.1f m over the field at the least", f.ground);
        else CHECK(f.ground > 9, "%.1f m over the ground at the least, among the trees", f.ground);   // the tallest are 13 m, and there are few
    }
}

// A range made up for the purpose: ridges and valleys to 1,800 m, as steep as mountains are, and a table land.
double hills(double lat, double lon, void*) {
    const double x = (lon - LON) * 93345, y = (lat - LAT) * 111195;
    if (x > 20000 && y > 20000) return 700;
    const double h = 900 + 600 * std::sin(x / 900 + 1.3 * std::sin(y / 2300)) * std::sin(y / 1300 + 0.8 * std::cos(x / 1700)) + 300 * std::sin(x / 900 + 1.3 * std::sin(y / 2300)) + 60 * std::sin(x / 310) * std::sin(y / 270);
    return h > 0 && y > 12000 && x < 0 ? h : 0;
}

void norIntoAHill() {
    for (int on = 0; on < 2; ++on) {
        Tally f;
        for (int i = 0; f.flights < (on ? 24 : 16) && i < 200; ++i) {
            Dice d(300 + i);
            fresh();
            oc_ground_by(hills, nullptr, 1900);
            const double x = d(-60000, -8000), y = d(22000, 60000);
            put(x, y, hills(LAT + y / 111195, LON + x / 93345, nullptr) + d(150, 600), d(80, 400), d(0, 2 * oc::PI), 0, 0, d(3000, 30000));
            if (i % 5 == 0) oc_tv(1);
            if (!canBeSaved()) continue;
            oc_guard(on);
            Child child;
            const int was = f.crashed;
            fly(f, 25, [&](double at) { if (i % 2) child.plays(d, at); else { oc::hands.roll = oc::clampd(-oc_out()[OC_ROLL_DEG] * 0.05, -1, 1); oc::hands.pitch = i % 4 ? 0 : -0.3; oc::hands.throttle = 0.6; oc::writeOut(); } }, true);
            if (on && f.crashed > was) std::printf("  flight %d crashed at %.1f s, hopeless %d\n", i, oc::timeOf(oc::g), oc::g.guard.hopeless);
        }
        say(on ? "through mountains, with the guard" : "through mountains, without", f);
        if (on) CHECK(f.crashed == 0 && f.ground > 0, "%d crashed, %.2f m over them at the least", f.crashed, f.ground);
        else CHECK(f.crashed >= 10, "only %d of %d crashed: the test asks nothing", f.crashed, f.flights);
    }
    oc_ground_by(nullptr, nullptr, 0);
}

void standingOnAHill() {
    fresh();
    oc_ground_by(hills, nullptr, 1900);
    put(26000, 26000, 700 + 3.2, 0.5, 0, 0, 0, 9000);
    State& s = oc::g;
    s.q = oc::fromAxes(oc::unit(oc::site.n - oc::unit(s.r) * oc::dot(oc::site.n, oc::unit(s.r))), oc::unit(oc::cross(oc::site.n, s.r)), oc::unit(s.r) * -1.0);
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r);
    s.gear = 1;
    s.thr = 0;
    oc::hands.gearDown = 1;
    oc::hands.brake = 1;
    oc_step(50 * 20);
    const double high = oc::norm(s.r) - oc::RE;
    std::printf("  on a table land 700 m high: %.2f m, on its wheels %d, crashed %d\n", high, s.onGround, s.crashed);
    CHECK(!s.crashed && s.onGround && high > 702 && high < 704, "%.2f m, crashed %d", high, s.crashed);
    oc_ground_by(nullptr, nullptr, 0);
}

void noHillsChangeNothing() {
    const auto flown = [](bool flat) {
        oc_reset(LAT, LON, HDG);
        oc_ground_by(flat ? [](double, double, void*) { return 0.0; } : (double (*)(double, double, void*)) nullptr, nullptr, 0);
        oc_step(50 * 140);
        const unsigned h = oc_hash();
        oc_ground_by(nullptr, nullptr, 0);
        return h;
    };
    const unsigned bare = flown(false), flat = flown(true);
    std::printf("  the crew's climb: %08x with no hills, %08x over a host's flat ground\n", bare, flat);
    CHECK(bare == flat, "%08x and %08x", bare, flat);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"the_towers_there_are", theTowersThereAre},
    {"a_tower_is_solid", aTowerIsSolid},
    {"not_into_a_tower", notIntoATower},
    {"between_them_is_the_pilots", betweenThem},
    {"thrown_about_among_them", thrownAboutAmongThem},
    {"slowly_among_them", slowlyAmongThem},
    {"what_it_promises_there", whatItPromises},
    {"it_says_so_before", itSaysSoBefore},
    {"over_the_treetops", overTheTreetops},
    {"nor_into_a_hill", norIntoAHill},
    {"standing_on_a_hill", standingOnAHill},
    {"no_hills_change_nothing", noHillsChangeNothing},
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
