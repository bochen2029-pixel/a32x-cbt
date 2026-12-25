// shore.cpp — see orbit_shore.h: the island on the Gulf's shore, its ground and what stands on it. MIT.

#include "shore.h"
#include "orbit_sea.h"
#include "orbit_shore.h"
#include "sea.h"

#include <cmath>
#include <cstdint>

namespace oc {

namespace {

const double COAST = 60000, LONG = OC_SHORE_LONG_M, WIDE = OC_SHORE_WIDE_M;   // m on the way to the shore: where the sea's edge lies about its middle
const double DUNE = 5.6;                       // m: how high a dune stands over the ground behind the beach
const double NONE = -1000;

double smooth(double from, double to, double x) {
    const double t = clampd((x - from) / (to - from), 0, 1);
    return t * t * (3 - 2 * t);
}
// Chance by whole numbers, and a field of it, even from place to place: the same on every machine.
double thrown(int x, int y) {
    uint32_t h = 7151u ^ (uint32_t)x * 0x8da6b343u ^ (uint32_t)y * 0xd8163841u;
    h = (h ^ (h >> 13)) * 0x5bd1e995u;
    h = (h ^ (h >> 15)) * 0x27d4eb2du;
    return (double)(h ^ (h >> 16)) / 4294967296.0;
}
double rough(double x, double y) {
    const double fx = std::floor(x), fy = std::floor(y), u = smooth(0, 1, x - fx), v = smooth(0, 1, y - fy);
    const int i = (int)fx, j = (int)fy;
    const double a = thrown(i, j), b = thrown(i + 1, j), c = thrown(i, j + 1), d = thrown(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
double hump(double x) { return std::fabs(x) > 3 ? 0 : std::exp(-x * x); }

double edge(double aside) { return COAST + 120 * std::sin(aside / 2900 + 1) + 45 * std::sin(aside / 930) + aside * aside / 3e5; }
double across(double aside) {
    const double u = aside / LONG, u2 = u * u;
    return u2 >= 1 ? 0 : WIDE * std::sqrt(1 - u2 * u2 * u2) * (1 + 0.17 * std::sin(aside / 2100 + 2) + 0.08 * std::sin(aside / 770));
}

// The water there is so many m out from the sea's edge, the sea still: the bottom goes down one in thirty-eight, but for two bars along it, higher here than there.
double bottom(double out, double aside) {
    return std::fmin(9.0, out / 38) - (0.7 + 0.3 * std::sin(aside / 190 + 1.3)) * hump((out - 96) / 24) - 1.9 * (0.75 + 0.25 * std::sin(aside / 340)) * hump((out - 205) / 38);
}

double landAt(double along, double aside) {
    if (std::fabs(aside) > LONG + 700 || along < COAST - 900 || along > COAST + 3200) return NONE;
    const double w = across(aside), in = along - edge(aside), out = w - in;   // m in from the sea's edge, and from the bay's
    if (w <= 0) return -9;
    if (in < 0) return -bottom(-in, aside);
    if (out < 0) return std::fmax(-2.6, out / 55);
    const double back = smooth(0, 260, out);
    double h = 2.4 * smooth(0, 110, in) * back + 0.9 * (rough(along / 210, aside / 210) - 0.5) * smooth(160, 320, in) * smooth(60, 260, out);
    // two rows of dunes, broken here and there, their sand heaped as the wind has left it
    const double line = 150 + 22 * std::sin(aside / 260) + 32 * (rough(aside / 90, 3.1) - 0.5), heaped = 0.7 + 0.6 * rough(along / 26, aside / 34);
    h += DUNE * smooth(0.22, 0.62, rough(aside / 150, 7.3)) * heaped * hump((in - line) / 42) * smooth(0, 200, out);
    h += 0.55 * DUNE * smooth(0.35, 0.7, rough(aside / 120, 19.7)) * heaped * hump((in - line - 105) / 38) * smooth(0, 200, out);
    return std::fmax(h, 0.05);
}

// ---- the surf --------------------------------------------------------------------------------------------------------
// The swell's last mile. Each crest goes in at the pace the depth allows, so that they crowd together toward the beach; it stands up as the bottom shoals, until it is
// as high as the depth will bear and falls over; and it is flat between one and the next, as solitary waves are. Chosen, after what a beach shows on a day like this.
const double SURF_M = 1.55, SURF_OUT = 1400, SURF_FULL = 420;   // m: how high it comes in where it is nine metres deep; how far out it begins, and is all there
const double WORN = 4.690415759823430;         // the square root of 22: the beach's own edge counted 22 m deeper than it lies, for there the water runs up on what the last left

double runs(double out) {   // s from so many m out to the edge
    const double near = std::fmin(out, 342.0);
    return 3.936 * (std::sqrt(near + 22) - WORN) + (out - near) / 9.69;
}
double surfAt(double along, double aside, double t) {
    const double out = edge(aside) - along;
    if (out < 0 || out > SURF_OUT) return 0;
    const double ends = 1 - smooth(LONG - 900, LONG - 100, std::fabs(aside));
    if (ends <= 0) return 0;
    const double turns = t / OC_SURF_S + (runs(out) + 1.7 * std::sin(aside / 310) + 0.9 * std::sin(aside / 127 + 1)) / OC_SURF_S, n = std::floor(turns + 0.5), f = turns - n;   // f: turns since its crest went by here
    const double along_ = aside / 230, j = std::floor(along_), a = thrown((int)n, (int)j + 500), b = thrown((int)n, (int)j + 501), tall = 0.62 + 0.68 * (a + (b - a) * smooth(0, 1, along_ - j));
    const double deep = std::fmax(0.0, bottom(out, aside));
    const double swell = SURF_M * tall * (1 - smooth(SURF_FULL, SURF_OUT, out)) * std::sqrt(std::sqrt(9 / std::fmax(deep, 1.0))) * (0.85 + 0.15 * smooth(150, 230, out)) * (0.7 + 0.3 * smooth(60, 110, out));   // less by what it has lost on each bar
    const double most = 0.62 * deep + std::fmin(0.15, 0.03 * out), steep = 1 - smooth(1.5, 7, deep);
    const double x = f < 0 ? -f / (0.34 - 0.265 * steep) : f / (0.40 - 0.10 * steep), up = 1 - x * x;
    return x >= 1 ? 0 : ends * std::fmin(swell, most) * up * up;
}

// The mainland, every ten kilometres from 120 km to the left: read off the coastline the page draws (web/data/land.js, Natural Earth's), the bay behind the island's right end filled in
const double MAINLAND[] = {74000, 71000, 69250, 68000, 66500, 65000, 63500, 62000, 61500, 63000, 68750, 71000, 71500, 71750, 73000, 70000, 62500, 58750, 56500, 54250, 51750, 49500, 45000, 38250, 36500};

// What stands on it, as thrown once: along from its middle, aside, m.
struct Standing {
    enum { MOST = 120 };
    RigBox box[MOST];
    int count = 0;
    double table[MOST * OC_BOX_FIELDS];
    void put(double along, double aside, double long_, double wide, double low, double top, int kind) { if (count < MOST) box[count++] = {along - OC_SHORE_ALONG_M, aside, long_, wide, low, top, kind}; }
    Standing() {
        const auto at = [](double in, double aside) { return edge(aside) + in; };
        {   // the lighthouse, on the landward side of the dunes: its foot, its shaft drawn in as it rises, its lantern
            const double x = at(350, -850), y = -850, g = landAt(x, y);
            put(x, y, 13, 13, g - 1, g + 5, OC_SHORE_LIGHT);
            put(x, y, 9.4, 9.4, g + 5, g + 20, OC_SHORE_LIGHT);
            put(x, y, 7.8, 7.8, g + 20, g + 36, OC_SHORE_LIGHT);
            put(x, y, 8.6, 8.6, g + 36, g + 44, OC_SHORE_LIGHT);
            put(x + 24, y + 8, 14, 9, g - 1, g + 6.5, OC_SHORE_HOUSE);   // its keeper's house
        }
        for (int row = 0; row < 2; ++row) for (int i = 0; i < 25; ++i) {   // houses along two streets, on stilts, here one and there none
            if (thrown(i, 40 + row) < 0.24) continue;
            const double aside = -420 + 88 * i + 14 * (thrown(i, 50 + row) - 0.5), x = at(500 + 125 * row + 16 * (thrown(i, 60 + row) - 0.5), aside), g = landAt(x, aside);
            put(x, aside, 8 + 3.5 * thrown(i, 70 + row), 9 + 4 * thrown(i, 80 + row), g - 0.5, g + 6.6 + 2.6 * thrown(i, 90 + row), OC_SHORE_HOUSE);
        }
        {   // the water tower
            const double x = at(800, 1010), g = landAt(x, 1010);
            put(x, 1010, 8, 8, g - 1, g + 22, OC_SHORE_TANK);
            put(x, 1010, 11, 11, g + 22, g + 30, OC_SHORE_TANK);
        }
        const double y = 1150, bay = at(across(y), y);   // the harbour: a pier out into the bay, a mole round it, sheds at its foot, and boats
        put(bay + 80, y, 184, 5, -3, 1.7, OC_SHORE_PIER);
        put(bay + 82, y + 92, 176, 8, -3, 1.6, OC_SHORE_PIER);
        put(bay + 174, y + 62, 8, 68, -3, 1.6, OC_SHORE_PIER);
        for (int i = 0; i < 3; ++i) { const double s = y - 46 + 34 * i, x = bay - 104, g = landAt(x, s); put(x, s, 24, 14, g - 0.5, g + 7 + 1.5 * i, OC_SHORE_SHED); }
        for (int i = 0; i < 8; ++i) { const double l = 9 + 5 * thrown(i, 100); put(bay + 34 + 32 * (i / 2) + 5 * thrown(i, 110), y + (i % 2 ? 5.4 : -5.4), l, 3.4 + 0.08 * l, -0.8, 2.4 + 0.16 * l, OC_SHORE_BOAT); }
        for (int i = 0; i < 44; ++i) {   // palms: along both streets, by the harbour and round the lighthouse's yard; none where a house stands
            const double aside = i < 34 ? -500 + 66 * i + 40 * thrown(i, 120) : i < 38 ? -900 + 24 * (i - 34) : 1060 + 34 * (i - 38), x = i < 34 ? at(536 + 58 * (i % 2) + 7 * thrown(i, 130), aside) : i < 38 ? at(388 + 9 * thrown(i, 130), aside) : bay - 118 + 6 * thrown(i, 130), g = landAt(x, aside);
            bool taken = false;
            for (int k = 0; k < count; ++k) taken = taken || (std::fabs(x - box[k].along - OC_SHORE_ALONG_M) < box[k].long_ / 2 + 2 && std::fabs(aside - box[k].aside) < box[k].wide / 2 + 2);
            if (!taken) put(x, aside, 3.2, 3.2, g - 0.5, g + 6.5 + 5 * thrown(i, 140), OC_SHORE_PALM);
        }
        for (int i = 0; i < count; ++i) {
            const RigBox& b = box[i];
            const double told[OC_BOX_FIELDS] = {b.along, b.aside, b.long_, b.wide, b.low, b.top, (double)b.kind};
            for (int k = 0; k < OC_BOX_FIELDS; ++k) table[i * OC_BOX_FIELDS + k] = told[k];
        }
    }
};
const Standing STANDS;

void onShore(V3 place, double* along, double* aside) { seaAlong(place, along, aside); }

}   // namespace

double shoreSurf(double along, double aside, double t) { return surfAt(along, aside, t); }
double shoreCoast(double aside) {
    const double at = clampd(aside / 10000 + 12, 0, 23.999999);
    const int i = (int)at;
    return MAINLAND[i] + (MAINLAND[i + 1] - MAINLAND[i]) * (at - i);
}
double shoreLand(V3 place) {
    if (!seaThere(place)) return NONE;
    double along, aside;
    onShore(place, &along, &aside);
    return landAt(along, aside);
}
bool shoreNear(V3 place, double within) {
    if (!seaThere(place)) return false;
    double along, aside;
    onShore(place, &along, &aside);
    return along > COAST - 200 - within && along < COAST + 2600 + within && std::fabs(aside) < LONG + within;
}
bool shoreMain(V3 place) { return !seaHas(place); }
bool shoreGone(double t) { return seaCrest(t) > COAST + 600; }
int shoreBoxes(const RigBox** boxes) { *boxes = STANDS.box; return STANDS.count; }
bool shoreStays(const RigBox& b) { return b.kind == OC_SHORE_LIGHT || b.kind == OC_SHORE_PIER; }
void shoreWays(V3* along, V3* aside, V3* up) {
    const double way = OC_GULF_SHORE_DEG * D2R, s = std::sin(way), c = std::cos(way), m = OC_SHORE_ALONG_M;
    *up = seaPlace(m * s, m * c);
    const V3 on = seaPlace((m + 1) * s, (m + 1) * c);
    *along = unit(on - *up * dot(on, *up));
    *aside = cross(*along, *up);
}

}   // namespace oc

extern "C" {

double oc_shore_land(double along, double aside) { return oc::landAt(along, aside); }
double oc_shore_surf(double along, double aside, double t) { return oc::surfAt(along, aside, t); }
double oc_shore_coast(double aside) { return oc::shoreCoast(aside); }
const double* oc_shore_boxes_out(void) { return oc::STANDS.table; }
int oc_shore_boxes_out_len(void) { return oc::STANDS.count * OC_BOX_FIELDS; }
int oc_shore_gone(void) { return oc::shoreGone(oc::timeOf(oc::g)); }

}
