// Desk.cpp - see Bridge/Desk.h. MIT.

#include "Bridge/Desk.h"

#include <algorithm>
#include <cstdio>

#include "../Quiet.h"

#define T_DOT " \xC2\xB7 "
#define T_TIMES "\xC3\x97"
#define T_MORE "\xE2\x80\xA6"

namespace rtr {

namespace {

const double WARPS[] = {0, 1, 2, 5, 10, 25, 50, 100};   // the page's
constexpr int SKIP_STEPS = 5000;     // a skip's piece: a hundred seconds of flight, some 40 ms of the core's thread
constexpr double SAY_WORDS_S = 0.1;  // the readouts are rewritten ten times a second, as the page's: faster cannot be read

double wrapPi(double a) { return a - 2 * PI_D * std::floor(a / (2 * PI_D) + 0.5); }

const char* const HOLDS[] = {"attitude", "prograde", "retrograde", "the Ring", "the hub's port", "the deck"};

// The way a pitch and a heading point at a place, reckoned as the core reckons the craft's: from the local vertical and
// the local north, the Earth's pole being fixed in the site frame.
Vec3 wayOf(const Moment& m, double pitchDeg, double headingDeg, double siteLat) {
    const Vec3 pole{0, std::cos(siteLat * RAD), std::sin(siteLat * RAD)}, east = unit(cross(pole, m.up)), north = cross(m.up, east);
    const double p = pitchDeg * RAD, h = headingDeg * RAD;
    return (east * std::sin(h) + north * std::cos(h)) * std::cos(p) + m.up * std::sin(p);
}

}   // namespace

Desk::Desk(Link* link, const Options& options) : link_(link), options_(options), sketch_(options.sketch), air_(airTable()) {
    guard_ = options.guard;
    ask(command(options_.start));
}

bool Desk::ask(const Command& c, Asked what, int detail) {
    if (!next_.add(c)) return false;   // sixteen in one frame: a hand cannot press so many
    ++sent_;
    if (what != Asked::Nothing) pending_.push_back({sent_, what, detail});
    if (c.call == Call::Auto) expect_ = (int)c.a[0];
    if (c.call == Call::Auto && expect_ != OC_AUTO_OFF) crew_ = expect_;
    if (c.call == Call::Start) crew_ = OC_AUTO_CREW;
    if ((c.call == Call::Start || c.call == Call::Scene) && guard_) { next_.add(command(Call::Guard, 1)); ++sent_; }   // a flight starts with it off: asked for in the same breath, before a step is flown
    if (c.call == Call::Undock) expect_ = OC_AUTO_OFF;
    pushed_ = true;
    return true;
}

// ---- the hands ----

// While a crew flies, the core is given hands that would do no harm if they took over in the middle of a frame's steps, as
// the deck's crew has them do: the deck hold's throttle at its middle holds the height, and the brakes hold the craft on
// the pad. They go by which crew was asked for and by nothing the craft does meanwhile: the hands are in the core's state
// and its hash, and a change of them that waited for a frame would fall at a step that depended on how the frames fell.
Hands Desk::atRest() const {
    Hands h;   // the crew to orbit's: as oc_reset leaves them
    if (crew_ == OC_AUTO_CREW) return h;
    const bool jet = crew_ == OC_AUTO_DECK || crew_ == OC_AUTO_TAKEOFF || crew_ == OC_AUTO_AUTOLAND;
    h.throttle = jet ? 0.5 : 0;
    h.gear = 0;   // and on the deck it stays down whatever they say, with weight on it
    return h;
}

namespace {

// How the picture is set at each start point (web/src/scenes-cards.js): the view, the way the eye looks, and whether the
// craft is on its way home, so that a crew handed it lands it. By OC_SCENE_*.
struct SceneView {
    View view;
    double az, el, dist;
    bool homeward;
};
const SceneView SCENE_VIEWS[] = {
    {View::Chase, 0, 0.2, 70, false},        // the runway
    {View::Chase, 0, 0.16, 62, true},        // over Dallas
    {View::Chase, 0, 0.16, 62, true},        // long final
    {View::Chase, 0.5, 0.12, 78, false},     // the edge of space
    {View::Chase, 0, 0.1, 70, false},        // in orbit
    {View::Cockpit, 0, 0.2, 70, false},      // off the port
    {View::Chase, 0, 0.2, 70, false},        // into the open Ring
    {View::Chase, PI_D, 0.2, 62, false},     // hovering: past the tail, the way it flies (the deck's own view looks at the nose)
    {View::Chase, PI_D, 0.16, 62, false},    // on a pad
    {View::Chase, 0.55, 0.18, 80, false},    // coming home
    {View::Chase, 0, 0.37, 62, true},        // the tank dry: high enough to see the runway over the fins, all the way down
    {View::Chase, 0, 0.2, 70, false},        // into the Range
    {View::Chase, 0, 0.13, 58, true},        // low over the Gulf
};
static_assert(sizeof SCENE_VIEWS / sizeof SCENE_VIEWS[0] == OC_SCENE_COUNT, "a view for each start point");

}   // namespace

Hands Desk::found() const {
    const Snapshot& s = now();
    Hands h;
    const bool down = s.deck[OC_DECK_ON_DECK] > 0.5;
    h.throttle = whole(s.out[OC_SAS]) == OC_SAS_DECK ? 0.5 : clamp(s.out[OC_THROTTLE], 0, 1);   // the deck hold's middle keeps the height
    h.gear = s.out[OC_GEAR] > 0.5 ? 1 : 0;
    h.brake = down || (s.out[OC_ON_GROUND] > 0.5 && s.out[OC_TAS] < 1) ? 1 : 0;
    return h;
}

void Desk::hold(double seconds, const Sticks& k) {
    if (now().walking) {
        look_.heading = wrapPi(look_.heading + k[Axis::LookX]);
        look_.pitch = clamp(look_.pitch + k[Axis::LookY], -1.45, 1.45);
        const double* w = now().walk;
        if (whole(w[OC_WALK_ABOARD]) == 0) {
            const bool use = use_ || k[Axis::Yaw] > 0.5;   // E, the walk's use, is the flight's yaw
            next_.add(command(Call::WalkControls, clamp(-k[Axis::Pitch], -1, 1), clamp(k[Axis::Roll], -1, 1), look_.heading, look_.pitch, k[Axis::Run] > 0.5, jump_, use));
            ++sent_;
        }
        jump_ = use_ = false;
        next_.hasHands = 1;
        next_.hands = atRest();
        return;
    }
    look_.az = wrapPi(look_.az + k[Axis::LookX]);
    look_.el = clamp(look_.el - k[Axis::LookY], LOOK_LOW, LOOK_HIGH);
    look_.dist = clamp(look_.dist * std::exp(-0.12 * k[Axis::Zoom]), LOOK_NEAR, LOOK_FAR);

    const auto stop = [&](Axis a) { return clamp(k[a], -1, 1); };
    hands_.pitch = stop(Axis::Pitch);
    hands_.roll = stop(Axis::Roll);
    hands_.yaw = stop(Axis::Yaw);
    hands_.tx = stop(Axis::ThrustX);
    hands_.ty = stop(Axis::ThrustY);
    hands_.tz = stop(Axis::ThrustZ);
    hands_.throttle = clamp(hands_.throttle + k[Axis::Throttle] * seconds, 0, 1);
    for (Axis a : {Axis::Pitch, Axis::Roll, Axis::Yaw, Axis::Throttle, Axis::ThrustX, Axis::ThrustY, Axis::ThrustZ})
        if (std::fabs(k[a]) > 0.2) pushed_ = true;
    if (flier() == OC_AUTO_SHOW && expect_ < 0)
        for (Axis a : {Axis::Pitch, Axis::Roll, Axis::Yaw, Axis::Throttle})
            if (std::fabs(k[a]) > 0.5) { takeDisplay(); break; }
    const bool mine = (expect_ >= 0 ? expect_ : flier()) == OC_AUTO_OFF;
    next_.hasHands = 1;
    next_.hands = mine ? hands_ : atRest();
}

bool Desk::crewFlies() {
    if ((expect_ >= 0 ? expect_ : flier()) == OC_AUTO_OFF) return false;
    say("The crew has the controls: Space takes them");
    return true;
}

// The hands on the deck's hold, from the craft as it is. The throttle's middle holds the height.
void Desk::toDeckHold(const char* words, double throttle) {
    hands_ = found();
    hands_.throttle = throttle;
    hands_.brake = now().deck[OC_DECK_ON_DECK] > 0.5 ? 1 : 0;
    ask(command(Call::Auto, OC_AUTO_OFF));
    ask(command(Call::Sas, OC_SAS_DECK));
    help_ = false;
    say(words);
}

void Desk::takeDisplay() {
    std::string f = figureName(whole(now().show[OC_SHOW_FIGURE]));
    if (!f.empty() && f[0] >= 'A' && f[0] <= 'Z') f[0] = (char)(f[0] - 'A' + 'a');
    handOver();
    say("Yours, in the middle of " + (f.compare(0, 3, "the") == 0 || f.compare(0, 3, "two") == 0 ? f : "\"" + f + "\"") + ": the stick turns the craft, and N brings it back to level flight");
}

void Desk::handOver() {
    hands_ = found();
    ask(command(Call::Auto, OC_AUTO_OFF));
    ask(command(Call::Sas, OC_SAS_HOLD));
    help_ = false;   // the instruments it would cover are wanted now
}

// ---- the keys ----

void Desk::press(Press p) {
    wordsIn_ = 0;   // what a key did shows in the next frame
    // what only changes what is shown
    switch (p) {
    case Press::Help: help_ = !help_; return;
    case Press::Lines: sketch_ = !sketch_; say(sketch_ ? "The shapes as lines: on" : "The shapes as lines: off"); return;
    case Press::SaveTape: next_.wantTape = 1; return;
    case Press::NextView:
        showLooks_ = fromField_ = false;   // the viewer's own choice from here on
        if (!now().walking) {   // over the views with nothing in them; the chase always has the craft
            int v = (int)view_;
            do v = (v + 1) % (int)View::Count; while (!worthSeeing((View)v, now()));
            setView((View)v);
        }
        return;
    case Press::Numbers:
        few_ = !few_;
        say(few_ ? "The few numbers you fly by" : "Every number");
        return;
    case Press::Slower: case Press::Faster: {
        const int n = sizeof WARPS / sizeof WARPS[0];
        int i = 0;
        while (i + 1 < n && WARPS[i + 1] <= clock_.warp()) ++i;
        i += p == Press::Faster ? 1 : -1;
        clock_.setWarp(WARPS[i < 0 ? 0 : i >= n ? n - 1 : i]);
        if (now().walking) say("Time " + num(clock_.warp(), 0) + T_TIMES);
        return;
    }
    default: break;
    }
    if (walkTakes(p) || dockTakes(p) || homeTakes(p) || deckTakes(p) || showTakes(p)) return;
    flightTakes(p);
}

bool Desk::dockTakes(Press p) {
    const Snapshot& s = now();
    const double* d = s.dock;
    const int phase = whole(d[OC_DOCK_PHASE]), sas = whole(s.out[OC_SAS]);
    const bool held = d[OC_DOCK_DOCKED] > 0.5;
    const bool port = s.out[OC_CRASHED] == 0 && s.out[OC_PERI] > 150000 && s.out[OC_RING_RANGE] < OC_DOCK_ENGAGE_M;   // where the hold on the port makes sense
    if (held && (p == Press::Crew || p == Press::Orbit || p == Press::Approach)) {
        say(phase != OC_DOCK_PH_DOCKED ? "Captured: the latches are drawing the craft in"
                                       : "Docked: the craft is the hub's, and no one flies it. Enter: go aboard" T_DOT "P: let go" T_DOT "R: the crew flies home");
        return true;
    }
    if (p == Press::Dock) {
        if (held && phase == OC_DOCK_PH_DOCKED) {
            hands_ = Hands{};
            hands_.gear = s.out[OC_GEAR] > 0.5 ? 1 : 0;
            hands_.brake = 0;
            ask(command(Call::Undock));
            say("Undocked: backing away at " + num(OC_DOCK_SEPARATION, 2) + " m/s, still turning with the port");
        } else if (held) say("Captured: the latches are drawing the craft in");
        else if (s.out[OC_CRASHED] > 0) say("Crashed: start again");
        else if (flier() == OC_AUTO_DOCK) say(std::string("The crew is docking: ") + dockPhaseWords(phase));
        else if (s.out[OC_PERI] < 150000) say("Docking starts in orbit, near the Ring");
        else if (s.out[OC_RING_RANGE] > OC_DOCK_ENGAGE_M) say("The Ring is " + distance(s.out[OC_RING_RANGE]) + " away: the crew docks, and flies the approach, from within 50 km");
        else if (passing(s) > OC_DOCK_ENGAGE_SPEED) say("Passing the Ring at " + num(passing(s), 0) + " m/s: the crew docks from under 50 m/s");
        else ask(command(Call::Auto, OC_AUTO_DOCK), Asked::Dock);
        return true;
    }
    if (p == Press::Hold4 || (p == Press::NextHold && sas == OC_SAS_TARGET && port)) {
        if (!port) { say("The hold on the port is for docking: in orbit, within 50 km of the Ring"); return true; }
        ask(command(Call::Sas, OC_SAS_PORT));
        say("Hold: on the hub's port, turning with it");
        return true;
    }
    if (p == Press::NextHold && sas == OC_SAS_PORT && !(overDeck(s) && !held)) {
        ask(command(Call::Sas, OC_SAS_HOLD));
        say("Hold: attitude");
        return true;
    }
    return false;
}

bool Desk::homeTakes(Press p) {
    const Snapshot& s = now();
    const double* r = s.ret;
    const int phase = whole(r[OC_RET_PHASE]), who = flier();
    const bool held = s.dock[OC_DOCK_DOCKED] > 0.5;
    const bool waiting = who == OC_AUTO_RETURN && (phase == OC_RET_PH_WAIT || phase == OC_RET_PH_DEPART);
    if (p == Press::Orbit && waiting) p = Press::Return;   // skip ahead, in orbit flying home: the same skip
    if ((p == Press::Crew || p == Press::Return) && who == OC_AUTO_OFF && homeward_ && !held) {
        ask(command(Call::Auto, OC_AUTO_RETURN), Asked::HomeAgain, p == Press::Crew);
        return true;
    }
    if (p != Press::Return) return false;
    if (waiting) {
        if (skip_ == Skip::Burn) { endSkip(); say("Stopped skipping"); }
        else if (!announce_ && reached(s, Until::Burn) && whole(r[OC_RET_EVENT]) != OC_RET_EV_BURN) say("No pass within reach yet: nothing to skip to");
        else {
            skip_ = Skip::Burn;
            say("Skipping ahead to the de-orbit burn" T_MORE);
        }
        return true;
    }
    if (who == OC_AUTO_RETURN) { say(phase == OC_RET_PH_STOPPED ? "Home, stopped on 17C: Backspace starts again" : "The crew is flying home: Space takes the controls"); return true; }
    const char* why = nullptr;
    if (s.out[OC_CRASHED] > 0) why = "The craft has crashed";
    else if (s.deck[OC_DECK_ON_DECK] > 0.5) why = "On the deck: the crew takes off first (7), then R from the hold point";
    else if (!held && s.out[OC_RING_RANGE] < OC_RET_NEAR_RING_M && passing(s) > OC_DOCK_ENGAGE_SPEED) why = "Riding with the Ring: the crew flies home from clear of it, or from at rest by it";
    else if (!(s.out[OC_PERI] > 150000) && !(phase > OC_RET_PH_NONE && !(s.out[OC_ON_GROUND] > 0.5 && r[OC_RET_STOPPED] > 0)) &&
             !(s.out[OC_ON_GROUND] < 0.5 && s.out[OC_VS] < 0 && s.out[OC_ALT] > 20000)) why = "The flight home starts in orbit";
    if (why) { say(why); return true; }
    if (held) ask(command(Call::Undock));
    ask(command(Call::Auto, OC_AUTO_RETURN), Asked::Home, held);
    return true;
}

bool Desk::walkTakes(Press p) {
    if (!now().walking) {
        if (p != Press::Walk) return false;
        // docked, through the hatch; on a pad of the open Ring, down the ladder (walk-math.js, wayOut)
        const int no = now().walkRefusal;
        if (now().dock[OC_DOCK_DOCKED] > 0.5) walkFrom_ = OC_WALK_AT_HATCH;
        else if (no == OC_WALK_NO_NONE && flier() == OC_AUTO_OFF) walkFrom_ = OC_WALK_AT_CRAFT;
        else {
            say(no == OC_WALK_NO_NONE    ? "The crew is still bringing the craft to rest"
                : no == OC_WALK_NO_DRIVE ? "The drive is lit: shut it down first, then step out (X)"
                : no == OC_WALK_NO_AIR   ? "This Ring's deck is in a vacuum: nobody steps out onto it. The open Ring has air on its floor (F7, before you fly there)"
                                         : "The walk starts at the Ring's hub: dock there first (T, then P); or on a pad of the open Ring, the drive off");
            return true;
        }
        ask(command(Call::WalkFrom, walkFrom_));
        ask(command(Call::Walk, 1), Asked::Walk);
        clock_.setWarp(1);
        return true;
    }
    switch (p) {
    case Press::Crew: jump_ = true; break;
    case Press::Walk: use_ = true; break;
    case Press::Ball: ask(command(Call::WalkBall, 1.5, 0)); break;
    case Press::Gear: ask(command(Call::WalkBall, 1.5, 9)); break;   // G throws
    case Press::Restart: ask(command(Call::WalkFrom, walkFrom_), Asked::Walk, 1); break;
    case Press::Hold0: case Press::Hold1: case Press::Hold2: case Press::Hold3: case Press::Hold4: case Press::Hold5: case Press::Full: case Press::Cut: break;
    default: say(walkFrom_ == OC_WALK_AT_CRAFT ? "Out of the craft: the flight's keys wait until you are back aboard (E at the craft's ladder)" : "Out of the craft: the flight's keys wait until you are back aboard (E at the hatch)"); break;
    }
    return true;
}

bool Desk::deckTakes(Press p) {
    const Snapshot& s = now();
    const double* d = s.deck;
    const int who = flier(), sas = whole(s.out[OC_SAS]);
    const bool held = s.dock[OC_DOCK_DOCKED] > 0.5, down = d[OC_DECK_ON_DECK] > 0.5, crashed = s.out[OC_CRASHED] > 0, over = overDeck(s) && !held && !crashed;
    const auto land = [&] {
        const double prop = s.out[OC_PROP];
        if (crashed) say("Crashed: start again");
        else if (held) say("Docked at the hub: let go first (P)");
        else if (down) say("On the deck already: open the throttle to lift off (6 holds over the deck)");
        else if (who == OC_AUTO_DECK) say(std::string("The crew is landing: ") + deckPhaseWords(whole(d[OC_DECK_PHASE])));
        else if (!overDeck(s) && s.out[OC_PERI] < 150000) say("The deck landing starts in orbit, near the Ring");
        else if (s.out[OC_RING_RANGE] > OC_DOCK_ENGAGE_M) say("The Ring is " + distance(s.out[OC_RING_RANGE]) + " away: the crew lands from within 50 km");
        else if (!overDeck(s) && passing(s) > OC_DOCK_ENGAGE_SPEED) say("Passing the Ring at " + num(passing(s), 0) + " m/s: the crew lands from under 50 m/s");
        else if (prop < OC_DECK_PROP_MIN) say(num(prop, 0) + " kg of propellant: a deck landing wants 1,000");
        else ask(command(Call::Auto, OC_AUTO_DECK), Asked::Deck);
    };
    switch (p) {
    case Press::Deck: land(); return true;
    case Press::Autoland: autoland(); return true;
    case Press::Takeoff: {
        const bool low = d[OC_DECK_HEIGHT] < 100 && std::fabs(d[OC_DECK_SECTOR_S]) < OC_DECK_ARC_M / 2 && std::fabs(d[OC_DECK_C]) < OC_RING_WIDTH_M / 2 - 30 && overDeck(s) && std::fabs(d[OC_DECK_ALONG]) < 20;
        if (crashed) say("Crashed: start again");
        else if (held) say("Docked at the hub: let go first (P)");
        else if (who == OC_AUTO_TAKEOFF) say(std::string("The crew is taking off: ") + deckPhaseWords(whole(d[OC_DECK_PHASE])));
        else if (!down && !low) say("The take-off is from the deck, or hovering low over it");
        else if (s.out[OC_PROP] < OC_DECK_TAKEOFF_PROP_MIN) say(num(s.out[OC_PROP], 0) + " kg of propellant: a take-off wants 500");
        else ask(command(Call::Auto, OC_AUTO_TAKEOFF), Asked::Takeoff);
        return true;
    }
    case Press::Hold5:
        if (!over) say("The deck hold is for flying over the deck: within the Ring's reach");
        else toDeckHold("Deck hold: the stick flies against the deck, the throttle climbs and sinks, the middle holds");
        return true;
    case Press::NextHold:
        if (sas == OC_SAS_PORT && over) { toDeckHold("Deck hold: the stick flies against the deck, the throttle climbs and sinks, the middle holds"); return true; }
        if (sas != OC_SAS_DECK) return false;
        if (ridingDeck(s)) { say("The deck hold keeps the craft up over the deck: C lands it, 7 climbs out"); return true; }
        ask(command(Call::Sas, OC_SAS_HOLD));
        say("Hold: attitude");
        return true;
    case Press::Crew:
        if (who == OC_AUTO_AUTOLAND && whole(s.autoland[OC_AL_PHASE]) >= OC_AL_PH_CAPTURE) {
            // the throttle where the hold asks for the sink the craft has now, so that nothing changes at the hand-over (deck.cpp,
            // deckPilot: 8 m/s at its stops, none within 12 % of its middle)
            const double up = clamp(d[OC_DECK_VERTICAL], -8, 8), lever = std::fabs(up) < 0.2 ? 0 : std::copysign(0.12 + 0.88 * std::fabs(up) / 8, up);
            toDeckHold("Your controls: down the path. W is faster, let go it slows; = and - set the sink", 0.5 + lever / 2);
            return true;
        }
        if (approachByHand(s)) { ask(command(Call::Auto, OC_AUTO_AUTOLAND), Asked::Autoland, 2); return true; }
        if (who == OC_AUTO_DECK || who == OC_AUTO_TAKEOFF || (who == OC_AUTO_AUTOLAND && overDeck(s))) { toDeckHold("Your controls: the deck hold, the throttle's middle holds the height"); return true; }
        if (who == OC_AUTO_OFF && overDeck(s) && !crashed && (sas == OC_SAS_DECK || down)) { land(); return true; }
        return false;
    default: return false;
    }
}

// From the first press to the pad (autoland-hud.js, autolandCommand): asked for, it opens the Ring if it must and may, and
// goes; asked again it takes another pad while it is on its way, and on the path it waves off.
void Desk::autoland() {
    const Snapshot& s = now();
    const int phase = whole(s.autoland[OC_AL_PHASE]);
    const auto no = [&](int why) { say(autolandRefusal(why, s)); };
    if (s.out[OC_CRASHED] > 0) return no(OC_DECK_NO_CRASHED);
    if (s.dock[OC_DOCK_DOCKED] > 0.5) return no(OC_DECK_NO_DOCKED);
    if (flier() == OC_AUTO_AUTOLAND) {
        if (phase >= OC_AL_PH_TRANSFER && phase <= OC_AL_PH_CAPTURE) {
            const int next = (std::max(0, whole(s.autoland[OC_AL_PAD])) + 1) % OC_DECK_PADS;
            ask(command(Call::AutolandPad, next), Asked::Pad, next);
        } else if (phase == OC_AL_PH_FINAL || phase == OC_AL_PH_CONVERT) ask(command(Call::Waveoff), Asked::Waveoff);
        else say(std::string("The autoland has it: ") + (autolandDoing(phase)[0] ? autolandDoing(phase) : "on its way"));
        return;
    }
    if (s.deck[OC_DECK_ON_DECK] > 0.5) return no(OC_DECK_NO_LANDED);
    const bool within = overDeck(s);   // near enough to fly with the Ring: the craft's own orbit says little there
    if (!within && s.out[OC_PERI] < 150000) return no(OC_DECK_NO_LOW);
    if (s.out[OC_RING_RANGE] > OC_DOCK_ENGAGE_M) return say("The Ring is " + distance(s.out[OC_RING_RANGE]) + " away: the autoland starts from within 50 km");
    if (!within && passing(s) > OC_DOCK_ENGAGE_SPEED) return say("Passing the Ring at " + num(passing(s), 0) + " m/s: the autoland starts from under 50 m/s");
    const bool open = s.ringAir[OC_RA_OPEN] > 0.5;
    if (!open && s.out[OC_RING_RANGE] < OC_WORLD_CLEAR_M) return say(autolandRefusal(OC_AL_NO_ROOFED, s) + ". " + worldText(true, false, s));
    if (!open) ask(command(Call::World, OC_WORLD_OPEN));
    ask(command(Call::Auto, OC_AUTO_AUTOLAND), Asked::Autoland, open ? 0 : 1);
}

bool Desk::showTakes(Press p) {
    const bool on = flier() == OC_AUTO_SHOW;
    if (p == Press::Vectoring && on) p = Press::Show;   // in the middle of the display: the craft, with the mode already under it
    if (p != Press::Show) return false;
    if (on) { takeDisplay(); return true; }
    if (showRefused_) toRunway();
    showRefused_ = false;
    ask(command(Call::Auto, OC_AUTO_SHOW), Asked::Show);
    return true;
}

void Desk::toRunway() {
    options_.start.world = now().ringAir[OC_RA_OPEN] > 0.5 ? OC_WORLD_OPEN : OC_WORLD_ROOFED;   // a new flight, in the world there is
    ask(command(options_.start));
    scene_ = OC_SCENE_RUNWAY;
    expect_ = OC_AUTO_CREW;
    hands_ = Hands{};
    skip_ = Skip::None;
    clock_.setWarp(1);
    clock_.settle();
    view_ = View::Chase;
    look_ = Look{};
}

void Desk::flightTakes(Press p) {
    const Snapshot& s = now();
    const int who = flier();
    switch (p) {
    case Press::Crew:
        if (who == OC_AUTO_OFF) ask(command(Call::Auto, OC_AUTO_CREW), Asked::Crew);
        else { handOver(); say("Your controls"); }
        break;
    case Press::Approach: ask(command(Call::Auto, OC_AUTO_APPROACH), Asked::Approach); break;
    case Press::Orbit:
        if (ridingDeck(s)) say("Riding with the Ring's deck: the crew to orbit would let go of it. Lift off and clear the Ring first");
        else if (skip_ == Skip::Orbit) { endSkip(); say("Stopped skipping"); }
        else if (whole(s.out[OC_PHASE]) < OC_PH_ORBIT || who != OC_AUTO_CREW) {
            if (who != OC_AUTO_CREW) ask(command(Call::Auto, OC_AUTO_CREW), Asked::Crew, 1);
            skip_ = Skip::Orbit;
            say("Skipping ahead to orbit" T_MORE);
        } else say("In orbit already: the crew holds it there");
        break;
    case Press::Gear:
        if (crewFlies()) break;
        hands_.gear = hands_.gear > 0.5 ? 0 : 1;
        say(hands_.gear > 0.5 ? "Gear down" : "Gear up");
        break;
    case Press::Brake:
        if (crewFlies()) break;
        hands_.brake = hands_.brake > 0 ? 0 : 1;
        say(hands_.brake > 0 ? "Brakes on" : "Brakes off");
        break;
    case Press::Guard:
        guard_ = !guard_;
        ask(command(Call::Guard, guard_ ? 1 : 0));
        say(guard_ ? "Guard on: it will not let you fly into the ground" : "Guard off: the ground is real now");
        break;
    case Press::Full: if (!crewFlies()) hands_.throttle = 1; break;
    case Press::Cut: if (!crewFlies()) hands_.throttle = 0; break;
    case Press::Hold0: case Press::Hold1: case Press::Hold2: case Press::Hold3: {
        const int hold = (int)p - (int)Press::Hold0;
        ask(command(Call::Sas, hold));
        say(std::string("Hold: ") + HOLDS[hold]);
        break;
    }
    case Press::NextHold: {
        const int hold = (whole(s.out[OC_SAS]) + 1) % 4;
        ask(command(Call::Sas, hold));
        say(std::string("Hold: ") + HOLDS[hold]);
        break;
    }
    case Press::Director: {
        const bool on = s.out[OC_FD_ON] > 0.5;
        ask(command(Call::Director, on ? 0 : 1));
        say(on ? "Flight director: off" : "Flight director: shown while you fly");
        break;
    }
    case Press::Vectoring: ask(command(Call::Vectoring, s.tv[OC_TV_ON] > 0.5 ? 0 : 1), Asked::Vectoring); break;
    case Press::World: {
        const int world = s.ringAir[OC_RA_OPEN] > 0.5 ? OC_WORLD_ROOFED : OC_WORLD_OPEN;
        ask(command(Call::World, world), Asked::World, world);
        break;
    }
    case Press::NextScene: sceneTries_ = 0; nextScene(scene_); break;
    case Press::Restart:
        if (scene_ != OC_SCENE_RUNWAY) { scene(scene_); break; }   // at the start point last chosen
        toRunway();
        say("Back on 17C");
        break;
    case Press::Tour: say("The tour is not built here yet"); break;
    default: break;
    }
}

void Desk::nextScene(int after) {
    const int next = (after + 1) % OC_SCENE_COUNT;   // round and round, over any the core has not got
    ask(command(Call::Scene, next), Asked::Scene, next);
}

void Desk::scene(int which) {
    if (which < 0 || which >= OC_SCENE_COUNT) return;
    sceneTries_ = OC_SCENE_COUNT;   // this one, and no other
    ask(command(Call::Scene, which), Asked::Scene, which);
}

void Desk::setWarp(double w) { clock_.setWarp(w); }
void Desk::setView(View v) { view_ = v; look_.az = 0; }

// ---- what the core said ----

void Desk::answered(const Pending& p, int yes) {
    const Snapshot& s = now();
    switch (p.what) {
    case Asked::Crew:
        if (!yes) { skip_ = Skip::None; say("The crew to orbit cannot take it here"); }
        else if (!p.detail) say("The crew has it");
        break;
    case Asked::Approach: say(yes ? "The crew flies the approach to the hub" : "The approach starts in orbit, within 50 km of the Ring and passing it under 50 m/s"); break;
    case Asked::Dock:
        if (!yes) say(std::string("Docking refused: ") + dockRefusal(whole(s.dock[OC_DOCK_REFUSED])));
        else if (whole(s.dock[OC_DOCK_PHASE]) == OC_DOCK_PH_TRANSFER) say("The crew docks at the hub: first to the hold point, " + distance(s.out[OC_PORT_RANGE]) + " away");
        else say("The crew docks at the hub: lining up on the port");
        break;
    case Asked::Deck: {
        if (!yes) { say(std::string("Deck landing refused: ") + deckRefusal(whole(s.deck[OC_DECK_REFUSED]))); break; }
        const std::string on = "The crew lands on " + (s.deck[OC_DECK_PAD] >= 0 ? padName(s.deck[OC_DECK_PAD]) : std::string("the deck"));
        switch (whole(s.deck[OC_DECK_PHASE])) {
        case OC_DECK_PH_TRANSFER: say(on + ": first to the hold point, " + distance(s.out[OC_PORT_RANGE]) + " away"); break;
        case OC_DECK_PH_HOVER: say(on + ": over to it and down"); break;
        case OC_DECK_PH_GLIDE: say(on + ": straight on, by a new plan"); break;
        default: say(on + ": its plan of least propellant, out into the Ring, a coast, and one burn down onto it"); break;
        }
        break;
    }
    case Asked::Takeoff:
        if (yes) say("The crew takes off from " + padName(s.deck[OC_DECK_PAD]) + ": straight up, then out of the Ring to the hold point");
        else say(std::string("Take-off refused: ") + deckRefusal(whole(s.deck[OC_DECK_REFUSED])));
        break;
    case Asked::Home:
        if (!yes) { say("The flight home cannot start here"); break; }
        say(p.detail ? "Undocking: the crew backs away from the Ring, then flies home" : "The crew flies home to KDFW 17C");
        skip_ = Skip::None;
        announce_ = true;   // the plan is made in the core's next step: said then
        engagedAt_ = s.out[OC_T];
        break;
    case Asked::HomeAgain:
        if (yes) { say("The crew has it: home to KDFW 17C from here"); skip_ = Skip::None; }
        else if (p.detail) ask(command(Call::Auto, OC_AUTO_CREW), Asked::Crew);   // no way home from here: then the crew to orbit
        else say("The flight home cannot start here");
        break;
    case Asked::Autoland:
        if (yes) say(p.detail == 2 ? "The autoland has it, from here" : autolandEngaged(s, p.detail == 1));
        else {
            if (p.detail == 1) ask(command(Call::World, OC_WORLD_ROOFED));   // the Ring as it was
            const std::string why = autolandRefusal(whole(s.autoland[OC_AL_REFUSED]), s);
            say(why.empty() ? "The core did not take the autoland, and gave no reason" : why);
        }
        break;
    case Asked::Pad: say(yes ? "Autoland to " + padName(p.detail) : "It stays with " + padName(s.autoland[OC_AL_PAD]) + ": the push onto the path is too near to change it now"); break;
    case Asked::Waveoff: if (!yes) say("No wave-off from here: it is over the pad already"); break;
    case Asked::Show:
        if (!yes) { showRefused_ = true; say(showRefusal(whole(s.show[OC_SHOW_WHY]))); break; }
        showLooks_ = fromField_ = true;
        figure_ = -1;
        view_ = View::Chase;
        skip_ = Skip::None;
        clock_.setWarp(1);
        clock_.settle();
        say("The display: " + num(s.show[OC_SHOW_OF], 0) + " figures over the field, and a landing");
        break;
    case Asked::Scene:
        if (yes) {
            const SceneView& v = SCENE_VIEWS[p.detail];
            scene_ = p.detail;
            hands_ = found();
            skip_ = Skip::None;
            clock_.setWarp(1);
            clock_.settle();
            view_ = v.view;
            look_ = Look{};
            look_.az = v.az;
            look_.el = v.el;
            look_.dist = v.dist;
            homeward_ = v.homeward;
            homePhase_ = 0;
            help_ = false;
            say(std::string("Start: ") + sceneName(p.detail));
        } else if (++sceneTries_ < OC_SCENE_COUNT) nextScene(p.detail);
        else say(std::string("Not built yet: a start ") + sceneName(p.detail));
        break;
    case Asked::World:
        say(worldText(p.detail == OC_WORLD_OPEN, yes != 0, s));
        break;
    case Asked::Vectoring: {
        const Vectoring is = vectoring(s);
        if (!(s.tv[OC_TV_ON] > 0.5)) say(is == Vectoring::Returns ? "Thrust vectoring off: bringing the craft back to level flight first" : "Thrust vectoring off");
        else if (flier() != OC_AUTO_OFF) say("Thrust vectoring on, for when the craft is yours: Space takes it");
        else if (is == Vectoring::Waits && whole(s.tv[OC_TV_WHY]) != OC_TV_NO_NONE) say(std::string("Thrust vectoring on. It waits: ") + vectoringWhy(whole(s.tv[OC_TV_WHY])));
        else say("Thrust vectoring: the stick turns the craft");
        break;
    }
    case Asked::Walk:
        look_.heading = s.walk[OC_WALK_HEADING];
        look_.pitch = 0;
        lean_ = Vec3{};
        if (p.detail) say(walkFrom_ == OC_WALK_AT_CRAFT ? "Back at the craft's ladder" : "Back at the hatch");
        else say(walkFrom_ == OC_WALK_AT_CRAFT ? "Down on the deck, in the open air. The ladder, and E, take you back aboard" : "Aboard the Ring: the hub's lobby, at three hundredths of a g. The lifts are ahead.");
        break;
    case Asked::Nothing: break;
    }
}

void Desk::endSkip() {
    skip_ = Skip::None;
    clock_.setWarp(1);
    clock_.settle();
    cut_ = true;
}

// ---- what has happened ----

void Desk::notice(const Snapshot& was) {
    const Snapshot& s = now();
    const int who = flier(), phase = whole(s.deck[OC_DECK_PHASE]), home = whole(s.ret[OC_RET_PHASE]);
    if (s.flight != was.flight) {   // another flight: nothing before it matters
        homeward_ = announce_ = false;
        homePhase_ = 0;
        expect_ = -1;
        if (who == OC_AUTO_OFF) hands_ = found();
        return;
    }
    const int before = whole(was.out[OC_AUTO]);
    if (who == OC_AUTO_OFF && before != OC_AUTO_OFF) {
        // The controls come to the pilot at one to one, however they come: taken, or handed over by a crew done.
        if (clock_.warp() > 1) { clock_.setWarp(1); clock_.settle(); }
        if (expect_ != OC_AUTO_OFF) {
            // by the crew, so what the core has had for hands is atRest(): the player's go on from there
            const Hands rest = hands_;
            hands_ = found();
            hands_.pitch = rest.pitch; hands_.roll = rest.roll; hands_.yaw = rest.yaw;
            if (before == OC_AUTO_DECK || before == OC_AUTO_TAKEOFF || before == OC_AUTO_AUTOLAND) {
                hands_.throttle = 0.5;
                hands_.brake = s.deck[OC_DECK_ON_DECK] > 0.5 ? 1 : 0;
            }
        }
    }
    if (before != who || expect_ == who) expect_ = -1;
    if (who == OC_AUTO_DECK || who == OC_AUTO_TAKEOFF) lastDeckCrew_ = who;

    if (s.dock[OC_DOCK_C_T] != was.dock[OC_DOCK_C_T] && s.dock[OC_DOCK_C_T] > 0) say(contactText(s));
    if (s.out[OC_CRASHED] > 0 && !(was.out[OC_CRASHED] > 0)) say(crashText(s));
    if (s.deck[OC_DECK_TD_T] != was.deck[OC_DECK_TD_T] && s.deck[OC_DECK_TD_T] > 0 && whole(s.deck[OC_DECK_TD_VERDICT]) != OC_DECK_V_CRASHED) say(touchdownText(s));
    if (before == OC_AUTO_TAKEOFF && who == OC_AUTO_APPROACH) say("At the hold point: the approach's crew holds the craft there. R flies home");
    if (phase != whole(was.deck[OC_DECK_PHASE])) {
        if (phase == OC_DECK_PH_LIFT && who == OC_AUTO_TAKEOFF) say("Lifting off: the drive straight down, the brakes off");
        if (phase == OC_DECK_PH_CLIMB && who == OC_AUTO_TAKEOFF) say("Climbing out of the Ring, the swivel going aft");
        if (phase == OC_DECK_PH_LANDED && who == OC_AUTO_OFF) say("On " + padName(s.deck[OC_DECK_PAD]) + ": the drive idle, the brakes on. Yours, held on the deck");
    }
    if (whole(s.autoland[OC_AL_PHASE]) == OC_AL_PH_WAVEOFF && whole(was.autoland[OC_AL_PHASE]) != OC_AL_PH_WAVEOFF) {
        const std::string why = autolandWaved(whole(s.autoland[OC_AL_WAVED]));
        say("Waved off: " + (why.empty() ? "off the approach" : why) + ". It stops over the air, and takes the pad from there");
    }
    if (who != OC_AUTO_SHOW && before != OC_AUTO_SHOW && !(s.out[OC_CRASHED] > 0)) {   // the display has its own words; and a key's, said after this, stand
        const std::string words = vectoringSays(vectoring(was), vectoring(s), s);
        if (!words.empty()) say(words);
    }
    const std::string kept = guardSays(was, s);
    if (!kept.empty()) say(kept);
    // the display's figures, each from its own seat, taken as it begins; the craft brought to the next is seen from the last one's
    if (who != OC_AUTO_SHOW) { showLooks_ = fromField_ = false; figure_ = -1; }
    else if (whole(s.show[OC_SHOW_FIGURE]) != figure_ && s.show[OC_SHOW_SETTING] < 0.5) {
        figure_ = whole(s.show[OC_SHOW_FIGURE]);
        if (showLooks_) fromField_ = figureFromField(figure_);
    }
    if (s.boom[OC_BOOM_CROSS_T] != was.boom[OC_BOOM_CROSS_T] && s.boom[OC_BOOM_CROSS_UP] > 0.5 && skip_ == Skip::None)
        say("Through Mach 1 at " + distance(s.boom[OC_BOOM_CROSS_ALT]) + ", " + num(s.boom[OC_BOOM_CROSS_TAS], 0) + " m/s");

    // Who goes home: a pilot who takes the controls on the way gives them back to the crew flying home, until the craft
    // has flown again after its landing or gone up with the crew to orbit.
    if (who == OC_AUTO_RETURN) { homeward_ = true; homePhase_ = home; }
    else if (who == OC_AUTO_CREW || (homeward_ && homePhase_ >= OC_RET_PH_ROLLOUT && !(s.out[OC_ON_GROUND] > 0.5) && s.out[OC_ALT] > 20)) { homeward_ = false; homePhase_ = 0; }
    if (announce_ && s.out[OC_T] > engagedAt_ && home == OC_RET_PH_WAIT && who == OC_AUTO_RETURN) {
        announce_ = false;
        const int event = whole(s.ret[OC_RET_EVENT]);
        if (event == OC_RET_EV_BURN) say("The crew flies home to KDFW 17C: the de-orbit burn in " + wait(s.ret[OC_RET_T_EVENT]));
        else if (event == OC_RET_EV_LOWER) say("No pass soon from an orbit this far from round: the crew lowers its top first, in " + wait(s.ret[OC_RET_T_EVENT]));
        else say("No pass within reach from this orbit yet: the crew waits and looks again");
    } else if (home != OC_RET_PH_WAIT && home != OC_RET_PH_DEPART) announce_ = false;

    if (s.walking && s.walk[OC_WALK_ABOARD] > 0.5 && !(was.walk[OC_WALK_ABOARD] > 0.5)) {
        ask(command(Call::Walk, 0));
        say("Back aboard the craft");
    }
}

// ---- the frame ----

const Picture& Desk::frame(double seconds, const Sticks& sticks) {
    seconds = seconds > 0 ? std::fmin(seconds, 0.25) : 0;
    hold(seconds, sticks);

    // The time. A skip runs in pieces, two of them in the queue at most, and the clock stands meanwhile. It stands as well
    // while a start point is being fetched, which can take the core a few frames: a flight begins where its scene puts it.
    double part = 1;
    bool fetching = false;
    for (const Pending& p : pending_) fetching = fetching || p.what == Asked::Scene;
    if (fetching) {
        clock_.settle();
        next_.steps = 0;
    } else if (skip_ != Skip::None) {
        clock_.settle();
        next_.steps = outstanding_.size() < 2 ? SKIP_STEPS : 0;
        next_.until = skip_ == Skip::Orbit ? Until::Orbit : Until::Burn;
    } else {
        const Due due = clock_.frame(seconds);
        next_.steps = due.steps;
        next_.until = Until::Asked;
        dropped_ += due.dropped;
        part = due.part;
    }
    if (frame_.playing == Playing::Replaying && pushed_ && next_.replay == 0 && any_) next_.replay = 2;   // a hand on the flight: it is flown from here
    pushed_ = false;

    // What is asked, asked. A frame that owes no step and brings nothing is not: the core has the hands it had.
    if (next_.steps > 0 || next_.commands > 0 || next_.wantTape || next_.replay) {
        next_.id = id_ + 1;
        if (link_->post(next_)) {
            ++id_;
            outstanding_.push_back({id_, next_.steps});
            next_ = Request{};
        } else dropped_ += next_.steps * OC_DT;   // the core is a queue behind: what was asked waits for the next frame, its time does not
    }

    const Snapshot was = frame_.now;
    const Playing played = frame_.playing;
    const bool had = any_;
    const unsigned long long last = frame_.id;
    any_ = link_->latest(&frame_, id_, options_.patience);
    if (any_ && (!had || frame_.id != last)) {
        size_t done = 0;
        while (done < outstanding_.size() && outstanding_[done].id <= frame_.id) ++done;
        outstanding_.erase(outstanding_.begin(), outstanding_.begin() + (long)done);
        notice(was);
        std::vector<Pending> rest;
        std::vector<Pending> asked;
        asked.swap(pending_);   // an answer may ask again
        for (const Pending& p : asked) {
            const int back = frame_.answers - p.serial;
            if (back < 0) rest.push_back(p);
            else if (back < REQUEST_COMMANDS) { answered(p, frame_.answer[back]); wordsIn_ = 0; }
        }
        pending_.insert(pending_.begin(), rest.begin(), rest.end());
        if (skip_ != Skip::None && frame_.reached && outstanding_.empty()) {
            const bool home = skip_ == Skip::Burn;
            endSkip();
            if (home && flier() == OC_AUTO_RETURN) say(whole(now().ret[OC_RET_EVENT]) == OC_RET_EV_NONE ? "No pass within reach yet" : "The de-orbit burn in " + wait(now().ret[OC_RET_T_EVENT]));
        }
        if (frame_.playing != played) {
            if (frame_.playing == Playing::Replaying) say("The tape flies again: any key of the flight takes over");
            else if (frame_.playing == Playing::Parted) say("The tape parts from the flight at step " + std::to_string(frame_.partedAt) + ": it was written by another build of the core, or has been changed");
            else if (played == Playing::Replaying) say("The tape is over: the flight goes on from here");
        }
        slowest_ = std::fmax(slowest_, frame_.longestStep);
    }
    if ((slowestFor_ += seconds) > 60) { slowestFor_ = 0; slowest_ = frame_.longestStep; }
    if ((sayFor_ -= seconds) < 0) say_.clear();

    double lag = 0;
    for (const Posted& p : outstanding_) lag += p.steps;
    pic_.late = skip_ == Skip::None ? lag : 0;
    draw(seconds, skip_ == Skip::None ? part + lag : 1);
    return pic_;
}

Seat Desk::seat() const {
    Seat s;
    s.warp = clock_.warp();
    s.skipping = skip_ != Skip::None;
    s.view = nameOf(view_);
    s.hands = hands_;
    s.few = few_;
    s.homeward = homeward_;
    s.lastDeckCrew = lastDeckCrew_;
    return s;
}

// ---- the picture ----

void Desk::draw(double seconds, double f) {
    Picture& p = pic_;
    p.ready = any_ && now().flight > 0;
    if (!p.ready) return;
    const Snapshot& s = now();
    const Moment m = moment(frame_.before, s, f);
    p.t = m.t;
    p.walking = s.walking != 0;

    // which camera, and what stands still for it
    Camera c;
    int place = 0;
    if (p.walking) { c = walker(m, s, look_, seconds, &lean_); place = 1; }
    else if (fromField_ && view_ == View::Chase && flier() == OC_AUTO_SHOW) { c = fromField(m, s.show[OC_SHOW_CENTRE_E], s.show[OC_SHOW_CENTRE_N], s.show[OC_SHOW_LINE_DEG]); place = 6; }
    else if (view_ == View::Cockpit) { c = cockpit(m, look_.az); place = 2; }
    else if (view_ == View::FromRing) { c = fromRing(m); place = 3; }
    else if (deckView(s)) { c = deckChase(m, look_); place = 4; }
    else { c = chase(m, look_, &heading_); place = 5; }

    if (options_.still == Still::Near) {
        // a twentieth past each edge before the way back is taken, so that nothing sits on one and flickers
        const int stood = place_ / 10;
        const double ring = length(m.craft - m.ring.centre), field = length(m.craft);
        const bool byRing = ring < 2e5 * (stood == 2 ? 1.05 : 1), byField = field < 3e5 * (stood == 1 ? 1.05 : 1);
        const int stands = byRing ? 2 : byField ? 1 : 3;
        p.zero = stands == 2 ? m.ring.centre : stands == 1 ? Vec3{} : m.craft;
        place += 10 * stands;
    } else {
        p.zero = Vec3{};
        place += 10;
    }
    p.cut = cut_ || place != place_ || p.flight != s.flight;
    cut_ = false;
    place_ = place;
    p.flight = s.flight;

    if (place % 10 == 6) {   // a hand on the zoom, not a cut
        const double to = lensFor(length(m.craft - c.eye));
        lens_ = lens_ > 0 ? lens_ + (to - lens_) * std::fmin(1, 2.5 * std::fmin(0.1, seconds)) : to;
    } else lens_ = 0;
    p.lens = lens_;
    p.camera = toWorld(c, p.zero);
    p.height = heightOf(c.eye);
    p.craft = {toWorld(m.craft, p.zero), craftToWorld(m.turn)};
    p.craftShown = p.walking || view_ != View::Cockpit;
    p.gearDown = s.out[OC_GEAR] > 0.5;
    p.ring = ringPose(m.ring, p.zero);
    p.open = s.ringAir[OC_RA_OPEN] > 0.5;

    // The mast stands still among the stars, but for turning about the axis to keep the arrays' plane on the Sun; and
    // the arrays tilt about their spars the rest of the way (web/src/ring.js, update).
    const Vec3 sun = m.ring.dirIn(m.sun);
    const double flat = std::hypot(sun.x, sun.z), az = std::atan2(sun.x, sun.z);
    const Vec3 mx{std::cos(az), 0, -std::sin(az)}, mz{std::sin(az), 0, std::cos(az)};
    p.mast = {p.ring.at, actorTurn(dirToWorld(m.ring.dirOut(mx)), dirToWorld(m.ring.dirOut(mz)), dirToWorld(m.ring.y))};
    const double tilt = std::atan2(sun.y, flat);
    for (int k = 0; k < OC_ARRAYS; ++k) p.arrays[k] = {Vec3{0, 0, OC_ARRAY_FIRST_M + k * OC_ARRAY_STEP_M} * CM, Quat{std::cos(tilt / 2), std::sin(tilt / 2), 0, 0}};

    // the ground under the eye, its X the way the site's east goes there
    const Vec3 up = verticalAt(c.eye), across = std::fabs(up.x) < 0.95 ? Vec3{1, 0, 0} : Vec3{0, 1, 0};
    const Vec3 gz = dirToWorld(up), gx = unit(dirToWorld(across - up * dot(across, up)));
    p.ground = {toWorld(groundUnder(c.eye), p.zero), actorTurn(gx, cross(gz, gx), gz)};
    p.earthCentre = toWorld(EARTH_CENTRE, p.zero);
    p.field = toWorld(Vec3{}, p.zero);

    p.sun = dirToWorld(m.sun);
    p.sunlight = along(-p.sun);
    p.sunlit = inSight(m.craft + m.sun * 2e7, m.craft, 0);
    const Vec3 mpz = m.moonPole, mpx = unit(m.moonFace - mpz * dot(m.moonFace, mpz));
    p.moon = {toWorld(m.moon, p.zero), actorTurn(dirToWorld(mpx), dirToWorld(-cross(mpz, mpx)), dirToWorld(mpz))};
    p.stars = {p.camera.at, actorTurn(dirToWorld(m.starsX), dirToWorld(-m.starsY), dirToWorld(m.starsZ))};
    for (int k = 0; k < OC_RING_SPOKES; ++k) p.lift[k] = m.lift[k];

    p.view = view_;
    p.actuators = motion_.step(s);
    if (flier() == OC_AUTO_OFF && !p.walking) {   // a person's own hands are on them
        p.actuators.stick[0] = hands_.pitch;
        p.actuators.stick[1] = hands_.roll;
    }
    pose(p.actuators, p.bones);
    p.plume = plume(s);
    for (int k = 0; k < 2; ++k) p.plumes[k] = plumePlace(p.plume, ductMouth(k ? 1 : -1, p.actuators));
    p.sound = sound(frame_.before, s, p.walking || view_ == View::Cockpit, skip_ == Skip::None ? clock_.warp() : 100);
    effectValues(p.plume, p.sound, p.effects);
    mark(m);
    sign(seconds, c);

    p.playing = frame_.playing;
    p.warp = clock_.warp();
    p.dropped = dropped_;
    p.slowest = slowest_;
    p.sketch = sketch_;
    p.say = say_;
    p.caption = showCaption(s);
    if ((wordsIn_ -= seconds) <= 0 || p.cut) {
        wordsIn_ = SAY_WORDS_S;
        const Seat at = seat();
        p.status = status(s, at);
        if (frame_.playing == Playing::Replaying) p.status = {"TAPE" T_DOT + p.status.line, num(100.0 * (double)frame_.tapeAt / (double)std::max(1LL, frame_.tapeEnd), 0) + " % of it flown" T_DOT "any key of the flight takes over"};
        p.lines = readouts(s, at);
    }
    p.help.clear();
    if (help_) {
        int n;
        const HelpRow* rows = helpRows(&n);
        for (int i = 0; i < n; ++i) {
            std::string keys = rows[i].keys;
            if (keys.size() < 20) keys.append(20 - keys.size(), ' ');
            p.help.push_back(keys + rows[i].does);
        }
    }
}

void Desk::mark(const Moment& m) {
    Picture& p = pic_;
    const Snapshot& s = now();
    const double away = 10000;   // m: far enough that the eye's own place does not matter to a direction
    const auto at = [&](Vec3 site) { return Mark{true, toWorld(site, p.zero)}; };
    p.way = p.station = p.nose = p.director = p.port = p.pad = Mark{};
    if (p.walking || s.out[OC_CRASHED] > 0) return;

    // Where the craft goes: against the Ring near it, through the air in the air, and among the stars above it.
    const bool ringNear = s.out[OC_RING_RANGE] < 2e5;
    Vec3 v = s.relative();
    if (!ringNear) {
        const double a = s.out[OC_ALPHA_DEG] * RAD, b = s.out[OC_BETA_DEG] * RAD;
        v = (m.body.fwd * (std::cos(a) * std::cos(b)) + m.body.right * std::sin(b) + m.body.down * (std::sin(a) * std::cos(b))) * s.out[OC_TAS];
        const double la = options_.start.lat * RAD, turn = 7.2921159e-5;   // rad/s: the Earth's turn (internal.h, WE)
        if (s.out[OC_QBAR] < 400) v = v + cross(Vec3{0, turn * std::cos(la), turn * std::sin(la)}, m.craft - EARTH_CENTRE);
    }
    if (length(v) > 0.5 && (ringNear || s.out[OC_TAS] > 5)) p.way = at(m.craft + unit(v) * away);
    if (inSight(m.craft, m.ring.centre, -10000)) p.station = at(m.ring.centre);
    p.nose = at(m.craft + m.body.fwd * away);
    if (s.out[OC_FD_VALID] > 0.5 && flier() == OC_AUTO_OFF)
        p.director = at(m.craft + wayOf(m, s.out[OC_FD_PITCH_DEG], s.out[OC_FD_HDG_DEG], options_.start.lat) * away);
    if (s.dock[OC_DOCK_RANGE] < 5000 && !(s.dock[OC_DOCK_DOCKED] > 0.5)) p.port = at(m.ring.out({0, -OC_HUB_PORT_M, 0}));
    if (s.deck[OC_DECK_PAD] >= 0 && overDeck(s)) {
        const double s0 = OC_DECK_ANGLE_DEG * RAD * OC_RING_FLOOR_M + (s.deck[OC_DECK_PAD] - (OC_DECK_PADS - 1) / 2.0) * OC_DECK_PAD_SPACING_M;
        p.pad = at(m.ring.out(fromFloor({s0, 0, 0})));
    }
}

// The guard's sign, as the page has it (guard-hud.js, followClose and handsAt; guard-view.js, update).
void Desk::sign(double seconds, const Camera& c) {
    constexpr double OPEN_AT = 118 * RAD, HAND = 38 * RAD, HELD = 78 * RAD, TAKES_S = 0.18, LETS_GO_S = 0.55;
    const Snapshot& s = now();
    const double* g = s.guard;
    const double dt = std::fmin(0.1, seconds), close = g[OC_GUARD_ON] > 0.5 && whole(g[OC_GUARD_SILENT]) == OC_GUARD_NO_NONE ? g[OC_GUARD_CLOSE] : 0;
    // the seconds run evenly, but a look at the ground can jump from one step to the next: the hands follow without a start
    closed_ += std::copysign(std::fmin(std::fabs(close - closed_), (close > closed_ ? 6 : 2.5) * dt), close - closed_);
    if (g[OC_GUARD_FLYING] > 0.5) { held_ = held_ < 0 ? 0 : held_ + dt; gone_ = -1; }
    else if (held_ >= 0) { held_ = -1; gone_ = 0; }
    else if (gone_ >= 0) gone_ = gone_ + dt > 2 ? -1 : gone_ + dt;
    // the way it bends the path, on the screen; straight at the eye or away from it, the last there was
    const Vec3 way{g[OC_GUARD_WAY_E], g[OC_GUARD_WAY_N], g[OC_GUARD_WAY_U]}, right = cross(c.ahead, c.up);
    const double x = dot(way, right), y = dot(way, c.up);
    if (std::hypot(x, y) > 0.15) bends_ = std::atan2(-y, x);

    GuardSign& o = pic_.guard;
    double lead = OPEN_AT * (1 - clamp(closed_, 0, 1)), reach = HAND;
    o.seen = std::fmin(1, std::fmax(0, closed_) * 4);
    if (held_ >= 0) {
        const double k = std::fmin(1, held_ / TAKES_S);
        lead = 0;
        reach = HAND + (HELD - HAND) * k * (2 - k);
        o.seen = 1;
    } else if (gone_ >= 0 && gone_ < LETS_GO_S) {   // opened again, and gone
        const double k = gone_ / LETS_GO_S, soft = k * (2 - k);
        lead = std::fmin(lead, OPEN_AT * soft);
        reach = HELD + (HAND - HELD) * soft;
        o.seen = std::fmax(o.seen, 1 - k);
    }
    if (pic_.walking || s.out[OC_CRASHED] > 0) o.seen = 0;
    const double foot = bends_ + PI_D;
    o.way = bends_;
    o.from[0] = foot + lead;
    o.to[0] = foot + lead + reach;
    o.from[1] = foot - lead - reach;
    o.to[1] = foot - lead;
    o.holds = held_ >= 0;
    o.hopeless = g[OC_GUARD_HOPELESS] > 0.5;
    o.doing = guardDoing(whole(g[OC_GUARD_DOING])) + (g[OC_GUARD_LOAD] > 1.5 ? T_DOT + fixed(g[OC_GUARD_LOAD], 1) + " g" : "");
}

// ---- tapes ----

bool Desk::fly(const std::string& text, std::string* why) {
    Tape t;
    if (!fromText(text, &t, why)) return false;
    const bool ours = t.build == link_->build();
    link_->load(std::move(t));
    next_.replay = 1;
    expect_ = -1;
    skip_ = Skip::None;
    clock_.setWarp(1);
    clock_.settle();
    if (why && !ours) *why = "written by another build of the core: it will agree with this one to the digits a person reads, and part from it at a mark";
    else if (why) why->clear();
    return true;
}

bool Desk::tape(std::string* text) { return link_->tapeText(text); }

}   // namespace rtr
