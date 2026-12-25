// The display's tests (orbit_show.h): every figure is what its name says, from the runway, from the air and in a wind; it
// stays over the field and comes home; a person may take it over at any moment; and it is refused where it cannot be
// flown. Run one by name or all; ctest runs each line below that reads "// TEST: <name>". MIT.
//
// TEST: every_figure_is_its_name
// TEST: from_the_air_and_in_a_wind
// TEST: taken_over_at_any_moment
// TEST: refused_where_it_cannot_be
// TEST: hash_covers_the_display
// TEST: the_same_twice_and_resumed

#include "../core/orbit_core.h"
#include "../core/orbit_scene.h"
#include "../core/orbit_show.h"
#include "../core/orbit_tv.h"
#include "../core/orbit_wind.h"
#include "../core/internal.h"

#include <cmath>
#include <cstdio>
#include <cstring>
#include <functional>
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

double get(int i) { return oc_out()[i]; }
double tv(int i) { return oc_tv_out()[i]; }
double show(int i) { return oc_show_out()[i]; }
int figure() { return (int)std::lround(show(OC_SHOW_FIGURE)); }

const char* const NAMES[] = {"none", "the take-off", "straight up", "the stand", "the cobra", "the somersault", "over the top", "right round", "the rolls", "the tail slide", "the flat spin", "home"};

// What the craft did in one figure, from the readouts alone.
struct Did {
    double secs, attack, up, down, alongIn, alongOut, spun[3], round, bank, tail, sink, slow, high, low, still, flatSecs, from, out;
    int flown;
};

// The display flown to its end, or as far as `stop` lets it; what each figure did.
struct Flown { Did did[OC_SHOW_HOME + 1]; double secs, far, low, most; bool ended; };
Flown fly(const std::function<bool()>& stop = nullptr) {
    Flown r{};
    for (Did& d : r.did) d = Did{0, 0, -90, 90, 0, 0, {0, 0, 0}, 0, 0, 0, 0, 1e9, -1e9, 1e9, 0, 0, 0, 0, 0};
    r.low = 1e9;
    const double t0 = get(OC_T);
    int was = -1;
    double hdg = 0, h0 = 0;
    for (int i = 0; i < 50 * 600; ++i) {
        const oc::Local L0 = oc::localOf(oc::g);
        const V3 way0 = oc::rot(oc::g.q, L0.vAirBody);
        const double line = show(OC_SHOW_LINE_DEG) * oc::D2R;
        const V3 along = L0.north * std::cos(line) + L0.east * std::sin(line);
        oc_step(1);
        if (get(OC_AUTO) != OC_AUTO_SHOW || get(OC_CRASHED)) break;
        const int f = show(OC_SHOW_SETTING) > 0 ? -1 : figure();
        r.most = std::fmax(r.most, std::fabs(tv(OC_TV_LOAD)));
        if (figure() > OC_SHOW_UP) {
            r.far = std::fmax(r.far, std::hypot(get(OC_SITE_E) - show(OC_SHOW_CENTRE_E), get(OC_SITE_N) - show(OC_SHOW_CENTRE_N)));
            r.low = std::fmin(r.low, get(OC_ALT));
        }
        if (stop && stop()) return r;
        if (f < 0) { was = -1; continue; }
        Did& d = r.did[f];
        if (f != was) { was = f; ++d.flown; d.alongIn = oc::dot(way0, along); hdg = get(OC_HDG_DEG); d.from = h0 = get(OC_ALT); d.out = std::hypot(get(OC_SITE_E) - show(OC_SHOW_CENTRE_E), get(OC_SITE_N) - show(OC_SHOW_CENTRE_N)); }
        d.secs += OC_DT;
        d.attack = std::fmax(d.attack, tv(OC_TV_ATTACK_DEG));
        const double nose = std::asin(oc::clampd(oc::dot(oc::rot(oc::g.q, {1, 0, 0}), L0.up), -1, 1)) * oc::R2D;
        d.up = std::fmax(d.up, nose);
        d.down = std::fmin(d.down, nose);
        d.alongOut = oc::dot(oc::rot(oc::g.q, oc::localOf(oc::g).vAirBody), along);
        const double w[3] = {tv(OC_TV_ROLL_RATE_DEG), tv(OC_TV_PITCH_RATE_DEG), tv(OC_TV_YAW_RATE_DEG)};
        for (int a = 0; a < 3; ++a) d.spun[a] += w[a] * OC_DT;
        double turn = get(OC_HDG_DEG) - hdg;
        turn -= 360 * std::round(turn / 360);
        if (std::fabs(nose) < 60) d.round += turn;
        hdg = get(OC_HDG_DEG);
        d.bank = std::fmax(d.bank, std::fabs(get(OC_ROLL_DEG)));
        if (nose > 50 && get(OC_VS) < -2) d.tail = std::fmax(d.tail, tv(OC_TV_ATTACK_DEG));
        d.sink = std::fmin(d.sink, get(OC_VS));
        d.slow = std::fmin(d.slow, get(OC_TAS));
        d.high = std::fmax(d.high, get(OC_ALT) - h0);
        d.low = std::fmin(d.low, get(OC_ALT) - h0);
        if (get(OC_TAS) < 6 && tv(OC_TV_HANG) > 0) d.still += OC_DT;
        if (std::fabs(nose) < 35 && tv(OC_TV_ATTACK_DEG) > 45) d.flatSecs += OC_DT;
    }
    r.secs = get(OC_T) - t0;
    r.ended = get(OC_AUTO) == OC_AUTO_RETURN && !get(OC_CRASHED);
    return r;
}

