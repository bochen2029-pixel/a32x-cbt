// ring_wind.cpp — a wind over the open Ring's floor (orbit_ring_air.h, oc_ring_wind), off unless set: the layer's own
// motion in the Ring's turning frame, a function of the place on the floor, the height and the time, made from a seed.
// ring_air.cpp adds it to the air's velocity where the air is asked for, so that whatever feels the air feels it moving.
//
// Two parts, and each is a flow such a layer could have: as much air comes into any place as leaves it, none goes through
// the floor or a rim wall, and it meets itself after once round.
//   the breeze  along the band, one way or the other by the seed, wandering between the walls in bends a few
//               kilometres long that drift and change over tens of minutes: a stream function that is constant along
//               each wall. Its speed grows with height by the logarithmic law over ROUGH, from nothing at the floor.
//   the gusts   a sum of MODES eddies from 300 m to 12 m across, their shares von Karman's spectrum for a length of 30 m,
//               about the layer's depth; each a standing wave across the band and up, so that at the walls and the
//               floor it runs along them, and carried along by the breeze (Taylor's hypothesis), fading and growing.
// At strength 1 a gentle breeze, 2 to 3.5 m/s 10 m up before its bends, and gusts of half a metre a second (one standard
// deviation). Every number is this sketch's, and none describes any real place's weather. MIT.

#include "internal.h"

#include <cmath>
#include <cstdint>

