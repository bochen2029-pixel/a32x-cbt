// Desk.h - the game's side of the flight: what the player's hands and keys mean, and what there is to draw.
//
// It is the page's main loop (web/src/main.js and its features' commands) without the page: the pilot's hands, who is
// asked to fly, the clock and its rate, the skips ahead, the views, the words. Each frame it is given the time that has
// gone by and the sticks as they stand, posts one Request to the core, takes the newest Frame there is, and works out a
// Picture: every place and turn an engine has to set, in the engine's own units, by value. An engine that draws it
// decides nothing. What a key does is judged from the last Frame; whether the core took it is known when a Frame
// answers it, and only then is it said. MIT.
#pragma once

#include "Api.h"
#include "Air.h"
#include "Cameras.h"
#include "Clock.h"
#include "Effects.h"
#include "Flight.h"
#include "Frames.h"
#include "Keys.h"
#include "Link.h"
#include "Moment.h"
#include "Rig.h"
#include "Words.h"

#include <string>
#include <vector>

namespace rtr {

struct Sticks {
    double v[(int)Axis::Count] = {};
    double& operator[](Axis a) { return v[(int)a]; }
    double operator[](Axis a) const { return v[(int)a]; }
};

// What stands still in the engine's world. The field: always the start point, as UNREAL_PORT.md section 5 has it. What
// is near: the field while the craft is low over it, the Ring's centre within 200 km of it, and between them the craft
// itself. Doubles place everything as well either way; but at the Ring the station and the craft go together at 7 km/s
// past the field, and an engine that keeps shadows and light from one frame to the next by their place in its world has
// to make them all again in every one. The change from one to the other is a cut.
enum class Still : int { Field, Near };

// A place worth marking on the screen, in the engine's world.
struct Mark {
    bool shown = false;
    Vec3 at;
};

// The guard's sign (web/src/guard-hud.js): a pair of hands about the mark of the way the craft goes, two arcs on the ground's
// side that close on each other as the seconds run out in which a pilot could still pull out first, meet when the guard takes
// the craft, and hold it there, open upward, while it flies. Angles in radians on a screen whose y goes down.
struct GuardSign {
    double seen = 0;             // 0 to 1, how clearly; under 0.02 there is nothing to draw
    double from[2] = {}, to[2] = {};
    double way = 0;              // the way it bends the path
    bool holds = false;          // it has the craft: an arrow along `way`, and `doing` beside it
    bool hopeless = false;       // and it may not be enough
    std::string doing;
};

struct Picture {
    bool ready = false;          // false until the first Frame is here: there is nothing to draw yet
    bool cut = true;             // the view has jumped since the last frame: whatever is blended between frames must not be
    double t = 0;                // s since the flight began
    unsigned flight = 0;

    Vec3 zero;                   // the site place that is the engine's origin, m
    Pose craft, ring, mast, ground, moon, stars, camera;   // ground: on the sphere under the eye, Z up. stars: the J2000.0 axes, y mirrored as the world's is
    Vec3 earthCentre;            // cm
    Vec3 field;                  // the start point, cm
    Pose arrays[OC_ARRAYS];      // the solar arrays, on the mast and in its axes: about their spars, to face the Sun
    Vec3 sun{0, 0, 1};           // unit, toward it
    Quat sunlight;               // the turn of a light that shines along its own X, from the Sun
    bool sunlit = true;          // the craft out of the Earth's shadow
    double height = 0;           // the eye's over the sphere, m
    double lens = 0;             // how much the eye takes in, degrees top to bottom; 0: the engine's own camera's

    View view = View::Chase;
    bool walking = false, craftShown = true;
    bool gearDown = true;
    bool open = false;           // the Ring has no roof (orbit_ring_air.h): another shape
    double lift[OC_RING_SPOKES] = {};   // m from the axis

    Mark way, station, nose, director, port, pad;   // where the craft goes, the Ring, the nose, the director's nose, the hub's port, the deck's pad

    Pose bones[BONES];                  // the craft's moving parts, each from where it is drawn to where it is, in the craft's axes (Rig.h)
    Actuators actuators;
    PlumePlace plumes[2];               // a cone at each duct's mouth, left and right
    Plume plume;
    Sound sound;
    float effects[EFFECTS] = {};        // both, by effectNames()

    GuardSign guard;
    std::vector<std::string> lines;     // the readouts
    Status status;
    std::string say;                    // the last thing said, while it is fresh
    Caption caption;                    // what is being shown, and why: a title and a sentence, while something is
    std::vector<std::string> help;      // the keys, while they are asked for
    bool sketch = true;                 // draw the shapes as lines (Sketch.h)

    Playing playing = Playing::Live;
    double warp = 1;
    double dropped = 0;                 // s of the flight's time given up since the start: the machine too slow for its clock
    double late = 0;                    // steps asked for and not yet flown
    double slowest = 0;                 // s: the core's slowest step in the last minute
};

struct Options {
    Start start;
    double patience = 0.002;    // s the game waits for its Frame before it draws on without
    Still still = Still::Field;
    bool sketch = true;
    bool guard = true;          // the guard is asked for as each flight begins, as the page asks: the core by itself starts without
};

class Desk {
public:
    // The link is the caller's, and outlives the desk.
    RTR_API Desk(Link* link, const Options& options);

