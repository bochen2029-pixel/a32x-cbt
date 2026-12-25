// The desk: a game played by its keys, and the picture an engine is given. MIT.
//
// TEST: the_picture_is_the_flight
// TEST: between_two_steps_nothing_jumps
// TEST: a_late_step_is_carried_over
// TEST: the_keys_do_what_the_page_does
// TEST: the_autoland_is_asked_again
// TEST: the_display_is_watched_and_taken
// TEST: out_of_the_craft_on_the_pad
// TEST: the_start_points_are_there
// TEST: a_landing_handed_over_stays_down
// TEST: home_is_the_pilots_and_the_crews
// TEST: what_stands_still_does_not_change_the_picture
// TEST: a_cut_is_said
// TEST: the_views_look_where_they_should
// TEST: every_key_once
// TEST: the_guard_is_asked_for_and_shown

#include "Bridge/Desk.h"
#include "check.h"

#include <random>
#include <set>
#include <string>
#include <thread>

using namespace rtr;

namespace {

struct Game {
    std::unique_ptr<Link> link;
    std::unique_ptr<Desk> desk;
    explicit Game(Options o = {}) {
        std::string why;
        std::unique_ptr<Flight> f = Flight::claim(&why);
        if (!f) { std::printf("  no core: %s\n", why.c_str()); ++check::failures; std::exit(1); }
        link.reset(new Link(std::move(f), false));
        desk.reset(new Desk(link.get(), o));
        desk->frame(0.02, {});
    }
    const Picture& frame(double dt = 1.0 / 60, const Sticks& k = {}) { return desk->frame(dt, k); }
    const Snapshot& now() const { return desk->last().now; }
    const std::string& said() const { return desk->picture().say; }
    void press(Press p, const char* expect = nullptr) {
        desk->press(p);
        frame();
        if (expect) CHECK(said().find(expect) != std::string::npos, "%s says \"%s\", not \"%s\"", nameOf(p), said().c_str(), expect);
    }
    template <class Until>
    bool run(double warp, int frames, Until until) {
        for (int i = 0; i < frames; ++i) {
            if (until()) return true;
            desk->setWarp(warp);
            frame();
        }
        return until();
    }
    void toOrbit() {
        desk->press(Press::Orbit);
        while (now().out[OC_PHASE] < OC_PH_ORBIT || desk->seat().skipping) frame();
    }
};

double apart(Vec3 a, Vec3 b) { return length(a - b); }

// Parked, climbing and in orbit, what the engine is told is where the core has the craft: a hundred units to a metre,
// south for north, one step behind at most.
void thePictureIsTheFlight() {
    Game g;
    const Picture& p = g.frame();
    CHECK(p.ready && p.flight == 1, "no picture");
    std::printf("  on 17C: the craft at (%.1f, %.1f, %.1f) cm, the eye at (%.0f, %.0f, %.0f), %.1f m up\n", p.craft.at.x, p.craft.at.y, p.craft.at.z, p.camera.at.x, p.camera.at.y, p.camera.at.z, p.height);
    CHECK(length(p.craft.at - Vec3{0, 0, 290}) < 1, "the craft is not on its wheels at the origin");
    CHECK(rotate(p.craft.turn, {1, 0, 0}).y > 0.999, "the nose is not down the runway, which goes south: Unreal's +Y");
    CHECK(p.camera.at.y < -5000 && p.camera.at.z > 1000 && p.height > 1, "the chase view is not behind and over it");
    CHECK(p.earthCentre.z == -637100000.0 && length(p.earthCentre - Vec3{0, 0, -637100000.0}) == 0, "the Earth's centre is elsewhere");
    CHECK(std::fabs(length(p.ground.at - p.earthCentre) - 637100000.0) < 1e-3, "the ground is not on the sphere");
    CHECK(p.gearDown && p.craftShown && p.sunlit && p.sun.z > 0.5, "parked in the afternoon: gear %d, sun %.2f up", p.gearDown, p.sun.z);
    CHECK(p.lines.size() >= 8 && p.status.line.find("CREW") == 0, "the screen says \"%s\"", p.status.line.c_str());
    double worst = 0, turned = 0;
    for (int leg = 0; leg < 3; ++leg) {
        if (leg == 1) g.run(5, 2000, [&] { return g.now().out[OC_T] > 100; });
        if (leg == 2) g.toOrbit();
        for (int i = 0; i < 200; ++i) {
            const Picture& q = g.frame();
            const Vec3 a = toWorld(g.desk->last().before.craft()), b = toWorld(g.now().craft());
            worst = std::fmax(worst, apart(q.craft.at, a) + apart(q.craft.at, b) - apart(a, b));   // on the line between the two steps
            turned = std::fmax(turned, 1 - std::fabs(dot(craftToSite(q.craft.turn), g.now().turn())));
        }
    }
    std::printf("  at worst %.1e cm off the line between two steps, the turn within %.1e of the last step's\n", worst, turned);
    CHECK(worst < 1e-4 && turned < 1e-4, "the picture is not between the steps");
}

// The flight as a screen of any rate sees it. In a frame the craft goes as far as its speed takes it, no more and no
// less: drawn at the last step, a 60 Hz screen would see it stand in one frame and go double in another. And over the
// deck, where the floor goes by at 221 m/s, the wheels must keep their place against the floor.
void betweenTwoStepsNothingJumps() {
    for (int rate : {30, 60, 144, 240}) {
        Game g;
        g.run(5, 3000, [&] { return g.now().out[OC_T] > 80; });
        g.desk->setWarp(1);
        g.frame(1.0 / rate);
        double most = 0;
        Vec3 last = g.frame(1.0 / rate).craft.at;
        double t = g.desk->picture().t;
        for (int i = 0; i < 600; ++i) {
            const Picture& p = g.frame(1.0 / rate);
            const double goes = apart(p.craft.at, last) / CM, speed = g.now().out[OC_TAS];
            most = std::fmax(most, std::fabs(goes * rate / speed - 1));
            CHECK(std::fabs(p.t - t - 1.0 / rate) < 1e-9, "a frame of %.4f s drew %.4f s of flight", 1.0 / rate, p.t - t);
            t = p.t;
            last = p.craft.at;
        }
        std::printf("  at %3d frames a second the craft moves by its speed to %.2f %%\n", rate, 100 * most);
        CHECK(most < 0.01, "a frame took the craft %.1f %% too far or too little", 100 * most);
    }

    Game g;
    g.toOrbit();
    g.press(Press::Deck, "The crew lands on pad");
    CHECK(g.run(100, 20000, [&] { return g.now().deck[OC_DECK_ON_DECK] > 0.5 && g.now().out[OC_AUTO] == OC_AUTO_OFF; }), "no landing: %s", g.said().c_str());
    for (int i = 0; i < 120; ++i) g.frame();
    Vec3 low{1e9, 1e9, 1e9}, high{-1e9, -1e9, -1e9};
    double moved = 0, turned = 0, went = 0;
    const Vec3 first = g.frame().craft.at;
    const auto onRing = [&] { const Picture& p = g.desk->picture(); return conj(p.ring.turn) * p.craft.turn; };
    const Quat sat = onRing(), began = g.desk->picture().craft.turn;
    for (int i = 0; i < 600; ++i) {
        const Picture& p = g.frame(1.0 / 144);
        const Vec3 on = rotate(conj(p.ring.turn), p.craft.at - p.ring.at);   // the craft in the Ring's actor, cm
        low = {std::fmin(low.x, on.x), std::fmin(low.y, on.y), std::fmin(low.z, on.z)};
        high = {std::fmax(high.x, on.x), std::fmax(high.y, on.y), std::fmax(high.z, on.z)};
        moved = apart(p.craft.at, first);
        // and its turn goes with the floor's, between steps as at them: 0.05 degrees a step, if it waited for the step
        turned = std::fmax(turned, 2 * std::acos(clamp(std::fabs(dot(onRing(), sat)), 0, 1)));
        went = 2 * std::acos(clamp(std::fabs(dot(p.craft.turn, began)), 0, 1));
    }
    CHECK(went > 0.1, "it was to be turned with the Ring, and went %.4f rad", went);
    // over the deck the chase view is the deck's: its up toward the axis, the craft from ahead of its nose (deck-view.js)
    {
        const Picture& p = g.desk->picture();
        const Vec3 up = rotate(p.camera.turn, {0, 0, 1}), in = unit(p.ring.at - p.craft.at), ahead = rotate(p.camera.turn, {1, 0, 0}), nose = rotate(p.craft.turn, {1, 0, 0});
        CHECK(dot(up, in) > 0.9, "on the deck the view's up is not the deck's: %.2f", dot(up, in));
        CHECK(dot(ahead, nose) < -0.8, "it does not look at the nose: %.2f", dot(ahead, nose));
    }
    CHECK(turned < 1e-5, "drawn between two steps it is turned by %.2g rad on a floor it does not turn on", turned);
    std::printf("  parked on the deck, and carried %.0f km in four seconds, the craft keeps its place on the drawn floor to %.2f mm\n", moved / 1e5, 10 * length(high - low));
    CHECK(length(high - low) < 0.1, "it shakes by %.2f mm", 10 * length(high - low));
}

// The core late, six frames of 16 ms long, as it is while a plan is made: what the desk asks waits in the queue. The
// picture goes on from the last two steps for a tenth of a second and then stands; and when the core is back, the craft
// is where the picture had carried it, to what a tenth of a second of its acceleration makes of a straight line.
// (Both threads' work done by this one, so that late is late by just as much as is meant.)
void aLateStepIsCarriedOver() {
    std::string why;
    Link link(Flight::claim(&why), true);
    Options o;
    o.patience = 0;
    Desk desk(&link, o);
    const auto frame = [&](bool served) -> const Picture& {
        const Picture& p = desk.frame(0.016, {});   // posts, and takes what the last frame's service made
        while (served && link.serveNext()) {}
        return p;
    };
    while (desk.last().now.out[OC_T] < 80) { desk.setWarp(25); frame(true); }
    desk.setWarp(1);
    for (int i = 0; i < 20; ++i) frame(true);
    const double speed = desk.last().now.out[OC_TAS], g = desk.last().now.out[OC_G];
    Vec3 last = frame(false).craft.at;
    double uneven = 0;
    int stood = 0, moved = 0;
    for (int i = 0; i < 12; ++i) {
        const Vec3 at = frame(false).craft.at;
        const double goes = apart(at, last) / CM;
        if (goes < 1e-6) ++stood;
        else if (!stood) { ++moved; if (moved < 5) uneven = std::fmax(uneven, std::fabs(goes / (0.016 * speed) - 1)); }
        CHECK(!(stood && goes > 1e-6), "it stood, and then went on with nothing new from the core");
        last = at;
    }
    std::printf("  the core gone for 12 frames of 16 ms: carried over %d of them at its %.0f m/s, to %.2f %%, and then it stood for %d\n", moved, speed, 100 * uneven, stood);
    CHECK(moved >= 5 && moved <= 7 && stood >= 5 && uneven < 0.01, "%d frames carried, %d stood", moved, stood);

    // and six frames late, which is what the longest plan of the deck's crew comes to, nothing is seen of it
    for (int i = 0; i < 40; ++i) frame(true);
    last = frame(true).craft.at;
    double most = 0;
    for (int i = 0; i < 30; ++i) {
        const Vec3 at = frame(!(i >= 10 && i < 14)).craft.at;
        most = std::fmax(most, std::fabs(apart(at, last) / CM - 0.016 * desk.last().now.out[OC_TAS]));
        last = at;
    }
    std::printf("  four frames late, at %.2f g: no frame goes further or less far than its speed takes it by more than %.1f cm\n", g, 100 * most);
    CHECK(most < 0.15, "a frame jumped by %.2f m", most);
}

void theKeysDoWhatThePageDoes() {
    Game g;
    CHECK(g.desk->picture().status.hint.find("Space: take the controls") == 0, "%s", g.desk->picture().status.hint.c_str());
    g.press(Press::Gear, "The crew has the controls");
    g.press(Press::Dock, "Docking starts in orbit");
    g.press(Press::Deck, "The deck landing starts in orbit");
    g.press(Press::Approach, "The approach starts in orbit");
    g.press(Press::Return, "The flight home starts in orbit");
    g.press(Press::Walk, "The walk starts at the Ring's hub: dock there first (T, then P)");
    g.press(Press::Hold4, "The hold on the port is for docking");
    CHECK(g.now().out[OC_AUTO] == OC_AUTO_CREW, "a refusal changed who flies");

    // by hand from the brakes: throttle, brakes, a rotation, the gear, and back to the crew
    g.press(Press::Crew, "Your controls");
    CHECK(g.now().out[OC_AUTO] == OC_AUTO_OFF, "the crew flies on");
    CHECK(g.desk->hands().brake == 1, "taken over parked, the brakes are off");
    g.press(Press::Brake, "Brakes off");
    Sticks k;
    k[Axis::Throttle] = 0.6;
    for (int i = 0; i < 110; ++i) g.frame(1.0 / 60, k);
    CHECK(g.desk->hands().throttle == 1, "1.7 s of = do not open the throttle: %.2f", g.desk->hands().throttle);
    k = Sticks{};
    for (int i = 0; i < 90; ++i) g.frame();
    CHECK(g.now().out[OC_THROTTLE] > 0.95, "the drive does not follow it: %.2f", g.now().out[OC_THROTTLE]);
    CHECK(g.run(1, 6000, [&] { return g.now().out[OC_TAS] > 95; }), "it does not roll");
    k[Axis::Pitch] = 0.6;
    for (int i = 0; i < 600 && g.now().out[OC_ALT] < 200; ++i) g.frame(1.0 / 60, k);
    CHECK(g.now().out[OC_ALT] >= 200, "it does not fly: %.0f m", g.now().out[OC_ALT]);
    g.press(Press::Gear, "Gear up");
    g.frame();
    CHECK(!g.desk->picture().gearDown, "the gear stays down");
    for (int i = 0; i < 300; ++i) g.frame();
    g.press(Press::Cut);
    for (int i = 0; i < 120; ++i) g.frame();
    CHECK(g.now().out[OC_THROTTLE] < 0.01, "X does not cut the drive");
    g.press(Press::Full);
    g.press(Press::Crew, "The crew has it");
    CHECK(g.now().out[OC_AUTO] == OC_AUTO_CREW, "the crew does not take it");
    std::printf("  off the runway by hand, and with the crew again %.0f m up at %.0f m/s\n", g.now().out[OC_ALT], g.now().out[OC_TAS]);

    // time: the page's steps, and stopped
    for (double w : {2.0, 5.0, 10.0, 25.0, 50.0, 100.0, 100.0}) { g.press(Press::Faster); CHECK(g.desk->picture().warp == w, "%g times, not %g", g.desk->picture().warp, w); }
    for (int i = 0; i < 10; ++i) g.press(Press::Slower);
    const long long step = g.now().step;
    for (int i = 0; i < 30; ++i) g.frame();
    CHECK(g.desk->picture().warp == 0 && g.now().step == step, "time stopped, and the flight went on");
    g.press(Press::Faster);
    // a pilot who takes a craft flown at a hundred times gets it at one to one
    g.desk->setWarp(100);
    g.frame();
    g.press(Press::Crew, "Your controls");
    CHECK(g.desk->picture().warp == 1, "taken over at %g times", g.desk->picture().warp);

    g.press(Press::Restart, "Back on 17C");
    CHECK(g.desk->picture().flight == 2 && g.now().out[OC_T] < 1 && g.now().out[OC_ON_GROUND] == 1, "not a new flight");
    g.press(Press::World, "The open Ring");
    CHECK(g.now().ringAir[OC_RA_OPEN] == 1, "the Ring is roofed still");
    g.press(Press::Restart);
    CHECK(g.now().ringAir[OC_RA_OPEN] == 1, "a restart roofed the Ring");
    g.press(Press::World, "The roofed Ring");
}

// The autoland, asked for from a Ring that has a roof, opens it if the craft is clear of it, and goes; asked again on the way
// it takes another pad, and on the path it waves off. A pilot who takes the controls there, and gives them back, changes
// nothing about how the craft is going. Too near a roofed Ring, it says why not.
void theAutolandIsAskedAgain() {
    // The guard is off here: with it on, on 2026-12-24, an autoland given back this far out was taken from its crew on the way
    // down and set beside the pad (INVARIANTS.md, UG9).
    Options o;
    o.guard = false;
    Game g(o);
    g.toOrbit();
    CHECK(!g.desk->picture().open, "the Ring is open already");
    g.press(Press::Autoland);
    g.frame();
    CHECK(g.said().find("The Ring is open. Autoland to pad") == 0 && whole(g.now().out[OC_AUTO]) == OC_AUTO_AUTOLAND && g.desk->picture().open, "from 25 km: \"%s\"", g.said().c_str());
    CHECK(g.run(100, 40000, [&] { return whole(g.now().autoland[OC_AL_PHASE]) == OC_AL_PH_CAPTURE; }), "it never gets into the wheel");
    g.run(1, 60, [] { return false; });
    const int pad = whole(g.now().autoland[OC_AL_PAD]);
    g.press(Press::Autoland);
    g.frame();
    CHECK(whole(g.now().autoland[OC_AL_PAD]) == (pad + 1) % OC_DECK_PADS ? g.said() == "Autoland to pad " + std::to_string((pad + 1) % OC_DECK_PADS + 1) : g.said().find("It stays with pad") == 0, "asked for another pad than %d: \"%s\"", pad + 1, g.said().c_str());
    CHECK(g.run(20, 40000, [&] { return whole(g.now().autoland[OC_AL_PHASE]) == OC_AL_PH_FINAL && g.now().autoland[OC_AL_TO_GO] < 2500; }), "it never comes to the path");
    // the pilot's, for two seconds, and back
    const double sink = g.now().autoland[OC_AL_SINK], speed = g.now().autoland[OC_AL_SPEED];
    g.press(Press::Crew, "Your controls: down the path");
    g.run(1, 30, [] { return false; });
    CHECK(whole(g.now().out[OC_AUTO]) == OC_AUTO_OFF && approachByHand(g.now()), "not on the path by hand");
    CHECK(std::fabs(g.now().autoland[OC_AL_SINK] - sink) < 0.7 && std::fabs(g.now().autoland[OC_AL_SPEED] - speed) < 4, "handed over, it sinks at %.1f m/s for %.1f and goes %.1f for %.1f", g.now().autoland[OC_AL_SINK], sink, g.now().autoland[OC_AL_SPEED], speed);
    g.press(Press::Crew, "The autoland has it, from here");
    CHECK(whole(g.now().out[OC_AUTO]) == OC_AUTO_AUTOLAND, "it is not given back");
    g.run(1, 60, [] { return false; });
    g.press(Press::Autoland);
    g.frame();
    CHECK(g.said().find("Waved off: called off") == 0 && whole(g.now().autoland[OC_AL_PHASE]) == OC_AL_PH_WAVEOFF, "waved off: \"%s\"", g.said().c_str());
    CHECK(g.run(20, 60000, [&] { return whole(g.now().deck[OC_DECK_TD_VERDICT]) != OC_DECK_V_NONE; }) && whole(g.now().deck[OC_DECK_TD_VERDICT]) == OC_DECK_V_LANDED, "waved off, it does not land after all");

    // too near a Ring with a roof
    g.press(Press::Restart);
    g.press(Press::World, "The roofed Ring");
    g.desk->scene(OC_SCENE_PORT);
    g.frame();
    g.frame();
    g.press(Press::Autoland, "The autoland needs the open Ring");
    CHECK(whole(g.now().out[OC_AUTO]) != OC_AUTO_AUTOLAND && g.said().find("only while the craft is clear of it, 8 km") != std::string::npos, "by the port of a roofed Ring: \"%s\"", g.said().c_str());
}

// The display is watched from by the runway with a long lens, or from behind, figure by figure, until the viewer chooses; and a
// hand on the stick has the craft in the middle of it.
void theDisplayIsWatchedAndTaken() {
    Game g;
    g.press(Press::Show, "The display: ");
    const Picture& p = g.desk->picture();
    CHECK(whole(g.now().out[OC_AUTO]) == OC_AUTO_SHOW && p.caption.title == "The take-off" && p.status.line.find("DISPLAY") == 0, "%s; %s", p.caption.title.c_str(), p.status.line.c_str());
    std::set<std::string> field, chase;
    double least = 90, most = 0;
    bool stands = true;
    Vec3 stood;
    g.run(5, 60 * 60, [&] {
        const int f = whole(g.now().show[OC_SHOW_FIGURE]);
        if (whole(g.now().out[OC_AUTO]) != OC_AUTO_SHOW || f == OC_SHOW_SLIDE) return true;
        (p.lens > 0 ? field : chase).insert(figureName(f));
        if (p.lens > 0) {   // by the runway, a man's height or so over the grass, and there he stands
            const Vec3 eye = p.zero + Vec3{p.camera.at.x, -p.camera.at.y, p.camera.at.z} * (1 / CM);
            if (length(stood) > 0) stands = stands && length(eye - stood) < 1;
            stood = eye;
            least = std::fmin(least, p.lens);
            most = std::fmax(most, p.lens);
            CHECK(p.height > 8 && p.height < 10 && p.lens >= 3.2 && p.lens <= 48, "the eye stands %.1f m up, with a lens of %.1f degrees", p.height, p.lens);
        }
        return false;
    });
    std::printf("  from the field, through lenses of %.1f to %.1f degrees:", least, most);
    for (const std::string& f : field) std::printf(" %s;", f.c_str());
    std::printf("\n");
    CHECK(stands && field.count("The take-off") && field.count("The somersault") && chase.count("The stand") && chase.count("Right round"), "each figure is not seen from its own seat");
    // the viewer's choice, for good
    g.press(Press::NextView);
    CHECK(p.view == View::Cockpit && p.lens == 0, "V during the display: %s", nameOf(p.view));
    // a hand on the stick
    Sticks k;
    k[Axis::Pitch] = 1;
    g.frame(1.0 / 60, k);
    CHECK(g.said().find("Yours, in the middle of the tail slide") == 0, "a hand on the stick: \"%s\"", g.said().c_str());
    g.frame(1.0 / 60, k);
    g.frame(1.0 / 60, k);
    CHECK(whole(g.now().out[OC_AUTO]) == OC_AUTO_OFF && p.caption.title.empty(), "the display goes on");
    // refused in orbit, and from the runway when it is asked for again
    g.press(Press::Restart);
    g.toOrbit();
    g.press(Press::Show, "The display is flown low over the field. F4 again starts it from the runway");
    g.press(Press::Show, "The display: ");
    CHECK(g.now().out[OC_ON_GROUND] == 1 && whole(g.now().out[OC_AUTO]) == OC_AUTO_SHOW, "it does not start from the runway");
}

// On a pad of the open Ring one gets out down the ladder, once the drive is off, and in again; and the flight has waited.
void outOfTheCraftOnThePad() {
    Options o;
    o.start.world = OC_WORLD_OPEN;
    Game g(o);
    g.desk->scene(OC_SCENE_DECK);
    g.frame();
    g.frame();
    if (g.now().out[OC_THROTTLE] > 0) g.press(Press::Walk, "The drive is lit");
    g.press(Press::Cut);
    g.run(1, 400, [&] { return g.now().walkRefusal == OC_WALK_NO_NONE; });
    g.press(Press::Walk, "Down on the deck, in the open air");
    CHECK(g.desk->picture().walking && g.now().walk[OC_WALK_OPEN] == 1 && g.now().walk[OC_WALK_CRAFT] == 1, "nobody is on the deck");
    CHECK(g.desk->picture().craftShown && g.desk->picture().status.line.find("WALK \xC2\xB7 THE DECK") == 0, "%s", g.desk->picture().status.line.c_str());
    // the eye is a person's, over the drawn floor, its up toward the axis
    const Picture& p = g.desk->picture();
    const Vec3 eye = rotate(conj(p.ring.turn), p.camera.at - p.ring.at) * (1 / CM);
    CHECK(std::fabs(OC_RING_FLOOR_M - std::hypot(eye.x, eye.y) - OC_WALK_EYE_M) < 0.05, "the eye is %.2f m over the floor", OC_RING_FLOOR_M - std::hypot(eye.x, eye.y));
    Sticks k;
    k[Axis::Pitch] = -1;
    for (int i = 0; i < 300; ++i) g.frame(1.0 / 60, k);
    CHECK(g.now().walk[OC_WALK_WALKED] > 4, "five seconds of W walked %.1f m", g.now().walk[OC_WALK_WALKED]);
    g.press(Press::Return, "keys wait until you are back aboard (E at the craft's ladder)");
    g.press(Press::Restart);
    g.frame();
    CHECK(g.said() == "Back at the craft's ladder" && g.now().walk[OC_WALK_WALKED] < 1, "\"%s\"", g.said().c_str());
    g.press(Press::Walk);
    for (int i = 0; i < 5; ++i) g.frame();
    CHECK(!g.desk->picture().walking && g.said() == "Back aboard the craft" && g.now().deck[OC_DECK_ON_DECK] == 1, "\"%s\"", g.said().c_str());
}

// Every start point the core has is one press on from the last, round and round; the flight there goes on from the first
// step as the core left it (nothing the desk sends makes it jump), seen as the page sees it; and starting again goes back
// to the one last chosen.
void theStartPointsAreThere() {
    std::vector<int> there;   // as the core says, asked by itself
    oc_reset(32.91569901, -97.02600098, 180.3);
    for (int n = 1; n <= OC_SCENE_COUNT; ++n) if (oc_scene(n % OC_SCENE_COUNT) == 1) there.push_back(n % OC_SCENE_COUNT);
    CHECK(there.size() >= 9, "the core has %zu start points", there.size());
    Game g;
    g.frame();
    for (int scene : there) {
        const unsigned before = g.desk->picture().flight;
        g.desk->setWarp(100);   // the last flight was being hurried along: the new one is not
        g.press(Press::NextScene);
        for (int i = 0; i < 3 && g.desk->picture().flight == before; ++i) g.frame();   // over one that is not built
        const std::string words = g.said();
        const Snapshot s = g.now();
        const double up = s.out[OC_ALT], speed = s.out[OC_TAS];
        const int who = whole(s.out[OC_AUTO]);
        CHECK(s.step <= 1 && words == std::string("Start: ") + sceneName(scene), "\"%s\", %lld steps in, where %s was next", words.c_str(), s.step, sceneName(scene));
        g.run(1, 360, [] { return false; });
        std::printf("  %-48s %9.0f m up, %6.1f m/s, flown by %d; six seconds on %+.1f m, %+.1f m/s\n", words.c_str(), up, speed, who, g.now().out[OC_ALT] - up, g.now().out[OC_TAS] - speed);
        CHECK(g.now().out[OC_CRASHED] == 0, "%s: crashed", words.c_str());
        CHECK(whole(g.now().out[OC_AUTO]) == who, "%s: another flies it six seconds on", words.c_str());
        CHECK(g.now().flight == s.flight, "%s: another flight", words.c_str());
        g.press(Press::Restart);   // again, by Backspace: the same place
        CHECK(std::fabs(g.now().out[OC_ALT] - up) < 0.5 && std::fabs(g.now().out[OC_TAS] - speed) < 0.5, "%s: started again, it is %.1f m up at %.1f m/s", words.c_str(), g.now().out[OC_ALT], g.now().out[OC_TAS]);
    }
}

// The crew lands on the deck with the clock at a hundred times, and hands the craft over in the middle of a frame's
// eighty steps: with a pilot's hands as they were left (the throttle open, once: it leapt off the pad) it must stay down.
void aLandingHandedOverStaysDown() {
    Game g;
    g.press(Press::Crew);
    g.press(Press::Full);   // the pilot's own throttle, left open
    g.press(Press::Crew);
    g.toOrbit();
    g.press(Press::Deck, "The crew lands on pad");
    CHECK(g.run(100, 20000, [&] { return g.now().out[OC_AUTO] == OC_AUTO_OFF; }), "never handed over");
    std::printf("  \"%s\"\n", g.said().c_str());
    CHECK(whole(g.now().deck[OC_DECK_TD_VERDICT]) == OC_DECK_V_LANDED, "not a landing");
    CHECK(g.desk->picture().warp == 1, "handed over at %g times", g.desk->picture().warp);
    double most = 0;
    for (int i = 0; i < 1200; ++i) { g.frame(); most = std::fmax(most, g.now().deck[OC_DECK_HEIGHT]); }
    CHECK(g.now().deck[OC_DECK_ON_DECK] > 0.5 && most < 3.2 && g.now().out[OC_CRASHED] == 0, "it did not stay on the pad: %.2f m up", most);
    // and = lifts it off, by the deck's own hold
    Sticks k;
    k[Axis::Throttle] = 0.6;
    for (int i = 0; i < 300; ++i) g.frame(1.0 / 60, k);
    CHECK(g.now().deck[OC_DECK_HEIGHT] > 5, "= does not lift it off: %.1f m", g.now().deck[OC_DECK_HEIGHT]);
    g.press(Press::Crew, "The crew lands on");
}

void homeIsThePilotsAndTheCrews() {
    Game g;
    g.toOrbit();
    g.press(Press::Return, "The crew flies home to KDFW 17C");
    for (int i = 0; i < 30; ++i) g.frame();
    CHECK(g.said().find("the de-orbit burn in") != std::string::npos, "the plan is not said: \"%s\"", g.said().c_str());
    g.press(Press::Return, "Skipping ahead to the de-orbit burn");
    CHECK(g.run(1, 3000, [&] { return !g.desk->seat().skipping; }), "the skip does not end");
    g.press(Press::Crew, "Your controls");
    CHECK(g.desk->seat().homeward && g.desk->picture().status.hint.find("the crew flies home from here") != std::string::npos, "%s", g.desk->picture().status.hint.c_str());
    g.press(Press::Crew, "home to KDFW 17C from here");
    CHECK(g.now().out[OC_AUTO] == OC_AUTO_RETURN, "the crew to orbit has it");
    CHECK(g.run(100, 40000, [&] { return whole(g.now().ret[OC_RET_PHASE]) == OC_RET_PH_STOPPED || g.now().out[OC_CRASHED] > 0; }), "not home: %s", g.desk->picture().status.line.c_str());
    for (int i = 0; i < 10; ++i) g.frame();
    std::printf("  %s\n", g.desk->picture().status.line.c_str());
    CHECK(g.now().out[OC_CRASHED] == 0 && g.desk->picture().status.line.find("STOPPED ON 17C") != std::string::npos, "not home: %s", g.desk->picture().status.line.c_str());
}

// Whatever stands at the engine's origin, the craft is where it is from the Ring, from the Earth and from the eye.
void whatStandsStillDoesNotChangeThePicture() {
    Options o;
    o.still = Still::Near;
    Game g(o);
    double worst = 0, largest = 0;
    std::string trail, stood;
    const auto look = [&] {
        const Picture& p = g.desk->picture();
        const Snapshot &a = g.desk->last().before, &b = g.now();
        // from the readouts alone: the craft from the Ring at the two steps, and in the picture on the line between
        const Vec3 da = toWorld(a.craft()) - toWorld(a.ring()), db = toWorld(b.craft()) - toWorld(b.ring()), d = p.craft.at - p.ring.at;
        worst = std::fmax(worst, apart(d, da) + apart(d, db) - apart(da, db));
        worst = std::fmax(worst, std::fabs(apart(p.craft.at, p.earthCentre) - length(p.zero + toSite(p.craft.at) - EARTH_CENTRE) * CM));
        const char* stands = length(p.zero) == 0 ? " field" : length(p.ring.at) < 1e-6 ? " Ring" : length(p.craft.at) < 1e-6 ? " craft" : " nothing";
        if (stood != stands) {
            CHECK(p.cut || stood.empty(), "what stands still changed, to the%s, without a cut", stands);
            trail += stands;
            stood = stands;
        }
        largest = std::fmax(largest, length(p.craft.at));
    };
    for (int i = 0; i < 9000 && g.now().out[OC_PHASE] < OC_PH_ORBIT; ++i) { g.desk->setWarp(10); g.frame(); look(); }
    for (int i = 0; i < 600; ++i) { g.desk->setWarp(1); g.frame(); look(); }
    std::printf("  what stood still, on the way to orbit:%s\n  the craft never more than %.0f km from the engine's origin; at worst %.1e cm between the two reckonings\n", trail.c_str(), largest / 1e5, worst);
    CHECK(worst < 1e-3, "the picture depends on its origin by %.3g cm", worst);
    CHECK(trail == " field craft Ring", "what stood still went:%s", trail.c_str());
    CHECK(largest < 3.2e7, "the craft got %.0f km from the origin", largest / 1e5);
}

void aCutIsSaid() {
    Game g;
    g.frame();
    int cuts = 0;
    for (int i = 0; i < 300; ++i) cuts += g.frame().cut;
    CHECK(cuts == 0, "%d cuts in five seconds on the runway", cuts);
    g.desk->press(Press::NextView);
    CHECK(g.frame().cut && !g.frame().cut && g.desk->picture().view == View::Cockpit && !g.desk->picture().craftShown, "into the cockpit without a cut");
    g.desk->press(Press::NextView);
    CHECK(g.frame().cut, "to the Ring without a cut");
    g.desk->press(Press::NextView);
    g.frame();
    g.desk->press(Press::Restart);
    CHECK(g.frame().cut && g.desk->picture().flight == 2, "another flight without a cut");
    g.toOrbit();
    CHECK(!g.frame().cut, "every frame a cut");
}

void theViewsLookWhereTheyShould() {
    Game g;
    g.run(5, 3000, [&] { return g.now().out[OC_T] > 100; });
    const auto ahead = [&] { return rotate(g.desk->picture().camera.turn, {1, 0, 0}); };
    const auto up = [&] { return rotate(g.desk->picture().camera.turn, {0, 0, 1}); };
    g.frame();
    const Picture& p = g.desk->picture();
    CHECK(dot(ahead(), unit(p.craft.at - p.camera.at)) > 0.999, "the chase view does not look at the craft");
    CHECK(std::fabs(length(p.craft.at - p.camera.at) - 7000) < 1, "it is %.1f m off", length(p.craft.at - p.camera.at) / CM);
    CHECK(up().z > 0.9, "its up is not up");
    Sticks k;
    k[Axis::LookX] = 0.5;
    const Vec3 before = ahead(), right = rotate(p.camera.turn, {0, 1, 0});
    g.frame(1.0 / 60, k);
    CHECK(dot(ahead(), right) > 0.3 && dot(ahead(), before) < 0.95, "the mouse to the right does not turn the view right");
    g.desk->press(Press::NextView);
    g.frame();
    const Vec3 nose = rotate(p.craft.turn, {1, 0, 0}), roof = rotate(p.craft.turn, {0, 0, 1});
    CHECK(dot(ahead(), nose) > 0.99 && dot(up(), roof) > 0.99, "the cockpit does not look over the nose");
    CHECK(std::fabs(dot(p.camera.at - p.craft.at, nose) - 1160) < 0.1 && std::fabs(dot(p.camera.at - p.craft.at, roof) - 185) < 0.1, "the pilot's eye is not in its seat");
    // from the Ring there is nothing to see of a craft over Texas: that view is passed over, until the craft is near
    g.desk->press(Press::NextView);
    g.frame();
    CHECK(g.desk->seat().view == std::string("chase"), "after the cockpit comes %s", g.desk->seat().view);
    const Vec3 on = rotate(p.craft.turn, {1, 0, 0});
    CHECK(p.nose.shown && dot(unit(p.nose.at - p.craft.at), on) > 0.999999, "the nose's mark is not off the nose");
    CHECK(p.way.shown && dot(unit(p.way.at - p.craft.at), on) > 0.95, "climbing, the craft goes %.2f along its nose", dot(unit(p.way.at - p.craft.at), on));
    g.desk->press(Press::Crew);
    g.frame();
    g.frame();
    CHECK(p.director.shown && dot(unit(p.director.at - p.craft.at), nose) > 0.98, "taken from the crew, the director points elsewhere");
    g.desk->scene(OC_SCENE_PORT);
    for (int i = 0; i < 5; ++i) g.frame();
    for (int i = 0; i < 3 && g.desk->seat().view != std::string("from the Ring"); ++i) g.press(Press::NextView);
    CHECK(g.desk->seat().view == std::string("from the Ring"), "off the port, the Ring's view is passed over");
    CHECK(dot(ahead(), unit(p.craft.at - p.camera.at)) > 0.999999 && length(p.camera.at - p.ring.at) < 50000, "the Ring's view is not from the Ring, of the craft");
    // beside the way in, not on it: the craft comes along the axis to the port
    const Vec3 axis = rotate(p.ring.turn, {0, 0, 1}), off = p.camera.at - p.ring.at, beside = off - axis * dot(off, axis);
    CHECK(length(beside) > 5000 && length(beside) < 8000, "the eye is %.0f m off the way in", length(beside) / CM);
}

// One key does one thing, and the help names every key there is something on.
void everyKeyOnce() {
    int n;
    const PressKey* keys = pressKeys(&n);
    std::set<std::string> seen;
    std::set<int> asked;
    for (int i = 0; i < n; ++i) {
        const std::string k = std::string(keys[i].key) + (keys[i].shift ? "+Shift" : "");
        CHECK(seen.insert(k).second, "%s does two things", k.c_str());
        asked.insert((int)keys[i].what);
    }
    for (int p = 0; p < (int)Press::Count; ++p) CHECK(asked.count(p), "no key for %s", nameOf((Press)p));
    CHECK(withShift(Press::Deck) == Press::Autoland && withShift(Press::SaveTape) == Press::FlyTape && withShift(Press::Crew) == Press::Crew, "Shift is not what the table says");
    int m;
    const AxisKey* axes = axisKeys(&m);
    for (int i = 0; i < m; ++i) CHECK(seen.insert(axes[i].key).second, "%s is held and pressed", axes[i].key);
    Game g;
    g.press(Press::Help);
    CHECK(g.desk->picture().help.size() > 20, "no help");
    g.press(Press::Help);
    CHECK(g.desk->picture().help.empty(), "the help stays");
    CHECK(!g.desk->picture().open, "the Ring is open");
    g.press(Press::World);
    CHECK(g.desk->picture().open, "opened, the Ring is drawn with its roof");
    const Picture& p = g.desk->picture();
    CHECK(length(rotate(p.sunlight, {1, 0, 0}) + p.sun) < 1e-12, "the sunlight does not come from the Sun");
    for (const Pose& a : p.arrays) CHECK(dot(rotate(p.mast.turn, rotate(a.turn, {0, 1, 0})), p.sun) > 1 - 1e-12 && std::hypot(a.at.x, a.at.y) == 0 && a.at.z >= OC_HUB_PORT_M * CM, "a pair of solar arrays does not face the Sun");
}

// The core starts every flight without its guard: the player's wish is asked for with each, and what it does is on the display
// before it does it. Dived at the ground with the stick held forward the craft is saved with it, and lost without it.
void theGuardIsAskedForAndShown() {
    Game g;
    const auto on = [&] { return g.now().guard[OC_GUARD_ON] > 0.5; };
    CHECK(on(), "the first flight starts without it");
    g.desk->scene(OC_SCENE_AEROBATICS);
    g.frame();
    CHECK(on(), "a start in the air has lost it");
    g.press(Press::Guard, "Guard off");
    CHECK(!on(), "still on");
    g.desk->scene(OC_SCENE_AEROBATICS);
    g.frame();
    CHECK(!on(), "switched off by the player, and on again with the next flight");

    Sticks forward;
    forward[Axis::Pitch] = -1;
    const auto dive = [&](bool guard) {   // whether it is a wreck, and the sign on the way
        struct { bool wreck = false, held = false, words = false; double closing = 0, open = 0, met = 9; } o;
        for (int i = 0; i < 3600; ++i) {   // a minute
            const GuardSign& s = g.frame(1.0 / 60, forward).guard;
            const double gap = s.from[0] - s.to[1];   // between the two hands' leading ends
            if (s.seen > 0.5 && !s.holds && !o.held) { ++o.closing; o.open = std::fmax(o.open, gap); }
            if (s.holds) { o.held = true; o.met = gap; o.words = o.words || !s.doing.empty(); }
            o.wreck = o.wreck || g.now().out[OC_CRASHED] > 0;
        }
        std::printf("  the guard %s: %s; the hands were closing for %.1f s, %.0f degrees apart at first, and %s\n", guard ? "on " : "off", o.wreck ? "a wreck" : "still flying", o.closing / 60, o.open / RAD, o.held ? "held it" : "never held it");
        return o;
    };
    const auto without = dive(false);
    CHECK(without.wreck && !without.held && without.closing == 0, "with the guard off it is not the pilot's own to lose");
    g.desk->scene(OC_SCENE_AEROBATICS);
    g.frame();
    g.press(Press::Guard, "Guard on");
    CHECK(on(), "not on");
    const auto with = dive(true);
    CHECK(!with.wreck, "flown into the ground");
    CHECK(with.held && with.words, "it had the craft and the display did not say so");
    CHECK(with.closing > 30 && with.open > 0.5, "no warning: %.0f frames of it, %.1f rad apart", with.closing, with.open);
    CHECK(std::fabs(with.met) < 1e-9, "holding it, the hands are %.2f rad apart", with.met);
}

}   // namespace

