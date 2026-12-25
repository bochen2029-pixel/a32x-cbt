// Free hands' tests (orbit_tv.h: oc_hands): what the stick asks for when a person flies with no mode switched on. Every stunt
// is flown by keys, all the way or not at all, as somebody who has never flown would press them. And the guard with these hands
// (orbit_guard.h): how much of its clearance they can use up between two of its looks, and that nobody is hurt. Run one by name
// or all; ctest runs each line below that reads "// TEST: <name>". MIT.
//
// TEST: off_until_asked
// TEST: the_crew_flies_on
// TEST: a_loop_with_one_key
// TEST: rolls_as_long_as_it_is_held
// TEST: let_go_it_keeps_what_it_has
// TEST: a_bank_is_a_turn
// TEST: a_tap_is_a_nudge
// TEST: a_rudder
// TEST: the_wing_lets_go
// TEST: the_bells_carry_on
// TEST: shut_it_is_shut
// TEST: the_wing_bears_no_more
// TEST: as_calm_as_ever_to_land
// TEST: calm_until_it_climbs_away
// TEST: the_bells_stay_over_the_runway
// TEST: calm_out_of_the_air
// TEST: the_key_still_there
// TEST: hash_covers_the_hands
// TEST: the_same_twice_and_resumed
// TEST: the_looks_come_in_time
// TEST: nobody_can_fly_it_into_the_ground
// TEST: a_stunt_begun_too_low
// TEST: pushed_over_off_the_runway
// TEST: not_set_down_spinning

#include "../core/internal.h"
#include "../core/orbit_core.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_scene.h"
#include "../core/orbit_tv.h"

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <functional>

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
using oc::PI;
using oc::R2D;
using oc::V3;

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C, docs/provenance.md 1f

double get(int i) { return oc_out()[i]; }
double tv(int i) { return oc_tv_out()[i]; }

// SplitMix64, so that every build throws the same hands about.
struct Dice {
    std::uint64_t s;
    explicit Dice(std::uint64_t seed) : s(seed * 0x9E3779B97F4A7C15ull + 1) {}
    double operator()(double lo, double hi) {
        std::uint64_t z = (s += 0x9E3779B97F4A7C15ull);
        z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull;
        z = (z ^ (z >> 27)) * 0x94D049BB133111EBull;
        return lo + (hi - lo) * (double)((z ^ (z >> 31)) >> 11) / 9007199254740992.0;
    }
    double key() { const double u = (*this)(0, 1); return u < 0.35 ? 1.0 : u < 0.7 ? -1.0 : 0.0; }
};

struct Keys { double pitch, roll, yaw; };
const Keys NONE{0, 0, 0}, PULL{1, 0, 0}, RIGHT{0, 1, 0}, PEDAL{0, 0, 1};

// What has been flown since begin(): how far it has turned about its own axes, and the least and the most of the rest.
struct Seen { double pitched, rolled, low, high, slow, load, push, attack; };
Seen seen;
double load() { return tv(OC_TV_LOAD); }
void begin() { seen = {0, 0, get(OC_ALT), get(OC_ALT), get(OC_TAS), load(), load(), 0}; }

void step(Keys k, double throttle, int gear = 0) {
    oc_controls(k.pitch, k.roll, k.yaw, throttle, 0, 0, 0, gear, 0);
    oc_step(1);
    seen.pitched += oc::g.w.y * OC_DT * R2D;
    seen.rolled += oc::g.w.x * OC_DT * R2D;
    seen.low = std::fmin(seen.low, get(OC_ALT));
    seen.high = std::fmax(seen.high, get(OC_ALT));
    seen.slow = std::fmin(seen.slow, get(OC_TAS));
    seen.load = std::fmax(seen.load, load());
    seen.push = std::fmin(seen.push, load());
    seen.attack = std::fmax(seen.attack, tv(OC_TV_ATTACK_DEG));
}

// Held so for so long, or until something is seen: the seconds it took.
double hold(Keys k, double throttle, double secs, const std::function<bool()>& until = nullptr) {
    int i = 0;
    for (; i < (int)std::lround(secs / OC_DT) && !oc::g.crashed; ++i) {
        step(k, throttle);
        if (until && until()) return (i + 1) * OC_DT;
    }
    return i * OC_DT;
}

// Over Dallas, as the page starts there, trimmed and level at 200 m/s; the hands free, or calm.
double lever;   // the throttle it is trimmed at
void overDallas(int law = OC_HANDS_FREE) {
    oc_reset(LAT, LON, HDG);
    oc_scene(OC_SCENE_AEROBATICS);
    oc_hands(law);
    lever = oc::hands.throttle;
    begin();
}

// The same place with another speed, and the throttle there.
void at(double speed, double throttle, double alt = 3000) {
    overDallas();
    oc::State& s = oc::g;
    const oc::Local L = oc::localOf(s);
    const V3 over = oc::cross(V3{0, 0, oc::WE}, s.r), way = oc::unit(s.v - over);
    s.r = L.up * (oc::RE + alt);
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + way * speed;
    s.thr = throttle;
    oc_controls(0, 0, 0, throttle, 0, 0, 0, 0, 0);
    oc::writeOut();
    begin();
}

double off(double a, double b) { return std::fabs(std::remainder(a - b, 360)); }

// The craft's outermost points, as deck.cpp has them, and the height of the lowest over the ground, on the sphere itself.
const V3 HARD[] = {{18, 0, 0}, {15.5, 0, 0.5}, {10.6, 0, -1.7}, {9, 0, 1.25}, {0, 0, 1.25}, {-12, 0, 1.25}, {-2, 0, -2.1}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05},
                   {-14, -9, 0.6}, {-14, 9, 0.6}, {-2.3, -4.5, 0.6}, {-2.3, 4.5, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}};
double clearance() {
    double least = 1e9;
    for (const V3& p : HARD) least = std::fmin(least, oc::norm(oc::g.r + oc::rot(oc::g.q, p)) - oc::RE);
    return least;
}

// ---- what stays as it was ------------------------------------------------------------------------

