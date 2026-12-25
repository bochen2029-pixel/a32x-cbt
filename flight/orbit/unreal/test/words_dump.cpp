// words_dump - what the bridge says (Bridge/Words.h) at a few thousand moments of flights that go everywhere, with the
// readouts it said it from, for test/words.test.mjs to put the page's words to the same readouts. A line of JSON for each
// moment; then numbers, each with the bridge's text of it. MIT.

#include "Bridge/Desk.h"
#include "Bridge/Flight.h"
#include "Bridge/Words.h"

#include <cstdio>
#include <cstdlib>
#include <random>

using namespace rtr;

namespace {

void numbers(const char* key, const double* v, int n) {
    std::printf(",\"%s\":[", key);
    for (int i = 0; i < n; ++i) std::printf(std::isfinite(v[i]) ? "%s%.17g" : "%snull", i ? "," : "", v[i]);
    std::printf("]");
}
void text(const char* key, const std::string& s) {
    std::printf(",\"%s\":\"", key);
    for (char c : s) std::printf(c == '"' || c == '\\' ? "\\%c" : "%c", c);
    std::printf("\"");
}

Vectoring vectoringWas = Vectoring::Off;
Snapshot saidLast;

// A word for each number of a kind, as the core counts them.
template <class F>
void list(const char* key, int n, F word) {
    std::printf(",\"%s\":[", key);
    for (int i = 0; i < n; ++i) {
        std::printf("%s\"", i ? "," : "");
        for (char c : std::string(word(i))) std::printf(c == '"' || c == '\\' ? "\\%c" : "%c", c);
        std::printf("\"");
    }
    std::printf("]");
}

void say(const char* flight, const Snapshot& s, const Seat& seat) {
    const Status st = status(s, seat);
    std::printf("{\"flight\":\"%s\",\"warp\":%g,\"skipping\":%d,\"brake\":%g,\"throttle\":%.17g,\"homeward\":%d,\"lastCrew\":%d,\"walking\":%d", flight, seat.warp, seat.skipping ? 1 : 0, seat.hands.brake, seat.hands.throttle, seat.homeward ? 1 : 0, seat.lastDeckCrew, s.walking);
    text("view", seat.view);
    numbers("out", s.out, OC_COUNT);
    numbers("dock", s.dock, OC_DOCK_COUNT);
    numbers("deck", s.deck, OC_DECK_COUNT);
    numbers("ret", s.ret, OC_RET_COUNT);
    numbers("walk", s.walk, OC_WALK_COUNT);
    numbers("autoland", s.autoland, OC_AL_COUNT);
    numbers("tv", s.tv, OC_TV_COUNT);
    numbers("show", s.show, OC_SHOW_COUNT);
    numbers("guard", s.guard, OC_GUARD_COUNT);
    text("guardSays", guardSays(saidLast, s));
    saidLast = s;
    const Caption c = showCaption(s);
    text("captionTitle", c.title);
    text("captionText", c.text);
    text("engaged", autolandEngaged(s, true));
    text("world", worldText(true, false, s) + "|" + worldText(false, false, s));
    text("vectoring", vectoringSays(vectoringWas, vectoring(s), s));
    std::printf(",\"vectoringWas\":%d", (int)vectoringWas);
    vectoringWas = vectoring(s);
    text("line", st.line);
    text("hint", st.hint);
    numbers("ringAir", s.ringAir, OC_RA_COUNT);
    Seat brief = seat;
    brief.few = true;
    for (bool all : {false, true}) {
        std::printf(all ? "],\"lines\":[" : ",\"few\":[");
        const std::vector<std::string> lines = readouts(s, all ? seat : brief);
        for (size_t i = 0; i < lines.size(); ++i) {
            std::printf("%s\"", i ? "," : "");
            for (char c : lines[i]) std::printf(c == '"' || c == '\\' ? "\\%c" : "%c", c);
            std::printf("\"");
        }
    }
    std::printf("]}\n");
}

struct Game {
    std::unique_ptr<Link> link;
    std::unique_ptr<Desk> desk;
    const char* name;
    explicit Game(const char* n, bool guard = true) : name(n) {
        std::string why;
        link.reset(new Link(Flight::claim(&why), false));
        Options o;
        o.guard = guard;
        desk.reset(new Desk(link.get(), o));
        desk->frame(0.02, {});
    }
    const Snapshot& now() const { return desk->last().now; }
    // `seconds` of flight at `warp`, said every `every` frames
    void run(double warp, double seconds, int every, const Sticks& k = {}) {
        const double end = now().out[OC_T] + seconds;
        for (int i = 0, wrecked = 0; i < 400000 && now().out[OC_T] < end && wrecked < 30; ++i) {
            wrecked += now().out[OC_CRASHED] > 0;
            desk->setWarp(warp);
            desk->frame(1.0 / 60, k);
            if (i % every == 0) say(name, now(), desk->seat());
        }
    }
    void press(Press p) { desk->press(p); desk->frame(1.0 / 60, {}); desk->frame(1.0 / 60, {}); say(name, now(), desk->seat()); }
};

}   // namespace