// Each figure held to its name. `runway`: with the take-off, the climb and the stand.
void judge(const Flown& r, bool runway, bool print) {
    auto say = [&](int f, const char* what, double a, double b) { if (print) { std::printf("  %-15s %4.1f s: ", NAMES[f], r.did[f].secs); std::printf(what, a, b); std::printf("\n"); } };
    for (int f = runway ? OC_SHOW_ROLL : OC_SHOW_COBRA; f < OC_SHOW_HOME; ++f) CHECK(r.did[f].flown == 1, "%s flown %d times", NAMES[f], r.did[f].flown);
    const Did* d = r.did;
    if (runway) {
        say(OC_SHOW_UP, "the nose %.0f degrees up, %.0f m of height", d[OC_SHOW_UP].up, d[OC_SHOW_UP].high);
        CHECK(d[OC_SHOW_UP].up > 80 && d[OC_SHOW_UP].high > 300, "%.0f degrees, %.0f m", d[OC_SHOW_UP].up, d[OC_SHOW_UP].high);
        say(OC_SHOW_STAND, "standing for %.0f s, turned %.0f degrees on the spot", d[OC_SHOW_STAND].still, d[OC_SHOW_STAND].round);
        CHECK(d[OC_SHOW_STAND].still > 10 && std::fabs(d[OC_SHOW_STAND].round) > 340, "%.0f s, %.0f degrees", d[OC_SHOW_STAND].still, d[OC_SHOW_STAND].round);
    }
    const Did &cobra = d[OC_SHOW_COBRA], &over = d[OC_SHOW_OVER], &round = d[OC_SHOW_ROUND], &rolls = d[OC_SHOW_ROLLS], &slide = d[OC_SHOW_SLIDE], &spin = d[OC_SHOW_SPIN], &somersault = d[OC_SHOW_SOMERSAULT];
    say(OC_SHOW_COBRA, "%.0f degrees of attack, and on the same way at %.0f m/s", cobra.attack, std::fabs(cobra.alongOut));
    CHECK(cobra.attack > 90 && cobra.attack < 130 && cobra.alongIn * cobra.alongOut > 0 && std::fabs(cobra.spun[1]) < 60, "attack %.0f, along %.0f then %.0f, turned %.0f over all", cobra.attack, cobra.alongIn, cobra.alongOut, cobra.spun[1]);
    say(OC_SHOW_SOMERSAULT, "turned %.0f degrees over its tail, through %.0f of attack", somersault.spun[1], somersault.attack);
    CHECK(std::fabs(somersault.spun[1] - 360) < 25 && somersault.attack > 160 && somersault.alongIn * somersault.alongOut > 0, "%.0f degrees, attack %.0f, along %.0f then %.0f", somersault.spun[1], somersault.attack, somersault.alongIn, somersault.alongOut);
    say(OC_SHOW_OVER, "from %.0f m/s along the line to %.0f", over.alongIn, over.alongOut);
    CHECK(over.alongIn * over.alongOut < 0 && std::fabs(over.alongOut) > 40, "along %.0f, then %.0f", over.alongIn, over.alongOut);
    say(OC_SHOW_ROUND, "the nose round by %.0f degrees, the wings within %.0f of level", round.round, round.bank);
    CHECK(std::fabs(std::fabs(round.round) - 360) < 25 && round.bank < 20 && round.alongIn * round.alongOut > 0, "%.0f degrees, bank %.0f", round.round, round.bank);
    say(OC_SHOW_ROLLS, "rolled %.0f degrees, %.0f of attack at most", rolls.spun[0], rolls.attack);
    CHECK(std::fabs(rolls.spun[0] - 720) < 30 && rolls.attack < 34, "%.0f degrees, attack %.0f", rolls.spun[0], rolls.attack);
    say(OC_SHOW_SLIDE, "from a stand, back down on its tail at %.0f m/s and %.0f of attack", -slide.sink, slide.tail);
    CHECK(slide.up > 80 && slide.slow < 4 && slide.tail > 160 && slide.sink < -12, "nose %.0f, slowest %.0f m/s, tail first at %.0f of attack, %.0f m/s", slide.up, slide.slow, slide.tail, slide.sink);
    say(OC_SHOW_SPIN, "round by %.0f degrees on the flat, falling at %.0f m/s", spin.round, -spin.sink);
    CHECK(std::fabs(spin.round) > 480 && spin.flatSecs > 8 && spin.sink < -15, "%.0f degrees, flat for %.0f s, %.0f m/s", spin.round, spin.flatSecs, spin.sink);
}