// The core starts every flight with calm hands, and they are the law they always were: asked for free and calm again before
// the flight begins, it is the same flight to the bit, and free hands put nothing in the hash while they are not asked for.
void offUntilAsked() {
    unsigned hash[2];
    for (int asked = 0; asked < 2; ++asked) {
        oc_reset(LAT, LON, HDG);
        CHECK(tv(OC_TV_HANDS) == OC_HANDS_CALM, "a new flight starts with free hands");
        oc_scene(OC_SCENE_AEROBATICS);
        if (asked) { oc_hands(OC_HANDS_FREE); CHECK(tv(OC_TV_HANDS) == OC_HANDS_FREE, "asked for, and not free"); oc_hands(OC_HANDS_CALM); }
        begin();
        hold(PULL, 0.5, 20);
        CHECK(tv(OC_TV_FREE) == 0 && tv(OC_TV_FLYING) == 0, "calm hands, and free ones fly it");
        CHECK(get(OC_PITCH_DEG) > 60 && get(OC_PITCH_DEG) < 90 && std::fabs(get(OC_ROLL_DEG)) < 1, "calm hands hold a pitch: %.0f", get(OC_PITCH_DEG));
        hold({0.3, -1, 0.5}, 0.8, 20);
        hash[asked] = oc_hash();
    }
    CHECK(hash[0] == hash[1], "%08x and %08x", hash[0], hash[1]);
    unsigned h = 1998;
    oc::tvHash(oc::g, h);
    CHECK(h == 1998, "calm, they still put something in the hash");
    oc_hands(OC_HANDS_EASY);
    CHECK(tv(OC_TV_HANDS) == OC_HANDS_EASY && oc_hash() != hash[0], "easy hands are not in the hash");
    oc_hands(77);
    CHECK(tv(OC_TV_HANDS) == OC_HANDS_CALM, "hands there are none of, and it takes them for %.0f", tv(OC_TV_HANDS));
}

// Free hands are a person's: the crew flies to orbit and home the same flight, bit for bit, whatever they are set to.
void theCrewFliesOn() {
    double r[2][3], v[2][3], out[2][OC_COUNT];
    for (int leg = 0; leg < 2; ++leg) {
        for (int law = 0; law < 2; ++law) {
            oc_reset(LAT, LON, HDG);
            oc_hands(law);
            if (leg) oc_scene(OC_SCENE_AEROBATICS);
            oc_hands(law);
            if (leg) oc_auto(OC_AUTO_RETURN);
            oc_step(leg ? 40000 : 41000);
            oc_eci(r[law], v[law]);
            std::memcpy(out[law], oc_out(), sizeof out[law]);
            CHECK(tv(OC_TV_FREE) == 0 && tv(OC_TV_FLYING) == 0, "free hands on a crew's flight");
        }
        std::printf("  %s: after %.0f s, %.1f m up, at %.0f m/s\n", leg ? "home from over Dallas" : "to orbit", out[0][OC_T], out[0][OC_ALT], out[0][OC_TAS]);
        CHECK(std::memcmp(r[0], r[1], sizeof r[0]) == 0 && std::memcmp(v[0], v[1], sizeof v[0]) == 0 && std::memcmp(out[0], out[1], sizeof out[0]) == 0, "the crew's flight is another with free hands");
        CHECK(leg ? out[0][OC_ON_GROUND] == 1 && out[0][OC_CRASHED] == 0 : out[0][OC_ALT] > 150000, "it did not get there: the test looked at nothing");
    }
}

// ---- stunts, by keys -----------------------------------------------------------------------------

// One key held from trimmed level flight, the throttle never touched: right over the top on its wing, and out of it the right
// way up, no lower than it went in, with speed to fly on.
void aLoopWithOneKey() {
    for (int full = 0; full < 2; ++full) {
        overDallas();
        const double from = get(OC_ALT), took = hold(PULL, full ? 1 : lever, 40, [] { return seen.pitched >= 360; });
        std::printf("  %s: round in %.1f s, %.0f m up, no slower than %.0f m/s, %.1f g and %.0f degrees of attack at the most; out %.0f m higher at %.0f m/s\n", full ? "the drive wide open" : "the throttle as it was",
                    took, seen.high - from, seen.slow, seen.load, seen.attack, get(OC_ALT) - from, get(OC_TAS));
        CHECK(took < 25, "%.1f s", took);
        CHECK(seen.attack < 30 && seen.slow > 110, "it fell over the top: %.0f degrees, %.0f m/s", seen.attack, seen.slow);
        CHECK(get(OC_ALT) > from && std::fabs(get(OC_ROLL_DEG)) < 3, "out at %+.0f m, banked %.0f", get(OC_ALT) - from, get(OC_ROLL_DEG));
        hold(NONE, lever, 4);
        CHECK(std::fabs(get(OC_PITCH_DEG)) < 15 && std::fabs(get(OC_VS)) < 40 && tv(OC_TV_ATTACK_DEG) < 12, "let go: pitch %.0f, climbing %.0f m/s, attack %.0f", get(OC_PITCH_DEG), get(OC_VS), tv(OC_TV_ATTACK_DEG));
    }
}

void rollsAsLongAsItIsHeld() {
    overDallas();
    const double from = get(OC_ALT), took = hold(RIGHT, lever, 20, [] { return seen.rolled >= 3 * 360; });
    std::printf("  three times round in %.1f s, %.0f m lower\n", took, from - seen.low);
    CHECK(took < 9, "%.1f s", took);
    CHECK(from - seen.low < 120 && std::fabs(get(OC_PITCH_DEG)) < 15, "it fell out of it: %.0f m, pitch %.0f", from - seen.low, get(OC_PITCH_DEG));
}

// Whatever it was doing, the stick let go stops it, and it keeps the attitude: on its back, on its side, straight up, nose down.
void letGoItKeepsWhatItHas() {
    struct Case { const char* what; Keys first; double secs; };
    for (const Case& c : {Case{"on its back", RIGHT, 1.05}, Case{"on its side", RIGHT, 0.54}, Case{"straight up", PULL, 5.4}, Case{"half over the top", PULL, 8.0}, Case{"nose down", {-1, 0, 0}, 3.0}}) {
        overDallas();
        hold(c.first, lever, c.secs);
        double still = 0;
        for (double t = 0; t < 2; t += OC_DT) { step(NONE, lever); if (oc::norm(oc::g.w) > 5 * D2R) still = t; }
        const double pitch = get(OC_PITCH_DEG), roll = get(OC_ROLL_DEG);
        const V3 nose = oc::rot(oc::g.q, {1, 0, 0});
        const oc::Local L = oc::localOf(oc::g);
        const double up = oc::dot(oc::rot(oc::g.q, {0, 0, -1}), L.up);
        hold(NONE, lever, 4);
        const oc::Local M = oc::localOf(oc::g);
        const double noseMoved = std::fabs(std::asin(oc::clampd(oc::dot(oc::rot(oc::g.q, {1, 0, 0}), M.up), -1, 1)) - std::asin(oc::clampd(oc::dot(nose, L.up), -1, 1))) * R2D;
        std::printf("  %s: pitch %.0f, bank %.0f; still after %.1f s; four seconds later pitch %.0f, bank %.0f\n", c.what, pitch, roll, still, get(OC_PITCH_DEG), get(OC_ROLL_DEG));
        CHECK(still < 1, "%s: turning %.1f s after it was let go", c.what, still);
        CHECK(noseMoved < 5, "%s: the nose went %.0f degrees by itself", c.what, noseMoved);
        CHECK(std::fabs(oc::dot(oc::rot(oc::g.q, {0, 0, -1}), M.up) - up) < 0.12, "%s: it righted itself, or fell over", c.what);
    }
}

