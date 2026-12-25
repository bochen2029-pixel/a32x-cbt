// Shapes.cpp - see Bridge/Shapes.h. MIT.

#include "Bridge/Shapes.h"

#include "Bridge/Frames.h"
#include "Bridge/Readouts.h"

#include <algorithm>
#include <cstdlib>
#include <functional>

#include "../Quiet.h"

namespace rtr {

namespace {

constexpr double TAU = 2 * PI_D;

// ---- building ----

int put(Shape* s, Vec3 at, Vec3 normal, Vec2 uv = {}) {
    s->at.push_back(at);
    s->normal.push_back(normal);
    s->uv.push_back(uv);
    return (int)s->at.size() - 1;
}

// a triangle, turned so that it faces the way its corners' normals point; none where two of its corners are one place,
// as they are where a surface comes to a point
void face(Shape* s, int a, int b, int c) {
    const Vec3 n = cross(s->at[(size_t)b] - s->at[(size_t)a], s->at[(size_t)c] - s->at[(size_t)a]);
    if (length(n) < 1e-6) return;
    if (dot(n, s->normal[(size_t)a] + s->normal[(size_t)b] + s->normal[(size_t)c]) < 0) std::swap(b, c);
    s->triangles.insert(s->triangles.end(), {a, b, c});
}

// a flat four-sided face, its corners in order round it, facing n; both sides of it where `both`
void quad(Shape* s, Vec3 a, Vec3 b, Vec3 c, Vec3 d, Vec3 n, bool both = false) {
    for (int k = 0; k < (both ? 2 : 1); ++k) {
        const Vec3 m = k ? -n : n;
        const int i = put(s, a, m, {0, 0}), j = put(s, b, m, {1, 0}), l = put(s, c, m, {1, 1}), o = put(s, d, m, {0, 1});
        face(s, i, j, l);
        face(s, i, l, o);
    }
}

// a box from its middle, its three half-edges as vectors
void box(Shape* s, Vec3 mid, Vec3 x, Vec3 y, Vec3 z) {
    const Vec3 e[3] = {x, y, z};
    for (int k = 0; k < 3; ++k) {
        const Vec3 u = e[(k + 1) % 3], v = e[(k + 2) % 3];
        for (int sign = -1; sign <= 1; sign += 2) {
            const Vec3 c = mid + e[k] * sign;
            quad(s, c - u - v, c + u - v, c + u + v, c - u + v, unit(e[k] * sign));
        }
    }
}

// a surface over a grid of (u, v), each 0 to 1, its normal given with it
void sheet(Shape* s, int nu, int nv, const std::function<void(double, double, Vec3*, Vec3*)>& at) {
    const int first = (int)s->at.size();
    for (int i = 0; i <= nu; ++i) for (int j = 0; j <= nv; ++j) {
        Vec3 p, n;
        const double u = (double)i / nu, v = (double)j / nv;
        at(u, v, &p, &n);
        put(s, p, n, {u, v});
    }
    for (int i = 0; i < nu; ++i) for (int j = 0; j < nv; ++j) {
        const int a = first + i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1;
        face(s, a, b, c);
        face(s, b, c, d);
    }
}

Shape named(const char* name, Vec3 colour, double roughness = 0.6, double metallic = 0) {
    Shape s;
    s.name = name;
    s.colour = colour;
    s.roughness = roughness;
    s.metallic = metallic;
    return s;
}

const Vec3 WHITE{0.72, 0.73, 0.74}, DARK{0.05, 0.05, 0.055}, METAL{0.32, 0.34, 0.37}, GRASS{0.09, 0.16, 0.06}, DECKING{0.09, 0.095, 0.1}, HULL{0.45, 0.46, 0.48}, PAINT{0.8, 0.8, 0.78};

// ---- the Ring's actor: X its ref, Y ref x axis, Z the axis; the way out at angle a is (sin a, cos a, 0) ----

Vec3 onRing(double r, double a, double y) { return Vec3{r * std::sin(a), r * std::cos(a), y} * CM; }
Vec3 outRing(double a) { return {std::sin(a), std::cos(a), 0}; }
Vec3 roundRing(double a) { return {std::cos(a), -std::sin(a), 0}; }

// part of a cylinder about the axis, seen from inside it (facing in) or outside
void band(Shape* s, double r, double a0, double a1, double y0, double y1, bool in, int around = 720) {
    const int n = std::max(2, (int)std::ceil(around * (a1 - a0) / TAU));
    sheet(s, n, 1, [&](double u, double v, Vec3* p, Vec3* m) {
        const double a = a0 + (a1 - a0) * u;
        *p = onRing(r, a, y0 + (y1 - y0) * v);
        *m = outRing(a) * (in ? -1.0 : 1.0);
    });
}
// a flat ring across the axis
void disc(Shape* s, double r0, double r1, double y, double up, double a0 = 0, double a1 = TAU, int around = 720) {
    const int n = std::max(8, (int)std::ceil(around * (a1 - a0) / TAU));
    sheet(s, n, 1, [&](double u, double v, Vec3* p, Vec3* m) {
        *p = onRing(r0 + (r1 - r0) * v, a0 + (a1 - a0) * u, y);
        *m = {0, 0, up};
    });
}

// ---- the craft's plan: the half-width at x, a slender delta 34 m long and 18 across (the core's SPAN) ----

double halfWidth(double x) {
    if (x > 7) return 2.7 * std::sqrt(std::fmax(0, (16 - x) / 9));
    return x > -12.5 ? 2.7 + (7 - x) / 19.5 * 6.3 : 9;
}
double topAt(double x, double z) {   // over the belly, which is flat a metre under the centre line
    const double w = halfWidth(x), body = 2.6 * std::sqrt(std::fmax(0, 1 - std::pow(std::fmin(1, std::fabs(z) / 2.7), 2.4))) * (x > 7 ? std::pow(std::fmax(0, (16 - x) / 9), 0.6) : 1);
    const double wing = 0.6 * std::sqrt(std::fmax(0, 1 - std::fabs(z) / std::fmax(w, 1e-6))) * (x > -15.5 ? 1 : 0.4);
    return -1 + std::fmax(body, wing);
}
Vec3 onCraft(double forward, double right, double up) { return Vec3{forward, right, up} * CM; }

double runwayAcross() { return 150 * 0.3048 / 2; }        // half of its 150 ft
constexpr double RUNWAY_M = 13400 * 0.3048;               // OurAirports' length (docs/provenance.md, 1f)
constexpr double RUNWAY_HDG = 180.3 * RAD;

// a place on the sphere, `along` the runway from the 17C end and `right` of its centreline, `up` over the ground
Vec3 onField(double along, double right, double up) {
    const Vec3 way{std::sin(RUNWAY_HDG), std::cos(RUNWAY_HDG), 0}, across{std::cos(RUNWAY_HDG), -std::sin(RUNWAY_HDG), 0};
    const Vec3 on = groundUnder(way * along + across * right);
    return toWorld(on + verticalAt(on) * up);
}

void stripe(Shape* s, double along0, double along1, double right0, double right1, double up) {
    const int n = std::max(1, (int)std::ceil((along1 - along0) / 50));   // short enough to lie on the sphere: 0.05 mm under it
    sheet(s, n, 1, [&](double u, double v, Vec3* p, Vec3* m) {
        *p = onField(along0 + (along1 - along0) * u, right0 + (right1 - right0) * v, up);
        *m = {0, 0, 1};
    });
}

// the ground's circles: 40 m from the point, and each a tenth as far again out to the other side of the Earth
std::vector<double> circles() {
    std::vector<double> arcs;
    for (double d = 40; d < PI_D * EARTH_M * 0.97; d *= 1.1) arcs.push_back(d);
    return arcs;
}

}   // namespace

// ---- the ground ----

Shape groundShape(int around) {
    Shape s = named("ground", {0.05, 0.08, 0.10}, 0.9);
    const auto at = [&](double arc, double a) {
        const double th = arc / EARTH_M;
        // 1 - cos written as 2 sin^2 (half), which keeps its digits a hand's breadth from the origin
        const double h = std::sin(th / 2);
        return Vec3{EARTH_M * std::sin(th) * std::cos(a), EARTH_M * std::sin(th) * std::sin(a), -2 * EARTH_M * h * h} * CM;
    };
    const auto up = [&](double arc, double a) { const double th = arc / EARTH_M; return Vec3{std::sin(th) * std::cos(a), std::sin(th) * std::sin(a), std::cos(th)}; };
    const std::vector<double> arcs = circles();
    put(&s, {0, 0, 0}, {0, 0, 1});
    for (double d : arcs) for (int k = 0; k < around; ++k) {
        const double a = TAU * k / around;
        put(&s, at(d, a), up(d, a), {d * std::cos(a) / EARTH_M, d * std::sin(a) / EARTH_M});
    }
    const int last = put(&s, {0, 0, -2 * EARTH_M * CM}, {0, 0, -1});
    for (int k = 0; k < around; ++k) {
        const int k1 = (k + 1) % around;
        face(&s, 0, 1 + k, 1 + k1);
        for (int i = 0; i + 1 < (int)arcs.size(); ++i) {
            const int a = 1 + i * around + k, b = 1 + i * around + k1, c = a + around, d = b + around;
            face(&s, a, b, c);
            face(&s, b, c, d);
        }
        const int end = 1 + ((int)arcs.size() - 1) * around;
        face(&s, last, end + k, end + k1);
    }
    return s;
}

double groundSag(double arc, int around) {
    // the middle of a facet: half a circle's step out and half a sector's round, on the chords of both
    double worst = 0, was = 0;
    for (double d : circles()) {
        const double step = (d - was) / EARTH_M, round = TAU / around * std::sin(d / EARTH_M);
        worst = std::fmax(worst, EARTH_M * (step * step + round * round) / 8);
        if (d >= arc) break;
        was = d;
    }
    return worst;
}

std::vector<Shape> runwayShapes() {
    Shape land = named("field", GRASS, 0.95), road = named("runway", {0.055, 0.055, 0.058}, 0.85), paint = named("markings", PAINT, 0.7);
    const double half = runwayAcross();
    stripe(&land, -600, RUNWAY_M + 600, -400, 400, 0.02);
    stripe(&road, 0, RUNWAY_M, -half, half, 0.05);
    // a precision runway's paint, from both ends: the threshold's bars, the centreline's stripes, the edges' lines, the
    // aiming points (FAA AC 150/5340-1, as flight/web's drawing of the field has them)
    const double top = 0.08;
    for (int end = 0; end < 2; ++end) {
        const auto along = [&](double d) { return end ? RUNWAY_M - d : d; };
        const auto bar = [&](double d0, double d1, double r0, double r1) { stripe(&paint, std::fmin(along(d0), along(d1)), std::fmax(along(d0), along(d1)), r0, r1, top); };
        for (int k = 0; k < 6; ++k) for (int side = -1; side <= 1; side += 2) {
            const double r = 1.75 + k * 3.5;
            bar(6, 51.7, std::fmin(side * r, side * (r + 1.75)), std::fmax(side * r, side * (r + 1.75)));
        }
        for (int side = -1; side <= 1; side += 2) bar(311, 356.7, std::fmin(side * 11.0, side * 20.1), std::fmax(side * 11.0, side * 20.1));
    }
    for (double d = 85; d + 36.6 < RUNWAY_M - 60; d += 61) stripe(&paint, d, d + 36.6, -0.46, 0.46, top);
    for (int side = -1; side <= 1; side += 2) stripe(&paint, 0, RUNWAY_M, std::fmin(side * (half - 0.9), side * half), std::fmax(side * (half - 0.9), side * half), top);
    return {land, road, paint};
}

std::vector<Shape> towerShapes(const Snapshot& s) {
    Shape walls = named("towers", {0.23, 0.25, 0.27}, 0.55);
    for (int i = 0; i < s.towers; ++i) {
        const double* t = s.tower[i];
        const double x = t[OC_TOWER_EAST], y = t[OC_TOWER_NORTH], c = std::cos(t[OC_TOWER_TURN]), n = std::sin(t[OC_TOWER_TURN]);
        // from the ground, which falls away from the start point's level, and a little under it, to the roof
        const double ground = -(x * x + y * y) / (2 * EARTH_M), top = ground + t[OC_TOWER_TALL], foot = ground - 3;
        const Vec3 along = toWorld({c, n, 0}) * (t[OC_TOWER_WIDE] / 2), across = toWorld({-n, c, 0}) * (t[OC_TOWER_DEEP] / 2), up = Vec3{0, 0, CM} * ((top - foot) / 2);
        box(&walls, toWorld({x, y, (top + foot) / 2}), along, across, up);
    }
    return {walls};
}

// ---- the craft ----

std::vector<Shape> plainCraft() {
    Shape top = named("skin", WHITE, 0.42, 0.05), belly = named("tiles", DARK, 0.85), glass = named("windows", {0.005, 0.008, 0.012}, 0.05), metal = named("bells", {0.05, 0.052, 0.06}, 0.35, 0.9), gear = named("gear", METAL, 0.4, 0.7), tyre = named("tyres", {0.012, 0.012, 0.012}, 0.9);
    const auto skin = [&](Shape* s, bool over) {
        sheet(s, 64, 40, [&](double u, double v, Vec3* p, Vec3* n) {
            const double x = 16 - 32 * std::pow(u, 1.2), w = std::fmax(1e-3, halfWidth(x)), k = std::sin(PI_D * (v - 0.5));   // closer together at the edges
            const auto at = [&](double x1, double k1) { const double z = k1 * std::fmax(1e-3, halfWidth(x1)); return onCraft(x1, z, over ? topAt(x1, z) : -1.0); };
            *p = at(x, k);
            const double e = 0.02;
            const Vec3 du = at(std::fmax(-16, x - e), k) - at(std::fmin(15.99, x + e), k), dv = at(x, std::fmin(1, k + e / w)) - at(x, std::fmax(-1, k - e / w));
            Vec3 m = cross(du, dv);
            if ((m.z < 0) == over) m = -m;
            *n = unit(m, {0, 0, over ? 1.0 : -1.0});
        });
    };
    skin(&top, true);
    skin(&belly, false);
    // the base at the tail
    for (int i = 0; i < 20; ++i) {
        const double z0 = -9 + 0.9 * i, z1 = z0 + 0.9;
        quad(&belly, onCraft(-16, z0, -1), onCraft(-16, z1, -1), onCraft(-16, z1, topAt(-16, z1)), onCraft(-16, z0, topAt(-16, z0)), {-1, 0, 0});
    }
    // two fins, canted out
    for (int side = -1; side <= 1; side += 2) {
        const Vec3 foot = onCraft(0, side * 2.05, 1.2), rise = unit(Vec3{0, side * 0.37, 0.93}), thick = cross(Vec3{1, 0, 0}, rise) * (0.16 * CM);
        const Vec3 a = foot + onCraft(-7.2, 0, 0), b = foot + onCraft(-12.9, 0, 0) + rise * (4.6 * CM), c = foot + onCraft(-15.3, 0, 0) + rise * (4.6 * CM), d = foot + onCraft(-15.9, 0, 0), n = unit(thick);
        quad(&top, a + thick, b + thick, c + thick, d + thick, n);
        quad(&top, a - thick, b - thick, c - thick, d - thick, -n);
        const auto edge = [&](Vec3 p, Vec3 q) { const Vec3 mid = (a + b + c + d) * 0.25; Vec3 m = unit(cross(q - p, n)); if (dot(m, p - mid) < 0) m = -m; quad(&top, p + thick, q + thick, q - thick, p - thick, m); };
        edge(a, b); edge(b, c); edge(c, d);
    }
    // the cockpit's windows, a hand's breadth proud of the skin; the eye is behind them (Cameras.h)
    for (int side = -1; side <= 1; side += 2) {
        const double z0 = side * 0.06, z1 = side * 1.3;
        quad(&glass, onCraft(12.6, z0, topAt(12.6, z0) + 0.04), onCraft(12.6, z1, topAt(12.6, z1) + 0.04), onCraft(11.0, z1, topAt(11.0, z1) + 0.04), onCraft(11.0, z0, topAt(11.0, z0) + 0.04), unit(Vec3{0.35, side * 0.2, 0.9}));
    }
    // the drive's two bells, open aft
    for (int side = -1; side <= 1; side += 2)
        for (int in = 0; in < 2; ++in)
            sheet(&metal, 8, 24, [&](double u, double v, Vec3* p, Vec3* n) {
                const double r = 0.42 + 0.66 * std::pow(u, 0.62) - (in ? 0.03 : 0), a = TAU * v;
                *p = onCraft(-16.3 - 2 * u, side * 1.35 + r * std::cos(a), 0.05 + r * std::sin(a));
                *n = Vec3{0, std::cos(a), std::sin(a)} * (in ? -1.0 : 1.0);
            });
    // the gear, its wheels touching where the core's legs do: body (10, 0, 3) and (-3, +-3.5, 3) (internal.h, GEAR)
    const double legs[3][3] = {{10, 0, 0.45}, {-3, -3.5, 0.55}, {-3, 3.5, 0.55}};
    for (const double* l : legs) {
        const double axle = -3 + l[2];
        box(&gear, onCraft(l[0], l[1], (axle - 1) / 2), onCraft(0.13, 0, 0), onCraft(0, 0.13, 0), onCraft(0, 0, (-1 - axle) / 2));
        for (int side = -1; side <= 1; side += 2) {
            const double y = l[1] + side * 0.28;
            sheet(&tyre, 20, 1, [&](double u, double v, Vec3* p, Vec3* n) {
                const double a = TAU * u;
                *p = onCraft(l[0] + l[2] * std::cos(a), y + (v - 0.5) * 0.32, axle + l[2] * std::sin(a));
                *n = {std::cos(a), 0, std::sin(a)};
            });
            for (int f = -1; f <= 1; f += 2) {
                const Vec3 n{0, (double)f, 0};
                const int mid = put(&tyre, onCraft(l[0], y + f * 0.16, axle), n);
                for (int k = 0; k < 20; ++k) {
                    const double a = TAU * k / 20, b = TAU * (k + 1) / 20;
                    const int p = put(&tyre, onCraft(l[0] + l[2] * std::cos(a), y + f * 0.16, axle + l[2] * std::sin(a)), n), q = put(&tyre, onCraft(l[0] + l[2] * std::cos(b), y + f * 0.16, axle + l[2] * std::sin(b)), n);
                    face(&tyre, mid, p, q);
                }
            }
        }
    }
    // the docking probe on the nose, its head where the core has it
    sheet(&metal, 1, 16, [&](double u, double v, Vec3* p, Vec3* n) {
        const double a = TAU * v;
        *p = onCraft(15.6 + (OC_DOCK_PROBE_M - 15.6) * u, 0.12 * std::cos(a), 0.12 * std::sin(a));
        *n = {0, std::cos(a), std::sin(a)};
    });
    return {top, belly, glass, metal, gear, tyre};
}

// ---- the Ring ----

std::vector<Shape> plainRing(bool open) {
    const double half = OC_RING_WIDTH_M / 2, wall = 30, inner = half - wall, mid = OC_DECK_ANGLE_DEG * RAD, reach = OC_DECK_ARC_M / 2 / OC_RING_FLOOR_M;
    const double hub = OC_HUB_RADIUS_M, port = OC_HUB_PORT_M, sector = TAU / OC_RING_SPOKES;
    Shape land = named("land", GRASS, 0.95), deck = named("deck", DECKING, 0.65, 0.3), hull = named("hull", HULL, 0.5, 0.2), rim = named("walls", {0.36, 0.37, 0.39}, 0.55, 0.15), truss = named("spokes", WHITE, 0.5, 0.4), core = named("hub", {0.55, 0.56, 0.58}, 0.45, 0.2),
          mouth = named("port", {0.25, 0.7, 0.9}, 0.3, 0.2), key = named("key", {0.9, 0.35, 0.02}, 0.5), roof = named("roof", {0.10, 0.13, 0.17}, 0.15, 0.1), pad = named("pads", PAINT, 0.7);
    mouth.glow = {0.1, 0.45, 0.6};

    band(&land, OC_RING_FLOOR_M, mid + reach, mid - reach + TAU, -inner, inner, true);
    band(&deck, OC_RING_FLOOR_M, mid - reach, mid + reach, -half, half, true, 2880);
    band(&hull, OC_RING_HULL_M, 0, TAU, -half, half, false);
    for (int side = -1; side <= 1; side += 2) {
        disc(&hull, OC_RING_RIM_M, OC_RING_HULL_M, side * half, side);
        disc(&rim, OC_RING_RIM_M, OC_RING_FLOOR_M, side * inner, -side, mid + reach, mid - reach + TAU);
        disc(&rim, OC_RING_RIM_M, OC_RING_FLOOR_M, side * half, -side, mid - reach, mid + reach, 2880);
        band(&rim, OC_RING_RIM_M, mid + reach, mid - reach + TAU, side > 0 ? inner : -half, side > 0 ? half : -inner, true);   // the thick walls' tops
    }
    // the pads: a disc apiece, and a ring round each at the tolerance's radius
    for (int k = 0; k < OC_DECK_PADS; ++k) {
        const double a = mid + (k - (OC_DECK_PADS - 1) / 2.0) * OC_DECK_PAD_SPACING_M / OC_RING_FLOOR_M, r = OC_RING_FLOOR_M - 0.06;
        const auto on = [&](double d, double t) { return onRing(r, a + d * std::cos(t) / OC_RING_FLOOR_M, d * std::sin(t)); };
        for (const Vec2 edge : {Vec2{OC_DECK_PAD_RADIUS_M - 1.1, OC_DECK_PAD_RADIUS_M}, Vec2{OC_DECK_TOL_OFF_M - 0.3, OC_DECK_TOL_OFF_M + 0.3}})
            sheet(&pad, 48, 1, [&](double u, double v, Vec3* p, Vec3* n) { *p = on(edge.x + (edge.y - edge.x) * v, TAU * u); *n = -outRing(a); });
    }
    for (int k = 0; k < OC_RING_SPOKES; ++k) {
        const double a = k * sector, r0 = hub, r1 = open ? OC_YOKE_R0_M : OC_RING_ROOF_M, s = OC_RING_SPOKE_M / 2;
        box(&truss, onRing((r0 + r1) / 2, a, 0), outRing(a) * ((r1 - r0) / 2 * CM), roundRing(a) * (s * CM), Vec3{0, 0, s * CM});
        if (open) box(&truss, onRing((OC_YOKE_R0_M + OC_YOKE_R1_M) / 2, a, 0), outRing(a) * ((OC_YOKE_R1_M - OC_YOKE_R0_M) / 2 * CM), roundRing(a) * (OC_YOKE_HALF_M * CM), Vec3{0, 0, half * CM});
        const double b = a + sector / 2;   // a radiator midway to the next
        box(&core, onRing((OC_RADIATOR_R0_M + OC_RADIATOR_R1_M) / 2, b, (OC_RADIATOR_Y0_M + OC_RADIATOR_Y1_M) / 2), outRing(b) * ((OC_RADIATOR_R1_M - OC_RADIATOR_R0_M) / 2 * CM), roundRing(b) * (OC_RADIATOR_THICK_M / 2 * CM),
            Vec3{0, 0, (OC_RADIATOR_Y1_M - OC_RADIATOR_Y0_M) / 2 * CM});
    }
    if (!open) {
        band(&roof, OC_RING_ROOF_M, mid + reach, mid - reach + TAU, -inner, inner, false);   // seen from the hub; from under it the sky shows
        for (int side = -1; side <= 1; side += 2) {   // the bulkheads at the deck's ends
            const double a = mid + side * (reach + OC_DECK_BULKHEAD_M / 2 / OC_RING_FLOOR_M);
            box(&rim, onRing((OC_RING_ROOF_M + OC_RING_FLOOR_M) / 2, a, 0), outRing(a) * ((OC_RING_FLOOR_M - OC_RING_ROOF_M) / 2 * CM), roundRing(a) * (OC_DECK_BULKHEAD_M / 2 * CM), Vec3{0, 0, half * CM});
        }
    }
    band(&core, hub, 0, TAU, -port, port, false, 96);
    band(&core, OC_HUB_COLLAR_M, 0, TAU, -OC_HUB_COLLAR_HALF_M, OC_HUB_COLLAR_HALF_M, false, 96);
    for (int side = -1; side <= 1; side += 2) {
        disc(&core, 0, hub, side * port, side, 0, TAU, 96);
        disc(&core, hub, OC_HUB_COLLAR_M, side * OC_HUB_COLLAR_HALF_M, side, 0, TAU, 96);
    }
    // the port, at -axis: a ring of light round it, and the key toward ref, which a craft's roof lines up with
    disc(&mouth, 18, 20, -port - 0.3, -1, 0, TAU, 96);
    disc(&mouth, 0.3, 1.2, -port - 0.3, -1, 0, TAU, 48);
    quad(&key, onRing(3, PI_D / 2 - 0.25, -port - 0.35), onRing(17, PI_D / 2 - 0.044, -port - 0.35), onRing(17, PI_D / 2 + 0.044, -port - 0.35), onRing(3, PI_D / 2 + 0.25, -port - 0.35), {0, 0, -1});
    std::vector<Shape> all = {land, deck, hull, rim, truss, core, mouth, key, pad};
    if (!open) all.push_back(roof);
    return all;
}

std::vector<Shape> plainMast() {
    Shape s = named("mast", METAL, 0.5, 0.5);
    band(&s, OC_MAST_RADIUS_M, 0, TAU, OC_HUB_PORT_M, OC_HUB_PORT_M + OC_MAST_M, false, 24);
    band(&s, OC_MAST_FOOT_RADIUS_M, 0, TAU, OC_HUB_PORT_M, OC_HUB_PORT_M + OC_MAST_FOOT_M, false, 32);
    disc(&s, 0, OC_MAST_FOOT_RADIUS_M, OC_HUB_PORT_M + OC_MAST_FOOT_M, 1, 0, TAU, 32);
    return {s};
}

std::vector<Shape> plainWings() {
    Shape cells = named("cells", {0.012, 0.022, 0.07}, 0.2, 0.3), spar = named("spars", METAL, 0.5, 0.5);
    for (int side = -1; side <= 1; side += 2) {
        box(&cells, Vec3{side * (OC_ARRAY_ROOT_M + OC_ARRAY_SPAN_M / 2), 0, 0} * CM, Vec3{OC_ARRAY_SPAN_M / 2 * CM, 0, 0}, Vec3{0, OC_ARRAY_THICK_M / 2 * CM, 0}, Vec3{0, 0, OC_ARRAY_CHORD_M / 2 * CM});
        box(&spar, Vec3{side * (OC_ARRAY_ROOT_M + OC_ARRAY_SPAN_M) / 2, 0, 0} * CM, Vec3{(OC_ARRAY_ROOT_M + OC_ARRAY_SPAN_M) / 2 * CM, 0, 0}, Vec3{0, OC_ARRAY_SPAR_M / 2 * CM, 0}, Vec3{0, 0, OC_ARRAY_SPAR_M / 2 * CM});
    }
    return {cells, spar};
}

// ---- odds ----

Shape coneShape(int around) {
    Shape s = named("cone", {1, 1, 1});
    for (int in = 0; in < 2; ++in)
        sheet(&s, 1, around, [&](double u, double v, Vec3* p, Vec3* n) {
            const double a = TAU * v, r = 0.35 + 0.65 * u;   // narrow at the bell, its full width at the far end
            *p = Vec3{-u, r * std::cos(a), r * std::sin(a)} * CM;
            *n = unit(Vec3{0.65, std::cos(a), std::sin(a)}) * (in ? -1.0 : 1.0);
        });
    return s;
}

Shape ballShape(double radiusM, int around) {
    Shape s = named("ball", {0.5, 0.5, 0.5}, 0.9);
    sheet(&s, around, around / 2, [&](double u, double v, Vec3* p, Vec3* n) {
        const double a = TAU * u, b = PI_D * (v - 0.5);
        *n = {std::cos(b) * std::cos(a), std::cos(b) * std::sin(a), std::sin(b)};
        *p = *n * (radiusM * CM);
    });
    return s;
}

void turnOut(Shape* s) {
    for (size_t i = 0; i + 2 < s->triangles.size(); i += 3) std::swap(s->triangles[i + 1], s->triangles[i + 2]);
}

// ---- lines ----

std::vector<Line> craftLines() {
    std::vector<Line> out;
    const unsigned skin = 0xdfe6ee, edge = 0xffc060, leg = 0x9fb4c8;
    const double xs[] = {15.99, 15, 13.5, 11.5, 9, 7, 4, 0, -4, -8, -12.5, -16};
    const int n = sizeof xs / sizeof xs[0];
    for (int i = 0; i < n; ++i) {
        const double w = halfWidth(xs[i]);
        for (int k = 0; k < 8; ++k) {   // the section's top, and the belly under it
            const double a = -w + 2 * w * k / 8, b = -w + 2 * w * (k + 1) / 8;
            out.push_back({onCraft(xs[i], a, topAt(xs[i], a)), onCraft(xs[i], b, topAt(xs[i], b)), skin});
        }
        out.push_back({onCraft(xs[i], -w, -1), onCraft(xs[i], w, -1), skin});
        if (i + 1 == n) break;
        const double w1 = halfWidth(xs[i + 1]);
        for (int side = -1; side <= 1; side += 2) out.push_back({onCraft(xs[i], side * w, -1), onCraft(xs[i + 1], side * w1, -1), edge});
        out.push_back({onCraft(xs[i], 0, topAt(xs[i], 0)), onCraft(xs[i + 1], 0, topAt(xs[i + 1], 0)), edge});
    }
    for (int side = -1; side <= 1; side += 2) {
        const Vec3 a = onCraft(-7.2, side * 2.05, 1.2), b = onCraft(-12.9, side * 3.75, 5.5), c = onCraft(-15.3, side * 3.75, 5.5), d = onCraft(-15.9, side * 2.05, 1.2);
        out.push_back({a, b, skin}); out.push_back({b, c, skin}); out.push_back({c, d, skin});
        out.push_back({onCraft(-3, side * 3.5, -1), onCraft(-3, side * 3.5, -3), leg});
    }
    out.push_back({onCraft(10, 0, -1), onCraft(10, 0, -3), leg});
    out.push_back({onCraft(15.6, 0, 0), onCraft(OC_DOCK_PROBE_M, 0, 0), edge});
    return out;
}

std::vector<Line> ringLines(bool open) {
    std::vector<Line> out;
    const double half = OC_RING_WIDTH_M / 2, mid = OC_DECK_ANGLE_DEG * RAD, reach = OC_DECK_ARC_M / 2 / OC_RING_FLOOR_M;
    const auto circle = [&](double r, double y, unsigned rgb, int n) { for (int k = 0; k < n; ++k) out.push_back({onRing(r, TAU * k / n, y), onRing(r, TAU * (k + 1) / n, y), rgb}); };
    for (int side = -1; side <= 1; side += 2) {
        circle(OC_RING_FLOOR_M, side * half, 0x6fe08a, 144);
        circle(OC_RING_HULL_M, side * half, 0x8494a6, 72);
        circle(OC_RING_RIM_M, side * half, 0xc8d4e0, 144);
        circle(OC_HUB_RADIUS_M, side * OC_HUB_PORT_M, 0xc8d4e0, 36);
    }
    for (int k = 0; k < 72; ++k) out.push_back({onRing(OC_RING_FLOOR_M, TAU * k / 72, -half), onRing(OC_RING_FLOOR_M, TAU * k / 72, half), 0x3c7a4c});
    for (int k = 0; k < OC_RING_SPOKES; ++k) {
        const double a = TAU * k / OC_RING_SPOKES, r1 = open ? OC_YOKE_R1_M : OC_RING_ROOF_M, s = OC_RING_SPOKE_M / 2;
        for (int i = -1; i <= 1; i += 2) for (int j = -1; j <= 1; j += 2) {
            const Vec3 off = (roundRing(a) * (double)i + Vec3{0, 0, (double)j}) * (s * CM);
            out.push_back({onRing(OC_HUB_RADIUS_M, a, 0) + off, onRing(r1, a, 0) + off, 0xc8d4e0});
        }
        if (open) out.push_back({onRing(OC_YOKE_R1_M, a, -half), onRing(OC_YOKE_R1_M, a, half), 0xc8d4e0});
    }
    if (!open) for (int side = -1; side <= 1; side += 2) circle(OC_RING_ROOF_M, side * (half - 30), 0x5a7fa6, 72);
    circle(18, -OC_HUB_PORT_M - 0.3, 0x7ad7ff, 36);
    out.push_back({onRing(2, PI_D / 2, -OC_HUB_PORT_M - 0.3), onRing(18, PI_D / 2, -OC_HUB_PORT_M - 0.3), 0xffa03c});
    // the deck: its ends, its centreline and its pads
    for (int side = -1; side <= 1; side += 2) out.push_back({onRing(OC_RING_FLOOR_M, mid + side * reach, -half), onRing(OC_RING_FLOOR_M, mid + side * reach, half), 0xffd23f});
    for (int k = 0; k < 24; ++k) out.push_back({onRing(OC_RING_FLOOR_M, mid - reach + 2 * reach * k / 24, 0), onRing(OC_RING_FLOOR_M, mid - reach + 2 * reach * (k + 0.5) / 24, 0), 0xe9edf1});
    for (int k = 0; k < OC_DECK_PADS; ++k) {
        const double a = mid + (k - (OC_DECK_PADS - 1) / 2.0) * OC_DECK_PAD_SPACING_M / OC_RING_FLOOR_M;
        const auto on = [&](double t) { return onRing(OC_RING_FLOOR_M - 0.1, a + OC_DECK_PAD_RADIUS_M * std::cos(t) / OC_RING_FLOOR_M, OC_DECK_PAD_RADIUS_M * std::sin(t)); };
        for (int i = 0; i < 24; ++i) out.push_back({on(TAU * i / 24), on(TAU * (i + 1) / 24), 0x9dffb8});
    }
    return out;
}

std::vector<Line> fieldLines() {
    std::vector<Line> out;
    const double half = runwayAcross();
    for (double d = 0; d < RUNWAY_M; d += 100) {
        const double e = std::fmin(d + 100, RUNWAY_M);
        for (int side = -1; side <= 1; side += 2) out.push_back({onField(d, side * half, 0.1), onField(e, side * half, 0.1), 0xffffff});
        out.push_back({onField(d, 0, 0.1), onField(d + 0.6 * (e - d), 0, 0.1), 0xffffff});
    }
    for (double d : {0.0, RUNWAY_M}) out.push_back({onField(d, -half, 0.1), onField(d, half, 0.1), 0x6fe08a});
    for (int k = -10; k <= 10; ++k) {   // the ground about it, a kilometre's grid, so that a climb shows
        out.push_back({onField(-3000 + 1000.0 * (k + 10), -4000, 0), onField(-3000 + 1000.0 * (k + 10), 4000, 0), 0x35503c});
        if (std::abs(k) <= 4) for (int j = 0; j < 20; ++j) out.push_back({onField(-3000 + 1000.0 * j, 1000.0 * k, 0), onField(-2000 + 1000.0 * j, 1000.0 * k, 0), 0x35503c});
    }
    return out;
}

}   // namespace rtr