// From the brakes on the runway: every figure once, in its turn, over the field, and the crew that flies home lands it.
void everyFigureIsItsName() {
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_SHOW);
    CHECK(get(OC_AUTO) == OC_AUTO_SHOW && get(OC_PROP) == OC_SHOW_PROP_KG && show(OC_SHOW_OF) == 9, "engaged %.0f, %.0f kg, %.0f figures", get(OC_AUTO), get(OC_PROP), show(OC_SHOW_OF));
    const Flown r = fly();
    judge(r, true, true);
    std::printf("  over in %.0f s, never more than %.0f m from the middle of the field nor under %.0f, %.1f g on the wing at most, %.0f kg left\n", r.secs, r.far, r.low, r.most, get(OC_PROP));
    CHECK(r.ended && r.secs < 260, "ended %d after %.0f s", r.ended, r.secs);
    CHECK(r.far < 4000 && r.low > 200 && r.most < 9.5, "%.0f m out, %.0f m up, %.1f g", r.far, r.low, r.most);
    CHECK(tv(OC_TV_ON) == 0, "it leaves the pilot's switch on, which it found off");
    int i = 0;
    for (; i < 50 * 900 && !get(OC_CRASHED) && oc_return_out()[OC_RET_PHASE] != OC_RET_PH_STOPPED; ++i) oc_step(1);
    std::printf("  and home: down at %.1f m/s and stopped %.0f m down the runway, %.0f m off its middle, %.0f s later\n", oc_return_out()[OC_RET_TD_SINK], std::hypot(get(OC_SITE_E), get(OC_SITE_N)), std::fabs(get(OC_SITE_E)), i * OC_DT);
    CHECK(!get(OC_CRASHED) && oc_return_out()[OC_RET_PHASE] == OC_RET_PH_STOPPED && get(OC_ON_GROUND) == 1 && std::hypot(get(OC_SITE_E), get(OC_SITE_N)) < 4000, "phase %.0f, crashed %.0f", oc_return_out()[OC_RET_PHASE], get(OC_CRASHED));
}

