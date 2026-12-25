// Moment.h - the flight between two steps, which is what is drawn.
//
// The core's steps are 20 ms apart and a screen's frames are not. Drawn at the last step the craft would stand still
// for one frame and jump in the next; at 5 km from the axis the Ring's floor goes 4.4 m in a step. So the picture is
// drawn between the last two steps, one step late: places in a straight line, turns at an even rate. In a step the
// true path bends off that line by a t^2 / 8, half a millimetre at one g.
//
// Where the next step is late (Link.h, a plan being made) the line is run on past the last one, for a tenth of a second
// at most; then the picture stands. Between two flights, or two worlds, nothing is drawn. MIT.
#pragma once

#include "Api.h"
#include "Frames.h"
#include "Readouts.h"

namespace rtr {

constexpr double AHEAD_STEPS = 5;   // how far past the last step the picture is carried

struct Moment {
    double t = 0;             // s since the flight began
    Vec3 craft;               // the centre of mass, site axes, m
    Quat turn;                // body to site
    BodyAxes body;
    Vec3 up;                  // the Earth's vertical at the craft
    double height = 0;        // over the sphere, m
    RingFrame ring;           // turning
    Vec3 sun;                 // unit, from the Earth's centre
    Vec3 moon;                // its centre
    Vec3 moonPole, moonFace;  // unit
    Vec3 starsX, starsY, starsZ;   // the J2000.0 axes that star catalogues use (orbit_sky.h)
    Vec3 eye;                 // the walker's eye, in the Ring's own axes, m
    double lift[OC_RING_SPOKES] = {};   // each lift car's floor from the axis, m
};

// f: 0 is `before`, 1 is `now`, and a little past 1 the flight carried on. Held to 0 .. 1 + AHEAD_STEPS.
RTR_API Moment moment(const Snapshot& before, const Snapshot& now, double f);

}   // namespace rtr