// Banked and let go it goes round in balance, as an aeroplane does: by the bank and the speed, without a slip.
void aBankIsATurn() {
    for (double when : {8.0, 20.0, 34.0}) {   // degrees of bank at which the key is let go
        overDallas();
        hold(RIGHT, lever, 2, [&] { return get(OC_ROLL_DEG) > when; });
        hold(NONE, lever, 2);
        const double from = get(OC_HDG_DEG), has = get(OC_ROLL_DEG);
        hold(NONE, lever, 8);
        const double round = std::remainder(get(OC_HDG_DEG) - from, 360), should = 9.8 * std::tan(has * D2R) / get(OC_TAS) * 8 * R2D;
        std::printf("  banked %.0f: %.0f degrees round in eight seconds, %.0f by the bank and the speed; slipping %.1f; bank %.0f at the end\n", has, round, should, get(OC_BETA_DEG), get(OC_ROLL_DEG));
        CHECK(std::fabs(round - should) < 0.15 * should + 1, "%.0f against %.0f", round, should);
        CHECK(std::fabs(get(OC_BETA_DEG)) < 2, "it slips %.1f degrees", get(OC_BETA_DEG));
        CHECK(off(get(OC_ROLL_DEG), has) < 3, "the bank went from %.0f to %.0f", has, get(OC_ROLL_DEG));
    }
}

// A key tapped for a tenth of a second is a correction, not a stunt, at any speed.
void aTapIsANudge() {
    for (double speed : {110.0, 200.0, 320.0}) {
        for (Keys k : {PULL, RIGHT}) {
            at(speed, 0.4);
            hold(NONE, 0.4, 2);
            begin();
            hold(k, 0.4, 0.1);
            hold(NONE, 0.4, 1.5);
            const double by = k.pitch ? seen.pitched : seen.rolled;
            std::printf("  %.0f m/s, %s: %.1f degrees, %.1f g at the most\n", speed, k.pitch ? "S" : "D", by, seen.load);
            CHECK(by > (k.pitch ? 0.7 : 3) && by < (k.pitch ? 6 : 14), "%.1f degrees", by);
            CHECK(seen.load < 2.4, "%.1f g for a tap", seen.load);
        }
    }
}

// On the wing the pedals are a rudder: a slip that stays while they are in and goes when they are out, and no turn on the spot.
void aRudder() {
    overDallas();
    hold(PEDAL, lever, 3);
    const double slips = std::fabs(get(OC_BETA_DEG)), turned = oc::norm(oc::g.w) * R2D;
    hold(NONE, lever, 3);
    std::printf("  held: slipping %.1f degrees, turning %.1f a second; let go: %.1f\n", slips, turned, get(OC_BETA_DEG));
    CHECK(slips > 8 && slips < 13.5, "%.1f", slips);
    CHECK(turned < 3.5, "%.1f degrees a second", turned);
    CHECK(std::fabs(get(OC_BETA_DEG)) < 2.5, "%.1f degrees left", get(OC_BETA_DEG));
}

// ---- past the wing -------------------------------------------------------------------------------

// Slow, with the drive shut and the stick held back, the wing lets go, and nothing keeps the pilot from it: the load falls away,
// the craft with it, and it shakes. Let go, its nose falls through by itself, and it flies again.
void theWingLetsGo() {
    at(130, 0);
    const double went = hold(PULL, 0, 20, [] { return tv(OC_TV_ATTACK_DEG) > 50; });
    const double shook = tv(OC_TV_SHAKE), wing = tv(OC_TV_WING), attack = tv(OC_TV_ATTACK_DEG);
    hold(PULL, 0, 4);
    const double fell = load(), sinks = -get(OC_VS);
    CHECK(attack > 50 && went < 10, "it is kept from it: %.0f degrees of attack after %.1f s", attack, went);
    CHECK(wing < 0.05 && tv(OC_TV_FREE) == 1, "past it, and still on its wing: %.2f", wing);
    CHECK(shook > 0.1, "no shake: %.2f", shook);
    CHECK(fell < 0.8, "%.1f g with the wing gone", fell);
    begin();
    const double from = get(OC_ALT), took = hold(NONE, 0, 15, [] { return tv(OC_TV_ATTACK_DEG) < 20 && get(OC_TAS) > 60; });
    std::printf("  through it after %.1f s: at %.0f degrees of attack the wing holds %.1f g; sinking %.0f m/s; let go it flies again after %.1f s and %.0f m, at %.0f m/s\n", went, attack, fell, sinks, took, from - get(OC_ALT), get(OC_TAS));
    CHECK(took < 12, "let go, it stays in it: %.0f degrees after %.0f s", tv(OC_TV_ATTACK_DEG), took);
}

// The same with the throttle open: where the wing stops the drive's bells carry on, by themselves, and the nose goes right round.
void theBellsCarryOn() {
    double round[2];
    for (int open = 0; open < 2; ++open) {
        at(70, open);
        hold(PULL, open, 8);
        round[open] = seen.pitched;
    }
    std::printf("  S held for eight seconds at 70 m/s: the nose %.0f degrees round with the drive open, %.0f with it shut\n", round[1], round[0]);
    CHECK(round[1] > 270 && round[0] < 0.7 * round[1], "%.0f and %.0f", round[1], round[0]);
}

