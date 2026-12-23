// Thrust vectoring's tests (orbit_tv.h). Its law is not built yet: what is held here is that the mode off, or on with a
// crew flying, changes nothing, and that what it reads out is the craft's. Run one by name or all; ctest runs each line
// below that reads "// TEST: <name>". MIT.
//
// TEST: off_changes_nothing
// TEST: the_crew_flies_on
// TEST: attack_past_the_stall

#include "../core/orbit_core.h"
#include "../core/orbit_tv.h"
#include "../core/internal.h"

#include <cmath>
#include <cstdio>
#include <cstring>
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

double get(int i) { return oc_out()[i]; }

double tv(int i) { return oc_tv_out()[i]; }

// A pilot's climb by hand, with the mode never touched, or switched on and off again before it: one flight, one hash.
void offChangesNothing() {
    unsigned hash[2];
    double flown[2][OC_COUNT];
    for (int touched = 0; touched < 2; ++touched) {
        oc_reset(LAT, LON, HDG);
        if (touched) { oc_tv(1); CHECK(tv(OC_TV_ON) == 1, "not on"); oc_tv(0); }
        oc_auto(OC_AUTO_OFF);
        for (int k = 0; k < 90; ++k) {   // 90 s: the roll, a climbing turn
            oc_controls(k < 25 ? 0 : 0.35, k > 50 ? 0.2 : 0, 0, 1, 0, 0, 0, k < 40, 0);
            oc_step(50);
        }
        hash[touched] = oc_hash();
        std::memcpy(flown[touched], oc_out(), sizeof flown[touched]);
    }
    CHECK(get(OC_ALT) > 500 && get(OC_CRASHED) == 0, "not flying: %g m", get(OC_ALT));
    CHECK(hash[0] == hash[1] && std::memcmp(flown[0], flown[1], sizeof flown[0]) == 0, "%08x against %08x", hash[0], hash[1]);
}

// On, with the crew flying: the mode is the pilot's, so the crew's flight is the same, and the readout says who flies.
void theCrewFliesOn() {
    double flown[2][OC_COUNT];
    for (int on = 0; on < 2; ++on) {
        oc_reset(LAT, LON, HDG);
        oc_tv(on);
        oc_step(10000);
        std::memcpy(flown[on], oc_out(), sizeof flown[on]);
        if (on) CHECK(tv(OC_TV_ON) == 1 && tv(OC_TV_FLYING) == 0 && tv(OC_TV_WHY) == OC_TV_NO_CREW, "on %g, flying %g, why %g", tv(OC_TV_ON), tv(OC_TV_FLYING), tv(OC_TV_WHY));
    }
    CHECK(std::memcmp(flown[0], flown[1], sizeof flown[0]) == 0, "the crew's flight is another with the mode on");
    oc_reset(LAT, LON, HDG);
    CHECK(tv(OC_TV_ON) == 0, "a new flight starts with the mode on");
}

// The attack it reads out is the whole angle between the nose and the way through the air, any way round: the core's
// own alpha while the nose is ahead, and on past 90 degrees to a craft flying backward.
void attackPastTheStall() {
    oc_reset(LAT, LON, HDG);
    oc_step(5000);
    const double alpha = get(OC_ALPHA_DEG), beta = get(OC_BETA_DEG), D2R = oc::D2R;
    const double want = std::acos(std::cos(alpha * D2R) * std::cos(beta * D2R)) / D2R;
    CHECK(std::fabs(tv(OC_TV_ATTACK_DEG) - want) < 1e-6, "%.9f against %.9f", tv(OC_TV_ATTACK_DEG), want);
    const oc::Local L = oc::localOf(oc::g);
    const V3 air = oc::rot(oc::g.q, L.vAirBody);
    for (double turn : {30.0, 90.0, 135.0, 180.0}) {   // the craft turned about its wings until the nose is that far off its way
        const V3 x = oc::unit(air), y = oc::unit(oc::cross(x, L.up)), nose = oc::rotateAbout(x, y, turn * D2R);
        const oc::Q was = oc::g.q;
        oc::g.q = oc::fromAxes(nose, y, oc::cross(nose, y));
        oc::writeOut();
        CHECK(std::fabs(tv(OC_TV_ATTACK_DEG) - turn) < 1e-5, "turned %g degrees it reads %.7f", turn, tv(OC_TV_ATTACK_DEG));
        oc::g.q = was;
    }
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"off_changes_nothing", offChangesNothing},
    {"the_crew_flies_on", theCrewFliesOn},
    {"attack_past_the_stall", attackPastTheStall},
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
