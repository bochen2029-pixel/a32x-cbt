// Flight.cpp - see Bridge/Flight.h. MIT.

#include "Bridge/Flight.h"

#include <atomic>
#include <chrono>
#include <cstring>
#include <utility>

#include "../Quiet.h"

namespace rtr {

namespace {

std::atomic<bool> held{false};   // the process's one core, given out

// The crew's first 60 s from the default start: the roll, the rotation and the start of the climb, through the air's
// tables, the gear, the laws and the engine, and every function of the C library that they call.
unsigned fly() {
    const Start s;
    oc_reset(s.lat, s.lon, s.hdg);
    oc_world(OC_WORLD_ROOFED);
    oc_sky_set_epoch(s.epoch);
    oc_reset(s.lat, s.lon, s.hdg);
    oc_step(3000);
    return oc_hash();
}

}   // namespace

std::unique_ptr<Flight> Flight::claim(std::string* why) {
    if (held.exchange(true)) {
        if (why) *why = "the flight core is in use already: a process has one, and one game at a time may fly it";
        return nullptr;
    }
    if (!blocksAgree(why)) {
        held = false;
        return nullptr;
    }
    std::unique_ptr<Flight> f(new Flight());
    static const unsigned build = fly();
    f->build_ = build;
    return f;
}

Flight::Flight() {}
Flight::~Flight() { held = false; }

void Flight::load(Tape t) { loaded_ = std::move(t); }

void Flight::look(Snapshot* s) const {
    read(s);
    s->step = step_;
    s->flight = flight_;
    s->walking = walking_;
}

// A flight begun: from the ground, or at a start point. It has a tape of its own, unless it is a tape's.
int Flight::begin(const Command& c) {
    Command start = c;
    if (c.call == Call::Scene) {
        // what the scene starts from, should there be one: this flight's field, and the sky and the world as they are now
        start = tape_.rows.empty() ? command(Start{}) : tape_.rows[0].what;
        start.a[3] = oc_sky_epoch();
        start.a[4] = oc_ring_air_out()[OC_RA_OPEN];
    }
    const int taken = rtr::give(c);
    if (c.call == Call::Scene && !taken) return 0;   // no such scene (yet): the flight there was goes on
    ++flight_;
    step_ = 0;
    walking_ = 0;
    last_ = Hands{};                            // as oc_reset leaves them
    handsKnown_ = c.call == Call::Start;        // a scene may have set its own
    if (playing_ == Playing::Replaying) return taken;
    at_ = 0;
    playing_ = Playing::Live;
    partedAt_ = -1;
    tape_.clear();
    tape_.build = build_;
    tape_.rows.push_back({0, start});
    if (c.call == Call::Scene) tape_.rows.push_back({0, c});
    return taken;
}

int Flight::give(const Command& c, bool taped) {
    if (c.call == Call::Start || c.call == Call::Scene) return begin(c);
    int answer = 1;
    if (c.call == Call::Walk) walking_ = c.a[0] > 0.5;
    else answer = rtr::give(c);
    if (taped) tape_.rows.push_back({at_, c});   // refused or not: asked again, it is refused again
    return answer;
}

// The answers are to the commands of the game's Requests, one each and in their order, whether the core was given them or
// not: the game counts what it has sent and finds its answer by the count. What a tape gives, and the hands, are no
// command of the game's and have none.
void Flight::answer(int a) {
    ++answers_;
    std::memmove(answer_ + 1, answer_, sizeof answer_ - sizeof answer_[0]);
    answer_[0] = a;
}

int Flight::nextStop(int n) const {
    long long m = TAPE_MARK_EVERY - at_ % TAPE_MARK_EVERY;
    if (playing_ == Playing::Replaying) {
        if (row_ < tape_.rows.size() && tape_.rows[row_].at - at_ < m) m = tape_.rows[row_].at - at_;
        if (mark_ < tape_.marks.size() && tape_.marks[mark_].at - at_ < m) m = tape_.marks[mark_].at - at_;
        if (tape_.end > at_ && tape_.end - at_ < m) m = tape_.end - at_;
        if (m < 1) m = 1;
    }
    return m < n ? (int)m : n;
}

void Flight::due() {
    if (playing_ == Playing::Replaying) {
        while (mark_ < tape_.marks.size() && tape_.marks[mark_].at <= at_) {
            const TapeMark& m = tape_.marks[mark_++];
            if (m.at != at_ || (m.hash == oc_hash() && (!walking_ || m.walk == oc_walk_hash()))) continue;
            // parted: what the tape has from here on was asked of another flight, and is not asked of this one
            playing_ = Playing::Parted;
            partedAt_ = at_;
            tape_.cut(at_, row_);
            --mark_;
            tape_.marks.back() = {at_, oc_hash(), walking_ ? oc_walk_hash() : 0};
            return;
        }
        while (row_ < tape_.rows.size() && tape_.rows[row_].at <= at_) {
            const Command c = tape_.rows[row_++].what;
            give(c, false);
        }
        if (at_ >= tape_.end && row_ >= tape_.rows.size()) playing_ = Playing::Live;   // the end: whoever is here flies on, and is taped
        return;
    }
    if (at_ % TAPE_MARK_EVERY == 0 && at_ > 0) tape_.marks.push_back({at_, oc_hash(), walking_ ? oc_walk_hash() : 0});
}

void Flight::advance(int n) {
    using clock = std::chrono::steady_clock;   // how long the machine took: told to the player, never to the core
    while (n > 0) {
        const int m = nextStop(n);
        const clock::time_point began = clock::now();
        oc_step(m);
        if (walking_) oc_walk_step(m);
        longest_ = std::fmax(longest_, std::chrono::duration<double>(clock::now() - began).count() / m);
        at_ += m;
        step_ += m;
        served_ += (unsigned long long)m;
        n -= m;
        due();
    }
}

void Flight::steps(int n, Until until, Frame* f) {
    const auto piece = [&](int m) {
        if (m > 1) {
            advance(m - 1);
            look(&before_);
        } else before_ = now_;
        const unsigned was = flight_;
        advance(1);
        look(&now_);
        if (flight_ != was || before_.flight != now_.flight) before_ = now_;
    };
    if (until == Until::Asked) {
        if (n > 0) piece(n);
        return;
    }
    // a skip ahead goes in pieces of a second, and stops at the end of the one that gets there
    while (n > 0 && !reached(now_, until)) {
        const int m = n < 50 ? n : 50;
        piece(m);
        n -= m;
    }
    f->reached = reached(now_, until);
}

void Flight::serve(const Request& q, Frame* f) {
    longest_ = 0;
    f->reached = 0;
    bool asked = false;
    if (q.replay == 1 && !loaded_.rows.empty()) {
        tape_ = loaded_;
        playing_ = Playing::Replaying;
        partedAt_ = -1;
        at_ = 0;
        row_ = mark_ = 0;
        due();   // the start, and whatever else was asked before the first step
        asked = true;
    } else if (q.replay == 2 && playing_ == Playing::Replaying) {
        playing_ = Playing::Live;
        tape_.cut(at_, row_);
        handsKnown_ = false;
    }
    const int n = q.commands < REQUEST_COMMANDS ? q.commands : REQUEST_COMMANDS;
    for (int i = 0; i < n; ++i) answer(playing_ != Playing::Replaying ? give(q.command[i], true) : 0);
    asked = asked || n > 0;
    if (playing_ != Playing::Replaying) {
        if (q.hasHands && (!handsKnown_ || std::memcmp(&last_, &q.hands, sizeof last_) != 0)) {
            last_ = q.hands;
            handsKnown_ = true;
            give(command(q.hands), true);
        }
    }
    if (asked || now_.flight != flight_) {   // what was asked shows in the readouts at once
        look(&now_);
        if (before_.flight != now_.flight) before_ = now_;
    }
    if (flight_ > 0) steps(q.steps, q.until, f);

    f->id = q.id;
    f->served = served_;
    f->before = before_;
    f->now = now_;
    f->playing = playing_;
    f->tapeAt = at_;
    f->tapeEnd = playing_ == Playing::Replaying ? tape_.end : at_;
    f->partedAt = partedAt_;
    f->answers = answers_;
    std::memcpy(f->answer, answer_, sizeof f->answer);
    f->longestStep = longest_;
}

unsigned Flight::hash() const { return oc_hash(); }
std::string Flight::text() const {
    Tape t = tape_;
    if (playing_ != Playing::Replaying) t.end = at_;
    return toText(t);
}

bool reached(const Snapshot& s, Until until) {
    const int flier = whole(s.out[OC_AUTO]);
    if (until == Until::Orbit) return whole(s.out[OC_PHASE]) >= OC_PH_ORBIT || s.out[OC_CRASHED] > 0 || flier != OC_AUTO_CREW;
    if (until == Until::Burn) {
        const int phase = whole(s.ret[OC_RET_PHASE]), event = whole(s.ret[OC_RET_EVENT]);
        if (flier != OC_AUTO_RETURN || (phase != OC_RET_PH_WAIT && phase != OC_RET_PH_DEPART)) return true;
        if (phase == OC_RET_PH_DEPART) return false;
        return (event != OC_RET_EV_BURN && event != OC_RET_EV_LOWER) || s.ret[OC_RET_T_EVENT] < SKIP_UNTIL_S;
    }
    return false;
}

}   // namespace rtr
