// Flight.h - the core, owned: the one thing in the game that calls it.
//
// The core keeps one flight in its own globals, so a process has one core and one Flight at a time may hold it:
// claim() gives it out and refuses a second holder. The Flight belongs to one thread (Link.h), which serves the game's
// Requests in order: it gives the core the commands, sets the pilot's hands, runs the steps, and hands back a Frame
// with copies of the last two steps' readouts, for the picture to be drawn between. It keeps the tape as it goes, and
// flies a tape again when asked to. MIT.
#pragma once

#include "Api.h"
#include "Readouts.h"
#include "Tape.h"

#include <memory>
#include <string>

namespace rtr {

// Where and when a flight starts, and in which world.
struct Start {
    double lat = 32.91569901, lon = -97.02600098, hdg = 180.3;   // KDFW 17C, its end, true heading (docs/provenance.md, 1f)
    double epoch = OC_SKY_DEFAULT_EPOCH;
    int world = OC_WORLD_ROOFED;
};
inline Command command(const Start& s) { return command(Call::Start, s.lat, s.lon, s.hdg, s.epoch, s.world); }

// The pilot's hands, as oc_controls takes them.
struct Hands {
    double pitch = 0, roll = 0, yaw = 0, throttle = 0, tx = 0, ty = 0, tz = 0, gear = 1, brake = 1;
};
inline Command command(const Hands& h) { return command(Call::Controls, h.pitch, h.roll, h.yaw, h.throttle, h.tx, h.ty, h.tz, h.gear, h.brake); }

// What a skip ahead stops at.
enum class Until : int {
    Asked,   // the steps asked for
    Orbit,   // the crew in orbit (or a crash, or a pilot at the controls)
    Burn     // a minute before the flight home's burn (or when there is no burn to wait for)
};

constexpr int REQUEST_COMMANDS = 16;

// One frame of the game, as the flying thread is asked for it.
struct Request {
    unsigned long long id = 0;      // counted up by the game; the Frame that answers it carries it back
    int steps = 0;                  // at most, when `until` stops it sooner
    Until until = Until::Asked;
    int hasHands = 0;               // 1: these are the pilot's hands now
    Hands hands;
    int commands = 0;
    Command command[REQUEST_COMMANDS];
    int wantTape = 0;               // 1: the tape so far, as text, please (Link::tapeText)
    int replay = 0;                 // 1: fly the tape handed in (Flight::load) from its start; 2: stop replaying, the pilot has it

    bool add(const Command& c) {
        if (commands >= REQUEST_COMMANDS) return false;
        command[commands++] = c;
        return true;
    }
};
static_assert(std::is_trivially_copyable<Request>::value, "a Request crosses between threads as bytes");

enum class Playing : int {
    Live,       // flown by whoever is at the controls, and taped
    Replaying,  // the tape's rows are given at their steps; the hands are not listened to
    Parted      // a replay came to a mark with another hash, at partedAt, and stopped being one: the flight is live from there
};

// What comes back.
struct Frame {
    unsigned long long id = 0;      // the last Request in it
    unsigned long long served = 0;  // steps served since the Flight was claimed, over all its flights
    Snapshot before, now;           // the last two steps (the same one twice where a flight has just begun)
    Playing playing = Playing::Live;
    long long tapeAt = 0, tapeEnd = 0;   // steps into the tape, and its length while it is replayed
    long long partedAt = -1;
    int reached = 0;                // 1 when `until` stopped the steps
    int answers = 0;                // how many commands Requests have brought since the Flight was claimed ...
    int answer[REQUEST_COMMANDS] = {};   // ... and the core's answers to the last of them (Commands.h, give), the newest first
    double longestStep = 0;         // s of the machine's time that the last Request's slowest call of the core took, over its steps
};
static_assert(std::is_trivially_copyable<Frame>::value, "a Frame crosses between threads as bytes");

class Flight {
public:
    // The process's core, if no one holds it; else null and why. Checks the blocks' lengths as well.
    RTR_API static std::unique_ptr<Flight> claim(std::string* why);
    RTR_API ~Flight();
    Flight(const Flight&) = delete;
    Flight& operator=(const Flight&) = delete;

    // Serve one Request, and say what came of it. All the rest of this class is for the same thread.
    RTR_API void serve(const Request& q, Frame* f);

    // A tape to fly when a Request asks for a replay. Kept until then.
    RTR_API void load(Tape t);
    const Tape& tape() const { return tape_; }
    // The tape so far, as text.
    RTR_API std::string text() const;
    // The core's hash of the whole flight as it stands (oc_hash).
    RTR_API unsigned hash() const;

    // The hash of the crew's first minute from the default start, by this build of the core. Worked out once in a
    // process, by flying it: about a tenth of a second, before the first flight begins.
    unsigned build() const { return build_; }

private:
    Flight();
    int give(const Command& c, bool taped);       // the core's answer
    int begin(const Command& c);                  // a Start or a Scene: a flight, and a tape, begun
    void answer(int a);
    void advance(int n);                          // n steps, the walk's with them, the marks made as they are passed
    void steps(int n, Until until, Frame* f);
    int nextStop(int n) const;                    // how many of n steps may be taken before something is due
    void due();                                   // what the tape has for this step, given; its marks compared
    void look(Snapshot* s) const;

    Snapshot before_, now_;
    Tape tape_, loaded_;
    Hands last_;                 // the hands the core has
    bool handsKnown_ = false;
    long long at_ = 0;           // steps since the tape began
    size_t row_ = 0, mark_ = 0;  // the tape's next, while it is replayed
    Playing playing_ = Playing::Live;
    long long partedAt_ = -1;
    unsigned long long served_ = 0;
    unsigned flight_ = 0;
    long long step_ = 0;         // steps since this flight began
    int walking_ = 0;
    int answers_ = 0;
    int answer_[REQUEST_COMMANDS] = {};
    double longest_ = 0;
    unsigned build_ = 0;
};

// The skip home stops this long before the burn, so that the turn's end and the burn are seen (return-view.js).
constexpr double SKIP_UNTIL_S = 60;
// Whether a skip has got where it was going, from the readouts.
RTR_API bool reached(const Snapshot& s, Until until);

}   // namespace rtr
