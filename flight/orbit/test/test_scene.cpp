// The start points' tests (orbit_scene.h). What is held: a scene is the same whatever was flown before it; the craft
// is where the header says, whole, in balance and not falling; the crews its card names take it from there and finish;
// a person can finish it by hand; and a run from a scene replays as any run does. Run one by name or all; ctest runs
// each line below that reads "// TEST: <name>". MIT.
//
// TEST: a_scene_needs_a_start_point
// TEST: no_such_scene_changes_nothing
// TEST: the_same_every_time
// TEST: each_is_where_it_says
// TEST: starts_in_balance
// TEST: the_climb_is_the_crews_own
// TEST: refused_the_craft_goes_back_to_who_had_it
// TEST: the_crews_at_the_ring_take_it
// TEST: the_crew_flies_it_home
// TEST: handed_the_craft_on_final_the_crew_goes_straight_in
// TEST: landed_on_17c_by_hand
// TEST: flown_by_hand_at_the_ring
// TEST: replays_from_every_scene

#include "../core/orbit_core.h"
#include "../core/orbit_deck.h"
#include "../core/orbit_dock.h"
#include "../core/orbit_fd.h"
#include "../core/orbit_return.h"
#include "../core/orbit_scene.h"
#include "../core/orbit_wind.h"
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
const double D2R = 3.14159265358979323846 / 180;

double get(int i) { return oc_out()[i]; }
double dock(int i) { return oc_dock_out()[i]; }
double deck(int i) { return oc_deck_out()[i]; }
double ret(int i) { return oc_return_out()[i]; }

const char* NAMES[OC_SCENE_COUNT] = {"the runway", "over Dallas", "long final", "the edge of space", "in orbit", "the port", "the approach", "the hover", "the deck", "the entry", "the glide", "the mountains, not built yet", "over the Gulf"};

// Every scene there is; 11, the mountains', is not built yet.
std::vector<int> scenes() {
    std::vector<int> all;
    for (int i = 0; i < OC_SCENE_COUNT; ++i) if (i != 11) all.push_back(i);
    return all;
}

// A new flight in the roofed world: a world is kept from one flight to the next, and the approach opens it.
void newFlight() {
    oc_reset(LAT, LON, HDG);
    oc_world(OC_WORLD_ROOFED);
}

// Everything the page can read, and the state's hash, as they stand.
struct Seen {
    unsigned hash;
    double out[OC_COUNT], dock[OC_DOCK_COUNT], deck[OC_DECK_COUNT], ret[OC_RET_COUNT], wind[OC_WIND_COUNT], ringAir[OC_RA_COUNT], tv[OC_TV_COUNT], boom[OC_BOOM_COUNT];
};
Seen see() {
    Seen s;
    std::memset(&s, 0, sizeof s);
    s.hash = oc_hash();
    std::memcpy(s.out, oc_out(), sizeof s.out);
    std::memcpy(s.dock, oc_dock_out(), sizeof s.dock);
    std::memcpy(s.deck, oc_deck_out(), sizeof s.deck);
    std::memcpy(s.ret, oc_return_out(), sizeof s.ret);
    std::memcpy(s.wind, oc_wind_out(), sizeof s.wind);
    std::memcpy(s.ringAir, oc_ring_air_out(), sizeof s.ringAir);
    std::memcpy(s.tv, oc_tv_out(), sizeof s.tv);
    std::memcpy(s.boom, oc_boom_out(), sizeof s.boom);
    return s;
}
bool same(const Seen& a, const Seen& b) { return std::memcmp(&a, &b, sizeof a) == 0; }

bool finite() {
    const struct { const double* v; int n; } blocks[] = {{oc_out(), oc_out_len()}, {oc_dock_out(), oc_dock_out_len()}, {oc_deck_out(), oc_deck_out_len()}, {oc_return_out(), oc_return_out_len()}};
    for (const auto& b : blocks) for (int i = 0; i < b.n; ++i) if (!std::isfinite(b.v[i])) return false;
    return true;
}

// Another flight, ill used, so that whatever a scene leaves unset would show.
void flySomethingElse(int k) {
    oc_auto(OC_AUTO_OFF);
    oc_controls(0.7, -0.9, 0.4, 0.8, 1, -1, 0.5, 0, 1);
    oc_wind(5 + k, 2.0);
    oc_tv(1);
    oc_fd(k % 2);
    oc_deck_disturb(0.03, 0.02, 0.2, 0.3, 0.05, 9);
    oc_step(700);
    oc_sas(k % 6);
    oc_step(300);
}

// ---- which scenes there are ----------------------------------------------------------------------------------------

// Before any flight there is no runway to measure from: refused. (Run by name, as ctest does, nothing has been flown.)
void aSceneNeedsAStartPoint() {
    if (oc::ring.valid) { std::printf("  a flight has been started in this run: by name only\n"); return; }
    for (int scene = 0; scene < OC_SCENE_COUNT; ++scene) CHECK(oc_scene(scene) == 0, "%s was taken with no start point", NAMES[scene]);
}

void noSuchSceneChangesNothing() {
    oc_reset(LAT, LON, HDG);
    oc_step(5000);
    const Seen was = see();
    for (int scene : {-1, (int)OC_SCENE_COUNT, 1000}) {
        CHECK(oc_scene(scene) == 0, "scene %d was taken", scene);
        CHECK(same(was, see()), "scene %d, refused, changed the flight", scene);
    }
}

