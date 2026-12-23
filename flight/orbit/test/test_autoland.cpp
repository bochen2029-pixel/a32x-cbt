// The autoland's tests (orbit_autoland.h). It is not built yet: what is held here is that asking for it changes nothing
// but the reason it gives. Run one by name or all; ctest runs each line below that reads "// TEST: <name>". MIT.
//
// TEST: refused_changes_nothing

#include "../core/orbit_core.h"
#include "../core/orbit_autoland.h"
#include "../core/orbit_ring_air.h"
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

double al(int i) { return oc_autoland_out()[i]; }

// Refused, the call leaves whoever was flying in charge, with their laws' memory, and the flight goes on bit for bit as
// if it had never been asked; the readout says why.
void refusedChangesNothing() {
    for (int world : {OC_WORLD_ROOFED, OC_WORLD_OPEN}) {
        double flown[2][OC_COUNT];
        unsigned hash[2];
        for (int asked = 0; asked < 2; ++asked) {
            oc_reset(LAT, LON, HDG);
            oc_world(world);
            for (int k = 0; k < 60; ++k) {   // the crew through the climb, 180 s, then a pilot
                if (k == 40) { oc_auto(OC_AUTO_OFF); oc_controls(0.1, 0.2, 0, 1, 0, 0, 0, 0, 0); }
                if (asked) {
                    const unsigned h = oc_hash();
                    const double who = get(OC_AUTO);
                    oc_auto(OC_AUTO_AUTOLAND);
                    CHECK(oc_hash() == h && get(OC_AUTO) == who, "asked for and refused, it changed the flight (step %d)", k);
                    CHECK(al(OC_AL_REFUSED) != OC_AL_NO_NONE && al(OC_AL_PHASE) == OC_AL_PH_NONE, "refused with no reason");
                    if (world == OC_WORLD_ROOFED) CHECK(al(OC_AL_REFUSED) == OC_AL_NO_ROOFED, "roofed, it gives %g", al(OC_AL_REFUSED));
                }
                oc_step(150);
            }
            std::memcpy(flown[asked], oc_out(), sizeof flown[asked]);
            hash[asked] = oc_hash();
        }
        CHECK(hash[0] == hash[1] && std::memcmp(flown[0], flown[1], sizeof flown[0]) == 0, "another flight for having asked, world %d", world);
    }
    oc_reset(LAT, LON, HDG);
    oc_world(OC_WORLD_ROOFED);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"refused_changes_nothing", refusedChangesNothing},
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