// Begun in the air, light and heavy, either way along the runway and off to one side; and from the runway through winds.
void fromTheAirAndInAWind() {
    int flown = 0;
    double far = 0, longest = 0, off = 0;
    for (double prop : {8000.0, 15000.0, 26000.0}) for (double hdg : {180.0, 0.0, 70.0}) {
        const double height = 1500 + (hdg == 0 ? 1800 : 0);
        oc_reset(LAT, LON, HDG);
        oc::State& s = oc::g;
        const V3 up = oc::site.u, fwd = oc::site.e * std::sin(hdg * oc::D2R) + oc::site.n * std::cos(hdg * oc::D2R), x = fwd * std::cos(0.1) + up * std::sin(0.1), y = oc::cross(up * -1.0, fwd);
        s.autoMode = OC_AUTO_OFF;
        s.onGround = s.gear = 0;
        s.prop = prop;
        s.thr = 0.5;
        s.r = up * (oc::RE + height);
        s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + fwd * 140;
        s.q = oc::fromAxes(x, y, oc::cross(x, y));
        oc_step(1);
        oc_auto(OC_AUTO_SHOW);
        CHECK(get(OC_PROP) > prop - 10, "in the air it is flown with what it has: %.0f kg of %.0f", get(OC_PROP), prop);
        const Flown r = fly();
        const int before = failures;
        judge(r, false, false);
        CHECK(r.ended && r.far < 6000, "%.0f kg, heading %.0f: ended %d, %.0f m out", prop, hdg, r.ended, r.far);
        for (int f = OC_SHOW_COBRA; f < OC_SHOW_HOME; ++f) {   // and at the height it was begun at
            const double higher = r.did[f].from - height;
            CHECK(std::fabs(higher) < 900, "%s from %.0f m, %.0f from where the display began", NAMES[f], r.did[f].from, higher);
            off = std::fmax(off, std::fabs(higher));
        }
        if (failures != before) std::printf("  (%.0f kg, heading %.0f)\n", prop, hdg);
        else ++flown;
        far = std::fmax(far, r.far);
        longest = std::fmax(longest, r.secs);
    }
    std::printf("  %d of 9 begun in the air: the longest %.0f s, %.0f m from the middle at most, every figure within %.0f m of the height it began at\n", flown, longest, far, off);
    // and from miles away: it comes back over the field before it flies any of them
    int away = 0;
    double furthest = 0;
    for (double bearing : {0.0, 90.0, 200.0, 310.0}) for (double km : {6.0, 13.0}) {
        oc_reset(LAT, LON, HDG);
        CHECK(oc_scene(OC_SCENE_AEROBATICS) == 1, "nothing over Dallas");
        oc::State& s = oc::g;
        const V3 at = oc::unit(s.r + oc::site.n * (std::cos(bearing * oc::D2R) * km * 1000) + oc::site.e * (std::sin(bearing * oc::D2R) * km * 1000)) * (oc::RE + 1500);
        const V3 up = oc::unit(at), over = oc::localOf(s).east, fwd = oc::unit(over - up * oc::dot(over, up)), y = oc::cross(up * -1.0, fwd);
        s.r = at;
        s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + fwd * 140;
        s.q = oc::fromAxes(fwd, y, oc::cross(fwd, y));
        s.w = {0, 0, 0};
        oc_step(1);
        oc_auto(OC_AUTO_SHOW);
        const Flown r = fly();
        const int before = failures;
        CHECK(r.ended && r.secs < 420, "%.0f km off at %.0f: ended %d after %.0f s", km, bearing, r.ended, r.secs);
        for (int f = OC_SHOW_COBRA; f < OC_SHOW_HOME; ++f) {
            CHECK(r.did[f].flown == 1 && r.did[f].out < 3000, "%.0f km off at %.0f: %s flown %d times, %.0f m from the middle", km, bearing, NAMES[f], r.did[f].flown, r.did[f].out);
            furthest = std::fmax(furthest, r.did[f].out);
        }
        if (failures == before) ++away;
    }
    std::printf("  %d of 8 begun 6 and 13 km away: no figure begun more than %.0f m from the middle\n", away, furthest);
    int windy = 0;
    for (unsigned seed : {3u, 5u, 8u, 9u, 15u, 21u}) {   // the slowest of forty among them
        oc_reset(LAT, LON, HDG);
        oc_wind(seed, 1.5);
        oc_auto(OC_AUTO_SHOW);
        const Flown r = fly();
        const int before = failures;
        CHECK(r.ended && r.low > 120, "seed %u: ended %d, down to %.0f m", seed, r.ended, r.low);
        for (int f = OC_SHOW_UP; f < OC_SHOW_HOME; ++f) CHECK(r.did[f].flown == 1, "seed %u: %s flown %d times", seed, NAMES[f], r.did[f].flown);
        CHECK(r.did[OC_SHOW_COBRA].attack > 80 && r.did[OC_SHOW_STAND].still > 5 && std::fabs(r.did[OC_SHOW_SOMERSAULT].spun[1]) > 330, "seed %u: attack %.0f, stood %.0f s", seed, r.did[OC_SHOW_COBRA].attack, r.did[OC_SHOW_STAND].still);
        if (failures == before) ++windy;
        far = std::fmax(far, r.far);
    }
    std::printf("  %d of 6 through winds between a light day and a moderate one, %.0f m from the middle at most\n", windy, far);
}