// What a pull costs the drive makes good while it is open at all; shut, it is shut, and the pull is paid for in speed.
void shutItIsShut() {
    double left[2], burnt[2];
    for (int open = 0; open < 2; ++open) {
        overDallas();
        const double had = oc::g.prop;
        hold({1, 0, 0}, open ? lever : 0, 5);
        left[open] = get(OC_TAS);
        burnt[open] = had - oc::g.prop;
        hold(NONE, open ? lever : 0, 3);
        CHECK(std::fabs(oc::g.thr - (open ? lever : 0)) < 0.02, "let go, and the drive stays at %.2f", oc::g.thr);
    }
    std::printf("  pulled for five seconds from 200 m/s: %.0f m/s left with the lever at %.2f, %.0f with it shut\n", left[1], lever, left[0]);
    CHECK(left[1] > left[0] + 25, "%.0f and %.0f", left[1], left[0]);
    CHECK(burnt[0] < 5 && burnt[1] > 100, "%.0f and %.0f kg", burnt[0], burnt[1]);
}

// Nine g from below, however the keys are thrown at whatever speed, and four or so from above; and nothing in it runs away.
void theWingBearsNoMore() {
    Dice d(41);
    double most = 0, least = 0, turning = 0;
    for (int i = 0; i < 60; ++i) {
        at(d(60, 480), d(0, 1), d(1500, 9000));
        Keys k = NONE;
        double thr = 0.5;
        for (int n = 0; n < 50 * 20 && !oc::g.crashed; ++n) {
            if (n % 10 == 0 && d(0, 1) < 0.3) { k = {d.key(), d.key(), d(0, 1) < 0.6 ? 0 : d.key()}; if (d(0, 1) < 0.2) thr = d(0, 1); }
            step(k, thr);
            turning = std::fmax(turning, oc::norm(oc::g.w) * R2D);
            if (!(oc::norm(oc::g.w) < 10)) break;
        }
        most = std::fmax(most, seen.load);
        least = std::fmin(least, seen.push);
    }
    std::printf("  %.2f g from below and %.2f from above at the most; turning %.0f degrees a second at the most\n", most, least, turning);
    CHECK(most < 9.6 && most > 7, "%.2f g", most);
    CHECK(least > -5.5, "%.2f g from above", least);
    CHECK(turning < 260, "%.0f degrees a second", turning);
}

// ---- calm where calm is wanted -------------------------------------------------------------------

// A hand that lands: down the path by the climb rate, a flare by the height, the throttle shut over the runway.
void landing(double* sum, double* attack) {
    const auto held = [](double v, double a, double b) { return v < a ? a : v > b ? b : v; };
    const double want = std::fmax(-4.0, get(OC_ALT) < 14 ? -std::fmax(1.0, (get(OC_ALT) - 3) * 0.45) : -4.0), short_ = want - get(OC_VS);
    *attack += (get(OC_ALPHA_DEG) - *attack) * 0.02;
    *sum = held(*sum + short_ * 0.005, -6, 6);
    const double nose = std::asin(held((want + 0.6 * short_ + *sum) / std::fmax(40.0, get(OC_TAS)), -0.9, 0.9)) / D2R + *attack;
    const bool down = get(OC_ON_GROUND) > 0.5;
    oc_controls(down ? 0 : held((nose - get(OC_PITCH_DEG)) * 0.5, -1, 1), held(-get(OC_ROLL_DEG) * 0.03, -0.4, 0.4), 0, down ? 0 : get(OC_ALT) < 8 ? 0.05 : held(0.16 + 0.05 * (88 - get(OC_TAS)), 0, 1), 0, 0, 0, 1, down);
}

// Flown down to the runway by hand, wheels down, it is the very flight it is with calm hands: to the bit, to a stop.
void asCalmAsEverToLand() {
    double r[2][3], v[2][3];
    for (int law = 0; law < 2; ++law) {
        oc_reset(LAT, LON, HDG);
        oc_scene(OC_SCENE_FINAL);
        oc_auto(OC_AUTO_OFF);
        oc_hands(law);
        double sum = 0, attack = 5;
        int k = 0, free = 0;
        for (; k < 50 * 400 && !oc::g.crashed && !(get(OC_ON_GROUND) > 0.5 && get(OC_TAS) < 5); ++k) { landing(&sum, &attack); oc_step(1); free += tv(OC_TV_FREE) > 0.5; }
        oc_eci(r[law], v[law]);
        std::printf("  %s: down and stopped after %.0f s, crashed %.0f; free hands had it for %d steps\n", law ? "free" : "calm", k * OC_DT, get(OC_CRASHED), free);
        CHECK(get(OC_ON_GROUND) == 1 && get(OC_CRASHED) == 0 && get(OC_TAS) < 5, "it did not land");
        CHECK(free == 0, "%d steps", free);
    }
    CHECK(std::memcmp(r[0], r[1], sizeof r[0]) == 0 && std::memcmp(v[0], v[1], sizeof v[0]) == 0, "another landing with free hands");
}

// How high the bells are over the ground: the lowest of the craft once it rotates.
double bells() {
    const oc::Local L = oc::localOf(oc::g);
    const V3 up = oc::irot(oc::g.q, L.up);
    return L.alt - 17.8 * up.x + 1.05 * up.z - 1.3 * std::fabs(up.y);
}

// Hauled off the runway by somebody who has never done it, at any weight and from any speed, the stick back at its stop: the bells stay
// over the runway, where calm hands as the core has them drag them two metres through it, and the craft flies away all the same.
// Free hands and easy ones; and landing, nothing of it is there, for a flare needs the nose as high as it goes.
void theBellsStayOverTheRunway() {
    double lowest = 1e9, before = 1e9, latest = 0;
    for (int law : {(int)OC_HANDS_CALM, (int)OC_HANDS_FREE, (int)OC_HANDS_EASY}) {
        for (double prop : {2000.0, 15000.0, 30000.0}) for (double at : {40.0, 70.0, 95.0, 120.0}) for (double back : {1.0, 0.5}) {
            oc_reset(LAT, LON, HDG);
            oc_auto(OC_AUTO_OFF);
            oc_hands(law);
            oc::g.prop = prop;
            double low = 1e9, off = -1;
            bool pull = false;
            for (int k = 0; k < 50 * 40 && (off < 0 || k * OC_DT < off + 6); ++k) {
                pull = pull || get(OC_TAS) > at;
                oc_controls(pull ? back : 0, 0, 0, 1, 0, 0, 0, get(OC_ALT) < 15, 0);
                oc_step(1);
                if (get(OC_ALT) < 40) low = std::fmin(low, bells());
                if (off < 0 && !oc::g.onGround) off = k * OC_DT;
            }
            if (law == OC_HANDS_CALM) { before = std::fmin(before, low); continue; }
            lowest = std::fmin(lowest, low);
            latest = std::fmax(latest, off);
            CHECK(low > 0, "%s hands, %.0f kg, from %.0f m/s: the bells %.2f m", law == OC_HANDS_FREE ? "free" : "easy", prop, at, low);
            CHECK(off > 0 && get(OC_ALT) > 60 && get(OC_CRASHED) == 0, "it did not get away: off at %.1f s, %.0f m up", off, get(OC_ALT));
        }
    }
    std::printf("  the bells no lower than %.2f m over the runway, %.2f with calm hands; the last off after %.1f s\n", lowest, before, latest);
    CHECK(before < -1.5, "%.2f: nothing to keep them from", before);
    // a landing, the throttle closed: the nose goes where the flare wants it
    oc_reset(LAT, LON, HDG);
    oc_scene(OC_SCENE_FINAL);
    oc_auto(OC_AUTO_OFF);
    oc_hands(OC_HANDS_EASY);
    CHECK(oc::g.tv.leaves == 0, "coming in to land it thinks that it takes off");
}

