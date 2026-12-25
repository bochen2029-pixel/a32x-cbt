// The tape: a flight flown again from what was asked of it is the same flight, to the last bit of every readout, however
// the frames of either fell; and a tape that is not that flight's says so, and where. MIT.
//
// TEST: frame_rates_make_one_flight
// TEST: the_hash_is_the_cores
// TEST: a_hand_flown_flight_replays
// TEST: a_changed_bit_parts_it
// TEST: a_skip_ahead_is_the_same_flight
// TEST: the_crews_at_the_ring_replay
// TEST: a_walk_replays
// TEST: the_way_in_replays
// TEST: a_flight_from_a_start_point_replays
// TEST: a_pilot_takes_a_tape_over
// TEST: text_comes_back
// TEST: a_spoilt_tape_is_refused

#include "Bridge/Desk.h"
#include "check.h"

#include <cstdint>
#include <random>
#include <set>

using namespace rtr;

namespace {

// A game with its core on the same thread: what is asked is served before frame() is back.
struct Game {
    std::unique_ptr<Link> link;
    std::unique_ptr<Desk> desk;
    explicit Game(Options o = {}) {
        std::string why;
        std::unique_ptr<Flight> f = Flight::claim(&why);
        if (!f) { std::printf("  no core: %s\n", why.c_str()); ++check::failures; std::exit(1); }
        link.reset(new Link(std::move(f), false));
        desk.reset(new Desk(link.get(), o));
    }
    const Picture& frame(double dt, const Sticks& k = {}) { return desk->frame(dt, k); }
    const Snapshot& now() const { return desk->last().now; }
    std::string tape() {
        std::string text;
        desk->press(Press::SaveTape);
        desk->frame(0, {});
        CHECK(desk->tape(&text), "no tape came");
        return text;
    }
};

Tape parsed(const std::string& text) {
    Tape t;
    std::string why;
    CHECK(fromText(text, &t, &why), "%s", why.c_str());
    return t;
}

bool sameReadouts(const Snapshot& a, const Snapshot& b) {
    return a.step == b.step && std::memcmp(a.out, b.out, sizeof a.out) == 0 && std::memcmp(a.dock, b.dock, sizeof a.dock) == 0 && std::memcmp(a.deck, b.deck, sizeof a.deck) == 0 &&
           std::memcmp(a.ret, b.ret, sizeof a.ret) == 0 && std::memcmp(a.sky, b.sky, sizeof a.sky) == 0 && std::memcmp(a.wind, b.wind, sizeof a.wind) == 0 &&
           std::memcmp(a.ringAir, b.ringAir, sizeof a.ringAir) == 0 && std::memcmp(a.autoland, b.autoland, sizeof a.autoland) == 0 && std::memcmp(a.tv, b.tv, sizeof a.tv) == 0 &&
           std::memcmp(a.show, b.show, sizeof a.show) == 0 && std::memcmp(a.boom, b.boom, sizeof a.boom) == 0 && a.walking == b.walking && (!a.walking || std::memcmp(a.walk, b.walk, sizeof a.walk) == 0) && std::memcmp(a.r, b.r, sizeof a.r) == 0 && std::memcmp(a.v, b.v, sizeof a.v) == 0;
}

bool sameMarks(const Tape& a, const Tape& b) {
    if (a.marks.size() != b.marks.size() || a.marks.empty()) return false;
    for (size_t i = 0; i < a.marks.size(); ++i)
        if (a.marks[i].at != b.marks[i].at || a.marks[i].hash != b.marks[i].hash || a.marks[i].walk != b.marks[i].walk) return false;
    return true;
}

// Fly a tape through a Flight of its own, in frames of `each` steps (0: any number, 1 to 400), to its end; the last Frame.
Frame replay(const Tape& t, int each, unsigned* hash = nullptr, std::string* again = nullptr) {
    std::string why;
    std::unique_ptr<Flight> f = Flight::claim(&why);
    CHECK(f != nullptr, "%s", why.c_str());
    f->load(t);
    Request q;
    q.replay = 1;
    Frame out;
    f->serve(q, &out);
    std::mt19937 rng(99);
    while (out.playing == Playing::Replaying) {
        Request s;
        s.steps = each ? each : 1 + (int)(rng() % 400);
        if (s.steps > t.end - out.tapeAt) s.steps = (int)(t.end - out.tapeAt);
        if (s.steps < 1) s.steps = 1;
        f->serve(s, &out);
    }
    if (hash) *hash = oc_hash();
    if (again) *again = f->text();
    return out;
}

// FIRST_SLICE.md, 7.2: the crew's flight at frame times of 1/30, 1/60 and 1/144 s, and uneven ones, at one to one and
// with the clock run faster and slower on the way, gives one hash at every minute's mark.
void frameRatesMakeOneFlight() {
    Tape first;
    for (int kind = 0; kind < 5; ++kind) {
        static const char* const NAMES[] = {"30 a second", "60 a second", "144 a second", "uneven", "uneven, the clock at 0 to 100 times"};
        Game g;
        std::mt19937 rng(kind + 1u);
        std::uniform_real_distribution<double> uneven(0.001, 0.08);
        int frames = 0;
        while (g.now().step < 38100) {
            if (kind == 4 && frames % 50 == 0) g.desk->press(rng() % 3 ? Press::Faster : Press::Slower);
            g.frame(kind == 0 ? 1.0 / 30 : kind == 1 ? 1.0 / 60 : kind == 2 ? 1.0 / 144 : uneven(rng));
            ++frames;
        }
        const Tape t = parsed(g.tape());
        std::printf("  %-36s %6d frames, %zu marks, at step 36000 %08x\n", NAMES[kind], frames, t.marks.size(), t.marks.size() > 11 ? t.marks[11].hash : 0);
        CHECK(t.marks.size() == 12 && t.rows.size() == 2 && t.rows[1].what.call == Call::Guard && t.rows[1].at == 0, "%zu marks and %zu rows", t.marks.size(), t.rows.size());   // nobody touched it: the start, and the guard asked for with it
        if (kind == 0) first = t;
        else CHECK(sameMarks(first, t), "the flight at %s is another", NAMES[kind]);
    }
}

// orbit_run 10 760's flight, straight through the core, and through the bridge: the same step, the same hash. On the
// toolchain the README states it for (g++ 13.3, glibc 2.39) that is 7b2cae00.
void theHashIsTheCores() {
    oc_reset(32.91569901, -97.02600098, 180.3);
    long n = 0;
    while (!(oc_out()[OC_PHASE] == OC_PH_ORBIT && oc_out()[OC_T] > 759)) { oc_step(1); ++n; }
    const unsigned straight = oc_hash();
    unsigned bridged = 0;
    {
        std::string why;
        std::unique_ptr<Flight> f = Flight::claim(&why);
        CHECK(f != nullptr, "%s", why.c_str());
        Request q;
        Frame out;
        q.add(command(Start{}));
        f->serve(q, &out);
        while (out.now.step < n) {
            Request s;
            s.steps = n - out.now.step < 77 ? (int)(n - out.now.step) : 77;
            s.hasHands = 1;                 // the hands as the core has them at the start: said again, they are not a change
            f->serve(s, &out);
        }
        bridged = oc_hash();
        CHECK(f->tape().rows.size() == 1, "%zu rows on the tape of a flight nobody touched", f->tape().rows.size());
    }
    std::printf("  %ld steps: %08x by the core alone, %08x through the bridge\n", n, straight, bridged);
    CHECK(straight == bridged, "the bridge flies another flight");
}

// A pilot's flight: the crew takes off, is relieved in the climb, and a stick that never rests, the throttle, the gear,
// the thrusters, the holds and the wind go on for eight minutes, at a frame rate that never settles.
std::string handFlown(unsigned* hash, Snapshot* last) {
    Game g;
    std::mt19937 rng(2026);
    std::uniform_real_distribution<double> uneven(0.004, 0.05), u(-1, 1);
    Sticks k;
    bool mine = false;
    int frames = 0;
    while (g.now().step < 24000) {
        if (!mine && g.now().out[OC_T] > 55) { g.desk->press(Press::Crew); mine = true; }
        if (mine) {
            const double t = g.now().out[OC_T];
            k[Axis::Pitch] = 0.35 * std::sin(t / 3.1) + 0.15 * u(rng) + (g.now().out[OC_PITCH_DEG] < 8 ? 0.4 : g.now().out[OC_PITCH_DEG] > 40 ? -0.4 : 0);
            k[Axis::Roll] = 0.3 * std::sin(t / 5.3) + 0.1 * u(rng) - 0.02 * g.now().out[OC_ROLL_DEG];
            k[Axis::Yaw] = 0.1 * u(rng);
            k[Axis::Throttle] = g.now().out[OC_THROTTLE] < 0.8 ? 0.6 : 0;
            k[Axis::ThrustZ] = frames % 97 == 0 ? 1 : 0;
            if (frames == 4000) g.desk->press(Press::Gear);
            if (frames == 6000) g.desk->press(Press::Hold1);
            if (frames == 9000) g.desk->press(Press::Director);
        }
        g.frame(uneven(rng), k);
        ++frames;
    }
    CHECK(g.now().out[OC_CRASHED] == 0 && g.now().out[OC_AUTO] == OC_AUTO_OFF, "the pilot's flight did not last");
    const std::string text = g.tape();
    *hash = oc_hash();
    *last = g.now();
    std::printf("  flown by hand in %d uneven frames to step %lld, %.1f km up at %.0f m/s; the tape has %zu bytes\n", frames, g.now().step, g.now().out[OC_ALT] / 1000, g.now().out[OC_TAS], text.size());
    return text;
}

void aHandFlownFlightReplays() {
    unsigned flown = 0;
    Snapshot last;
    const std::string text = handFlown(&flown, &last);
    const Tape t = parsed(text);
    CHECK(t.end == last.step && t.rows.size() > 5000, "the tape runs to %lld, the flight to %lld; %zu rows", t.end, last.step, t.rows.size());
    for (int each : {1, 7, 0, 5000}) {
        unsigned hash = 0;
        std::string again;
        const Frame f = replay(t, each, &hash, &again);
        std::printf("  flown again in frames of %s steps: %08x against %08x\n", each ? std::to_string(each).c_str() : "any number of", hash, flown);
        CHECK(f.playing == Playing::Live && f.partedAt == -1, "it parted at step %lld", f.partedAt);
        CHECK(hash == flown && sameReadouts(f.now, last), "flown again it is another flight");
        CHECK(again == text, "the tape of the flight flown again is another tape");
    }
}

// The least there is to change is the last bit of one stick in one row of thousands. In the flight itself it is lost in the
// first rounding it meets; but the hands are in the core's state, so at the mark where that row is the one in force the
// hash has it. And a change that a hand could make parts the flight wherever it falls, at the next mark.
void aChangedBitPartsIt() {
    unsigned flown = 0;
    Snapshot last;
    const Tape good = parsed(handFlown(&flown, &last));
    const long long mark = 4 * TAPE_MARK_EVERY;
    size_t inForce = 0, early = 0;
    for (size_t i = 0; i < good.rows.size(); ++i) {
        if (good.rows[i].what.call != Call::Controls) continue;
        if (good.rows[i].at < mark) inForce = i;
        if (!early && good.rows[i].at > 7000) early = i;
    }
    Tape t = good;
    std::uint64_t bits;
    std::memcpy(&bits, &t.rows[inForce].what.a[0], 8);
    bits ^= 1;
    std::memcpy(&t.rows[inForce].what.a[0], &bits, 8);
    const Frame f = replay(t, 0);
    std::printf("  one bit of one stick changed at step %lld: parted at the mark of step %lld\n", t.rows[inForce].at, f.partedAt);
    CHECK(f.partedAt == mark, "it parted at step %lld", f.partedAt);

    t = good;
    t.rows[early].what.a[0] += 1e-6;
    const Frame h = replay(t, 0);
    std::printf("  one stick moved by a millionth for a frame at step %lld: parted at the mark of step %lld\n", t.rows[early].at, h.partedAt);
    CHECK(h.partedAt == (t.rows[early].at / TAPE_MARK_EVERY + 1) * TAPE_MARK_EVERY, "it parted at step %lld", h.partedAt);
    CHECK(h.playing == Playing::Live || h.playing == Playing::Parted, "it still replays");
}

// Skipping ahead to orbit, and home to the burn, is only a faster clock: marks and readouts are those of the flight that
// was waited for. The skip home stops with the burn a minute off, and the crew flies on from there.
void aSkipAheadIsTheSameFlight() {
    Tape skipped, waited;
    long long orbit = 0;
    for (int skip = 1; skip >= 0; --skip) {
        Game g;
        g.frame(0.02);
        if (skip) {
            g.desk->press(Press::Orbit);
            int frames = 0;
            while (g.now().out[OC_PHASE] < OC_PH_ORBIT && ++frames < 100) g.frame(0.02);
            orbit = g.now().step;
            std::printf("  to orbit in %d frames: step %lld, t %.2f\n", frames, orbit, g.now().out[OC_T]);
            CHECK(g.now().out[OC_PHASE] >= OC_PH_ORBIT && g.now().out[OC_T] < 755, "the skip did not stop in orbit");
            g.frame(0.02);
            CHECK(g.desk->picture().warp == 1, "the skip left the clock at %g times", g.desk->picture().warp);
        } else g.desk->setWarp(100);
        while (g.now().step < 45000) g.frame(0.02);
        (skip ? skipped : waited) = parsed(g.tape());
    }
    CHECK(sameMarks(skipped, waited), "skipping ahead made another flight");

    Game g;
    g.frame(0.02);
    g.desk->press(Press::Orbit);
    while (g.now().out[OC_PHASE] < OC_PH_ORBIT) g.frame(0.02);
    g.frame(0.02);
    g.desk->press(Press::Return);
    for (int i = 0; i < 5; ++i) g.frame(0.02);
    g.desk->press(Press::Return);
    int frames = 0;
    while (++frames < 2000 && (g.frame(0.02), g.desk->seat().skipping)) {}
    std::printf("  home: %d frames to %.0f s before the burn, at t %.0f: \"%s\"\n", frames, g.now().ret[OC_RET_T_EVENT], g.now().out[OC_T], g.desk->picture().say.c_str());
    CHECK(whole(g.now().ret[OC_RET_PHASE]) == OC_RET_PH_WAIT && g.now().ret[OC_RET_T_EVENT] < 60 && g.now().ret[OC_RET_T_EVENT] > 50, "the skip home stopped elsewhere");
}

// The longest of them: to orbit, docked, let go, down on the deck, off it and to the hold point, each by its key as soon as
// it can be, at a hundred times. The crews' plans, made again as they fly, come back the same.
void theCrewsAtTheRingReplay() {
    // The guard is off here: with it on, on 2026-12-24, the core held a craft that had let go of the port where it was, for as
    // long as a crew was called to it (INVARIANTS.md, UG9).
    Options o;
    o.guard = false;
    Game g(o);
    g.frame(0.02);
    g.desk->press(Press::Orbit);
    while (g.now().out[OC_PHASE] < OC_PH_ORBIT || g.desk->seat().skipping) g.frame(0.02);
    int stage = 0, frames = 0;
    std::string trail;
    while (stage < 5 && ++frames < 20000) {
        g.desk->setWarp(100);
        g.frame(0.016);
        const Snapshot& s = g.now();
        if (s.out[OC_CRASHED] > 0) break;
        if (stage == 0) { g.desk->press(Press::Dock); ++stage; }
        else if (stage == 1 && whole(s.dock[OC_DOCK_PHASE]) == OC_DOCK_PH_DOCKED) { g.desk->press(Press::Dock); trail += "docked " + clockTime(s.out[OC_T]); ++stage; }
        else if (stage == 2 && s.dock[OC_DOCK_DOCKED] < 0.5 && s.out[OC_AUTO] == OC_AUTO_OFF) { g.desk->press(Press::Deck); ++stage; }
        else if (stage == 3 && whole(s.deck[OC_DECK_PHASE]) == OC_DECK_PH_LANDED) { g.desk->press(Press::Takeoff); trail += ", landed " + clockTime(s.out[OC_T]); ++stage; }
        else if (stage == 4 && s.out[OC_AUTO] == OC_AUTO_APPROACH) { trail += ", at the hold point " + clockTime(s.out[OC_T]); ++stage; }
    }
    std::printf("  %s\n", trail.c_str());
    CHECK(stage == 5, "the crews got no further than stage %d: %s", stage, g.desk->picture().say.c_str());
    const Snapshot last = g.now();
    const Tape t = parsed(g.tape());
    const unsigned flown = oc_hash();
    g.desk.reset();
    g.link.reset();
    unsigned hash = 0;
    const Frame f = replay(t, 0, &hash);
    std::printf("  %lld steps and %zu marks flown again: %08x against %08x\n", t.end, t.marks.size(), hash, flown);
    CHECK(f.partedAt == -1 && hash == flown && sameReadouts(f.now, last), "flown again it is another flight");
}

// The way into the open Ring with everything a player can do on it: another pad, the path flown by hand and given back, a
// wave-off, the landing; and out down the ladder onto the deck, with a ball.
void theWayInReplays() {
    Options o;
    o.start.world = OC_WORLD_OPEN;
    Game g(o);
    g.frame(0.02);
    g.desk->scene(OC_SCENE_PORT);
    g.frame(0.02);
    g.frame(0.02);
    const auto until = [&](int phase) { for (int i = 0; i < 60000 && whole(g.now().autoland[OC_AL_PHASE]) != phase && !(g.now().out[OC_CRASHED] > 0); ++i) { g.desk->setWarp(20); g.frame(0.016); } };
    const auto go = [&](int frames, const Sticks& k = {}) { g.desk->setWarp(1); for (int i = 0; i < frames; ++i) g.frame(0.016, k); };
    g.desk->press(Press::Autoland);
    go(90);
    g.desk->press(Press::Autoland);
    until(OC_AL_PH_FINAL);
    g.desk->press(Press::Crew);
    Sticks k;
    k[Axis::Pitch] = -0.3;
    go(60, k);
    g.desk->press(Press::Crew);
    go(60);
    g.desk->press(Press::Autoland);
    until(OC_AL_PH_LANDED);
    go(200);
    g.desk->press(Press::Cut);
    go(300);
    g.desk->press(Press::Walk);
    k[Axis::Pitch] = -1;
    go(100, k);
    g.desk->press(Press::Gear);   // a throw
    go(200, k);
    const Snapshot last = g.now();
    CHECK(last.walking && last.walk[OC_WALK_WALKED] > 5 && last.deck[OC_DECK_ON_DECK] > 0.5, "nobody walks on the deck");
    const Tape t = parsed(g.tape());
    std::set<int> asked;
    for (const TapeRow& r : t.rows) asked.insert((int)r.what.call);
    for (Call c : {Call::AutolandPad, Call::Waveoff, Call::WalkFrom, Call::WalkBall}) CHECK(asked.count((int)c), "%s is not on the tape", nameOf(c));
    const unsigned flown = oc_hash();
    g.desk.reset();
    g.link.reset();
    unsigned hash = 0;
    const Frame f = replay(t, 11, &hash);
    std::printf("  %lld steps and %zu rows flown again: %08x against %08x\n", t.end, t.rows.size(), hash, flown);
    CHECK(f.partedAt == -1 && hash == flown && sameReadouts(f.now, last), "flown again it is another flight");
}

// A flight begun at a start point has it on its tape, and the world and the sky it began in: by hand from the hover, in
// the open Ring; and the crew home from the edge of the air. Flown again from another flight, in another world.
void aFlightFromAStartPointReplays() {
    for (int scene : {OC_SCENE_HOVER, OC_SCENE_ENTRY}) {
        Game g;
        g.frame(0.02);
        const bool open = scene == OC_SCENE_HOVER;
        if (open) { g.desk->press(Press::World); g.frame(0.02); g.frame(0.02); }
        g.desk->scene(scene);
        Sticks k;
        std::mt19937 r(7);
        std::uniform_real_distribution<double> u(-0.4, 0.4);
        for (int i = 0; i < 70 * 60 && g.now().out[OC_CRASHED] == 0; ++i) {
            if (open && i % 40 == 0) { k[Axis::Pitch] = u(r); k[Axis::Roll] = u(r); }
            g.frame(1.0 / 60, k);
        }
        CHECK(g.now().step > 1500 && (g.now().ringAir[OC_RA_OPEN] > 0.5) == open, "%s: %lld steps", sceneName(scene), g.now().step);
        const Snapshot last = g.now();
        const Tape t = parsed(g.tape());
        const unsigned flown = oc_hash();
        g.desk.reset();
        g.link.reset();
        oc_reset(0, 0, 90);
        oc_world(open ? OC_WORLD_ROOFED : OC_WORLD_OPEN);
        unsigned hash = 0;
        const Frame f = replay(t, 7, &hash);
        std::printf("  %-36s %lld steps, %zu rows, flown again: %08x against %08x\n", sceneName(scene), t.end, t.rows.size(), hash, flown);
        CHECK(f.partedAt == -1 && hash == flown && sameReadouts(f.now, last), "%s: flown again it is another flight", sceneName(scene));
    }
}

void aWalkReplays() {
    Game g;
    g.frame(0.02);
    g.desk->press(Press::Orbit);
    while (g.now().out[OC_PHASE] < OC_PH_ORBIT || g.desk->seat().skipping) g.frame(0.02);
    g.desk->press(Press::Dock);
    while (whole(g.now().dock[OC_DOCK_PHASE]) != OC_DOCK_PH_DOCKED) { g.desk->setWarp(100); g.frame(0.016); }
    g.desk->press(Press::Walk);
    g.frame(0.016);
    CHECK(g.now().walking, "nobody walks: %s", g.desk->picture().say.c_str());
    Sticks k;
    for (int i = 0; i < 4000; ++i) {   // about the lobby, looking round, a jump and a ball
        k[Axis::Pitch] = i % 400 < 300 ? -1 : 0;
        k[Axis::LookX] = 0.01 * std::sin(i / 60.0);
        if (i % 700 == 100) g.desk->press(Press::Crew);
        if (i == 900) g.desk->press(Press::Ball);
        g.frame(0.016, k);
    }
    const Snapshot last = g.now();
    CHECK(last.walk[OC_WALK_T] > 60 && last.walk[OC_WALK_JUMPS] >= 1, "%.0f s walked, %.0f jumps", last.walk[OC_WALK_T], last.walk[OC_WALK_JUMPS]);
    const Tape t = parsed(g.tape());
    const unsigned walked = oc_walk_hash();
    g.desk.reset();
    g.link.reset();
    const Frame f = replay(t, 0);
    std::printf("  %.0f s in the lobby, %.0f jumps, %zu rows: the walk's hash %08x and again %08x\n", last.walk[OC_WALK_T], last.walk[OC_WALK_JUMPS], t.rows.size(), walked, oc_walk_hash());
    CHECK(f.partedAt == -1 && oc_walk_hash() == walked && sameReadouts(f.now, last), "walked again it is another walk");
    int withWalk = 0;
    for (const TapeMark& m : t.marks) withWalk += m.walk != 0;
    CHECK(withWalk >= 1, "no mark has the walk's hash");
}

// A tape flying in the game, and a hand on the stick: from there it is the pilot's flight, and the tape it makes is of
// that flight, the old one's beginning and all.
void aPilotTakesATapeOver() {
    unsigned flown = 0;
    Snapshot last;
    const std::string text = handFlown(&flown, &last);
    std::string made;
    Snapshot end;
    {
        Game g;
        g.frame(0.02);
        std::string why;
        CHECK(g.desk->fly(text, &why) && why.empty(), "the tape was not taken: %s", why.c_str());
        while (g.now().step < 12000 && g.desk->picture().playing != Playing::Parted) { g.desk->setWarp(25); g.frame(0.02); }
        CHECK(g.desk->last().playing == Playing::Replaying, "the tape does not fly");
        const long long at = g.now().step;
        Sticks k;
        k[Axis::Pitch] = 0.5;
        g.desk->setWarp(1);
        for (int i = 0; i < 500; ++i) g.frame(0.02, k);
        CHECK(g.desk->last().playing == Playing::Live, "a hand on the stick did not take the flight over");
        end = g.now();
        made = g.tape();
        const Tape t = parsed(made);
        std::printf("  taken over at step %lld; the new tape runs to %lld in %zu rows\n", at, t.end, t.rows.size());
        CHECK(t.end == end.step && t.end < 13000, "the new tape runs to %lld", t.end);
    }
    const Frame f = replay(parsed(made), 0);
    CHECK(f.partedAt == -1 && sameReadouts(f.now, end), "the flight taken over does not replay");
}

void textComesBack() {
    unsigned flown = 0;
    Snapshot last;
    const std::string text = handFlown(&flown, &last);
    const Tape t = parsed(text);
    CHECK(toText(t) == text, "a tape read and written again is another");
    std::string windows;
    for (char c : text) { if (c == '\n') windows += '\r'; windows += c; }
    CHECK(toText(parsed(windows)) == text, "a tape through an editor that ends its lines as Windows does is another");
    // what a double can hold comes back: the least, the greatest, minus nought
    Tape odd;
    odd.rows.push_back({0, command(Start{})});
    odd.rows.push_back({5, command(Call::Controls, -0.0, 5e-324, 1.7976931348623157e308, 0.1, 1.0 / 3, 0, 0, 1, 0)});
    odd.end = 9;
    const Tape back = parsed(toText(odd));
    CHECK(back.rows.size() == 2 && std::memcmp(back.rows[1].what.a, odd.rows[1].what.a, sizeof odd.rows[1].what.a) == 0, "a number changed in the text");
}

void aSpoiltTapeIsRefused() {
    const std::string good = "runway-to-ring tape 1\nbuild 00000000\n0 start " + std::string("40407535a0c0cb0d c0584141a9fbe76d 4066899999999999 4142c793a5555555 0000000000000000\n") + "3 auto 3ff0000000000000\n9 end\n";
    Tape t;
    std::string why;
    CHECK(fromText(good, &t, &why), "%s", why.c_str());
    const auto refused = [&](std::string text, const char* what) {
        const bool taken = fromText(text, &t, &why);
        CHECK(!taken, "%s: taken", what);
        std::printf("  %-34s %s\n", what, why.c_str());
        CHECK(!why.empty(), "%s: refused without a word", what);
    };
    const auto with = [&](const char* from, const char* to) { std::string s = good; s.replace(s.find(from), std::strlen(from), to); return s; };
    refused("", "nothing");
    refused("a letter home\n", "another file");
    refused(with("9 end\n", ""), "cut short");
    refused(with("3 auto 3ff0000000000000", "3 auto 3ff00000000000"), "a number cut short");
    refused(with("3 auto 3ff0000000000000", "3 auto"), "a number missing");
    refused(with("3 auto", "3 explode"), "a call there is not");
    refused(with("3 auto", "12 auto"), "steps out of order");
    refused(with("3 auto", "-3 auto"), "a step before the first");
    refused(with("0 start", "0 scene"), "no start");
    refused(good + "4 auto 3ff0000000000000\n", "a row after the end");
    Game g;
    g.frame(0.02);
    const Snapshot before = g.now();
    CHECK(!g.desk->fly("a letter home\n", &why), "the game took a letter for a tape");
    g.frame(0);
    CHECK(sameReadouts(g.now(), before), "a tape refused changed the flight");
}

}   // namespace

int main(int argc, char** argv) {
    static const check::Test TESTS[] = {
        {"frame_rates_make_one_flight", frameRatesMakeOneFlight},
        {"the_hash_is_the_cores", theHashIsTheCores},
        {"a_hand_flown_flight_replays", aHandFlownFlightReplays},
        {"a_changed_bit_parts_it", aChangedBitPartsIt},
        {"a_skip_ahead_is_the_same_flight", aSkipAheadIsTheSameFlight},
        {"the_crews_at_the_ring_replay", theCrewsAtTheRingReplay},
        {"a_walk_replays", aWalkReplays},
        {"the_way_in_replays", theWayInReplays},
        {"a_flight_from_a_start_point_replays", aFlightFromAStartPointReplays},
        {"a_pilot_takes_a_tape_over", aPilotTakesATapeOver},
        {"text_comes_back", textComesBack},
        {"a_spoilt_tape_is_refused", aSpoiltTapeIsRefused},
    };
    return check::main(TESTS, argc, argv);
}