// A scene is a state, not a change to one: chosen first, chosen again, or chosen in the middle of any other flight, it
// is the same to the last bit, and it leaves the start point where it was. The runway is the start of every flight.
void theSameEveryTime() {
    oc_reset(LAT, LON, HDG);
    const Seen start = see();
    std::vector<Seen> first;
    for (int s : scenes()) { newFlight(); CHECK(oc_scene(s) == 1, "%s: refused", NAMES[s]); first.push_back(see()); }
    CHECK(same(first[OC_SCENE_RUNWAY], start), "the runway is not where every flight starts");
    int k = 0;
    for (int s : scenes()) {
        newFlight();
        flySomethingElse(k);
        oc_scene(s);
        const bool again = same(first[k], see());
        CHECK(again, "%s: another state after another flight (hash %08x, first %08x)", NAMES[s], oc_hash(), first[k].hash);
        ++k;
    }
    for (size_t i = 0; i < first.size(); ++i)
        for (size_t j = 0; j < i; ++j) CHECK(first[i].hash != first[j].hash, "scenes %zu and %zu hash alike", i, j);
    newFlight();
    CHECK(same(start, see()), "the scenes moved the start point, or the Ring");
}

// ---- where they are ------------------------------------------------------------------------------------------------

void eachIsWhereItSays() {
    oc_reset(LAT, LON, HDG);
    for (int s : scenes()) {
        oc_scene(s);
        const oc::State& g = oc::g;
        CHECK(finite(), "%s: a readout is not a number", NAMES[s]);
        CHECK(get(OC_CRASHED) == 0, "%s: starts crashed", NAMES[s]);
        CHECK((g.prop > 0 || s == OC_SCENE_GLIDE) && g.prop <= oc::M_PROP0 && g.thr >= 0 && g.thr <= 1, "%s: %.0f kg, throttle %.3f", NAMES[s], g.prop, g.thr);
        CHECK(std::fabs(g.q.w * g.q.w + g.q.x * g.q.x + g.q.y * g.q.y + g.q.z * g.q.z - 1) < 1e-12, "%s: the attitude is no rotation", NAMES[s]);
        CHECK(oc::hands.gearDown == g.gear, "%s: the hands hold the gear %d, it is %d", NAMES[s], oc::hands.gearDown, g.gear);
        CHECK(g.dock.autoBefore == g.autoMode && g.deck.autoBefore == g.autoMode, "%s: a refused crew would hand the craft to %d or %d, not %d",
              NAMES[s], g.dock.autoBefore, g.deck.autoBefore, g.autoMode);
        CHECK(std::fabs(get(OC_T) / OC_DT - (double)g.n) < 1e-6, "%s: the clock is not its steps", NAMES[s]);
    }
    const double passing = OC_DOCK_ENGAGE_SPEED;
    auto vrel = [] { return std::hypot(get(OC_VREL_E), std::hypot(get(OC_VREL_N), get(OC_VREL_U))); };

    oc_scene(OC_SCENE_AEROBATICS);
    std::printf("  over Dallas: %.0f m up, %.0f m/s, %.1f km from the field and flying at it, thrust %.0f%%, %.1f t in the tank\n", get(OC_ALT), get(OC_TAS),
                ret(OC_RET_RANGE) / 1000, 100 * get(OC_THROTTLE), get(OC_PROP) / 1000);
    CHECK(std::fabs(get(OC_ALT) - 3000) < 1 && get(OC_AUTO) == OC_AUTO_OFF && get(OC_THROTTLE) > 0.05, "%.0f m up, thrust %.2f", get(OC_ALT), get(OC_THROTTLE));
    CHECK(oc::T_MAX / (get(OC_MASS) * oc::G0) > 1.4, "the drive lifts the craft and %.2f of its weight more", oc::T_MAX / (get(OC_MASS) * oc::G0) - 1);

    oc_scene(OC_SCENE_FINAL);
    {
        // level at the height the glide path (3 degrees, 15 m over the threshold at the wheels) has 14 km out, on the line
        const V3 p{get(OC_SITE_E), get(OC_SITE_N), get(OC_SITE_U)};
        const double out = ret(OC_RET_RANGE), path = 18 + 14000 * std::tan(3 * D2R);
        const double across = p.x * std::cos(HDG * D2R) - p.y * std::sin(HDG * D2R);
        std::printf("  long final: %.2f km out, %.1f m up (the path 14 km out %.1f), %.2f m off the line, heading %.2f, the gear %s\n", out / 1000, get(OC_ALT), path, across, get(OC_HDG_DEG),
                    get(OC_GEAR) > 0 ? "down" : "up");
        CHECK(out > 14000 && out < 18000 && std::fabs(get(OC_ALT) - path) < 0.5 && std::fabs(across) < 0.5, "%.0f m out, %.1f m up, %.2f m off", out, get(OC_ALT), across);
        CHECK(std::fabs(get(OC_HDG_DEG) - HDG) < 0.2 && get(OC_GEAR) == 1 && get(OC_AUTO) == OC_AUTO_OFF, "heading %.2f", get(OC_HDG_DEG));
    }

    oc_scene(OC_SCENE_GLIDE);
    {
        const V3 p{get(OC_SITE_E), get(OC_SITE_N), get(OC_SITE_U)};
        const double out = ret(OC_RET_RANGE), across = p.x * std::cos(HDG * D2R) - p.y * std::sin(HDG * D2R);
        std::printf("  the glide: %.2f km out, %.0f m up, %.2f m off the line, %.0f m/s, sinking %.1f, %.0f kg in the tank\n", out / 1000, get(OC_ALT), across, get(OC_TAS), -get(OC_VS), get(OC_PROP));
        CHECK(std::fabs(out - 12000) < 1 && std::fabs(get(OC_ALT) - 2700) < 1 && std::fabs(across) < 0.5 && get(OC_PROP) == 0 && get(OC_AUTO) == OC_AUTO_OFF, "%.0f m out, %.0f m up, %.0f kg", out, get(OC_ALT), get(OC_PROP));
        // there is no drive: the throttle opened gives nothing
        oc_controls(0, 0, 0, 1, 0, 0, 0, 0, 0);
        oc_step(100);
        CHECK(get(OC_THROTTLE) == 0 && get(OC_PROP) == 0, "the drive gives %.2f on an empty tank", get(OC_THROTTLE));
    }

    oc_scene(OC_SCENE_EDGE);
    std::printf("  the edge of space: %.1f km up, climbing at %.0f m/s, the top of its path %.0f km\n", get(OC_ALT) / 1000, get(OC_VS), get(OC_APO) / 1000);
    CHECK(get(OC_ALT) >= 100000 && get(OC_ALT) < 100100 && get(OC_VS) > 100 && get(OC_AUTO) == OC_AUTO_CREW, "%.0f m up, %.0f m/s", get(OC_ALT), get(OC_VS));

    oc_scene(OC_SCENE_ORBIT);
    std::printf("  in orbit: %.1f x %.1f km, the Ring %.2f km ahead, passing it at %.2f m/s, the engine %s\n", get(OC_APO) / 1000, get(OC_PERI) / 1000, get(OC_RING_RANGE) / 1000, vrel(),
                get(OC_THROTTLE) == 0 ? "off" : "on");
    CHECK(get(OC_PHASE) == OC_PH_ORBIT && std::fabs(get(OC_RING_RANGE) - oc::RING_AHEAD) < 500 && vrel() < passing && get(OC_THROTTLE) == 0, "the Ring %.0f m off at %.1f m/s", get(OC_RING_RANGE), vrel());
    {
        const V3 nose = oc::rot(oc::g.q, {1, 0, 0}), to = oc::unit(oc::ringPos(get(OC_T)) - oc::g.r);
        CHECK(std::acos(oc::clampd(oc::dot(nose, to), -1, 1)) < 1 * D2R, "the nose %.1f degrees off the Ring", std::acos(oc::clampd(oc::dot(nose, to), -1, 1)) / D2R);
    }

    oc_scene(OC_SCENE_PORT);
    std::printf("  the port: %.0f m from it, %.1e m off its axis, the nose %.1e degrees off it, the key %.1e out, turning with it to %.1e deg/s\n", dock(OC_DOCK_GAP),
                std::hypot(dock(OC_DOCK_OFF_Y), dock(OC_DOCK_OFF_Z)), dock(OC_DOCK_ANGLE_DEG), dock(OC_DOCK_ROLL_DEG), dock(OC_DOCK_ROLL_RATE_DPS));
    CHECK(std::fabs(dock(OC_DOCK_GAP) - (OC_STANDOFF_M - OC_DOCK_PROBE_M)) < 0.01 && std::hypot(dock(OC_DOCK_OFF_Y), dock(OC_DOCK_OFF_Z)) < 0.01, "%.2f m from it", dock(OC_DOCK_GAP));
    CHECK(dock(OC_DOCK_ANGLE_DEG) < 0.01 && std::fabs(dock(OC_DOCK_ROLL_DEG)) < 0.01 && std::fabs(dock(OC_DOCK_ROLL_RATE_DPS)) < 0.01 && std::fabs(dock(OC_DOCK_CLOSING)) < 0.001, "not lined up");
    CHECK(get(OC_AUTO) == OC_AUTO_OFF && get(OC_SAS) == OC_SAS_PORT, "flown by %.0f, holding %.0f", get(OC_AUTO), get(OC_SAS));

    oc_scene(OC_SCENE_APPROACH);
    {
        const double* a = oc_autoland_out();
        std::printf("  the approach: in the open Ring, %.0f m out from pad %.0f, %.3f m up, %.2f m/s down the path, %.1e m off it, %.2f g, %.0f s to the touchdown\n", a[OC_AL_TO_GO], a[OC_AL_PAD] + 1,
                    a[OC_AL_HEIGHT], a[OC_AL_SPEED], std::hypot(a[OC_AL_GS_M], a[OC_AL_LOC_M]), a[OC_AL_PULL], a[OC_AL_TIME]);
        CHECK(oc_world(OC_WORLD_OPEN) == OC_WORLD_OPEN && get(OC_AUTO) == OC_AUTO_AUTOLAND && a[OC_AL_PHASE] == OC_AL_PH_FINAL, "flown by %.0f, phase %.0f", get(OC_AUTO), a[OC_AL_PHASE]);
        CHECK(std::fabs(a[OC_AL_HEIGHT] - OC_AL_FIX_M) < 1e-3 && std::hypot(a[OC_AL_GS_M], a[OC_AL_LOC_M]) < 1e-3 && std::fabs(a[OC_AL_SPEED] - OC_AL_FIX_SPEED) < 0.1, "%.3f m up, %.2f m/s", a[OC_AL_HEIGHT], a[OC_AL_SPEED]);
        CHECK(get(OC_GEAR) == 1, "the gear is up");
    }

    for (int s : {(int)OC_SCENE_HOVER, (int)OC_SCENE_DECK}) {
        oc_scene(s);
        std::printf("  %s: %.3f m over the floor, %.1e m from pad 2's centre, moving %.1e m/s against it, %.3f g, the swivel at %.0f\n", NAMES[s], deck(OC_DECK_HEIGHT),
                    std::hypot(deck(OC_DECK_SECTOR_S), deck(OC_DECK_C)), std::hypot(deck(OC_DECK_ALONG), std::hypot(deck(OC_DECK_ACROSS), deck(OC_DECK_VERTICAL))), get(OC_G), deck(OC_DECK_NOZZLE_DEG));
        CHECK(std::hypot(deck(OC_DECK_SECTOR_S), deck(OC_DECK_C)) < 0.01, "%s: %.2f m along, %.2f m across from the middle pad", NAMES[s], deck(OC_DECK_SECTOR_S), deck(OC_DECK_C));
        CHECK(get(OC_AUTO) == OC_AUTO_OFF && get(OC_SAS) == OC_SAS_DECK && get(OC_GEAR) == 1 && oc::hands.throttle == 0.5, "%s: not in the pilot's deck hold", NAMES[s]);
    }
    CHECK(deck(OC_DECK_ON_DECK) == 1 && deck(OC_DECK_PHASE) == OC_DECK_PH_LANDED && deck(OC_DECK_TD_VERDICT) == OC_DECK_V_NONE && get(OC_THROTTLE) == 0,
          "on the deck %.0f, phase %.0f, a touchdown judged %.0f", deck(OC_DECK_ON_DECK), deck(OC_DECK_PHASE), deck(OC_DECK_TD_VERDICT));
    oc_scene(OC_SCENE_HOVER);
    CHECK(std::fabs(deck(OC_DECK_HEIGHT) - OC_DECK_HOVER_M) < 1e-6 && deck(OC_DECK_ON_DECK) == 0, "hovering %.3f m up", deck(OC_DECK_HEIGHT));

    oc_scene(OC_SCENE_ENTRY);
    std::printf("  the entry: %.1f km up at %.0f m/s, %.0f km to go, the attack %.1f degrees, the low point %.0f km, the heat %.0f kW/m2\n", get(OC_ALT) / 1000, get(OC_TAS),
                ret(OC_RET_RANGE) / 1000, get(OC_ALPHA_DEG), get(OC_PERI) / 1000, ret(OC_RET_HEAT) / 1000);
    CHECK(get(OC_ALT) < OC_RET_INTERFACE_M && get(OC_ALT) > 100000 && get(OC_PERI) > 0 && get(OC_PERI) < 80000 && get(OC_VS) < 0, "%.0f m up, the low point %.0f m", get(OC_ALT), get(OC_PERI));
    CHECK(std::fabs(get(OC_ALPHA_DEG) - 40) < 0.1 && std::fabs(get(OC_ROLL_DEG)) < 0.1 && get(OC_AUTO) == OC_AUTO_RETURN, "the attack %.1f, the bank %.1f, flown by %.0f", get(OC_ALPHA_DEG),
          get(OC_ROLL_DEG), get(OC_AUTO));
}

