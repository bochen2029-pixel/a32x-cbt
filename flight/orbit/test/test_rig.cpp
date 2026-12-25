// The platform in the Gulf (orbit_rig.h): solid, on legs with air under it, and a landing deck a craft stands on as on the ground; the guard keeps a
// craft off it; and the great wave goes over it. How far the craft is from a box is measured here from the numbers oc_rig_boxes_out gives, by
// nothing of the guard's own. MIT.
//
// TEST: what_it_is_made_of
// TEST: it_is_solid_and_there_is_air_under_it
// TEST: a_craft_stands_on_its_deck
// TEST: down_onto_it_and_off_its_edge
// TEST: not_into_the_platform
// TEST: thrown_about_near_it
// TEST: the_wave_takes_it
// TEST: nowhere_else

#include "../core/orbit_core.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_rig.h"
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
int boxes() { return oc_rig_boxes_out_len() / OC_BOX_FIELDS; }
// A place along and aside of the platform, as east and north of it.
void level(double along, double aside, double* x, double* y) { *x = along * std::sin(SHORE) + aside * std::cos(SHORE); *y = along * std::cos(SHORE) - aside * std::sin(SHORE); }
void putBy(double along, double aside, double h, double speed, double course, double prop, double t = 14000) {   // the course from the way to the shore
    double x, y;
    level(along, aside, &x, &y);
    put(x, y, h, speed, SHORE + course, 0, 0, prop, t);
}
// The least way from any point of the craft's outline to a box there is, under nought inside.
double off(const State& s, bool gone = false) {
    const Level g = gulf();
    const V3 along = g.e * std::sin(SHORE) + g.n * std::cos(SHORE), aside = g.e * std::cos(SHORE) - g.n * std::sin(SHORE);
    double best = 1e9;
    for (const V3& h : HARD) {
        const V3 p = fixed(s.r + oc::rot(s.q, h), oc::timeOf(s));
        const double a = oc::dot(p, along), b = oc::dot(p, aside), z = oc::norm(p) - oc::RE;
        for (int i = 0; i < boxes(); ++i) {
            const double* o = box(i);
            if (o[OC_BOX_KIND] != OC_RIG_LEG && (o[OC_BOX_KIND] == OC_RIG_LEFT) != gone) continue;
            const double u = std::fabs(a - o[OC_BOX_ALONG]) - o[OC_BOX_LONG] / 2, v = std::fabs(b - o[OC_BOX_ASIDE]) - o[OC_BOX_WIDE] / 2, w = std::fmax(z - o[OC_BOX_TOP], o[OC_BOX_LOW] - z);
            const double x = std::fmax(u, 0), y = std::fmax(v, 0), q = std::fmax(w, 0);
            best = std::fmin(best, std::sqrt(x * x + y * y + q * q) + std::fmin(0.0, std::fmax(u, std::fmax(v, w))));
        }
    }
    return best;
}

void whatItIsMadeOf() {
    fresh();
    int legs = 0, landing = 0;
    double top = 0, low = 1e9;
    for (int i = 0; i < boxes(); ++i) {
        const double* o = box(i);
        CHECK(o[OC_BOX_LONG] > 0 && o[OC_BOX_WIDE] > 0 && o[OC_BOX_TOP] > o[OC_BOX_LOW], "box %d has no size", i);
        const int kind = (int)o[OC_BOX_KIND];
        legs += kind == OC_RIG_LEG;
        top = std::fmax(top, o[OC_BOX_TOP]);
        if (kind == OC_RIG_LEG) CHECK(o[OC_BOX_LOW] == -OC_GULF_DEPTH_M, "leg %d stands on nothing", i);
        else low = std::fmin(low, o[OC_BOX_LOW]);
        if (kind == OC_RIG_LANDING) {
            ++landing;
            CHECK(o[OC_BOX_TOP] == OC_RIG_DECK_M && o[OC_BOX_LONG] == OC_RIG_DECK_SIDE_M && o[OC_BOX_WIDE] == OC_RIG_DECK_SIDE_M && o[OC_BOX_ALONG] == OC_RIG_DECK_ALONG_M && o[OC_BOX_ASIDE] == 0, "the deck is not where the header has it");
        } else   // nothing stands over the landing deck, nor within a wing's breadth of its seaward side and its sides
            CHECK(!(o[OC_BOX_TOP] > OC_RIG_DECK_M && std::fabs(o[OC_BOX_ALONG] - OC_RIG_DECK_ALONG_M) < (OC_RIG_DECK_SIDE_M + o[OC_BOX_LONG]) / 2 && std::fabs(o[OC_BOX_ASIDE]) < (OC_RIG_DECK_SIDE_M + o[OC_BOX_WIDE]) / 2), "box %d stands on the landing deck", i);
    }
    std::printf("  %d boxes, %d legs, to %.0f m over the sea; %.0f m of air under the lowest of its decks\n", boxes(), legs, top, low);
    CHECK(legs == 6 && landing == 1 && low >= 20 && top > 80, "%d legs, %d landing decks, %.0f m, %.0f m", legs, landing, low, top);
}

