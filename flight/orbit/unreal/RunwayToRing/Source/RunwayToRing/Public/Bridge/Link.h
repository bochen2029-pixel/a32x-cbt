// Link.h - between the game's thread and the core's: Requests one way, Frames the other, everything by value.
//
// Why two threads. A step of the core takes some 10 microseconds, but not every one: the deck's crew makes its plan,
// a convex program, inside one step, 20 ms of a 2.3 GHz core, and the flight home's crew searches a day of passes in
// one, 82 ms (measured, flight/orbit/unreal/README.md). On the game's thread each would be a frame missed. On a
// thread of its own the core is late instead, and the picture is carried on for that long from the last two steps
// (Moment.h). The flight is the same flight: when a step is run is nothing to the core.
//
// Nobody waits holding a lock. Requests go through a ring of sixty-four written by one side and read by the other;
// the newest Frame through three slots that the two sides swap with one atomic exchange, so the game always has the
// last whole one and the core always has somewhere to write the next. The one mutex is taken for as long as it takes
// to look at a flag before sleeping, or to move a pointer (a tape's text, which no slot holds). The game may wait for
// its Frame, but only as long as it says: two milliseconds is a long time for a step, and nothing for a plan.
//
// Without a thread of its own (ownThread false) the same Link serves each Request as it is posted. MIT.
#pragma once

#include "Api.h"
#include "Flight.h"

#include <atomic>
#include <condition_variable>
#include <memory>
#include <mutex>
#include <string>

namespace rtr {

class Link {
public:
    RTR_API Link(std::unique_ptr<Flight> flight, bool ownThread);
    RTR_API ~Link();   // the core is let go. close() it and join the thread first
    Link(const Link&) = delete;
    Link& operator=(const Link&) = delete;

    // ---- the game's side: one thread ----
    // Hand a Request over. False when the queue is full, the core being a second behind: the Request is not taken.
    RTR_API bool post(const Request& q);
    // The newest Frame, when there is one: true, and copied out. Waits up to `patience` seconds for the one that
    // answers Request `wanted`; a Frame that answers an earlier one is still the newest there is.
    RTR_API bool latest(Frame* f, unsigned long long wanted, double patience);
    // A tape for the Request that asks for a replay, posted after this.
    RTR_API void load(Tape t);
    // The text a Request asked for with wantTape, once it is there.
    RTR_API bool tapeText(std::string* text);
    RTR_API void close();
    unsigned build() const { return build_; }
    bool ownThread() const { return own_; }

    // ---- the core's side: one thread ----
    // The body of that thread. Back when the Link is closed, with what was posted before that served.
    RTR_API void run();
    // One Request, if there is one waiting; false if not. What run() does over and over.
    RTR_API bool serveNext();

private:
    void serve(const Request& q);

    static constexpr unsigned QUEUE = 64;
    static constexpr unsigned FRESH = 4;     // on the middle slot's number: the game has not seen it

    std::unique_ptr<Flight> flight_;
    const bool own_;
    const unsigned build_;

    Request queue_[QUEUE];
    std::atomic<unsigned> written_{0}, taken_{0};   // Requests ever written, and taken

    Frame slot_[3];
    std::atomic<unsigned> middle_{1};
    unsigned back_ = 2;                      // the core's to write
    unsigned front_ = 0;                     // the game's to read
    bool any_ = false;

    std::mutex sleep_;
    std::condition_variable wake_;
    std::atomic<bool> closed_{false};

    std::mutex mail_;                        // held to move a pointer
    std::unique_ptr<std::string> text_;
    std::unique_ptr<Tape> tape_;
};

}   // namespace rtr
