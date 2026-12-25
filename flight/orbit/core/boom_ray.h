// boom_ray.h — sound through layers of moving air, and the shock wave a craft sends down through them: what
// boom.cpp works with and its tests hold to closed forms and to the published method. Not an API. MIT.
#pragma once

#include "internal.h"

namespace oc {

// The air over one place, by height: a column. Heights are over the sphere and distances are on the ground; with
// flat set, over a plane, for the tests that have a closed form.
struct Column {
    void (*air)(const Column& c, double z, double* sound, double* we, double* wn);   // m/s: sound's speed, and the mean wind, blowing east and north
    void (*gas)(const Column& c, double z, double* p, double* rho);                  // Pa, kg/m3
    const double* kinks;   // m: heights where the temperature or the wind bends; no integral is taken across one
    int nKinks, flat;
    WindState wind;        // standardColumn's own
    double lat, lon, t;
    const double* own;     // a test's own
};
Column standardColumn(const WindState& w, double lat, double lon, double t);   // the standard atmosphere and the day's mean wind; rad, s

// The way down from zTop to zLow, cut where the air bends and strewn with the points the integrals are taken at.
const int PATH_MAX = 160;
struct PathPoint { double z, m, a, we, wn, dz; };   // m: how much shorter the ground is than the way over it; dz the point's weight
struct Path { int n; double zTop, zLow, first; PathPoint k[PATH_MAX], top, low, over; };   // the lowest layer first, `first` m of it; over: a little over the low end
bool pathDown(const Column& c, double zTop, double zLow, Path* out);   // false if it does not go down

// A ray is its horizontal slowness, s/m, which every layer it crosses leaves as it was (Snell's law; counted on the
// ground, where the Earth is round). What carries it: how far, how long, and how far more for a little more slowness.
struct Carried { double x, y, t, dxx, dxy, dyy, fall; bool through; };   // m, s, m2/s; fall: the time's part that is the way down; through: false if it turns back up
Carried carry(const Path& p, double sx, double sy);
double slownessLimit(const Path& p, double ex, double ey);   // the most along the unit vector (ex, ey) that still goes through
bool aimAt(const Path& p, double x, double y, double* sx, double* sy, Carried* out);   // the ray that comes down x, y away; false in the sound's shadow

// The craft as the air feels it, at one moment.
struct Source {
    double z;              // m
    double ve, vn, vu;     // m/s over the ground, east, north, up
    double ae, an, au;     // m/s2: how those three change
    double lift[3];        // N: the air's push square to its path, east, north, up
    double thrust;         // N
};

// Its shape as sonic-boom theory has it (Carlson): an effective area growing to amax over le metres, k1 x + k2 x^2.
struct BoomShape { double amax, le, ratio, y0, impulse; };   // ratio: the area half way over amax; y0: where the F-function is nil, m; impulse: its area to there, m^1.5
BoomShape shapeOf(double amax, double le, double ratio);
double fOf(const BoomShape& b, double y);         // Whitham's F-function, m^0.5
double fArea(const BoomShape& b, double y);       // and its integral from the nose to y
double shapeFactor(const BoomShape& b, double length);   // Carlson's K_S
BoomShape craftShape(double mach, double qbar, double lift);   // this craft's, the lift's part toward the ray
bool exhaustShape(double thrust, double p, BoomShape* out);    // what its exhaust swells to in air of pressure p; false where that is nothing

// The shocks of that shape after an age: bow is F at the bow shock (Whitham's equal-area rule), lead how far it has run
// ahead of the nose's Mach line, length from bow to tail shock, m. An age is Whitham's k sqrt(r), m^0.5.
struct Shocks { double bow, lead, length; };
Shocks shocksOf(const BoomShape& b, double age, double body);
Shocks loudest(const BoomShape& craft, const BoomShape* exhaust, double age, double body);   // of the two that run together; exhaust may be null

// What reaches the end of a ray.
struct Heard {
    double close, curve;   // d(arrival) / d(leaving), and its rate, 1/s
    double focus;          // times stronger than from a craft flying straight and steady, both held at a fold
    double spread;         // m: the still-air distance that thins as much
    double dp;             // Pa, in free air: twice that at the ground
    double dur, lead;      // s: bow to tail shock; how much earlier than its sound the bow shock comes
    double az, el;         // rad: where it comes from
    double mach, age;
};
Heard hear(const Column& c, const Path& p, const Source& s, double sx, double sy, const Carried& r, bool loud = true);   // not loud: the rate, the spread and the way it comes from alone

// How flat a ray lies where it is flattest, if that is above the ground: its angle to the level, rad; a right angle for one
// that only steepens or comes in flattest at the ground itself.
double flattest(const Path& p, double sx, double sy);

// The ray the craft sends at an angle about its path, from straight down (0) to its right (+ pi/2): its slowness, and
// false if it does not go down or the craft is not past Mach 1. It may still turn back up on its way (carry).
bool coneRay(const Column& c, const Source& s, double around, double* sx, double* sy);

extern long long boomWatched;   // steps the observer has watched (boom.cpp), for tests; nothing in flight reads it

}   // namespace oc