// Space, at any moment of it: the stick is the person's, with the same law under it; and let alone, or with the mode
// switched off, the craft comes to no harm.
void takenOverAtAnyMoment() {
    int taken = 0, left = 0;
    double low = 1e9;
    for (int at = 700; at < 10600; at += 660) for (int off = 0; off < 2; ++off) {
        oc_reset(LAT, LON, HDG);
        oc_auto(OC_AUTO_SHOW);
        oc_step(at);
        if (get(OC_AUTO) != OC_AUTO_SHOW) break;
        const int f = figure();
        const double throttle = std::fmax(0.7, get(OC_THROTTLE));
        oc_controls(0, 0, 0, throttle, 0, 0, 0, 0, 0);
        oc_auto(OC_AUTO_OFF);
        oc_step(1);
        ++taken;
        CHECK(get(OC_AUTO) == OC_AUTO_OFF && tv(OC_TV_ON) == 1 && tv(OC_TV_FLYING) == 1, "%s, %.0f s: auto %.0f, on %.0f, flying %.0f", NAMES[f], get(OC_T), get(OC_AUTO), tv(OC_TV_ON), tv(OC_TV_FLYING));
        CHECK(show(OC_SHOW_FIGURE) == 0, "a display still on");
        if (off) oc_tv(0);
        else {   // the stick answers
            const double q0 = tv(OC_TV_PITCH_RATE_DEG);
            for (int i = 0; i < 50; ++i) { oc_controls(1, 0, 0, throttle, 0, 0, 0, 0, 0); oc_step(1); }   // a second: the drive has to come up too
            CHECK(tv(OC_TV_PITCH_RATE_DEG) > q0 + 12 || tv(OC_TV_PITCH_RATE_DEG) > 25, "%s, %.0f s: the stick back, and the nose from %.0f to %.0f a second", NAMES[f], get(OC_T), q0, tv(OC_TV_PITCH_RATE_DEG));
            oc_tv(0);
        }
        oc_controls(0, 0, 0, throttle, 0, 0, 0, 0, 0);
        double least = 1e9;
        for (int i = 0; i < 40 * 50 && !get(OC_CRASHED); ++i) { oc_step(1); least = std::fmin(least, get(OC_ALT)); if (tv(OC_TV_FLYING) == 0) break; }
        low = std::fmin(low, least);
        if (!get(OC_CRASHED) && tv(OC_TV_FLYING) == 0 && tv(OC_TV_ATTACK_DEG) < 25) ++left;
        else std::printf("  %s, %.0f s: crashed %.0f, flying %.0f, attack %.0f\n", NAMES[f], get(OC_T), get(OC_CRASHED), tv(OC_TV_FLYING), tv(OC_TV_ATTACK_DEG));
    }
    std::printf("  taken over %d times, brought back to level flight after %d of them, never under %.0f m\n", taken, left, low);
    CHECK(taken >= 28 && left == taken, "%d of %d", left, taken);
}