// ---- in balance ----------------------------------------------------------------------------------------------------

// Left alone with the hands as the scene has them, each goes on as it is for ten seconds: level over Dallas and on
// final, down its slope with no drive, holding off the port, still over the pad and on it, the entry's nose where the entry has it. A scene set a little wrong falls, climbs,
// turns or lurches; the bounds are what a person would not notice.
void startsInBalance() {
    oc_reset(LAT, LON, HDG);
    oc_scene(OC_SCENE_AEROBATICS);
    double alt = get(OC_ALT), tas = get(OC_TAS), hdg = get(OC_HDG_DEG), worstG = 0;
    for (int i = 0; i < 500; ++i) { oc_step(1); worstG = std::fmax(worstG, std::fabs(get(OC_G) - 1)); }
    std::printf("  over Dallas, 10 s hands off: %+.3f m, %+.3f m/s, %+.3f degrees of heading, within %.4f of one g\n", get(OC_ALT) - alt, get(OC_TAS) - tas, get(OC_HDG_DEG) - hdg, worstG);
    CHECK(std::fabs(get(OC_ALT) - alt) < 1 && std::fabs(get(OC_TAS) - tas) < 0.2 && std::fabs(get(OC_HDG_DEG) - hdg) < 0.02 && worstG < 0.01, "%+.2f m, %+.2f m/s, %.3f g", get(OC_ALT) - alt, get(OC_TAS) - tas, worstG);

    oc_scene(OC_SCENE_FINAL);
    alt = get(OC_ALT);
    oc_step(500);
    {
        const V3 p{get(OC_SITE_E), get(OC_SITE_N), get(OC_SITE_U)};
        const double across = p.x * std::cos(HDG * D2R) - p.y * std::sin(HDG * D2R);
        std::printf("  on final, 10 s hands off: %+.2f m of height, %+.2f m off the line\n", get(OC_ALT) - alt, across);
        CHECK(std::fabs(get(OC_ALT) - alt) < 1 && std::fabs(across) < 0.2, "%+.2f m of height, %+.2f m off the line", get(OC_ALT) - alt, across);
    }

    oc_scene(OC_SCENE_GLIDE);
    {   // down its slope at its speed, the weight as it should be: what the slope takes off one g, and no lurch
        const double v = get(OC_TAS), slope = std::asin(-get(OC_VS) / v), from = ret(OC_RET_RANGE), high = get(OC_ALT);
        double lurch = 0, was = get(OC_G);
        for (int i = 0; i < 500; ++i) { oc_step(1); lurch = std::fmax(lurch, std::fabs(get(OC_G) - was)); was = get(OC_G); }
        const double ratio = (from - ret(OC_RET_RANGE)) / (high - get(OC_ALT));
        std::printf("  the glide, 10 s hands off: %+.2f m/s, %.2f m along for each down (set for %.2f), %.4f g, never changing by more than %.1e in a step\n", get(OC_TAS) - v, ratio, 1 / std::tan(slope), get(OC_G), lurch);
        CHECK(std::fabs(get(OC_TAS) - v) < 1 && std::fabs(ratio * std::tan(slope) - 1) < 0.02 && lurch < 0.002, "%+.2f m/s, %.2f to 1, %.4f g in a step", get(OC_TAS) - v, ratio, lurch);
    }

    oc_scene(OC_SCENE_PORT);
    oc_step(500);
    std::printf("  off the port, 10 s hands off: %.3f m from the hold point, still lined up to %.1e degrees\n", get(OC_PORT_RANGE), dock(OC_DOCK_ANGLE_DEG));
    CHECK(get(OC_PORT_RANGE) < 0.1 && dock(OC_DOCK_ANGLE_DEG) < 0.05 && std::fabs(dock(OC_DOCK_ROLL_DEG)) < 0.05, "%.3f m off the hold point", get(OC_PORT_RANGE));

    oc_scene(OC_SCENE_APPROACH);
    {   // down the path from the first step, with no lurch; and on to the pad
        double off = 0, lurch = 0, was = get(OC_G), nod = 0;
        auto pitch = [] {   // the nose over the floor's level there
            const V3 d = oc::g.r - oc::ringPos(get(OC_T)), out = oc::unit(d - oc::ring.axis * oc::dot(d, oc::ring.axis));
            return std::asin(oc::clampd(-oc::dot(oc::rot(oc::g.q, {1, 0, 0}), out), -1, 1)) / D2R;
        };
        const double nose = pitch();
        for (int i = 0; i < 500; ++i) {
            oc_step(1);
            nod = std::fmax(nod, std::fabs(pitch() - nose));
            off = std::fmax(off, std::fabs(oc_autoland_out()[OC_AL_GS_M]));
            lurch = std::fmax(lurch, std::fabs(get(OC_G) - was));
            was = get(OC_G);
        }
        while (get(OC_AUTO) == OC_AUTO_AUTOLAND && get(OC_T) < 1400) oc_step(10);
        std::printf("  the approach, 10 s: %.1e m off the path at the most, the weight never changing by more than %.1e g in a step; down at %.0f s, verdict %.0f\n", off, lurch, get(OC_T) - 1230, deck(OC_DECK_TD_VERDICT));
        CHECK(nod < 0.1, "the cabin, turning with the path 1.6 degrees a second, nods by %.2f degrees", nod);
        CHECK(off < 0.05 && lurch < 0.002 && deck(OC_DECK_TD_VERDICT) == OC_DECK_V_LANDED && get(OC_CRASHED) == 0, "%.3f m off, %.4f g in a step, verdict %.0f", off, lurch, deck(OC_DECK_TD_VERDICT));
    }

    for (int s : {(int)OC_SCENE_HOVER, (int)OC_SCENE_DECK}) {
        oc_scene(s);
        const double h = deck(OC_DECK_HEIGHT);
        double worst = 0, lurch = 0, was = get(OC_G);
        for (int i = 0; i < 500; ++i) {
            oc_step(1);
            worst = std::fmax(worst, std::hypot(deck(OC_DECK_HEIGHT) - h, std::hypot(deck(OC_DECK_SECTOR_S), deck(OC_DECK_C))));
            lurch = std::fmax(lurch, std::fabs(get(OC_G) - was));
            was = get(OC_G);
        }
        std::printf("  %s, 10 s hands off: moved %.1e m at the most, the weight never changing by more than %.1e g in a step\n", NAMES[s], worst, lurch);
        CHECK(worst < 0.02 && lurch < 0.005 && get(OC_CRASHED) == 0, "%s: moved %.3f m, %.4f g in a step", NAMES[s], worst, lurch);
    }

    oc_scene(OC_SCENE_ENTRY);
    double worstAttack = 0;
    for (int i = 0; i < 500; ++i) { oc_step(1); worstAttack = std::fmax(worstAttack, std::fabs(get(OC_ALPHA_DEG) - 40)); }
    std::printf("  the entry's first 10 s: the attack within %.2f degrees of 40", worstAttack);
    CHECK(worstAttack < 0.2, "the attack %.2f degrees off", worstAttack);
    CHECK(ret(OC_RET_GLOW) == 0, "the air glows already");
    while (ret(OC_RET_GLOW) == 0 && get(OC_T) < 4900) oc_step(1);
    std::printf("; the air begins to glow at %.1f s\n", get(OC_T) - 4780);
    CHECK(std::fabs(get(OC_T) - 4780 - 13) < 1, "the card says thirteen seconds: %.1f", get(OC_T) - 4780);
}

