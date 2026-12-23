// The start points' tests (orbit_scene.h). None is built yet: what is held is that a scene there is not changes nothing.
// Run one by name or all; ctest runs each line below that reads "// TEST: <name>". MIT.
//
// TEST: no_such_scene_changes_nothing

#include "../core/orbit_core.h"
#include "../core/orbit_scene.h"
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

void noSuchSceneChangesNothing() {
    oc_reset(LAT, LON, HDG);
    oc_step(5000);
    const unsigned h = oc_hash();
    double was[OC_COUNT];
    std::memcpy(was, oc_out(), sizeof was);
    for (int scene : {-1, (int)OC_SCENE_COUNT, 1000}) {
        CHECK(oc_scene(scene) == 0, "scene %d was taken", scene);
        CHECK(oc_hash() == h && std::memcmp(was, oc_out(), sizeof was) == 0, "scene %d, refused, changed the flight", scene);
    }
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"no_such_scene_changes_nothing", noSuchSceneChangesNothing},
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
