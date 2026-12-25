// The proof an engine can run of its own build of the core: it must hold here first. MIT.
//
// TEST: the_crews_flight_proves_the_build
// TEST: a_core_in_use_proves_nothing

#include "Bridge/Flight.h"
#include "Bridge/Proof.h"
#include "check.h"

using namespace rtr;

namespace {

void theCrewsFlightProvesTheBuild() {
    const Proof p = prove();
    std::printf("%s\n", p.words.c_str());
    CHECK(p.good, "not proved");
    CHECK(p.words.rfind("PROVED", 0) == 0, "good, and it does not say so");
    // the very step and hash orbit_run stops at, the hash straight from the core
    oc_reset(32.91569901, -97.02600098, 180.3);
    oc_step((int)p.steps);
    CHECK(oc_hash() == p.hash, "the core alone ends with %08x", oc_hash());
}

void aCoreInUseProvesNothing() {
    std::string why;
    const std::unique_ptr<Flight> mine = Flight::claim(&why);
    const Proof p = prove();
    std::printf("  %s\n", p.words.c_str());
    CHECK(!p.good && p.words.rfind("NOT PROVED", 0) == 0 && p.words.size() > 20, "somebody else's flight, and it says it is good");
}

}   // namespace

int main(int argc, char** argv) {
    static const check::Test TESTS[] = {
        {"the_crews_flight_proves_the_build", theCrewsFlightProvesTheBuild},
        {"a_core_in_use_proves_nothing", aCoreInUseProvesNothing},
    };
    return check::main(TESTS, argc, argv);
}