// The edge of space and the orbit are the crew's own climb from the runway, bit for bit, but for the hands, which are
// where the craft is for whoever takes it: flown on from the edge, the crew ends where it ends from the brakes.
void theClimbIsTheCrewsOwn() {
    oc_reset(LAT, LON, HDG);
    oc_scene(OC_SCENE_ORBIT);
    const long at = std::lround(get(OC_T) / OC_DT);
    const Seen orbit = see();
    auto hands = [] { oc_controls(0, 0, 0, get(OC_THROTTLE), 0, 0, 0, (int)get(OC_GEAR), 0); };
    oc_scene(OC_SCENE_EDGE);
    const long from = std::lround(get(OC_T) / OC_DT);
    oc_step((int)(at - from));
    hands();
    CHECK(same(orbit, see()), "flown on from the edge of space, the crew ends elsewhere than the orbit's scene");
    oc_reset(LAT, LON, HDG);
    oc_step((int)at);
    hands();
    CHECK(same(orbit, see()), "the orbit is not the crew's own from the runway");
    std::printf("  the edge at %.2f s and the orbit at %.2f s are the crew's own flight, hash %08x\n", from * OC_DT, at * OC_DT, oc_hash());
}

// ---- who takes it --------------------------------------------------------------------------------------------------

// Asked for a crew that will not have it, before a step has been flown, the craft stays with who had it.
void refusedTheCraftGoesBackToWhoHadIt() {
    oc_reset(LAT, LON, HDG);
    int refused = 0;
    for (int s : scenes()) {
        for (int mode : {(int)OC_AUTO_APPROACH, (int)OC_AUTO_DOCK, (int)OC_AUTO_DECK, (int)OC_AUTO_TAKEOFF, (int)OC_AUTO_AUTOLAND}) {
            oc_scene(s);
            const int had = (int)get(OC_AUTO);
            oc_auto(mode);
            if ((int)get(OC_AUTO) == mode) continue;
            ++refused;
            CHECK((int)get(OC_AUTO) == had, "%s: %d refused, and the craft went from %d to %.0f", NAMES[s], mode, had, get(OC_AUTO));
        }
    }
    std::printf("  %d refusals, each leaving the craft where it was\n", refused);
    CHECK(refused > 20, "only %d refusals", refused);
}