int main() {
    {   // the crew out: to orbit, the hub, aboard; and down onto the deck and off it
        Game g("out");
        g.run(1, 25, 60);
        g.run(50, 800, 8);
        g.press(Press::Approach);
        g.run(50, 700, 8);
        g.press(Press::Dock);
        g.run(20, 500, 8);
        g.press(Press::Walk);
        Sticks walk;
        walk[Axis::Pitch] = -1;
        g.run(1, 20, 20, walk);
        g.press(Press::Crew);   // a jump
        g.press(Press::Ball);
        g.run(1, 12, 15);
        for (int i = 0; i < 4; ++i) { g.press(Press::Walk); g.run(10, 60, 10, walk); }
    }
    {
        Game g("deck");
        g.desk->scene(OC_SCENE_PORT);
        g.run(1, 1, 10);
        g.press(Press::Deck);
        g.run(20, 700, 10);
        g.press(Press::Takeoff);
        g.run(20, 500, 10);
        g.press(Press::Crew);
        g.press(Press::Hold5);
        g.run(5, 60, 10);
    }
    {   // home, from the edge of the air to a stop; and the pilot at the controls on the way
        Game g("home");
        g.desk->scene(OC_SCENE_ENTRY);
        g.run(50, 1500, 8);
        g.press(Press::Crew);
        g.run(5, 40, 10);
        g.press(Press::Crew);
        g.run(50, 1500, 8);
    }
    {   // and its beginning: away from the hub, the wait for a pass
        Game g("leaving");
        g.desk->scene(OC_SCENE_ORBIT);
        g.run(1, 1, 10);
        g.press(Press::Return);
        g.run(100, 4000, 20);
        g.press(Press::Return);
        for (int i = 0; i < 4000 && g.desk->seat().skipping; ++i) { g.desk->frame(1.0 / 60, {}); if (i % 10 == 0) say("leaving", g.now(), g.desk->seat()); }
        g.run(20, 400, 10);
    }
    {   // by hand, badly
        Game g("hand");
        std::mt19937 r(11);
        std::uniform_real_distribution<double> u(-1, 1);
        g.press(Press::Crew);
        g.press(Press::Full);
        g.run(5, 20, 5);
        g.press(Press::Brake);
        Sticks k;
        for (int i = 0; i < 60; ++i) {
            k[Axis::Pitch] = u(r); k[Axis::Roll] = u(r); k[Axis::Yaw] = u(r) * 0.3;
            if (i % 9 == 4) g.press((Press)((int)Press::Hold0 + (i / 9) % 4));
            if (i == 20) g.press(Press::Gear);
            g.run(5, 6, 6, k);
        }
        for (Press p : {Press::Slower, Press::Slower, Press::Slower, Press::Slower}) g.press(p);
    }
    {   // the ground, and what keeps the craft out of it: dived at, upside down, slow, with no propellant, and with it off
        Game g("the guard");
        g.desk->scene(OC_SCENE_AEROBATICS);
        g.run(1, 0.5, 5);
        Sticks k;
        k[Axis::Pitch] = -1;
        g.run(5, 40, 3, k);
        k[Axis::Pitch] = 0; k[Axis::Roll] = 1;
        g.run(2, 8, 3, k);
        k[Axis::Pitch] = -0.8;
        g.run(5, 40, 3, k);
        g.press(Press::Cut);
        g.run(5, 40, 3, k);
        g.desk->scene(OC_SCENE_GLIDE);
        g.run(1, 0.5, 5);
        k = Sticks{};
        k[Axis::Pitch] = -0.5;
        g.run(5, 60, 3, k);
        g.desk->scene(OC_SCENE_AEROBATICS);
        g.run(1, 0.5, 5);
        g.press(Press::Guard);
        g.run(5, 40, 3, k);
    }
    {   // into the open Ring: the autoland, another pad, a wave-off, the pilot on its path and back; out of the craft on the pad
        Game g("the way in", false);   // the guard off: INVARIANTS.md, UG9
        g.press(Press::World);
        g.desk->scene(OC_SCENE_PORT);
        g.run(1, 1, 10);
        g.press(Press::Autoland);
        g.run(5, 8, 5);
        g.press(Press::Autoland);
        const auto until = [&](int phase, double warp, int every) {
            for (int i = 0; i < 60000 && whole(g.now().autoland[OC_AL_PHASE]) != phase && !(g.now().out[OC_CRASHED] > 0); ++i) { g.desk->setWarp(warp); g.desk->frame(1.0 / 60, {}); if (i % every == 0) say(g.name, g.now(), g.desk->seat()); }
        };
        until(OC_AL_PH_FINAL, 10, 10);
        g.run(5, 12, 5);
        g.press(Press::Crew);
        g.run(1, 3, 10);
        g.press(Press::Crew);
        g.run(2, 4, 10);
        g.press(Press::Autoland);
        until(OC_AL_PH_LANDED, 5, 10);
        g.run(1, 6, 10);
        g.press(Press::Walk);
        g.press(Press::Cut);
        g.run(1, 20, 20);
        g.press(Press::Walk);
        Sticks walk;
        walk[Axis::Pitch] = -1;
        walk[Axis::Run] = 1;
        g.press(Press::Ball);
        g.run(1, 30, 8, walk);
        g.press(Press::Crew);
        for (int i = 0; i < 8; ++i) { walk[Axis::LookX] = i % 2 ? 0.02 : 0; g.run(4, 60, 6, walk); }
    }
    {   // on the mast by the pads, and up it out of the air
        Game g("the mast");
        g.press(Press::World);
        g.desk->scene(OC_SCENE_DECK);
        g.run(1, 20, 60);
        g.press(Press::Walk);
        Request q;
        q.id = 1u << 30;
        q.add(command(Call::WalkPut, OC_WALK_MAST_S_M, OC_WALK_MAST_C_M - OC_WALK_MAST_W_M - 0.6));   // at the foot of its ladder
        g.link->post(q);
        Frame f;
        g.link->latest(&f, q.id, 1);
        Sticks up;
        g.run(1, 0.5, 2, up);
        g.press(Press::Walk);
        up[Axis::Pitch] = -1;
        g.run(5, 60, 3, up);
        g.press(Press::Walk);    // off it, onto the upper grating, where a breath runs out
        g.run(1, 12, 6);
    }
    {   // on the stick with thrust vectoring: the waits, the stall, the stand, the way back
        Game g("vectoring");
        g.run(20, 75, 20);         // the crew up to a mile or so
        g.press(Press::Vectoring); // on, for when the craft is the pilot's
        g.press(Press::Crew);
        g.press(Press::Cut);
        g.run(1, 1, 5);
        g.press(Press::Full);
        std::mt19937 r(5);
        std::uniform_real_distribution<double> u(-1, 1);
        Sticks k;
        for (int i = 0; i < 40; ++i) {
            k[Axis::Pitch] = i % 5 == 0 ? 1 : u(r); k[Axis::Roll] = u(r) * 0.4; k[Axis::Yaw] = u(r); k[Axis::Throttle] = i % 7 == 3 ? -1 : i % 7 == 5 ? 1 : 0;
            g.run(1, 1, 5, k);
            if (i == 24 || i == 27 || i == 34) g.press(Press::Vectoring);
            if (i == 31) { g.press(Press::Crew); g.run(1, 1, 5); g.press(Press::Crew); }
        }
    }
    {
        Game g("the display");
        g.press(Press::Show);
        g.run(10, 420, 6);
    }
    {   // and taken from its crew in the middle of the stand; then let fall
        Game g("the stand");
        g.press(Press::Show);
        for (int i = 0; i < 60000 && !(whole(g.now().show[OC_SHOW_FIGURE]) == OC_SHOW_STAND && g.now().show[OC_SHOW_TURNED_DEG] > 90); ++i) { g.desk->setWarp(5); g.desk->frame(1.0 / 60, {}); }
        g.press(Press::Show);
        g.run(1, 8, 10);
        Sticks k;
        k[Axis::Throttle] = -1;
        g.run(1, 0.7, 5, k);
        g.run(1, 25, 5);
    }
    std::printf("{\"lists\":true");
    list("deckRefusal", 12, deckRefusal);
    list("deckPhase", 12, deckPhaseWords);
    list("dockRefusal", 6, dockRefusal);
    list("dockPhase", 6, dockPhaseWords);
    list("director", OC_FD_PH_AL_DESCEND + 1, directorLabel);
    list("autolandDoing", OC_AL_PH_WAVEOFF + 1, autolandDoing);
    list("autolandWaved", OC_AL_WO_PAD + 1, autolandWaved);
    list("vectoringWhy", OC_TV_NO_DECK + 1, vectoringWhy);
    list("figures", OC_SHOW_HOME + 1, figureName);
    list("guardDoing", OC_GUARD_DO_HOVER + 1, guardDoing);
    list("guardOff", OC_DOCK_HIT_YOKE + 1, guardOff);
    list("fromField", OC_SHOW_HOME + 1, [](int f) { return figureFromField(f) ? "field" : "chase"; });
    list("showRefusal", OC_SHOW_NO_CRAFT + 1, showRefusal);
    {   // the autoland's refusals carry numbers: a craft with 1,712 kg that would want 1,204
        Snapshot s;
        s.out[OC_PROP] = 1712.4;
        s.autoland[OC_AL_PROP_NEED] = 1203.6;
        list("autolandRefusal", OC_AL_NO_BUILT + 1, [&](int why) { return autolandRefusal(why, s); });
    }
    std::printf("}\n");
    // numbers: at random, at every size, and on the edges that rounding turns on
    std::mt19937_64 r(3);
    std::uniform_real_distribution<double> u(0, 1);
    for (int i = 0; i < 20000; ++i) {
        const double size = std::pow(10, u(r) * 14 - 5);
        double v = (u(r) < 0.5 ? -1 : 1) * size * u(r);
        if (i % 4 == 0) v = std::round(v * 8) / 8;                     // ties, which a double holds exactly
        if (i % 4 == 1) v = std::nextafter(std::round(v * 100) / 100 + 0.005, i % 8 == 1 ? 1e300 : -1e300);   // and ones it does not
        const int d = i % 4;
        std::printf("{\"number\":%.17g,\"decimals\":%d", v, d);
        text("num", num(v, d));
        text("fixed", fixed(v, d));
        text("distance", distance(std::fabs(v)));
        text("clock", clockTime(v));
        text("wait", wait(std::fabs(v)));
        std::printf("}\n");
    }
    return 0;
}