// Off the runway by hand: the same flight as with easy hands until the wheels come up or it climbs away, and free from there.
void calmUntilItClimbsAway() {
    for (int fold = 0; fold < 2; ++fold) {
        double r[2][3], v[2][3], freeAt = -1, height = 0;
        for (int law = 0; law < 2; ++law) {
            oc_reset(LAT, LON, HDG);
            oc_auto(OC_AUTO_OFF);
            oc_hands(law ? OC_HANDS_FREE : OC_HANDS_EASY);
            for (int k = 0; k < 50 * 60 && freeAt < 0; ++k) {
                const bool away = fold && get(OC_ALT) > 60;
                oc_controls(get(OC_TAS) > 85 && get(OC_PITCH_DEG) < 12 ? 0.6 : 0, 0, 0, 1, 0, 0, 0, !away, 0);
                if (law == 0 ? k == 0 : false) continue;
                oc_step(1);
                if (law && tv(OC_TV_FREE) > 0.5) { freeAt = k * OC_DT; height = get(OC_ALT); }
                if (law == 0 && get(OC_ALT) > (fold ? 58 : 12)) break;   // just short of where free hands are to have it
            }
            if (law == 0) oc_eci(r[0], v[0]);
        }
        // and flown again with free hands to that same place
        oc_reset(LAT, LON, HDG);
        oc_auto(OC_AUTO_OFF);
        oc_hands(OC_HANDS_FREE);
        for (int k = 1; k < 50 * 60; ++k) {
            oc_controls(get(OC_TAS) > 85 && get(OC_PITCH_DEG) < 12 ? 0.6 : 0, 0, 0, 1, 0, 0, 0, 1, 0);
            oc_step(1);
            if (get(OC_ALT) > (fold ? 58 : 12)) break;
            CHECK(fold || tv(OC_TV_FREE) == 0, "free at %.0f m, on the way up from the runway", get(OC_ALT));
        }
        oc_eci(r[1], v[1]);
        std::printf("  %s: free hands from %.0f m, %.1f s after the brakes\n", fold ? "wheels up at 60 m" : "wheels left down", height, freeAt);
        CHECK(freeAt > 0 && height > 8, "at %.0f m", height);
        if (!fold) CHECK(std::memcmp(r[0], r[1], sizeof r[0]) == 0 && std::memcmp(v[0], v[1], sizeof v[0]) == 0, "another take-off with free hands");
    }
}

// In space, on the deck hold and in the Ring's own air the hands are what they were.
void calmOutOfTheAir() {
    for (int scene : {(int)OC_SCENE_ORBIT, (int)OC_SCENE_HOVER, (int)OC_SCENE_APPROACH, (int)OC_SCENE_DECK}) {
        double r[2][3], v[2][3];
        for (int law = 0; law < 2; ++law) {
            oc_reset(LAT, LON, HDG);
            oc_world(1);
            const int there = oc_scene(scene);
            CHECK(there == 1, "no start point %d", scene);
            oc_auto(OC_AUTO_OFF);
            oc_hands(law);
            for (int k = 0; k < 50 * 12; ++k) { oc_controls(k < 200 ? 0.4 : 0, k > 100 && k < 300 ? -0.5 : 0, k > 400 ? 0.5 : 0, 0.2, 0, 0, 0, 1, 0); oc_step(1); CHECK(tv(OC_TV_FREE) == 0 || k % 50, "free hands at start point %d", scene); }
            oc_eci(r[law], v[law]);
        }
        CHECK(std::memcmp(r[0], r[1], sizeof r[0]) == 0 && std::memcmp(v[0], v[1], sizeof v[0]) == 0, "start point %d is another flight with free hands", scene);
    }
}

// Thrust vectoring's key does what it did, with free hands under it: switched on it is the mode; off past the stall it brings the
// craft back to level flight, unless a hand is on the stick; and then the hands are free again.
void theKeyStillThere() {
    for (int handsOn = 0; handsOn < 2; ++handsOn) {
        at(90, 1);
        oc_tv(1);
        hold(PULL, 1, 6, [] { return tv(OC_TV_ATTACK_DEG) > 90; });
        CHECK(tv(OC_TV_ON) == 1 && tv(OC_TV_FLYING) == 1 && tv(OC_TV_FREE) == 0, "on: %.0f %.0f %.0f", tv(OC_TV_ON), tv(OC_TV_FLYING), tv(OC_TV_FREE));
        oc_tv(0);
        step(handsOn ? RIGHT : NONE, 1);
        CHECK((tv(OC_TV_BACK) == 1) == !handsOn, "off, a hand on the stick %d: brought back %.0f", handsOn, tv(OC_TV_BACK));
        const double took = hold(handsOn ? RIGHT : NONE, 1, 25, [] { return tv(OC_TV_FREE) == 1; });
        CHECK(tv(OC_TV_FREE) == 1, "not free again after %.0f s", took);
        if (!handsOn) CHECK(std::fabs(get(OC_ROLL_DEG)) < 25 && std::fabs(get(OC_PITCH_DEG)) < 40 && tv(OC_TV_ATTACK_DEG) < 25, "brought back to pitch %.0f, bank %.0f, attack %.0f", get(OC_PITCH_DEG), get(OC_ROLL_DEG), tv(OC_TV_ATTACK_DEG));
    }
}