// Refused, it says why and changes nothing at all.
void refusedWhereItCannotBe() {
    auto refused = [](const char* what, int why) {
        oc_step(1);
        const unsigned h = oc_flight_hash();
        const double was = get(OC_AUTO);
        oc_auto(OC_AUTO_SHOW);
        CHECK(get(OC_AUTO) == was && show(OC_SHOW_WHY) == why && show(OC_SHOW_FIGURE) == 0, "%s: auto %.0f, why %.0f, not %d", what, get(OC_AUTO), show(OC_SHOW_WHY), why);
        CHECK(oc_flight_hash() == h, "%s: the refusal changed the flight", what);
    };
    oc_reset(LAT, LON, HDG);
    CHECK(oc_scene(OC_SCENE_ORBIT) == 1, "no orbit to refuse it in");
    refused("in orbit", OC_SHOW_NO_HIGH);
    CHECK(oc_scene(OC_SCENE_DECK) == 1, "no deck");
    refused("on the Ring's deck", OC_SHOW_NO_CRAFT);
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_OFF);
    const V3 east = oc::site.e, down = oc::site.u * -1.0;
    oc::g.q = oc::fromAxes(east, oc::cross(down, east), down);
    refused("across the runway", OC_SHOW_NO_PLACE);
    CHECK(oc_scene(OC_SCENE_AEROBATICS) == 1, "nothing over Dallas");
    oc::g.prop = 3000;
    refused("with three tonnes left", OC_SHOW_NO_PROP);
    oc::g.prop = 9000;
    oc_auto(OC_AUTO_SHOW);
    CHECK(get(OC_AUTO) == OC_AUTO_SHOW && show(OC_SHOW_WHY) == OC_SHOW_NO_NONE, "with nine: auto %.0f, why %.0f", get(OC_AUTO), show(OC_SHOW_WHY));
}

// Every field of the display's state is in the hash while it is on, and none after.
void hashCoversTheDisplay() {
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_SHOW);
    oc_step(3000);
    CHECK(sizeof(oc::ShowState) == 6 * 4 + 2 * 8 + 4 * 8 + sizeof(V3), "show_state.h has changed (%zu bytes): hash the new field in showHash and change it here", sizeof(oc::ShowState));
    const unsigned h = oc_hash();
    const oc::State was = oc::g;
    int seen = 0, fields = 0;
    auto change = [&](const char* name, const std::function<void(oc::ShowState&)>& f) {
        oc::g = was;
        f(oc::g.show);
        ++fields;
        if (oc_hash() != h) ++seen;
        else std::printf("  %s is not in the hash\n", name);
    };
    change("figure", [](oc::ShowState& k) { ++k.figure; });
    change("part", [](oc::ShowState& k) { ++k.part; });
    change("number", [](oc::ShowState& k) { ++k.number; });
    change("way", [](oc::ShowState& k) { k.way = -k.way; });
    change("refused", [](oc::ShowState& k) { ++k.refused; });
    change("tvWas", [](oc::ShowState& k) { ++k.tvWas; });
    change("began", [](oc::ShowState& k) { ++k.began; });
    change("since", [](oc::ShowState& k) { ++k.since; });
    change("turned", [](oc::ShowState& k) { k.turned += 1e-9; });
    change("line", [](oc::ShowState& k) { k.line += 1e-9; });
    change("floor", [](oc::ShowState& k) { k.floor += 1e-6; });
    change("mark", [](oc::ShowState& k) { k.mark += 1e-9; });
    change("centre.x", [](oc::ShowState& k) { k.centre.x += 1e-6; });
    change("centre.y", [](oc::ShowState& k) { k.centre.y += 1e-6; });
    change("centre.z", [](oc::ShowState& k) { k.centre.z += 1e-6; });
    std::printf("  %d of %d fields\n", seen, fields);
    CHECK(seen == fields && fields == 15, "%d of %d", seen, fields);
    oc::g = was;
}

