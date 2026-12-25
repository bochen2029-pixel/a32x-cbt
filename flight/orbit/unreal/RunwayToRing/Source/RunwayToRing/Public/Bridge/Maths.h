// Maths.h - the bridge's own vectors and quaternions, in doubles. The core's are in its internal.h, which is no API.
//
// A quaternion is Hamilton's, w first, and turns a vector as q v q*. Written out in components, that formula, the
// dot and the cross product do not know which hand the axes are of; the frames do (Frames.h). MIT.
#pragma once

#include <cmath>

namespace rtr {

constexpr double PI_D = 3.14159265358979323846;
constexpr double RAD = PI_D / 180.0;

struct Vec3 {
    double x = 0, y = 0, z = 0;
};
inline Vec3 operator+(Vec3 a, Vec3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
inline Vec3 operator-(Vec3 a, Vec3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
inline Vec3 operator-(Vec3 a) { return {-a.x, -a.y, -a.z}; }
inline Vec3 operator*(Vec3 a, double s) { return {a.x * s, a.y * s, a.z * s}; }
inline Vec3 operator*(double s, Vec3 a) { return a * s; }
inline double dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline Vec3 cross(Vec3 a, Vec3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
inline double length(Vec3 a) { return std::sqrt(dot(a, a)); }
// a over its length; `otherwise` where it has none to speak of
inline Vec3 unit(Vec3 a, Vec3 otherwise = {0, 0, 1}) {
    const double n = length(a);
    return n > 1e-300 ? a * (1.0 / n) : otherwise;
}
inline Vec3 mix(Vec3 a, Vec3 b, double t) { return a + (b - a) * t; }
inline double clamp(double v, double lo, double hi) { return v < lo ? lo : (v > hi ? hi : v); }
// 0 below a, 1 above b, a smooth S between
inline double smooth(double a, double b, double x) {
    const double t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
}

struct Quat {
    double w = 1, x = 0, y = 0, z = 0;
};
inline Quat operator*(Quat a, Quat b) {
    return {a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
            a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w};
}
inline Quat conj(Quat q) { return {q.w, -q.x, -q.y, -q.z}; }
inline double dot(Quat a, Quat b) { return a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z; }
inline Quat unit(Quat q) {
    const double n = std::sqrt(dot(q, q));
    return n > 1e-300 ? Quat{q.w / n, q.x / n, q.y / n, q.z / n} : Quat{};
}
inline Vec3 rotate(Quat q, Vec3 v) {
    const Vec3 u{q.x, q.y, q.z}, c = cross(u, v) + v * q.w;
    return v + 2.0 * cross(u, c);
}

// The quaternion of the frame whose axes are x, y and z: square to one another, with cross(x, y) = z.
inline Quat fromAxes(Vec3 x, Vec3 y, Vec3 z) {
    const double tr = x.x + y.y + z.z;
    Quat q;
    if (tr > 0) {
        const double s = std::sqrt(tr + 1.0) * 2;
        q = {0.25 * s, (y.z - z.y) / s, (z.x - x.z) / s, (x.y - y.x) / s};
    } else if (x.x > y.y && x.x > z.z) {
        const double s = std::sqrt(1.0 + x.x - y.y - z.z) * 2;
        q = {(y.z - z.y) / s, 0.25 * s, (y.x + x.y) / s, (z.x + x.z) / s};
    } else if (y.y > z.z) {
        const double s = std::sqrt(1.0 + y.y - x.x - z.z) * 2;
        q = {(z.x - x.z) / s, (y.x + x.y) / s, 0.25 * s, (z.y + y.z) / s};
    } else {
        const double s = std::sqrt(1.0 + z.z - x.x - y.y) * 2;
        q = {(x.y - y.x) / s, (z.x + x.z) / s, (z.y + y.z) / s, 0.25 * s};
    }
    return unit(q);
}

// From a to b at an even rate, the short way round: t = 0 is a, t = 1 is b, and a little past 1 goes on turning as
// it was, which is how the picture is carried over a step that has not come yet (Moment.h).
inline Quat slerp(Quat a, Quat b, double t) {
    double c = dot(a, b);
    if (c < 0) { b = {-b.w, -b.x, -b.y, -b.z}; c = -c; }
    double ka = 1 - t, kb = t;
    if (c < 1 - 1e-12) {   // closer than this the arc is its chord, and the sines lose their digits
        const double th = std::acos(clamp(c, -1, 1)), s = std::sin(th);
        ka = std::sin((1 - t) * th) / s;
        kb = std::sin(t * th) / s;
    }
    return unit(Quat{a.w * ka + b.w * kb, a.x * ka + b.x * kb, a.y * ka + b.y * kb, a.z * ka + b.z * kb});
}

}   // namespace rtr