// What the cards say to press at the Ring: the crews take the craft, and do what they say.
void theCrewsAtTheRingTakeIt() {
    oc_reset(LAT, LON, HDG);
    auto until = [](double seconds, bool (*done)()) {
        const double t0 = get(OC_T);
        while (get(OC_T) - t0 < seconds && get(OC_CRASHED) == 0 && !done()) oc_step(5);
        return get(OC_CRASHED) == 0 && done() ? get(OC_T) - t0 : -1.0;
    };
    auto docked = [] { return dock(OC_DOCK_PHASE) == OC_DOCK_PH_DOCKED; };
    auto landed = [] { return deck(OC_DECK_PHASE) == OC_DECK_PH_LANDED; };
    auto holding = [] { return get(OC_AUTO) == OC_AUTO_APPROACH && get(OC_PORT_RANGE) < 2; };
    const struct { int scene, mode; double limit; bool (*done)(); const char* what; } jobs[] = {
        {OC_SCENE_ORBIT, OC_AUTO_APPROACH, 900, holding, "flown to the hub"},
        {OC_SCENE_ORBIT, OC_AUTO_DOCK, 1300, docked, "docked"},
        {OC_SCENE_ORBIT, OC_AUTO_DECK, 1100, landed, "landed on the deck"},
        {OC_SCENE_PORT, OC_AUTO_DOCK, 450, docked, "docked"},
        {OC_SCENE_PORT, OC_AUTO_DECK, 200, landed, "landed on the deck"},
        {OC_SCENE_HOVER, OC_AUTO_DECK, 60, landed, "landed"},
        {OC_SCENE_HOVER, OC_AUTO_TAKEOFF, 140, holding, "climbed out to the hold point"},
        {OC_SCENE_DECK, OC_AUTO_TAKEOFF, 140, holding, "taken off to the hold point"},
    };
    for (const auto& j : jobs) {
        oc_scene(j.scene);
        const double prop = get(OC_PROP);
        oc_auto(j.mode);
        CHECK((int)get(OC_AUTO) == j.mode, "%s: crew %d refused (docking %.0f, the deck %.0f)", NAMES[j.scene], j.mode, dock(OC_DOCK_REFUSED), deck(OC_DECK_REFUSED));
        const double took = until(j.limit, j.done);
        std::printf("  from %s: %s in %.0f s, %.0f kg\n", NAMES[j.scene], j.what, took, prop - get(OC_PROP));
        CHECK(took > 0, "%s: not %s in %.0f s; crashed %.0f", NAMES[j.scene], j.what, j.limit, get(OC_CRASHED));
        if (j.done == +landed) CHECK(deck(OC_DECK_TD_VERDICT) == OC_DECK_V_LANDED, "%s: a touchdown judged %.0f", NAMES[j.scene], deck(OC_DECK_TD_VERDICT));
    }
}

