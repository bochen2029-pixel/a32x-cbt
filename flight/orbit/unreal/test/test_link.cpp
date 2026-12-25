// The two threads: the flight on the core's is the flight on the game's, the game never waits past what it said it
// would, and nothing asked is lost. Run under ThreadSanitizer as well (README.md, "What is checked"). MIT.
//
// TEST: one_core_one_holder
// TEST: a_thread_of_its_own_flies_the_same_flight
// TEST: the_game_does_not_wait_for_a_slow_step
// TEST: a_full_queue_says_so
// TEST: closed_it_serves_what_was_posted
// TEST: a_tape_crosses_both_ways

#include "Bridge/Desk.h"
#include "check.h"

#include <chrono>
#include <random>
#include <thread>

using namespace rtr;

namespace {

using clk = std::chrono::steady_clock;
double since(clk::time_point t) { return std::chrono::duration<double>(clk::now() - t).count(); }

std::unique_ptr<Flight> core() {
    std::string why;
    std::unique_ptr<Flight> f = Flight::claim(&why);
    CHECK(f != nullptr, "%s", why.c_str());
    return f;
}

bool sameFrame(const Frame& a, const Frame& b) {
    return a.id == b.id && a.served == b.served && std::memcmp(a.now.out, b.now.out, sizeof a.now.out) == 0 && std::memcmp(a.before.out, b.before.out, sizeof a.before.out) == 0 &&
           std::memcmp(a.now.deck, b.now.deck, sizeof a.now.deck) == 0 && a.now.step == b.now.step && a.answers == b.answers;
}

void oneCoreOneHolder() {
    std::string why;
    std::unique_ptr<Flight> f = Flight::claim(&why);
    CHECK(f != nullptr, "%s", why.c_str());
    std::unique_ptr<Flight> second = Flight::claim(&why);
    std::printf("  a second game is told: %s\n", why.c_str());
    CHECK(second == nullptr && !why.empty(), "the core was given out twice");
    f.reset();
    second = Flight::claim(&why);
    CHECK(second != nullptr, "the core was not given back");
}

// The same Requests, in the same order, to a Link that serves them on the spot and to one with a thread.
void aThreadOfItsOwnFliesTheSameFlight() {
    std::vector<Request> asked;
    std::mt19937 rng(4);
    unsigned long long id = 0;
    for (int i = 0; i < 1500; ++i) {
        Request q;
        q.id = ++id;
        q.steps = (int)(rng() % 9);
        if (i == 0) q.add(command(Start{}));
        if (i == 700) q.add(command(Call::Auto, OC_AUTO_OFF));
        if (i > 700) { q.hasHands = 1; q.hands.throttle = 0.9; q.hands.gear = 0; q.hands.brake = 0; q.hands.roll = std::sin(i / 40.0); }
        asked.push_back(q);
    }
    Frame here, there;
    {
        Link link(core(), false);
        for (const Request& q : asked) { CHECK(link.post(q), "refused"); CHECK(link.latest(&here, q.id, 0) && here.id == q.id, "a Frame is late with nobody to be late for"); }
    }
    {
        Link link(core(), true);
        std::thread flying([&] { link.run(); });
        int full = 0;
        for (const Request& q : asked) {
            while (!link.post(q)) { ++full; std::this_thread::yield(); }
            if (q.id % 7 == 0) link.latest(&there, q.id, 0.0001);   // the game looks now and then, and does not always wait
        }
        CHECK(link.latest(&there, id, 30) && there.id == id, "the last Frame did not come");
        link.close();
        flying.join();
        std::printf("  %zu Requests, %llu steps; the queue was full %d times\n", asked.size(), there.served, full);
    }
    CHECK(sameFrame(here, there), "the two are not the same flight");
}

// The core busy for the best part of a second (150,000 steps, standing for a plan being made): the game asks for its
// Frame with two milliseconds' patience, and gets the last one there was, in time.
void theGameDoesNotWaitForASlowStep() {
    Link link(core(), true);
    std::thread flying([&] { link.run(); });
    Request q;
    q.id = 1;
    q.add(command(Start{}));
    link.post(q);
    Frame f;
    CHECK(link.latest(&f, 1, 30) && f.id == 1, "no first Frame");
    Request slow;
    slow.id = 2;
    slow.steps = 150000;
    const clk::time_point posted = clk::now();
    link.post(slow);
    double longest = 0;
    int looks = 0;
    while (since(posted) < 0.1) {
        const clk::time_point t = clk::now();
        CHECK(link.latest(&f, 2, 0.002), "there was a Frame, and now there is none");
        longest = std::fmax(longest, since(t));
        ++looks;
        if (f.id == 2) break;
    }
    const bool early = f.id == 2;
    CHECK(link.latest(&f, 2, 60) && f.id == 2 && f.now.step == 150000, "the slow one never came");
    std::printf("  %d looks, the longest %.1f ms, while the core took %.0f ms over one Request\n", looks, longest * 1000, since(posted) * 1000);
    CHECK(!early, "the Request that was to be slow was not: this shows nothing");
    // two of patience; the rest is for the machine to have had something else to do
    CHECK(longest < 0.05, "the game waited %.1f ms", longest * 1000);
    link.close();
    flying.join();
}

void aFullQueueSaysSo() {
    Link link(core(), true);   // and nobody to serve it yet
    int taken = 0;
    for (int i = 0; i < 100; ++i) {
        Request q;
        q.id = (unsigned long long)i + 1;
        if (i == 0) q.add(command(Start{}));
        q.steps = 1;
        if (link.post(q)) ++taken;
    }
    CHECK(taken == 64, "%d Requests were taken", taken);
    Frame f;
    CHECK(!link.latest(&f, 1, 0.001), "a Frame from nowhere");
    std::thread flying([&] { link.run(); });
    CHECK(link.latest(&f, 64, 30) && f.id == 64 && f.now.step == 64, "what was taken was not served: step %lld", f.now.step);
    link.close();
    flying.join();
}

void closedItServesWhatWasPosted() {
    Link link(core(), true);
    for (int i = 0; i < 40; ++i) {
        Request q;
        q.id = (unsigned long long)i + 1;
        if (i == 0) q.add(command(Start{}));
        q.steps = 50;
        link.post(q);
    }
    link.close();
    Request late;
    late.id = 99;
    CHECK(!link.post(late), "a Request was taken after the end");
    std::thread flying([&] { link.run(); });
    flying.join();   // or this test never ends
    Frame f;
    CHECK(link.latest(&f, 40, 0) && f.id == 40 && f.now.step == 2000, "closed at Request %llu, step %lld", f.id, f.now.step);
}

// A whole game on two threads: a flight written out as a tape, read, and flown again, while frames go by.
void aTapeCrossesBothWays() {
    Link link(core(), true);
    std::thread flying([&] { link.run(); });
    {
        Desk desk(&link, Options{});
        std::mt19937 rng(8);
        std::uniform_real_distribution<double> uneven(0.001, 0.05);
        Sticks k;
        for (int i = 0; i < 400; ++i) { desk.setWarp(25); desk.frame(uneven(rng), k); }
        desk.press(Press::Crew);
        for (int i = 0; i < 2000; ++i) { k[Axis::Roll] = std::sin(i / 50.0) * 0.4; k[Axis::Throttle] = 0.6; desk.frame(uneven(rng), k); }
        desk.press(Press::SaveTape);
        std::string text, why;
        for (int i = 0; i < 1000 && !desk.tape(&text); ++i) desk.frame(0.005, {});
        CHECK(!text.empty(), "no tape came");
        CHECK(desk.fly(text, &why) && why.empty(), "refused: %s", why.c_str());
        int frames = 0;
        bool flew = false;
        while (++frames < 60000) {
            desk.setWarp(100);
            desk.frame(0.016, {});
            flew = flew || desk.last().playing == Playing::Replaying;
            if (flew && desk.last().playing != Playing::Replaying) break;
        }
        std::printf("  %zu bytes of tape flown again in %d frames: \"%s\"\n", text.size(), frames, desk.picture().say.c_str());
        CHECK(flew && desk.last().playing == Playing::Live && desk.last().partedAt == -1, "it did not fly to its end");
    }
    link.close();
    flying.join();
}

}   // namespace

int main(int argc, char** argv) {
    static const check::Test TESTS[] = {
        {"one_core_one_holder", oneCoreOneHolder},
        {"a_thread_of_its_own_flies_the_same_flight", aThreadOfItsOwnFliesTheSameFlight},
        {"the_game_does_not_wait_for_a_slow_step", theGameDoesNotWaitForASlowStep},
        {"a_full_queue_says_so", aFullQueueSaysSo},
        {"closed_it_serves_what_was_posted", closedItServesWhatWasPosted},
        {"a_tape_crosses_both_ways", aTapeCrossesBothWays},
    };
    return check::main(TESTS, argc, argv);
}