int main(int argc, char** argv) {
    static const check::Test TESTS[] = {
        {"the_picture_is_the_flight", thePictureIsTheFlight},
        {"between_two_steps_nothing_jumps", betweenTwoStepsNothingJumps},
        {"a_late_step_is_carried_over", aLateStepIsCarriedOver},
        {"the_keys_do_what_the_page_does", theKeysDoWhatThePageDoes},
        {"the_autoland_is_asked_again", theAutolandIsAskedAgain},
        {"the_display_is_watched_and_taken", theDisplayIsWatchedAndTaken},
        {"out_of_the_craft_on_the_pad", outOfTheCraftOnThePad},
        {"the_start_points_are_there", theStartPointsAreThere},
        {"a_landing_handed_over_stays_down", aLandingHandedOverStaysDown},
        {"home_is_the_pilots_and_the_crews", homeIsThePilotsAndTheCrews},
        {"what_stands_still_does_not_change_the_picture", whatStandsStillDoesNotChangeThePicture},
        {"a_cut_is_said", aCutIsSaid},
        {"the_views_look_where_they_should", theViewsLookWhereTheyShould},
        {"every_key_once", everyKeyOnce},
        {"the_guard_is_asked_for_and_shown", theGuardIsAskedForAndShown},
    };
    return check::main(TESTS, argc, argv);
}
