// Cameras.h - where the eye is, what it looks at and which way is up: in the site frame, in metres and doubles.
//
// The page's three views (web/src/main.js, cameraPose; deck-view.js, view), and the walker's own eyes. The engine gets
// one place and one turn (toWorld, below) and never works any of this out for itself, so nothing near the eye loses
// a digit to a large number. MIT.
#pragma once

#include "Api.h"
#include "Frames.h"
#include "Moment.h"

namespace rtr {

enum class View : int { Chase, Cockpit, FromRing, Count };
RTR_API const char* nameOf(View v);

// How the player has turned the camera: round the craft and over it, rad; how far off, m. In the cockpit `az` turns the
// head; aboard the Ring `heading` and `pitch` are the walker's own look (orbit_walk.h).
struct Look {
    double az = 0, el = 0.2, dist = 70;
    double heading = 0, pitch = 0;
};
constexpr double LOOK_LOW = -1.2, LOOK_HIGH = 1.4, LOOK_NEAR = 25, LOOK_FAR = 4000;

struct Camera {
    Vec3 eye;       // site, m
    Vec3 ahead;     // unit
    Vec3 up;        // unit, square to ahead
};

// The cockpit's eye in the body: forward and up of the centre of mass, m.
constexpr double EYE_FORWARD_M = 11.6, EYE_UP_M = 1.85;

RTR_API Camera cockpit(const Moment& m, double az);
// Behind the nose's heading and over it. `heading` is kept by the caller: where the nose points straight up, its last
// heading holds.
RTR_API Camera chase(const Moment& m, const Look& look, Vec3* heading);
// The same over the Ring's deck, riding with it: behind the craft on its track against the deck, up toward the axis, so
// that the deck runs ahead and rises like a ramp.
RTR_API Camera deckChase(const Moment& m, const Look& look);
RTR_API Camera fromRing(const Moment& m);
RTR_API bool worthSeeing(View v, const Snapshot& s);   // whether it has the craft in it, from where it is
// Someone stands by the runway with a long lens, and follows the craft: to one side of the display's middle and a little
// short of it (tv-figures.js, standAt). centre: the display's middle, east and north, m; line: its heading, degrees.
RTR_API Camera fromField(const Moment& m, double centreE, double centreN, double line);
// The lens, degrees top to bottom, that shows the craft a quarter of the screen's height long at this distance, m: never
// longer than a photographer could hold still, nor wider than the eye's.
RTR_API double lensFor(double distance);
// A lens from top to bottom as one from side to side, which is how the engine has them, on a screen of this shape.
inline double lensAcross(double lens, double aspect) { return 2 * std::atan(std::tan(lens * RAD / 2) * aspect) / RAD; }
// The walker's: their eye, their look, and an up that leans a little toward what they feel as up. `lean` is kept by the
// caller and eased over dt seconds.
RTR_API Camera walker(const Moment& m, const Snapshot& now, const Look& look, double dt, Vec3* lean);

// Whether the chase view rides with the deck now: while the deck's crew is in the wheel, on the deck, and while a pilot
// has the deck's hold near the Ring.
RTR_API bool deckView(const Snapshot& s);

// The turn of a camera in Unreal's world: its X ahead, its Z up.
RTR_API Pose toWorld(const Camera& c, Vec3 zero = {});

}   // namespace rtr