namespace oc {

namespace {

const double R = OC_RING_FLOOR_M, WIDE = OC_RING_WIDTH_M - 2 * OC_RING_WALL_M;   // m between the walls' inner faces
const double ROUGH = 0.1;                      // m: the roughness of a low town
const double H10 = 10.0;                       // m: where the breeze is reckoned
const int BENDS = 3, MODES = 24;
const double GUST = 0.5, GUST_L = 30.0;        // m/s and m, at strength 1
const double LONGEST = 300.0, SHORTEST = 12.0; // m

struct Bend { int n; double a, phase, nu; };                   // waves round the Ring, m/s across at its middle, rad, rad/s
struct Mode { int n; double kc, kh, es, ec, eh, phase, nu; };  // waves round the Ring, rad/m, m/s, rad, rad/s

struct Day {   // what the seed makes, worked out once for each: a cache of it, not state
    bool valid;
    unsigned seed;
    double breeze;   // m/s along the floor, + spinward
    Bend bends[BENDS];
    Mode modes[MODES];
} day;

uint64_t mix(uint64_t z) {   // SplitMix64 (Steele, Lea and Flood 2014)
    z += 0x9e3779b97f4a7c15ULL;
    z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL;
    z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL;
    return z ^ (z >> 31);
}
struct Draws {
    uint64_t z;
    double u() { z = mix(z); return (z >> 11) * (1.0 / 9007199254740992.0); }   // [0, 1)
    double in(double a, double b) { return a + (b - a) * u(); }
    double sign() { return u() < 0.5 ? -1 : 1; }
};

void makeDay(unsigned seed) {
    Draws d{mix(0x0b3e52e0f11a7e55ULL ^ (uint64_t)seed)};
    day.seed = seed;
    day.breeze = d.sign() * d.in(2.0, 3.5);
    const double lo[BENDS] = {5, 10, 17}, hi[BENDS] = {9, 16, 27};
    for (int i = 0; i < BENDS; ++i) day.bends[i] = {(int)std::floor(d.in(lo[i], hi[i] + 1)), d.in(0.3, 0.7), d.in(0, 2 * PI), d.sign() * 2 * PI / d.in(600, 1800)};
    // the gusts: a mode in each of MODES shells of wave number, evenly in its logarithm, its share von Karman's
    const double k0 = 2 * PI / LONGEST, ratio = LONGEST / SHORTEST;
    double share[MODES], sum = 0;
    for (int i = 0; i < MODES; ++i) {
        const double a = k0 * std::pow(ratio, (double)i / MODES), b = k0 * std::pow(ratio, (double)(i + 1) / MODES), x = 1.339 * GUST_L * std::sqrt(a * b);
        share[i] = x * x * x * x / std::pow(1 + x * x, 17.0 / 6.0) * (b - a);
        sum += share[i];
    }
    for (int i = 0; i < MODES; ++i) {
        Mode& m = day.modes[i];
        const double k = k0 * std::pow(ratio, (i + d.u()) / MODES);
        const double cz = d.in(-1, 1), az = d.in(0, 2 * PI), sz = std::sqrt(1 - cz * cz);
        m.n = (int)std::lround(k * sz * std::cos(az) * R);                              // whole waves once round
        m.kc = std::lround(k * sz * std::sin(az) * WIDE / PI) * PI / WIDE;              // whole half waves from wall to wall
        m.kh = k * cz;
        // u_s = 4 a es cos(alpha) cos(kc y) cos(kh h), u_c = 4 a ec sin(alpha) sin(kc y) cos(kh h), u_h = 4 a eh sin(alpha)
        // cos(kc y) sin(kh h), alpha = n th + ..., y from one wall: nothing across at the walls or up at the floor; and no
        // more comes in than goes out when (es, ec, eh) is square to (-n / R, kc, kh)
        const V3 q{-m.n / R, m.kc, m.kh};
        const V3 along = norm(q) > 0 ? unit(q) : V3{1, 0, 0}, other = std::fabs(along.z) < 0.9 ? V3{0, 0, 1} : V3{1, 0, 0};
        const V3 e1 = unit(cross(along, other)), e2 = cross(along, e1);
        const double turn = d.in(0, 2 * PI), a = 4 * GUST * std::sqrt(1.5 * share[i] / sum);   // each part's variance away from floor and walls sums to GUST squared
        const V3 e = (e1 * std::cos(turn) + e2 * std::sin(turn)) * a;
        m.es = e.x;
        m.ec = e.y;
        m.eh = e.z;
        m.phase = d.in(0, 2 * PI);
        m.nu = d.sign() * d.in(0.5, 1.5) * GUST * std::pow(k * GUST_L, 2.0 / 3.0) / GUST_L;    // an eddy turns over at its own speed over its size
    }
    day.valid = true;
}

}   // namespace

V3 ringWindAt(const RingAirState& w, double th, double c, double h, double t) {
    if (!(w.wind > 0) || !(std::fabs(c) <= OC_RING_WIDTH_M / 2)) return {0, 0, 0};
    c = clampd(c, -WIDE / 2, WIDE / 2);   // along the flight deck, whose walls stand back: as at the others' faces
    if (!day.valid || day.seed != w.windSeed) makeDay(w.windSeed);
    h = std::fmax(h, 0.0);
    // the breeze: the stream function breeze c + cos(pi c / WIDE) sum of a (R / n) sin(n th + ...), times the log law
    const double grow = std::log(h / ROUGH + 1) / std::log(H10 / ROUGH + 1), cc = std::cos(PI * c / WIDE), sc = std::sin(PI * c / WIDE);
    double along = day.breeze, across = 0, up = 0;
    for (const Bend& b : day.bends) {
        const double p = b.n * th + b.phase + b.nu * t;
        along -= b.a * R / b.n * (PI / WIDE) * sc * std::sin(p);
        across -= b.a * cc * std::cos(p);
    }
    along *= grow;
    across *= grow;
    for (const Mode& m : day.modes) {
        const double p = m.n * th - m.n / R * day.breeze * t + m.phase + m.nu * t, sp = std::sin(p), cp = std::cos(p);
        const double y = m.kc * (c + WIDE / 2), cy = std::cos(y), sy = std::sin(y), ch = std::cos(m.kh * h), sh = std::sin(m.kh * h);
        along += m.es * cp * cy * ch;
        across += m.ec * sp * sy * ch;
        up += m.eh * sp * cy * sh;
    }
    // Reckoned on the floor laid out flat. On the round one the air h up goes round in a shorter way, (R - h) / R of the
    // floor's, so as much comes to any place as leaves it when what goes across and up is greater by as much.
    const double round = R / (R - h);
    return V3{along, across * round, up * round} * w.wind;
}

}   // namespace oc

using namespace oc;

extern "C" {

void oc_ring_wind(unsigned seed, double strength) {
    if (!(strength >= 0 && strength <= OC_RING_WIND_MAX)) return;   // refused, not clamped: what is not a number fails both
    g.ringAir.windSeed = seed;
    g.ringAir.wind = strength;
    writeOut();
}

void oc_ring_wind_at(double s, double c, double h, double* w3) {
    w3[0] = w3[1] = w3[2] = 0;
    if (!ringOpen(g) || !std::isfinite(s) || !std::isfinite(c) || !(h < OC_AIR_TOP_M)) return;
    const V3 w = ringWindAt(g.ringAir, OC_DECK_ANGLE_DEG * D2R + s / R, c, h, timeOf(g));
    w3[0] = w.x;
    w3[1] = w.y;
    w3[2] = w.z;
}

}   // extern "C"
