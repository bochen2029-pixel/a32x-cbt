// Tape.h - a flight written down as what was asked of it, so that it can be flown again to the last bit.
//
// The core is deterministic (INVARIANTS.md, O6): the same calls at the same steps give the same flight. So a tape
// holds the calls, each with the number of steps taken before it, and nothing of the frames: how fast the game ran,
// or how the steps fell among its frames, does not matter to a replay. Every minute of the flight a mark carries the
// core's hash; a replay that comes to a mark with another hash has parted from the flight, and says where.
//
// It is text, a row to a call, its numbers as the sixteen hexadecimal digits of their doubles' bits, since a decimal
// would have to be read back by somebody's strtod. `build` is a hash of a short flight by the core that wrote it
// (Flight.h): another compiler, another C library or a change to the core gives another, and then a replay agrees
// to the digits a person reads, not to the bit. MIT.
#pragma once

#include "Api.h"
#include "Commands.h"

#include <string>
#include <vector>

namespace rtr {

constexpr long long TAPE_MARK_EVERY = 3000;   // steps between marks: a minute

struct TapeRow {
    long long at = 0;   // steps taken before it, since the tape began
    Command what;
};

struct TapeMark {
    long long at = 0;
    unsigned hash = 0;   // oc_hash(), before the rows of the same step
    unsigned walk = 0;   // oc_walk_hash() while somebody walks, else 0
};

struct Tape {
    unsigned build = 0;            // the build that wrote it (Flight::build)
    std::vector<TapeRow> rows;     // in the order they were given; the first is a Start
    std::vector<TapeMark> marks;
    long long end = 0;             // steps it runs for

    void clear() { rows.clear(); marks.clear(); end = 0; }
    // Forget what comes after step `at`: the pilot has taken over there. Rows already given at that step stay.
    RTR_API void cut(long long at, size_t rowsGiven);
};

RTR_API std::string toText(const Tape& t);
// The tape of a text. False, and why with the line's number, for one that is not a tape or has been spoilt.
RTR_API bool fromText(const std::string& text, Tape* t, std::string* why);

}   // namespace rtr
