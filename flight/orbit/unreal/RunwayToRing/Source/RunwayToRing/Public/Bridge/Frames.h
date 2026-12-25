// Frames.h - the core's frames and Unreal's, and the way between them.
//
// The core reports in the site frame: x east, y north, z up at the start point (KDFW 17C's end), metres,
// right-handed, turning with the Earth. Unreal's world is centimetres, left-handed, z up; with x east, y must then
// be SOUTH ("Coordinate System and Spaces in Unreal Engine", dev.epicgames.com, 5.8). So
//
//     a site place (E, N, U) m   is the Unreal place   (100 E, -100 N, 100 U) cm.
//
// The craft's body axes are x forward, y to the right wing, z DOWN; an Unreal actor's are x forward, y right, z up.
// Two mirrors, one on each side, so the turn stays a turn, and worked through (j q k, with q the core's body-to-site
// quaternion) it is a shuffle of the four numbers with two signs: no arithmetic at all, so no rounding, and the way
// back is exact.
//
// The Ring turns. Its own frame (orbit_core.h) is x along its ref, y along its axis, z = x cross y. A shape of the
// Ring's, or of the craft's as the page draws it (x forward, y up, z right), goes into an Unreal mesh by swapping
// y and z: the Ring's actor has its local X along ref and its local Z along the axis, the craft's its local Z up.
// Both are the same swap, which is also the axes' part of what a glTF file asks for (metres, y up, right-handed).
//
// Doubles throughout: at 6,900 km from the origin a double still tells a nanometre. MIT.
#pragma once

#include "Api.h"
#include "Maths.h"
#include "Readouts.h"

namespace rtr {

constexpr double CM = 100.0;           // Unreal's units in a metre
constexpr double EARTH_M = 6371000.0;  // the core's sphere (internal.h, RE)
constexpr Vec3 EARTH_CENTRE{0, 0, -EARTH_M};   // in the site frame
constexpr double MOON_M = 1737400.0;   // the Moon's mean radius (web/src/sky-model.js)

// A place and a turn in Unreal's world: centimetres, and a quaternion whose x, y, z, w are FQuat's X, Y, Z, W.
struct Pose {
    Vec3 at;
    Quat turn;
};

// Places. `zero` is the site place that is the world's origin (0, 0, 0 but where a View asks otherwise): taken off
// in metres, in doubles, before anything is scaled.
inline Vec3 toWorld(Vec3 site, Vec3 zero = {}) {
    const Vec3 d = site - zero;
    return {d.x * CM, -d.y * CM, d.z * CM};
}
inline Vec3 toSite(Vec3 world, Vec3 zero = {}) { return Vec3{world.x / CM, -world.y / CM, world.z / CM} + zero; }

// Directions and velocities keep their length.
inline Vec3 dirToWorld(Vec3 site) { return {site.x, -site.y, site.z}; }
inline Vec3 dirToSite(Vec3 world) { return {world.x, -world.y, world.z}; }

// The craft's turn: the core's body-to-site quaternion to its actor's, and back.
inline Quat craftToWorld(Quat q) { return {q.x, q.w, -q.z, -q.y}; }
inline Quat craftToSite(Quat q) { return {q.x, q.w, -q.z, -q.y}; }   // the shuffle is its own inverse

// The turn of an actor whose local X, Y and Z axes point along these directions of the world.
inline Quat actorTurn(Vec3 x, Vec3 y, Vec3 z) { return fromAxes(x, y, z); }
// The turn of one whose local X points along `ahead`, whichever way round it lies: a light, a plume.
inline Quat along(Vec3 ahead) {
    const Vec3 x = unit(ahead, {1, 0, 0}), aside = std::fabs(x.z) < 0.9 ? Vec3{0, 0, 1} : Vec3{0, 1, 0};
    const Vec3 y = unit(cross(aside, x));
    return actorTurn(x, y, cross(x, y));
}

// A point of a shape given right-handed, y up, metres (the page's craft and Ring; a glTF file) in the actor's own axes.
inline Vec3 toMesh(Vec3 m) { return {m.x * CM, m.z * CM, m.y * CM}; }
inline Vec3 dirToMesh(Vec3 m) { return {m.x, m.z, m.y}; }
// and a body place of the core's (x forward, y right, z down) in the craft's actor
inline Vec3 bodyToMesh(Vec3 b) { return {b.x * CM, b.y * CM, -b.z * CM}; }

// The craft's body axes in the site frame.
struct BodyAxes {
    Vec3 fwd, right, down;
};
inline BodyAxes bodyAxes(Quat q) { return {rotate(q, {1, 0, 0}), rotate(q, {0, 1, 0}), rotate(q, {0, 0, 1})}; }

// The Ring's turning frame, in site axes.
struct RingFrame {
    Vec3 centre;
    Vec3 x{1, 0, 0}, y{0, 1, 0}, z{0, 0, 1};   // its ref, its axis, x cross y

    Vec3 dirIn(Vec3 site) const { return {dot(site, x), dot(site, y), dot(site, z)}; }
    Vec3 dirOut(Vec3 ring) const { return x * ring.x + y * ring.y + z * ring.z; }
    Vec3 in(Vec3 site) const { return dirIn(site - centre); }
    Vec3 out(Vec3 ring) const { return centre + dirOut(ring); }
};
RTR_API RingFrame ringFrame(Vec3 centre, Vec3 axis, Vec3 ref);
inline RingFrame ringFrame(const Snapshot& s) { return ringFrame(s.ring(), s.ringAxis(), s.ringRef()); }
RTR_API Pose ringPose(const RingFrame& f, Vec3 zero = {});

// A place in the Ring as someone in it would give it (orbit_walk.h): s, m of arc along the floor from spoke 0,
// spinward; c, along the axis from the Ring's plane; h, over the floor. Up is toward the axis.
struct FloorPlace {
    double s = 0, c = 0, h = 0;
};
RTR_API FloorPlace floorPlace(Vec3 ring);         // s from -half to half the way round
RTR_API Vec3 fromFloor(FloorPlace p);
RTR_API Vec3 upAt(Vec3 ring);                     // the unit way to the axis; the Ring's own axes
RTR_API Vec3 spinwardAt(Vec3 ring);               // and the way the floor moves

// Height over the core's sphere of a site place; the place on the sphere under it; the local vertical there.
inline double heightOf(Vec3 site) { return length(site - EARTH_CENTRE) - EARTH_M; }
inline Vec3 verticalAt(Vec3 site) { return unit(site - EARTH_CENTRE); }
inline Vec3 groundUnder(Vec3 site) { return EARTH_CENTRE + verticalAt(site) * EARTH_M; }

// Whether the straight line from a to b clears the Earth, with `margin` m to spare (less, for what grazes it).
RTR_API bool inSight(Vec3 a, Vec3 b, double margin = 50);

}   // namespace rtr
