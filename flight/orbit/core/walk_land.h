// walk_land.h — the open world's floor as a walker and a ball meet it: the land the walk has been told, tile by tile
// (orbit_walk.h, oc_walk_tile), and the solid things in it, from any side. walk.cpp's own; nothing else includes it.
// MIT.
//
// Everything is measured on the floor: s, m of arc from spoke 0, by way of th = s / R; c along the axis; h over the
// floor. A thing is small beside the wheel, so round one the floor is taken as flat: over a house's 30 m the arc and
// its tangent are a hundredth of a millimetre apart.

#pragma once

#include "internal.h"
#include "orbit_walk.h"

#include <cmath>

namespace oc {
namespace land {

const double RF = OC_RING_FLOOR_M;
const double TILE_S = 2 * PI * RF / OC_WALK_TILES_ROUND, TILE_C = OC_RING_WIDTH_M / OC_WALK_TILES_ACROSS;   // m: a tile's sides
const int N = OC_WALK_TILE_N, KEPT = 7;                // KEPT by KEPT tiles are kept, each in the slot its numbers give
static_assert(OC_WALK_TILES_ROUND % KEPT == 0, "the slots must close round the ring");
const double DECK_MID = OC_DECK_ANGLE_DEG * D2R * RF, DECK_HALF = OC_DECK_ARC_M / 2;
const double QUAY = OC_WALK_WATER_M + 0.5;             // ground higher than this at the water's edge meets it in a wall

inline double turned(double a) {                       // into [-pi, pi)
    a = std::fmod(a + PI, 2 * PI);
    return (a < 0 ? a + 2 * PI : a) - PI;
}
inline double fromDeck(double th) { return RF * turned(th - DECK_MID / RF); }   // m of floor from the deck's middle
inline bool overDeck(double th) { return std::fabs(fromDeck(th)) <= DECK_HALF; }

// A solid thing, ready to be met: its turn worked out once.
struct Solid { int shape; double s, c, ct, st, a, b, h0, h1; };
inline Solid solid(int shape, double s, double c, double turn, double a, double b, double h0, double h1) {
    return {shape, s, c, std::cos(turn), std::sin(turn), a, b, h0, h1};
}

struct Tile {
    bool known;
    int i, j, n;                                       // which it is, and how many solids stand in it
    float dry[N + 1][N + 1], wet[N + 1][N + 1];        // the ground without its water, and the metres of water to the shore
    Solid solids[OC_WALK_TILE_SOLIDS];
};
Tile tiles[KEPT * KEPT];
int told = 0;                                          // tiles ever told: at nought the land is bare floor

inline Tile& slot(int i, int j) { return tiles[(i % KEPT) * KEPT + j % KEPT]; }

// The tile (th, c) is in, and where in it, 0 to N each way; null where it has not been told.
inline const Tile* tileAt(double th, double c, double* x, double* y) {
    const double s = (th < 0 ? th + 2 * PI : th) * RF;
    int i = (int)std::floor(s / TILE_S), j = (int)std::floor((c + OC_RING_WIDTH_M / 2) / TILE_C);
    if (j < 0) j = 0;
    if (j >= OC_WALK_TILES_ACROSS) j = OC_WALK_TILES_ACROSS - 1;
    *x = clampd((s / TILE_S - i) * N, 0, N);
    *y = clampd(((c + OC_RING_WIDTH_M / 2) / TILE_C - j) * N, 0, N);
    i = ((i % OC_WALK_TILES_ROUND) + OC_WALK_TILES_ROUND) % OC_WALK_TILES_ROUND;
    const Tile& t = slot(i, j);
    return t.known && t.i == i && t.j == j ? &t : nullptr;
}

inline double between(const float (&g)[N + 1][N + 1], double x, double y) {   // straight lines between the corners
    int i = (int)x, j = (int)y;
    if (i >= N) i = N - 1;
    if (j >= N) j = N - 1;
    const double u = x - i, v = y - j;
    return (g[i][j] * (1 - u) + g[i + 1][j] * u) * (1 - v) + (g[i][j + 1] * (1 - u) + g[i + 1][j + 1] * u) * v;
}

// What is underfoot, without the solids: known; dry, the ground were there no water; wet, m of water to the shore.
struct Ground { bool known; double dry, wet; };
inline Ground groundAt(double th, double c) {
    if (overDeck(th)) return {true, 0, -1e3};
    if (!told) return {true, 0, -1e3};
    double x, y;
    const Tile* t = tileAt(th, c, &x, &y);
    if (!t) return {false, 0, -1e3};
    return {true, between(t->dry, x, y), between(t->wet, x, y)};
}
inline double bed(double wet) { return std::fmax((double)OC_WALK_BED_LOW_M, OC_WALK_WATER_M - OC_WALK_BED_M - OC_WALK_BED_FALL * wet); }
inline double heightOf(const Ground& g) { return g.wet > 0 ? std::fmin(g.dry, bed(g.wet)) : g.dry; }   // of the ground, or the water's bed

// ---- meeting the solid things -------------------------------------------------------------------

// A body on or over the floor: an upright cylinder, its foot h up now and hWas a step ago. What stands in its way
// pushes it aside and takes the speed that drove it in, giving back bounce of it; what it was above is a floor under
// it, and so is what it can step up to; what it was beneath is a lid.
struct Body {
    double th, c, us, uc;        // where its middle is, and its speed along the floor: moved and changed by a meeting
    double h, hWas, rad, tall;
    double step, bounce;         // the highest edge it goes up without being stopped; the part of a blow it comes back with
    double top;                  // out: the highest thing under its middle that it stands or comes down on (start it at the ground)
    double lid;                  // out: the lowest thing over it (start it far up)
    bool bridged, struck;        // out: over a bridge; pushed aside by something
};

inline double crown(const Solid& k, double x) { return k.h0 + (k.h1 - k.h0) * std::fmax(0.0, 1 - (x / k.a) * (x / k.a)); }   // a bridge's way, x along it

inline void meet(Body& b, const Solid& k) {
    const double ds = RF * turned(b.th - k.s / RF), dc = b.c - k.c;
    const double x = ds * k.ct + dc * k.st, y = -ds * k.st + dc * k.ct;
    const double hw = k.shape == OC_SOLID_POST ? k.a : k.b;
    if (std::fabs(x) >= k.a + b.rad || std::fabs(y) >= hw + b.rad) return;
    const bool under = k.shape == OC_SOLID_POST ? x * x + y * y <= k.a * k.a : std::fabs(x) <= k.a && std::fabs(y) <= k.b;
    if (k.shape == OC_SOLID_BRIDGE) {   // a way to walk on: from under it a lid, from its level or over it a floor
        const double way = crown(k, x);
        if (!under) return;
        if (b.hWas + b.step >= way - 1e-9) { b.bridged = true; if (way > b.top) b.top = way; }
        else if (way - 0.4 < b.lid) b.lid = way - 0.4;
        return;
    }
    if (b.hWas + b.step >= k.h1 - 1e-9) {   // over it, or at a step's height: a floor, if under the body's middle
        if (under && k.h1 > b.top) b.top = k.h1;
        return;
    }
    if (b.hWas + b.tall <= k.h0 + 1e-9) {   // beneath it
        if (k.h0 < b.lid) b.lid = k.h0;
        return;
    }
    double nx, ny, push;
    if (k.shape == OC_SOLID_POST) {
        const double d = std::hypot(x, y);
        if (d >= k.a + b.rad) return;
        nx = d > 1e-9 ? x / d : 1;
        ny = d > 1e-9 ? y / d : 0;
        push = k.a + b.rad - d;
    } else {
        const double qx = clampd(x, -k.a, k.a), qy = clampd(y, -k.b, k.b), dx = x - qx, dy = y - qy, d = std::hypot(dx, dy);
        if (d >= b.rad) return;                      // past a corner
        if (d > 1e-9) { nx = dx / d; ny = dy / d; push = b.rad - d; }
        else {                                       // its middle is inside: out by the shortest way
            const double px = k.a - std::fabs(x), py = k.b - std::fabs(y);
            if (px < py) { nx = x < 0 ? -1 : 1; ny = 0; push = px + b.rad; }
            else { nx = 0; ny = y < 0 ? -1 : 1; push = py + b.rad; }
        }
    }
    const double ns = nx * k.ct - ny * k.st, nc = nx * k.st + ny * k.ct, into = b.us * ns + b.uc * nc;
    b.th += ns * push / RF;
    b.c += nc * push;
    b.struck = true;
    if (into < 0) { b.us -= (1 + b.bounce) * into * ns; b.uc -= (1 + b.bounce) * into * nc; }
}

// The told land's solids where the body is: on the flight deck too, whose fences and crates the page tells (walk-land.js,
// deckSolids); its hangar, its mast and its gates are the core's own (deckBoxes, walk.cpp).
inline void meetTold(Body& b) {
    double x, y;
    const Tile* t = tileAt(b.th, b.c, &x, &y);
    if (!t) return;
    for (int k = 0; k < t->n; ++k) meet(b, t->solids[k]);
}

// The shore: back from a quay's rail, or from water deeper than a walker wades, along the way the water shoals. A
// bridge is over it all.
inline void keepAshore(Body& b, double wadeTo) {
    if (b.bridged) return;
    const Ground g = groundAt(b.th, b.c);
    const double most = g.dry > QUAY ? -OC_WALK_RAIL_M : wadeTo;
    if (g.wet <= most) return;
    const double e = 0.5;
    const double gs = (groundAt(b.th + e / RF, b.c).wet - groundAt(b.th - e / RF, b.c).wet) / (2 * e), gc = (groundAt(b.th, b.c + e).wet - groundAt(b.th, b.c - e).wet) / (2 * e);
    const double g2 = gs * gs + gc * gc;
    if (g2 < 1e-4) return;      // the middle of a wide water: nowhere is nearer
    const double k = std::fmin(g.wet - most, 1.0) / g2, m = std::sqrt(g2), ns = -gs / m, nc = -gc / m, into = b.us * ns + b.uc * nc;
    b.th -= k * gs / RF;
    b.c -= k * gc;
    b.struck = true;
    if (into < 0) { b.us -= (1 + b.bounce) * into * ns; b.uc -= (1 + b.bounce) * into * nc; }
}

}   // namespace land
}   // namespace oc