void itIsSolidAndThereIsAirUnderIt() {
    int struck = 0, n = 0;
    fresh();
    for (int i = 0; i < boxes(); ++i) {
        const double* o = box(i);
        if ((int)o[OC_BOX_KIND] == OC_RIG_LEFT) continue;
        putBy(o[OC_BOX_ALONG], o[OC_BOX_ASIDE], std::fmax(0.5 * (o[OC_BOX_LOW] + o[OC_BOX_TOP]), 12), 60, 0.3, 9000);
        CHECK(off(oc::g) < 0, "box %d: the craft is not in it", i);
        oc_step(1);
        struck += oc::g.crashed;
        ++n;
    }
    CHECK(struck == n, "%d of %d boxes are solid", struck, n);
    // under the decks from side to side, between the legs, at a hundred metres a second, by a hand that can; and over the landing deck
    int through = 0, m = 0;
    double least = 1e9;
    for (int way = 0; way < 2; ++way) for (int k = 0; k < 6; ++k) {
        const double course = way ? oc::PI : 0, aside = -4 + 1.6 * k;
        putBy(way ? 420 : -480, aside, 9.6, 100, course, 6000, 14000 + 900 * k);
        double near = 1e9;
        for (int i = 0; i < 50 * 9 && !oc::g.crashed; ++i) { ::level(9.6, 100); oc::stepOnce(oc::g); near = std::fmin(near, off(oc::g)); }
        through += !oc::g.crashed;
        least = std::fmin(least, near);
        ++m;
    }
    std::printf("  each of %d boxes a wreck to fly into; under the decks between the legs %d of %d come through, %.1f m from it at the least\n", n, through, m, least);
    CHECK(through == m && least > 1 && least < 6, "%d of %d, %.2f m", through, m, least);
}

// Set on the landing deck on its wheels, as on the ground.
void onTheDeck(double along, double aside, double over, double prop = 9000) {
    double x, y;
    level(OC_RIG_DECK_ALONG_M + along, aside, &x, &y);
    put(x, y, OC_RIG_DECK_M + 2.9 + over, 0, SHORE, 0, 0, prop, 14000);
    State& s = oc::g;
    const V3 up = oc::unit(s.r);
    const Level g = gulf();
    const V3 way = stars(g.e * std::sin(SHORE) + g.n * std::cos(SHORE), oc::timeOf(s)) * -1.0, ahead = oc::unit(way - up * oc::dot(way, up)), down = up * -1.0;   // the nose to the sea
    s.q = oc::fromAxes(ahead, oc::cross(down, ahead), down);
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r);
    s.thr = 0;
    s.gear = oc::hands.gearDown = 1;
    oc::hands.brake = 1;
}
double rig(int i) { return oc_rig_out()[i]; }