    RTR_API void press(Press p);
    // One frame: the player's seconds since the last, and the sticks. The Picture is good until the next.
    RTR_API const Picture& frame(double seconds, const Sticks& sticks);
    const Picture& picture() const { return pic_; }
    const Frame& last() const { return frame_; }

    // A start point by its number (OC_SCENE_*). It is tried, and said.
    RTR_API void scene(int which);
    // A tape's text to fly from its start. False, and why, for a text that is no tape.
    RTR_API bool fly(const std::string& text, std::string* why);
    // The tape's text, once SaveTape has been pressed and the core has written it out.
    RTR_API bool tape(std::string* text);

    RTR_API void setWarp(double w);
    RTR_API void setView(View v);
    void setStill(Still s) { options_.still = s; }
    void say(const std::string& text) { say_ = text; sayFor_ = 3.5; }
    const AirTable& air() const { return air_; }
    const Look& look() const { return look_; }
    const Hands& hands() const { return hands_; }
    Seat seat() const;

private:
    // what a command was asked for, so that its answer can be put into words
    enum class Asked : int { Nothing, Crew, Approach, Dock, Deck, Takeoff, Home, HomeAgain, Autoland, Pad, Waveoff, Show, Scene, World, Vectoring, Walk };
    struct Pending {
        int serial;
        Asked what;
        int detail;
    };
    enum class Skip : int { None, Orbit, Burn };

    const Snapshot& now() const { return frame_.now; }
    int flier() const { return whole(now().out[OC_AUTO]); }
    bool ask(const Command& c, Asked what = Asked::Nothing, int detail = 0);
    void answered(const Pending& p, int answer);
    void handOver();
    Hands atRest() const;                              // what the core has for hands while a crew flies
    Hands found() const;                               // and those of a craft just taken over: the drive, the gear and the brakes as they are
    bool crewFlies();
    void endSkip();
    void nextScene(int after);
    void toRunway();                                   // another flight, from its start
    void toDeckHold(const char* words, double throttle = 0.5);
    void autoland();                                   // Shift-C, from wherever the craft is
    void takeDisplay();                                // the pilot's, in the middle of a figure

    bool dockTakes(Press p);
    bool homeTakes(Press p);
    bool walkTakes(Press p);
    bool deckTakes(Press p);
    bool showTakes(Press p);
    void flightTakes(Press p);

    void hold(double seconds, const Sticks& sticks);   // the hands from the sticks
    void notice(const Snapshot& was);                  // what has happened since the last Frame, said
    void draw(double seconds, double f);
    void mark(const Moment& m);
    void sign(double seconds, const Camera& c);

    Link* link_;
    Options options_;
    Clock clock_;
    Request next_;                    // the frame being put together
    unsigned long long id_ = 0;       // of the last Request posted
    struct Posted { unsigned long long id; int steps; };
    std::vector<Posted> outstanding_; // not yet in a Frame
    int sent_ = 0;                    // commands posted, ever
    std::vector<Pending> pending_;

    Frame frame_;
    bool any_ = false;
    Hands hands_;
    int expect_ = -1;                 // who will be flying once the core has what is being asked of it; -1: who is
    int crew_ = OC_AUTO_CREW;         // the crew last asked for
    Look look_;
    Vec3 heading_, lean_;
    View view_ = View::Chase;
    Skip skip_ = Skip::None;
    bool jump_ = false, use_ = false;  // pressed since the last frame, on the walk
    bool pushed_ = false;              // a stick or a key of the flight's moved

    bool homeward_ = false;
    int homePhase_ = 0;
    bool announce_ = false;
    double engagedAt_ = 0;
    int lastDeckCrew_ = OC_AUTO_DECK;
    int scene_ = OC_SCENE_RUNWAY, sceneTries_ = 0;   // the start point last chosen, where a restart goes back to
    int walkFrom_ = OC_WALK_AT_HATCH;

    // the display: refused once, it is asked for again from the runway; and while it chooses where to look from, the seat
    bool showRefused_ = false, showLooks_ = false, fromField_ = false;
    int figure_ = -1;
    double lens_ = 0;

    bool guard_ = true;               // the player's wish: asked for again with every flight
    double closed_ = 0, held_ = -1, gone_ = -1, bends_ = 0;   // the guard's sign: how far its hands have closed, s since it took the craft, s since it gave it back, and which way

    bool cut_ = true, help_ = false, sketch_ = true, few_ = false;
    int place_ = 0;                   // which camera, and what stood still, in the last picture: another is a cut
    std::string say_;
    double sayFor_ = 0, dropped_ = 0, slowest_ = 0, slowestFor_ = 0, wordsIn_ = 0;
    AirTable air_;
    Motion motion_;
    Picture pic_;
};

}   // namespace rtr