// ---- its state -----------------------------------------------------------------------------------

void hashCoversTheHands() {
    overDallas();
    hold(PULL, lever, 1);
    hold(RIGHT, lever, 0.5);
    const oc::State was = oc::g;
    const unsigned h = oc_hash();
    int n = 0;
    const auto turn = [&](const char* what, const std::function<void(oc::TvState&)>& change) {
        oc::g = was;
        change(oc::g.tv);
        CHECK(oc_hash() != h, "%s is not in the hash", what);
        ++n;
    };
    turn("free", [](oc::TvState& k) { k.free = 0; });
    turn("calm", [](oc::TvState& k) { k.calm = 1; });
    turn("leaves", [](oc::TvState& k) { k.leaves = 1; });
    turn("pace", [](oc::TvState& k) { k.pace += 1; });
    turn("stick", [](oc::TvState& k) { k.stick.x += 0.01; });
    turn("held", [](oc::TvState& k) { k.held = 1 - k.held; });
    turn("hold", [](oc::TvState& k) { k.hold.w += 0.01; });
    oc::g = was;
    CHECK(oc_hash() == h && n == 7, "put back, it is another");
}

// Any keys, twice, and once more parked in the middle and taken up again: one flight.
void theSameTwiceAndResumed() {
    unsigned hash[3];
    for (int run = 0; run < 3; ++run) {
        Dice d(77);
        overDallas();
        oc_guard(1);
        Keys k = NONE;
        double thr = 0.5;
        int gear = 0;
        for (int n = 0; n < 50 * 90; ++n) {
            if (n % 10 == 0 && d(0, 1) < 0.2) { k = {d.key(), d.key(), d.key()}; if (d(0, 1) < 0.3) thr = d(0, 1); if (d(0, 1) < 0.1) gear = !gear; }
            step(k, thr, gear);
            if (run == 2 && n == 50 * 41) {
                const oc::State parked = oc::g;
                const oc::Controls h = oc::hands;
                oc_reset(LAT, LON, HDG);
                hold(PULL, 1, 3);
                oc::g = parked;
                oc::hands = h;
            }
        }
        hash[run] = oc_hash();
    }
    CHECK(hash[0] == hash[1], "twice: %08x and %08x", hash[0], hash[1]);
    CHECK(hash[0] == hash[2], "resumed: %08x and %08x", hash[0], hash[2]);
}

// ---- the guard, with these hands -----------------------------------------------------------------

// The craft anywhere near the ground, in any attitude, turning anyhow: fast, slow and tumbling, supersonic, or coming in to land.
void anywhere(Dice& d, int kind) {
    overDallas();
    oc::State& s = oc::g;
    const double h = kind == 3 ? std::exp(d(std::log(8), std::log(120))) : std::exp(d(std::log(40), std::log(2500))), course = d(-3, 3);
    const double speed = kind == 0 ? d(90, 350) : kind == 1 ? d(5, 110) : kind == 2 ? d(300, 900) : d(70, 180), path = (kind == 0 ? d(-60, 30) : kind == 1 ? d(-90, 80) : kind == 2 ? d(-30, 20) : d(-6, 8)) * D2R;
    const double bank = (kind == 3 ? d(-25, 25) : d(-180, 180)) * D2R, attack = (kind == 0 ? d(-5, 16) : kind == 1 ? d(-180, 180) : kind == 2 ? d(-3, 8) : d(2, 14)) * D2R, slip = (kind == 1 ? d(-60, 60) : d(-3, 3)) * D2R;
    const V3 up = oc::site.u, ahead = oc::site.e * std::sin(course) + oc::site.n * std::cos(course), way = ahead * std::cos(path) + up * std::sin(path);
    const V3 lift = oc::rotateAbout(up * std::cos(path) - ahead * std::sin(path), way, bank), right = oc::cross(way, lift);
    const double ca = std::cos(attack), sa = std::sin(attack), cb = std::cos(slip), sb = std::sin(slip);
    s.r = up * (oc::RE + h);
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + way * speed;
    s.q = oc::fromAxes(way * (ca * cb) - right * (ca * sb) + lift * sa, way * sb + right * cb, way * (sa * cb) - right * (sa * sb) - lift * ca);
    s.w = kind == 3 ? V3{d(-0.5, 0.5), d(-0.3, 0.3), 0} : V3{d(-3, 3), d(-0.8, 0.8), d(-0.5, 0.5)};
    s.prop = d(1000, 30000);
    s.thr = d(0, 1);
    s.gear = oc::hands.gearDown = kind == 3 && d(0, 1) < 0.5;
    oc::writeOut();
}

// The guard leaves the hands alone for a while where it reckons they cannot use up its clearance by the time it looks again. Of
// all the ways to hold the keys, none may: it looks again, and still has a recovery that is good.
void theLooksComeInTime() {
    Dice d(8);
    int states = 0, left = 0, late = 0;
    for (int i = 0; i < 480; ++i) {
        anywhere(d, i % 4);
        const oc::State from = oc::g;
        const int alone = oc::guardAlone(from);
        if (alone < 2) continue;
        ++states;
        left += alone;
        for (int c = 0; c < 54; ++c) {
            oc::g = from;
            oc::hands = oc::Controls{};
            oc::hands.gearDown = from.gear;
            oc::hands.pitch = c % 3 - 1;
            oc::hands.roll = c / 3 % 3 - 1;
            oc::hands.yaw = c / 9 % 3 - 1;
            oc::hands.throttle = c >= 27;
            for (int n = 0; n < alone && !oc::g.onGround; ++n) oc::stepOnce(oc::g);
            if (!oc::g.onGround && oc::guardCan(oc::g)) continue;
            if (++late < 5) std::printf("  state %d left alone %d steps, keys %+.0f %+.0f %+.0f, drive %.0f: too late\n", i, alone, oc::hands.pitch, oc::hands.roll, oc::hands.yaw, oc::hands.throttle);
        }
    }
    std::printf("  %d places, left alone for %.0f steps on the mean, with 54 ways to hold the keys in each: %d looks too late\n", states, (double)left / states, late);
    CHECK(states > 150, "%d", states);
    CHECK(late == 0, "%d", late);
}

