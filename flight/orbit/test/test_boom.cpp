// The sound barrier's tests (orbit_boom.h). What is built is Mach 1 itself and when the craft goes through it; what is
// held is that it is the air's, and that watching it changes nothing. Run one by name or all; ctest runs each line below
// that reads "// TEST: <name>". MIT.
//
// TEST: mach_one_is_the_airs
// TEST: it_only_looks

#include "../core/orbit_core.h"
#include "../core/orbit_boom.h"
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

double boom(int i) { return oc_boom_out()[i]; }

// The crew's climb goes up through Mach 1 once, and the speed it does it at is the speed of sound in the air there: the
// square root of gamma R T, with T the standard's at that height, 288.15 K less 6.5 a kilometre to 11 km.
void machOneIsTheAirs() {
    oc_reset(LAT, LON, HDG);
    for (int i = 0; i < 20000 && boom(OC_BOOM_CROSSINGS) == 0; ++i) oc_step(1);
    const double alt = boom(OC_BOOM_CROSS_ALT), tas = boom(OC_BOOM_CROSS_TAS);
    const double hp = 6356766.0 * alt / (6356766.0 + alt), T = hp < 11000 ? 288.15 - 0.0065 * hp : 216.65;   // the standard's own height
    const double want = std::sqrt(1.4 * 287.05287 * T);
    std::printf("  Mach 1 at %.1f s, %.0f m up, %.2f m/s (sound there %.2f; at sea level 340.29)\n", boom(OC_BOOM_CROSS_T), alt, tas, want);
    CHECK(boom(OC_BOOM_CROSS_UP) == 1 && alt > 1000, "crossed at %g m, way %g", alt, boom(OC_BOOM_CROSS_UP));
    CHECK(tas >= want && tas < want + 0.5, "%.3f m/s against %.3f: a step's gain at most", tas, want);
    CHECK(std::fabs(boom(OC_BOOM_CONE_DEG) - 90) < 5, "at Mach 1 the cone is %.1f degrees, nearly flat", boom(OC_BOOM_CONE_DEG));
    oc_step(1000);
    CHECK(boom(OC_BOOM_MACH) > 1 && std::fabs(std::sin(boom(OC_BOOM_CONE_DEG) * oc::D2R) * boom(OC_BOOM_MACH) - 1) < 1e-9, "the cone's angle is not asin(1/M)");
    CHECK(boom(OC_BOOM_CROSSINGS) == 1, "%g crossings in the climb", boom(OC_BOOM_CROSSINGS));
}

// It only looks: whatever is in its state, the flight and its hash are the same.
void itOnlyLooks() {
    unsigned hash[2];
    double flown[2][OC_COUNT];
    for (int stirred = 0; stirred < 2; ++stirred) {
        oc_reset(LAT, LON, HDG);
        for (int k = 0; k < 40; ++k) {
            oc_step(250);
            if (stirred) { oc::g.boom.machLast = k % 2 ? 3 : 0.1; oc::g.boom.crossings = 7 * k; oc::g.boom.crossT = -k; }
        }
        hash[stirred] = oc_hash();
        std::memcpy(flown[stirred], oc_out(), sizeof flown[stirred]);
    }
    CHECK(hash[0] == hash[1] && std::memcmp(flown[0], flown[1], sizeof flown[0]) == 0, "%08x against %08x", hash[0], hash[1]);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"mach_one_is_the_airs", machOneIsTheAirs},
    {"it_only_looks", itOnlyLooks},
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