void aCraftStandsOnItsDeck() {
    for (int guard = 0; guard < 2; ++guard) {
        onTheDeck(5, -8, 0);
        oc_guard(guard);
        oc_step(50 * 30);
        std::printf("  half a minute on it, the guard %s: %.2f m over its top, %.2f m along and %.2f aside of where it was set, crashed %d\n", guard ? "on" : "off", rig(OC_RIG_ABOVE), rig(OC_RIG_ALONG) - 5, rig(OC_RIG_ASIDE) + 8, oc::g.crashed);
        CHECK(!oc::g.crashed && oc::g.onGround && rig(OC_RIG_ON_DECK) == 1 && std::fabs(rig(OC_RIG_ABOVE)) < 0.3, "%.2f m over it, on the ground %d, on the deck %.0f", rig(OC_RIG_ABOVE), oc::g.onGround, rig(OC_RIG_ON_DECK));
        CHECK(std::hypot(rig(OC_RIG_ALONG) - 5, rig(OC_RIG_ASIDE) + 8) < 0.05 && std::fabs(oc_out()[OC_PITCH_DEG]) < 2 && std::fabs(oc_out()[OC_ROLL_DEG]) < 0.5, "it slides, or leans: %.2f, %.2f", oc_out()[OC_PITCH_DEG], oc_out()[OC_ROLL_DEG]);
    }
}

void downOntoItAndOffItsEdge() {
    const double sinks[] = {1, 3, 6, 9.5};   // m/s at the touch: the gear bears up to eight
    for (double sink : sinks) {
        onTheDeck(0, 0, sink * sink / (2 * oc::G0));
        oc_step(50 * 6);
        CHECK((oc::g.crashed != 0) == (sink > 8), "let fall at %.1f m/s: crashed %d", sink, oc::g.crashed);
        if (sink < 8) CHECK(rig(OC_RIG_ON_DECK) == 1, "at %.1f m/s it did not stay on it", sink);
    }
    // rolled off its edge under power it is in the air, and no longer on it
    onTheDeck(0, 0, 0);
    oc::hands.brake = 0;
    oc::hands.throttle = 0.5;
    int left = 0;
    for (int i = 0; i < 50 * 12 && !left; ++i) { oc_step(1); left = !rig(OC_RIG_ON_DECK) && rig(OC_RIG_ALONG) < -OC_RIG_DECK_SIDE_M / 2; }
    CHECK(left && !oc::g.onGround && !oc::g.crashed, "it did not go over the edge");
    // and one under the deck is not on it
    putBy(OC_RIG_DECK_ALONG_M, 0, 12, 60, 0, 9000);
    oc_step(0);
    oc::writeOut();
    CHECK(rig(OC_RIG_ON_DECK) == 0 && rig(OC_RIG_ABOVE) < -20, "%.1f m", rig(OC_RIG_ABOVE));
}

struct Kind { const char* name; double from, to, h0, h1, v0, v1; bool child, tv; };
void flown(const Kind& c, int on, int n, Tally* f, double* near) {
    for (int i = 0; f->flights < n && i < 6 * n; ++i) {
        Dice d(500 + i);
        const double round = d(0, 2 * oc::PI), away = d(c.from, c.to), h = d(c.h0, c.h1), speed = d(c.v0, c.v1);
        putBy(-std::cos(round) * away, -std::sin(round) * away, h, speed, round + d(-0.12, 0.12) * (c.child ? 6 : 1), d(3000, 25000), 14000 + d(0, 30000));
        if (c.tv) oc_tv(1);
        State s = oc::g;
        s.guard.on = 1;
        if (off(oc::g) < 12 || dry(oc::g) < 5 || oc::guardLook(s) < 5) continue;   // no way out from where it begins
        oc_guard(on);
        Child child;
        const int was = f->crashed;
        double least = 1e9;
        fly(*f, 25, [&](double at) {
            least = std::fmin(least, off(oc::g));
            if (c.child) child.plays(d, at); else ::level(h, speed);
        });
        *near = std::fmin(*near, least);
        if (on && f->crashed > was) std::printf("  flight %d wrecked at %.1f m from it, hopeless %d\n", i, off(oc::g), oc::g.guard.hopeless);
    }
}
void notIntoThePlatform() {
    const Kind cases[] = {{"flown at it", 1200, 3000, 18, 80, 60, 330, false, false}};
    for (const Kind& c : cases) for (int on = 1; on >= 0; --on) {
        Tally f;
        double near = 1e9;
        flown(c, on, on ? 40 : 20, &f, &near);
        say(on ? "flown at it, with the guard" : "flown at it, without", f);
        std::printf("    %.2f m from a box at the least\n", near);
        if (on) CHECK(f.crashed == 0 && f.wet == 0 && near > 0, "%d wrecked, %d wet", f.crashed, f.wet);
        else CHECK(f.crashed >= 4, "only %d of %d: the test asks nothing", f.crashed, f.flights);
    }
}
void thrownAboutNearIt() {
    const Kind cases[] = {{"a child at the keys near it", 60, 700, 30, 200, 70, 300, true, false}, {"slowly, on the drive", 40, 250, 40, 160, 5, 70, true, true}};
    for (const Kind& c : cases) for (int on = 1; on >= 0; --on) {
        Tally f;
        double near = 1e9;
        flown(c, on, on ? 40 : 16, &f, &near);
        char words[96];
        std::snprintf(words, sizeof words, "%s, %s", c.name, on ? "with the guard" : "without");
        say(words, f);
        std::printf("    %.2f m from a box at the least\n", near);
        if (on) CHECK(f.crashed == 0 && f.wet == 0 && near > 0, "%s: %d wrecked, %d wet", c.name, f.crashed, f.wet);
        else CHECK(f.crashed >= 4, "%s: only %d of %d: the test asks nothing", c.name, f.crashed, f.flights);
    }
}