struct Thrown { double low; int crashed, under, saves; double minutes, flown; };
Thrown throwAbout(Dice& d, int flights, double height, bool lever_, double secs, bool forward) {
    Thrown f{1e9, 0, 0, 0, 0, 0};
    for (int i = 0; i < flights; ++i) {
        at(d(90, 320), d(0, 1), height * d(0.6, 1.5));
        oc_guard(1);
        Keys k = NONE;
        double thr = 1, low = 1e9;
        int gear = 0;
        for (int n = 0; n < (int)(secs * 50) && !oc::g.crashed; ++n) {
            if (n % 5 == 0 && d(0, 1) < 0.08) { k = {forward && d(0, 1) < 0.7 ? -1 : d.key(), d.key(), d(0, 1) < 0.6 ? 0 : d.key()}; if (d(0, 1) < 0.2) thr = d(0, 1) < 0.4 ? 0 : d(0, 1); if (lever_ && d(0, 1) < 0.15) gear = !gear; }
            step(k, thr, gear);
            if (!oc::g.gear && !oc::g.onGround) low = std::fmin(low, clearance());
            f.flown += oc::g.guard.flying ? OC_DT / 60 : 0;
            f.minutes += OC_DT / 60;
        }
        if (oc::g.crashed || low < 0) std::printf("  flight %d from %.0f m: %.1f m, crashed %d\n", i, height, low, oc::g.crashed);
        f.crashed += oc::g.crashed;
        f.under += low < 0;
        f.saves += oc::g.guard.saves;
        f.low = std::fmin(f.low, low);
    }
    return f;
}

void nobodyCanFlyItIntoTheGround() {
    int crashed = 0, under = 0, saves = 0, n = 0;
    struct Set { const char* what; double height; bool lever, forward; int flights; };
    for (const Set& s : {Set{"keys pressed anyhow, from 150 m", 150, false, false, 80}, Set{"the stick forward, from 600 m", 600, false, true, 60}, Set{"and the gear lever, from 80 m", 80, true, false, 80}}) {
        Dice d(500 + n);
        const Thrown f = throwAbout(d, s.flights, s.height, s.lever, 60, s.forward);
        std::printf("  %s: %d flights, %.0f minutes; %d under the ground, %d crashed; the least clearance %.2f m; taken %d times, flown %.0f %% of it\n", s.what, s.flights, f.minutes, f.under, f.crashed, f.low, f.saves, 100 * f.flown / f.minutes);
        crashed += f.crashed; under += f.under; saves += f.saves; ++n;
    }
    CHECK(crashed == 0 && under == 0, "%d crashed, %d under the ground", crashed, under);
    CHECK(saves > 250, "it was needed only %d times: the test looked at nothing", saves);
}

// A split S needs twelve hundred metres. Begun at four hundred, it becomes a pull-out that clears the ground by metres, and the
// rest of it is the pilot's: the guard gives the craft back with the hands as free as they were.
void aStuntBegunTooLow() {
    for (double from : {250.0, 400.0, 700.0}) {
        at(200, 0.3, from);
        oc_guard(1);
        hold(RIGHT, 0.3, 3, [] { return std::fabs(get(OC_ROLL_DEG)) > 160; });
        double low = 1e9, taken = -1, back = -1;
        for (int n = 0; n < 50 * 30 && !oc::g.crashed; ++n) {
            step(taken < 0 ? PULL : NONE, 0.3);
            low = std::fmin(low, clearance());
            if (oc::g.guard.flying && taken < 0) taken = n * OC_DT;
            if (taken >= 0 && back < 0 && !oc::g.guard.flying) { back = n * OC_DT; CHECK(tv(OC_TV_FREE) == 1, "given back, and not to free hands"); break; }
        }
        std::printf("  from %.0f m: taken after %.1f s, %.1f m clear at the least, given back %.1f s later at %.1f g\n", from, taken, low, back - taken, load());
        CHECK(!oc::g.crashed && low > 0, "crashed %d, %.1f m", oc::g.crashed, low);
        CHECK(taken >= 0 && low < 60, "taken %.1f, and %.0f m clear: too soon", taken, low);
        CHECK(back > 0 && back - taken < 12, "not given back: %.1f", back);
        const double pitch = get(OC_PITCH_DEG), bank = get(OC_ROLL_DEG);
        hold(NONE, 0.3, 1.5);
        CHECK(off(get(OC_PITCH_DEG), pitch) < 12 && off(get(OC_ROLL_DEG), bank) < 12, "given back it jumps: pitch %.0f to %.0f, bank %.0f to %.0f", pitch, get(OC_PITCH_DEG), bank, get(OC_ROLL_DEG));
        begin();
        hold(RIGHT, 0.3, 0.8);
        CHECK(seen.rolled > 60 || oc::g.guard.saves > 1, "given back, and it does not roll: %.0f", seen.rolled);
    }
}