// Twice, the display is the same to the bit; and stopped three times in every second of it, another display flown in between, it
// goes on as the straight one did, and from a few of them to where the straight one ends.
void theSameTwiceAndResumed() {
    const int EVERY = 15, N = 733 * EVERY, BACK = 10;   // steps between the stops; and each taken up again ten stops on, three seconds
    struct Stop { oc::State s; oc::Controls hands; int at; };
    auto take = [](const Stop& k) { oc::g = k.s; oc::hands = k.hands; };
    unsigned end[2];
    double flown[OC_COUNT];
    for (unsigned& e : end) { oc_reset(LAT, LON, HDG); oc_auto(OC_AUTO_SHOW); oc_step(N); e = oc_hash(); }
    std::memcpy(flown, oc_out(), sizeof flown);
    CHECK(end[0] == end[1] && get(OC_AUTO) == OC_AUTO_SHOW, "%08x and %08x", end[0], end[1]);
    oc_reset(LAT, LON, HDG);
    const int there = oc_scene(OC_SCENE_AEROBATICS);
    oc_auto(OC_AUTO_SHOW);
    CHECK(there == 1 && get(OC_AUTO) == OC_AUTO_SHOW, "no other display to fly in between");
    const oc::State other = oc::g;   // from the air: flown for a while, whatever its crew might remember outside the state is of this one
    std::vector<Stop> last(BACK), few;
    int stops = 0, differ = 0, astray = 0;
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_SHOW);
    for (int k = 0; k * EVERY < N; ++k) {
        const Stop here{oc::g, oc::hands, k * EVERY};
        if (k >= BACK) {
            const unsigned h = oc_hash();
            oc::g = other;
            oc_step(60);
            take(last[k % BACK]);
            oc_step(BACK * EVERY);
            ++stops;
            if (oc_hash() != h) ++differ;
            take(here);
        }
        last[k % BACK] = here;
        if (k % 123 == 17) few.push_back(here);
        oc_step(EVERY);
    }
    for (const Stop& k : few) {
        take(k);
        oc_step(N - k.at);
        if (oc_hash() != end[0] || std::memcmp(flown, oc_out(), sizeof flown) != 0) ++astray;
    }
    std::printf("  hash %08x; stopped at %d places and flown on three seconds, %d go elsewhere; at %zu of them to the end, %d end elsewhere\n", end[0], stops, differ, few.size(), astray);
    CHECK(differ == 0 && astray == 0 && stops > 700 && few.size() >= 5, "%d and %d of %d", differ, astray, stops);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"every_figure_is_its_name", everyFigureIsItsName},
    {"from_the_air_and_in_a_wind", fromTheAirAndInAWind},
    {"taken_over_at_any_moment", takenOverAtAnyMoment},
    {"refused_where_it_cannot_be", refusedWhereItCannotBe},
    {"hash_covers_the_display", hashCoversTheDisplay},
    {"the_same_twice_and_resumed", theSameTwiceAndResumed},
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