// RETURN from the three scenes in the air: on 17C, stopped, inside the flight home's limits and its own promise.
void theCrewFliesItHome() {
    oc_reset(LAT, LON, HDG);
    for (int s : {(int)OC_SCENE_AEROBATICS, (int)OC_SCENE_FINAL, (int)OC_SCENE_ENTRY}) {
        oc_scene(s);
        const double t0 = get(OC_T);
        oc_auto(OC_AUTO_RETURN);   // the entry's has it already
        CHECK(get(OC_AUTO) == OC_AUTO_RETURN, "%s: refused", NAMES[s]);
        while (get(OC_T) - t0 < 4000 && get(OC_CRASHED) == 0 && ret(OC_RET_STOPPED) == 0) oc_step(10);
        std::printf("  from %s: down in %.0f s, %.0f m past the threshold, %.2f m off the line, sinking %.2f m/s; the most %.2f g, %.0f kW/m2\n", NAMES[s], ret(OC_RET_TD_T) - t0,
                    ret(OC_RET_TD_ALONG), ret(OC_RET_TD_OFF), ret(OC_RET_TD_SINK), ret(OC_RET_LOAD_PEAK), ret(OC_RET_HEAT_PEAK) / 1000);
        CHECK(get(OC_CRASHED) == 0 && ret(OC_RET_STOPPED) == 1, "%s: not stopped on the runway", NAMES[s]);
        CHECK(ret(OC_RET_TD_ALONG) > 300 && ret(OC_RET_TD_ALONG) < 600 && std::fabs(ret(OC_RET_TD_OFF)) < 0.1 && ret(OC_RET_TD_SINK) < 1, "%s: %.0f m in, %.2f m off, %.2f m/s", NAMES[s],
              ret(OC_RET_TD_ALONG), ret(OC_RET_TD_OFF), ret(OC_RET_TD_SINK));
        CHECK(ret(OC_RET_OVER) == 0, "%s: over limits %.0f", NAMES[s], ret(OC_RET_OVER));
        if (s == OC_SCENE_FINAL) CHECK(ret(OC_RET_TD_T) - t0 < 180, "not straight in: down after %.0f s", ret(OC_RET_TD_T) - t0);
    }
}

