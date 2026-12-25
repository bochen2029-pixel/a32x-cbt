// Proof.h - the crew's flight to orbit, flown where it is asked, to show that this build of the core is a good one.
//
// For the engine's own tests (Private/Tests/RtrTests.cpp), its commandlet (RtrFlyCommandlet.h) and this project's: the
// same sentence out of each. What is proved is what can be: the flight comes out the same twice, bit for bit, in this
// build; it ends in the orbit the README gives, to its digits; and a tape of it flies again to the same hash at every
// mark. The hash itself belongs to a compiler and a C library (INVARIANTS.md, O12), so it is said, not judged. MIT.
#pragma once

#include "Api.h"

#include <string>

namespace rtr {

struct Proof {
    bool good = false;
    std::string words;           // what was found, for a log: a line for each thing, the first the verdict
    unsigned hash = 0;           // of the flight's end
    long long steps = 0;
    double seconds = 0;          // the machine's, for the slower of the two flights
    double apogee = 0, perigee = 0, propellant = 0;   // km, km, kg
};
RTR_API Proof prove();

// What flight/orbit/build/orbit_run 10 760 prints on the machine the README's numbers are from (g++ 13.3, glibc 2.39).
constexpr unsigned REFERENCE_HASH = 0x7b2cae00;

}   // namespace rtr