// The great wave goes over it: whoever stands on the deck then is lost, and after it there is no deck; the legs still stand.
void theWaveTakesIt() {
    onTheDeck(0, 0, 0);
    oc_wave(60);
    double lost = 0, gone = 0;
    for (int i = 0; i < 50 * 90; ++i) {
        oc_step(1);
        if (!lost && oc::g.crashed) lost = oc_sea_out()[OC_SEA_WAVE_ETA];
        if (!gone && rig(OC_RIG_GONE) > 0) gone = oc_sea_out()[OC_SEA_WAVE_ETA];
    }
    std::printf("  left standing on it, the craft is lost %.1f s before the crest is there; the deck is gone %.1f s before\n", lost, gone);
    CHECK(lost > 2 && lost < 8 && gone > 2 && gone < 8 && std::fabs(lost - gone) < 2.5, "%.1f and %.1f s", lost, gone);
    const State after = oc::g;
    const auto at = [&](double along, double aside, double h) {   // whether a craft is a wreck there now
        double x, y;
        level(along, aside, &x, &y);
        put(x, y, h, 60, SHORE, 0, 0, 9000, oc::timeOf(after));
        oc::g.sea = after.sea;
        oc_step(1);
        return oc::g.crashed != 0;
    };
    CHECK(!at(OC_RIG_DECK_ALONG_M, 0, 38), "the landing deck still stands");
    CHECK(!at(13, 0, 70), "the derrick still stands");
    CHECK(at(-66, 20, 22), "a leg does not");
    CHECK(at(9, 0, 23), "nor what is left of its lowest deck");
}

void nowhereElse() {
    // over another start point's country, and on a host's Earth, there is no platform; and a new flight has it whole again
    const auto there = [] { double x, y; level(13, 0, &x, &y); put(x, y, 70, 60, 0, 0, 0, 9000, 14000); oc_step(1); return oc::g.crashed != 0; };
    CHECK(there(), "there is none");
    oc_ground_by([](double, double, void*) { return 0.0; }, nullptr, 0);
    oc_reset(LAT, LON, HDG);
    CHECK(!there(), "it stands on a host's ground");
    oc_ground_by(nullptr, nullptr, 0);
    oc_reset(LAT, LON, HDG);
    CHECK(there(), "it is not back");
    oc_begin(28, -80, 0, 500, 200, 9000);
    oc_reset(28.5, -80.6, 90);
    CHECK(there(), "from another start point it is not where it is");
    oc_reset(LAT, LON, HDG);
    CHECK(oc_towers(nullptr, 0) == 136, "%d towers: the platform is counted among the downtowns'", oc_towers(nullptr, 0));
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"what_it_is_made_of", whatItIsMadeOf},
    {"it_is_solid_and_there_is_air_under_it", itIsSolidAndThereIsAirUnderIt},
    {"a_craft_stands_on_its_deck", aCraftStandsOnItsDeck},
    {"down_onto_it_and_off_its_edge", downOntoItAndOffItsEdge},
    {"not_into_the_platform", notIntoThePlatform},
    {"thrown_about_near_it", thrownAboutNearIt},
    {"the_wave_takes_it", theWaveTakesIt},
    {"nowhere_else", nowhereElse},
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