// A person flies the final a while and hands the craft back: the crew lands it straight ahead, wherever down the path it
// is given, a little high, low or to a side; so far to a side so near that it could not get back to the line, it goes
// round. (It went round its circle, four minutes, from anywhere inside 14 km: return.cpp, straightIn.)
void handedTheCraftOnFinalTheCrewGoesStraightIn() {
    oc_reset(LAT, LON, HDG);
    int straight = 0;
    double worstOff = 0, worstSink = 0, worstG = 0;
    auto given = [](double out, double side, double high) {   // the seconds to the touch; the craft moved over from the crew's own path
        oc_scene(OC_SCENE_FINAL);
        oc_auto(OC_AUTO_RETURN);
        while (ret(OC_RET_RANGE) > out) oc_step(1);
        oc_auto(OC_AUTO_OFF);
        const V3 up = oc::unit(oc::g.r), way = oc::unit(oc::g.v - oc::cross(V3{0, 0, oc::WE}, oc::g.r));
        oc::g.r = oc::g.r + oc::cross(way, up) * side + up * high;
        oc_auto(OC_AUTO_RETURN);
        const double t0 = get(OC_T);
        while (get(OC_T) - t0 < 900 && get(OC_CRASHED) == 0 && ret(OC_RET_TOUCHED) == 0) oc_step(5);
        return get(OC_CRASHED) == 0 && ret(OC_RET_TOUCHED) == 1 ? get(OC_T) - t0 : -1.0;
    };
    for (double out : {14500.0, 13900.0, 12000.0, 8000.0, 5000.0, 3000.0, 2100.0})
        for (double side : {0.0, 0.07, -0.07})
            for (double high : {0.0, 120.0, -60.0}) {
                const double off = side * std::fmin(5000.0, out - 1000), took = given(out, off, high);
                straight += took > 0 && took < out / 90 + 10;
                CHECK(took > 0 && took < out / 90 + 10, "given it %.1f km out, %.0f m to a side, %.0f m high: down after %.0f s", out / 1000, off, high, took);
                worstOff = std::fmax(worstOff, std::fabs(ret(OC_RET_TD_OFF)));
                worstSink = std::fmax(worstSink, ret(OC_RET_TD_SINK));
                worstG = std::fmax(worstG, ret(OC_RET_LOAD_PEAK));
            }
    std::printf("  given it at 63 places down the path: straight in from %d, at the worst %.2f m off the line, sinking %.2f m/s, %.2f g\n", straight, worstOff, worstSink, worstG);
    CHECK(worstOff < 3 && worstSink < 2 && worstG < OC_RET_LOAD_LIMIT, "%.2f m off, %.2f m/s, %.2f g", worstOff, worstSink, worstG);
    const double round = given(2100, 400, 0);
    std::printf("  400 m to a side with 2.1 km to go: round again, down after %.0f s, %.2f m off the line\n", round, ret(OC_RET_TD_OFF));
    CHECK(round > 150 && std::fabs(ret(OC_RET_TD_OFF)) < 1, "down after %.0f s, %.2f m off", round, ret(OC_RET_TD_OFF));
}

// ---- by hand -------------------------------------------------------------------------------------------------------

double clamp1(double v) { return std::fmax(-1.0, std::fmin(1.0, v)); }

// Long final, landed by a person who follows the director's cues 0.3 s late, on the keys' own rates: test_fd's person,
// cut down to a final (its stick is full at 10 degrees of pitch and 60 of bank, and leads the pitch cue by 0.4 s).
void landedOn17cByHand() {
    oc_reset(LAT, LON, HDG);
    oc_scene(OC_SCENE_FINAL);
    struct Look { double valid, pitch, bank, thr, aPitch, aRoll, phase; } mind[16] = {};
    double throttle = oc::hands.throttle, was = 0, worstPath = 0;
    long n = 0;
    CHECK((oc_step(1), get(OC_FD_VALID)) == 1 && get(OC_FD_PHASE) >= OC_FD_PH_TERMINAL, "the director does not show the way to the runway: phase %.0f", get(OC_FD_PHASE));
    const double t0 = get(OC_T);
    while (get(OC_T) - t0 < 600 && get(OC_CRASHED) == 0 && ret(OC_RET_STOPPED) == 0) {
        mind[n % 16] = {get(OC_FD_VALID), get(OC_FD_PITCH_DEG), get(OC_FD_BANK_DEG), get(OC_FD_THROTTLE), get(OC_PITCH_DEG), get(OC_ROLL_DEG), get(OC_FD_PHASE)};
        ++n;
        const Look& s = mind[n < 16 ? 0 : n % 16];
        const double e = s.pitch - s.aPitch, pitch = clamp1((e + 0.4 * (e - was) / OC_DT) / 10);
        was = e;
        throttle = oc::clampd(throttle + oc::clampd(3 * (s.thr - throttle), -0.6, 0.6) * OC_DT, 0, 1);
        if (s.thr <= 0) throttle = 0;
        const bool down = s.phase >= OC_FD_PH_ROLLOUT;
        oc_controls(pitch, clamp1((s.bank - s.aRoll) / 60), 0, throttle, 0, 0, 0, 1, down && s.aPitch < 1 ? 0.8 : 0);
        oc_step(1);
        const double out = ret(OC_RET_RANGE);
        if (get(OC_ON_GROUND) == 0 && out > 1000) worstPath = std::fmax(worstPath, std::fabs(get(OC_ALT) - (18 + std::fmin(out, 14000.0) * std::tan(3 * D2R))));
    }
    std::printf("  by hand: down in %.0f s, %.0f m past the threshold, %.2f m off the line, sinking %.2f m/s; never more than %.1f m off the glide path; stopped %.0f m down\n", ret(OC_RET_TD_T) - t0,
                ret(OC_RET_TD_ALONG), ret(OC_RET_TD_OFF), ret(OC_RET_TD_SINK), worstPath, ret(OC_RET_STOP_ALONG));
    CHECK(get(OC_CRASHED) == 0 && ret(OC_RET_STOPPED) == 1 && ret(OC_RET_TD_ALONG) > 0 && ret(OC_RET_TD_ALONG) < OC_RET_ZONE_M && std::fabs(ret(OC_RET_TD_OFF)) < 3 && ret(OC_RET_TD_SINK) < 5,
          "crashed %.0f, down %.0f m in, %.2f m off, %.2f m/s", get(OC_CRASHED), ret(OC_RET_TD_ALONG), ret(OC_RET_TD_OFF), ret(OC_RET_TD_SINK));
    CHECK(worstPath < 25, "%.1f m off the glide path", worstPath);
}