// Just off the runway, wheels down, the stick thrown forward: from a metre lower the wheels would be down before there was any
// sink, and by that the guard had it for a landing, and took it at eight metres a second. And what it reckoned a pilot's own
// touch at was the sink after the wheels had taken a quarter of it off. (An attack from outside found the first.)
void pushedOverOffTheRunway() {
    double hardest = 0;
    int down = 0, modeLow = 0;
    Dice d(104);
    for (int i = 0; i < 500; ++i) {
        at(d(85, 115), 1, d(5, 9));
        oc::State& s = oc::g;
        s.prop = d(8000, 30000);
        s.gear = 1;
        const oc::Local L = oc::localOf(s);
        s.v = s.v + L.up * d(0, 7);
        s.w = {0, d(-45, -5) * D2R, 0};
        oc_guard(1);
        if (i % 2) oc_tv(1);
        if (!oc::guardCan(oc::g)) continue;   // put where nothing would save it
        const Keys k = i % 3 ? Keys{-1, 0, 0} : PULL;
        double sink = 0;
        for (int n = 0; n < 50 * 6 && !oc::g.crashed && !oc::g.onGround; ++n) {
            sink = -get(OC_VS);
            step(n < 15 ? Keys{-1, 0, 0} : k, 1, 1);
            // so near the ground the mode is not to be had, though the guard has flown on its bells and given the craft back
            if (oc::g.guard.saves && !oc::g.guard.flying && !oc::g.onGround && get(OC_ALT) < 12.5) modeLow += tv(OC_TV_FLYING) > 0.5;
        }
        if (!oc::g.onGround && !oc::g.crashed) continue;
        ++down;
        hardest = std::fmax(hardest, sink);
        if (oc::g.crashed) { std::printf("  flight %d: crashed, sinking %.1f m/s\n", i, sink); ++failures; }
    }
    // And what the guard's look promises from such a place it keeps, by its own hand: where it says that it can, it does.
    double promised = 0;
    int kept = 0;
    for (int i = 0; i < 500; ++i) {
        at(d(85, 115), 1, d(4.8, 7));
        oc::State& s = oc::g;
        s.prop = d(8000, 30000);
        s.gear = oc::hands.gearDown = 1;
        const oc::Local L = oc::localOf(s);
        s.q = oc::qunit(oc::qmul(s.q, oc::Q{1, 0, d(-10, 0) * D2R / 2, 0}));   // the nose already down
        s.v = s.v + L.up * d(-1, 3);
        s.w = {0, d(-35, -10) * D2R, 0};
        oc_guard(1);
        if (!oc::guardCan(oc::g)) continue;
        oc::guardTake(oc::g, oc::localOf(oc::g));
        double sink = 0;
        for (int n = 0; n < 50 * 6 && !oc::g.crashed && !oc::g.onGround && oc::g.guard.flying; ++n) { sink = -get(OC_VS); step(NONE, 1, 1); }
        if (!oc::g.onGround && !oc::g.crashed) continue;
        ++kept;
        promised = std::fmax(promised, sink);
        if (oc::g.crashed) { std::printf("  flight %d: the look was good, and it crashed, sinking %.1f m/s\n", i, sink); ++failures; }
    }
    std::printf("  %d came down on their wheels, the hardest at %.1f m/s; taken there and then by the guard %d, the hardest at %.1f\n", down, hardest, kept, promised);
    CHECK(kept > 30 && promised < 7.2, "%d, %.1f m/s", kept, promised);
    CHECK(hardest < 6.6, "%.1f m/s: the guard lets a pilot come down at six and a half, and the gear bears eight", hardest);
    CHECK(modeLow == 0, "thrust vectoring has the craft at under twelve metres for %d steps", modeLow);
}

// Thrust vectoring brought down low over the runway, wheels down, with the pedals held in: the craft turns on the spot at sixty
// degrees a second, and wheels put down so go over. Whoever does it is kept from it: down it comes going the way it points.
void notSetDownSpinning() {
    Dice d(63);
    int down = 0, crashed = 0;
    double spun = 0;
    for (int i = 0; i < 120; ++i) {
        at(d(45, 110), 0.6, d(15, 26));
        oc::g.gear = 1;
        oc::g.prop = d(12000, 30000);
        oc_controls(0, 0, 0, 0.6, 0, 0, 0, 1, 0);
        oc_guard(1);
        oc_tv(1);
        const double side = i % 2 ? 1 : -1, thr = d(0.22, 0.42), push = d(-0.3, 0.1);
        for (int n = 0; n < 50 * 15 && !oc::g.crashed && !oc::g.onGround; ++n) {
            const double turning = std::fabs(oc::g.w.z) * R2D;
            step({n < 20 ? push : 0, 0, side}, thr, 1);
            if (oc::g.onGround) { ++down; spun = std::fmax(spun, turning); }
        }
        for (int n = 0; n < 50 * 4 && !oc::g.crashed && oc::g.onGround; ++n) step(NONE, 0, 1);
        crashed += oc::g.crashed;
    }
    std::printf("  %d came down on their wheels, turning at %.0f degrees a second at the most; %d wrecked\n", down, spun, crashed);
    // and set down at once, with no height left to stop it in: the guard takes what it can off it
    double low = 0, had = 0;
    for (int i = 0; i < 40; ++i) {
        at(d(60, 90), 0.6, 60);
        oc::g.gear = 1;
        oc_controls(0, 0, 0, 0.6, 0, 0, 0, 1, 0);
        oc_tv(1);
        const double side = i % 2 ? 1 : -1;
        for (int n = 0; n < 60; ++n) step({0, 0, side}, 0.6, 1);
        oc::State& s = oc::g;
        const oc::Local L = oc::localOf(s);
        s.r = L.up * (oc::RE + d(4.6, 5.4));
        s.v = s.v - L.up * (L.vs + d(1.5, 3));
        had = std::fabs(s.w.z) * R2D;
        oc_guard(1);
        for (int n = 0; n < 50 * 4 && !oc::g.crashed && !oc::g.onGround; ++n) { const double turning = std::fabs(oc::g.w.z) * R2D; step({0, 0, side}, 0.6, 1); if (oc::g.onGround) low = std::fmax(low, turning); }
        crashed += oc::g.crashed;
    }
    std::printf("  put down at once from %.0f degrees a second: they touch at %.0f at the most\n", had, low);
    CHECK(low < 35, "%.0f degrees a second", low);
    CHECK(down > 20, "%d", down);
    CHECK(crashed == 0 && spun < 25, "%d wrecked, %.0f degrees a second", crashed, spun);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"off_until_asked", offUntilAsked},
    {"the_crew_flies_on", theCrewFliesOn},
    {"a_loop_with_one_key", aLoopWithOneKey},
    {"rolls_as_long_as_it_is_held", rollsAsLongAsItIsHeld},
    {"let_go_it_keeps_what_it_has", letGoItKeepsWhatItHas},
    {"a_bank_is_a_turn", aBankIsATurn},
    {"a_tap_is_a_nudge", aTapIsANudge},
    {"a_rudder", aRudder},
    {"the_wing_lets_go", theWingLetsGo},
    {"the_bells_carry_on", theBellsCarryOn},
    {"shut_it_is_shut", shutItIsShut},
    {"the_wing_bears_no_more", theWingBearsNoMore},
    {"as_calm_as_ever_to_land", asCalmAsEverToLand},
    {"calm_until_it_climbs_away", calmUntilItClimbsAway},
    {"the_bells_stay_over_the_runway", theBellsStayOverTheRunway},
    {"calm_out_of_the_air", calmOutOfTheAir},
    {"the_key_still_there", theKeyStillThere},
    {"hash_covers_the_hands", hashCoversTheHands},
    {"the_same_twice_and_resumed", theSameTwiceAndResumed},
    {"the_looks_come_in_time", theLooksComeInTime},
    {"nobody_can_fly_it_into_the_ground", nobodyCanFlyItIntoTheGround},
    {"a_stunt_begun_too_low", aStuntBegunTooLow},
    {"pushed_over_off_the_runway", pushedOverOffTheRunway},
    {"not_set_down_spinning", notSetDownSpinning},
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