// Docked from the port's scene on the thrusters' keys alone; let down from the hover by shutting the throttle, and up
// off the deck by opening it.
void flownByHandAtTheRing() {
    oc_reset(LAT, LON, HDG);
    auto key = [](double e) { return e > 0.015 ? 1.0 : e < -0.015 ? -1.0 : 0.0; };
    oc_scene(OC_SCENE_PORT);
    double t0 = get(OC_T);
    while (get(OC_T) - t0 < 600 && get(OC_CRASHED) == 0 && dock(OC_DOCK_DOCKED) == 0) {
        const double closing = oc::clampd(0.05 * dock(OC_DOCK_GAP), 0.1, 1.5);
        oc_controls(0, 0, 0, 0, key(closing - dock(OC_DOCK_CLOSING)), key(oc::clampd(-0.3 * dock(OC_DOCK_OFF_Y), -0.5, 0.5) - dock(OC_DOCK_RATE_Y)),
                    key(oc::clampd(-0.3 * dock(OC_DOCK_OFF_Z), -0.5, 0.5) - dock(OC_DOCK_RATE_Z)), 0, 0);
        oc_step(1);
    }
    std::printf("  docked by the keys in %.0f s, at %.2f m/s, %.2f m off the centre\n", get(OC_T) - t0, dock(OC_DOCK_C_SPEED), dock(OC_DOCK_C_OFFSET));
    CHECK(dock(OC_DOCK_DOCKED) == 1, "not docked: the last contact %.0f, crashed %.0f", dock(OC_DOCK_VERDICT), get(OC_CRASHED));

    oc_scene(OC_SCENE_HOVER);
    t0 = get(OC_T);
    oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
    while (get(OC_T) - t0 < 120 && get(OC_CRASHED) == 0 && deck(OC_DECK_ON_DECK) == 0) oc_step(1);
    std::printf("  let down from the hover, the throttle shut: %.1f s, sinking %.2f m/s, %.2f m from the centre\n", get(OC_T) - t0, deck(OC_DECK_TD_SINK), deck(OC_DECK_TD_OFF));
    CHECK(deck(OC_DECK_TD_VERDICT) == OC_DECK_V_LANDED, "a touchdown judged %.0f", deck(OC_DECK_TD_VERDICT));

    oc_scene(OC_SCENE_DECK);
    oc_controls(0, 0, 0, 1, 0, 0, 0, 1, 0);
    oc_step(300);
    const double up = deck(OC_DECK_HEIGHT);
    oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0);
    oc_step(500);
    const double held = deck(OC_DECK_HEIGHT);
    oc_step(250);
    std::printf("  off the deck, the throttle open: %.1f m up in 6 s; the lever back in its middle, held to %.3f m\n", up, deck(OC_DECK_HEIGHT) - held);
    CHECK(up > 10 && get(OC_CRASHED) == 0 && std::fabs(deck(OC_DECK_HEIGHT) - held) < 0.1, "%.1f m up, then %.3f m of drift", up, deck(OC_DECK_HEIGHT) - held);
}

// ---- replay --------------------------------------------------------------------------------------------------------

// The same inputs from the same scene give the same flight: stepped in one go between them; in pieces, with the
// readouts read between; or stopped part way, the core used for something else, and stepped again from the scene. And
// a throttle of 0.999 for 1 is told apart, so the comparison can fail.
void replaysFromEveryScene() {
    oc_reset(LAT, LON, HDG);
    const int END = 3000, MARK = 250;
    auto run = [&](int scene, int to, int piece, double full) {
        std::vector<Seen> marks;
        oc_scene(scene);
        for (int n = 0; n <= to; ) {
            if (n % MARK == 0) marks.push_back(see());
            if (n == 500) oc_controls(0.3, -0.2, 0.1, full, 0.2, 0, -0.1, oc::g.gear, 0);
            if (n == 1000) oc_auto(OC_AUTO_OFF);
            if (n == 1250) oc_controls(-0.2, 0.5, 0, 0.6, 0, 1, 0, oc::g.gear, 0);
            if (n == 2000) { oc_auto(OC_AUTO_RETURN); oc_auto(OC_AUTO_DECK); }
            if (n == to) break;
            for (int left = MARK; left > 0; left -= piece) { oc_step(left < piece ? left : piece); if (piece < MARK) (void)see(); }
            n += MARK;
        }
        return marks;
    };
    int crashes = 0;
    for (int s : scenes()) {
        const std::vector<Seen> straight = run(s, END, MARK, 1);
        crashes += straight.back().out[OC_CRASHED] > 0;
        const std::vector<Seen> pieces = run(s, END, 7, 1);
        run(s, 1500, MARK, 1);
        flySomethingElse(s);
        const std::vector<Seen> again = run(s, END, MARK, 1), other = run(s, END, MARK, 0.999);
        bool agree = straight.size() == pieces.size() && straight.size() == again.size(), differs = false;
        for (size_t i = 0; i < straight.size() && agree; ++i) {
            agree = same(straight[i], pieces[i]) && same(straight[i], again[i]);
            differs = differs || !same(straight[i], other[i]);
        }
        CHECK(agree, "%s: a run from it does not replay", NAMES[s]);
        CHECK(differs, "%s: a throttle of 0.999 for 1 is not told apart", NAMES[s]);
    }
    std::printf("  %zu scenes, %d marks each, three ways: the same to the last bit (%d end in a crash, as flown)\n", scenes().size(), END / MARK + 1, crashes);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"a_scene_needs_a_start_point", aSceneNeedsAStartPoint},
    {"no_such_scene_changes_nothing", noSuchSceneChangesNothing},
    {"the_same_every_time", theSameEveryTime},
    {"each_is_where_it_says", eachIsWhereItSays},
    {"starts_in_balance", startsInBalance},
    {"the_climb_is_the_crews_own", theClimbIsTheCrewsOwn},
    {"refused_the_craft_goes_back_to_who_had_it", refusedTheCraftGoesBackToWhoHadIt},
    {"the_crews_at_the_ring_take_it", theCrewsAtTheRingTakeIt},
    {"the_crew_flies_it_home", theCrewFliesItHome},
    {"handed_the_craft_on_final_the_crew_goes_straight_in", handedTheCraftOnFinalTheCrewGoesStraightIn},
    {"landed_on_17c_by_hand", landedOn17cByHand},
    {"flown_by_hand_at_the_ring", flownByHandAtTheRing},
    {"replays_from_every_scene", replaysFromEveryScene},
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
