// range.cpp — see orbit_range.h: the Range's ground. A coarse table of heights, made once by tools/range_make.cpp and packed into range_data.inc, read
// smoothly between its places; over it the floors of the Way's valleys, laid exactly; and what is finer. That is worked out at the corners of
// a net of triangles, and the ground is the net: so it costs a look-up, for its pieces near by are kept. MIT.

#include "range.h"
#include "orbit_range.h"
#include "range_pack.h"
#include "range_way.h"

#include <cmath>
#include <cstdint>
#include <cstring>
#include <vector>

namespace oc {

namespace {

#include "range_data.inc"   // RANGE_BYTES, RANGE_TEXT

const int CELLS = RANGE_CELLS, NET = (int)(RANGE_CELL / OC_RANGE_NET_M), SIDE = CELLS * NET;   // the net's squares to a table's cell, and in all
const int TILE = OC_RANGE_TILE, TILES = SIDE / TILE, KEPT = 32;                                // KEPT squared pieces are kept
static_assert(CELLS == OC_RANGE_TABLE && RANGE_UNITS == OC_RANGE_UNITS && RANGE_LAT == OC_RANGE_LAT && RANGE_LON == OC_RANGE_LON && RANGE_HALF == OC_RANGE_OUT_M, "the plan and the header tell of two places");

int16_t table[CELLS * CELLS];
bool ready = false;
std::vector<WayAt> way, outlet;
std::vector<double> told;                  // the Way, as oc_range_way_out has it
const int ROUGH = 256;                     // squares to a side of the index of what of the Way is near
int16_t nearWay[ROUGH * ROUGH], nearOut[ROUGH * ROUGH];

const int BLOCK = 4, BLOCKS = CELLS / BLOCK;   // cells to a side of the squares whose highest is known, and how many of those there are
const double MORE = 12;                    // m: what the ground may be over the table's highest there: the curve between its places, and what is finer
int16_t highest[BLOCKS * BLOCKS];

struct Piece { int i = -1, j = -1, missed = 0; bool full = false; float h[(TILE + 1) * (TILE + 1) * 2]; };
Piece kept[KEPT * KEPT];

struct Axes { V3 e, n, u; };
Axes axesAt(double lat, double lon) {
    const double la = lat * D2R, lo = lon * D2R;
    const V3 u{std::cos(la) * std::cos(lo), std::cos(la) * std::sin(lo), std::sin(la)}, e{-std::sin(lo), std::cos(lo), 0};
    return {e, cross(u, e), u};
}
// The middle's own axes, written out, so that every build has them to the bit: the sine and the cosine are each library's own.
const Axes HERE{{0.963630453208623, -0.26723837607825685, 0}, {0.16268441570736955, 0.5866210517316024, 0.7933533402912352}, {-0.21201445831569038, -0.7644994388594178, 0.6087614290087207}};

double smooth(double from, double to, double x) {
    const double t = clampd((x - from) / (to - from), 0, 1);
    return t * t * (3 - 2 * t);
}

const double ABOUT = 3000;                 // m: how far from a line it is known to be near
void indexOf(const std::vector<WayAt>& line, int16_t* near) {   // the nearest place of a line to the middle of every rough square about it, else -1
    const double wide = 2 * RANGE_HALF / ROUGH;
    std::vector<float> best(ROUGH * ROUGH, (float)(ABOUT * ABOUT));
    for (int k = 0; k < ROUGH * ROUGH; ++k) near[k] = -1;
    const int reach = (int)(ABOUT / wide) + 1;
    for (size_t k = 0; k < line.size(); k += 4) {
        const int a = (int)((line[k].x + RANGE_HALF) / wide), b = (int)((line[k].y + RANGE_HALF) / wide);
        for (int j = b - reach < 0 ? 0 : b - reach; j <= b + reach && j < ROUGH; ++j)
            for (int i = a - reach < 0 ? 0 : a - reach; i <= a + reach && i < ROUGH; ++i) {
                const double dx = (i + 0.5) * wide - RANGE_HALF - line[k].x, dy = (j + 0.5) * wide - RANGE_HALF - line[k].y, d = dx * dx + dy * dy;
                if (d < best[(size_t)j * ROUGH + i]) { best[(size_t)j * ROUGH + i] = (float)d; near[j * ROUGH + i] = (int16_t)k; }
            }
    }
}

double cell(int i, int j) { return i < 0 || j < 0 || i >= CELLS || j >= CELLS ? 0 : table[(size_t)j * CELLS + i] * (1.0 / RANGE_UNITS); }

// The table between its places, by Catmull and Rom's curve each way: u, v in cells.
double coarse(double u, double v) {
    const int i = (int)std::floor(u), j = (int)std::floor(v);
    const double s = u - i, t = v - j;
    const auto curve = [](double a, double b, double c, double d, double x) { return b + 0.5 * x * (c - a + x * (2 * a - 5 * b + 4 * c - d + x * (3 * (b - c) + d - a))); };
    double row[4];
    for (int q = 0; q < 4; ++q) row[q] = s == 0 ? cell(i, j - 1 + q) : curve(cell(i - 1, j - 1 + q), cell(i, j - 1 + q), cell(i + 1, j - 1 + q), cell(i + 2, j - 1 + q), s);
    return t == 0 ? row[1] : curve(row[0], row[1], row[2], row[3], t);
}

struct Beside { double off, z, floor; bool any, lake; };   // m from a line, across it, and what the line has there
Beside beside(const std::vector<WayAt>& line, const int16_t* near, double x, double y, bool closed) {
    const double wide = 2 * RANGE_HALF / ROUGH;
    const int i = (int)clampd(std::floor((x + RANGE_HALF) / wide), 0, ROUGH - 1), j = (int)clampd(std::floor((y + RANGE_HALF) / wide), 0, ROUGH - 1), n = (int)line.size();
    int k = near[j * ROUGH + i];
    if (k < 0) return {1e9, 0, 0, false, false};
    const auto far = [&](int a) { const double dx = line[(size_t)a].x - x, dy = line[(size_t)a].y - y; return dx * dx + dy * dy; };
    const auto next = [&](int a, int by) { return closed ? (a + by + n) % n : a + by < 0 ? 0 : a + by >= n ? n - 1 : a + by; };
    double best = far(k);
    for (int by : {8, 4, 2, 1})   // down to the nearest of its places
        for (int way_ : {-by, by})
            for (int o = next(k, way_); far(o) < best; o = next(o, way_)) { best = far(o); k = o; }
    // and between it and the next
    const WayAt& a = line[(size_t)k];
    const double along = (x - a.x) * a.hx + (y - a.y) * a.hy;
    const WayAt& b = line[(size_t)next(k, along > 0 ? 1 : -1)];
    const double gap = std::sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y)), t = gap > 1 ? clampd(std::fabs(along) / gap, 0, 1) : 0;
    const double px = a.x + (b.x - a.x) * t, py = a.y + (b.y - a.y) * t;
    return {std::sqrt((x - px) * (x - px) + (y - py) * (y - py)), a.z + (b.z - a.z) * t, a.floor + (b.floor - a.floor) * t, true, a.z > RANGE_LAKE - 4 && a.z < RANGE_LAKE + 4};
}

// The valleys' floors, level across from side to side, laid into the table once it is unpacked, for the packing is off by a metre or two: the river's way
// out first, and the Way's over it. And the lake, wherever the land about it is lower than its water.
struct Floor { double h; bool lake; };
Floor floored(double h, double x, double y) {
    const Beside o = beside(outlet, nearOut, x, y, false), w = beside(way, nearWay, x, y, true);
    if (o.any) h += (o.z - h) * smooth(1.1 * o.floor, 0.86 * o.floor, o.off);
    if (w.any) h += (w.z - h) * smooth(1.1 * w.floor, 0.86 * w.floor, w.off);
    return {h, w.any && w.lake && w.off < 1.6 * w.floor};
}
void layFloors() {
    const double wide = 2 * RANGE_HALF / ROUGH;
    const int per = CELLS / ROUGH;
    for (int b = 0; b < ROUGH; ++b)
        for (int a = 0; a < ROUGH; ++a) {
            const double mx = (a + 0.5) * wide - RANGE_HALF, my = (b + 0.5) * wide - RANGE_HALF, corner = 0.7072 * wide;
            bool any = false;
            const auto within = [&](const std::vector<WayAt>& line, int k) { if (k >= 0) { const WayAt& l = line[(size_t)k]; const double dx = l.x - mx, dy = l.y - my, far = 1.6 * l.floor + corner + 60; any = any || dx * dx + dy * dy < far * far; } };
            within(way, nearWay[b * ROUGH + a]);
            within(outlet, nearOut[b * ROUGH + a]);
            if (!any) continue;
            for (int j = b * per; j < (b + 1) * per; ++j)
                for (int i = a * per; i < (a + 1) * per; ++i) {
                    int16_t& c = table[j * CELLS + i];
                    const Floor f = floored(c * (1.0 / RANGE_UNITS), i * RANGE_CELL - RANGE_HALF, j * RANGE_CELL - RANGE_HALF);
                    c = (int16_t)std::floor((f.lake && f.h < RANGE_LAKE ? RANGE_LAKE : f.h) * RANGE_UNITS + 0.5);
                }
        }
}

// The ground at a corner of the net, m; `plain`: without what is finer than the table.
float corner(int i, int j, float* plain) {
    if (i <= 0 || j <= 0 || i >= SIDE || j >= SIDE) { *plain = 0; return 0; }
    const double h = clampd(coarse((double)i / NET, (double)j / NET), 0, OC_RANGE_TOP_M);
    *plain = (float)h;
    return (float)h;
}

void prepare() {
    if (ready) return;
    ready = true;
    std::vector<uint8_t> packed((size_t)RANGE_BYTES + 2);
    size_t at = 0;
    for (const char* piece : RANGE_TEXT)
        for (const char* c = piece; c[0] && at < (size_t)RANGE_BYTES; c += 4, at += 3) {
            const uint32_t v = (uint32_t)rangeSix(c[0]) | (uint32_t)rangeSix(c[1]) << 6 | (uint32_t)rangeSix(c[2]) << 12 | (uint32_t)rangeSix(c[3]) << 18;
            packed[at] = (uint8_t)v;
            packed[at + 1] = (uint8_t)(v >> 8);
            packed[at + 2] = (uint8_t)(v >> 16);
        }
    if (!rangeUnpack(packed.data(), RANGE_BYTES, table, CELLS)) std::memset(table, 0, sizeof table);   // a plain where the mountains were: a test sees it
    way = rangeWay();
    outlet = rangeOutlet();
    told.clear();
    for (const WayAt& w : way) for (double v : {w.x, w.y, w.z, w.floor, w.rim, w.s, w.hx, w.hy}) told.push_back(v);
    indexOf(way, nearWay);
    indexOf(outlet, nearOut);
    layFloors();
    const double edge = RANGE_OUT - 1500;   // and it runs out to nothing before its edge
    for (int j = 0; j < CELLS; ++j)
        for (int i = 0; i < CELLS; ++i) {
            const double x = i * RANGE_CELL - RANGE_HALF, y = j * RANGE_CELL - RANGE_HALF, q = x * x + y * y;
            if (q > edge * edge) table[j * CELLS + i] = (int16_t)(table[j * CELLS + i] * (1 - smooth(edge, RANGE_OUT - 200, std::sqrt(q))));
        }
    for (int b = 0; b < BLOCKS; ++b)
        for (int a = 0; a < BLOCKS; ++a) {
            int most = 0;
            for (int j = b * BLOCK - 1; j <= (b + 1) * BLOCK + 1; ++j) for (int i = a * BLOCK - 1; i <= (a + 1) * BLOCK + 1; ++i) if (i >= 0 && j >= 0 && i < CELLS && j < CELLS && table[j * CELLS + i] > most) most = table[j * CELLS + i];
            highest[b * BLOCKS + a] = (int16_t)most;
        }
}

const Piece& piece(int a, int b) {   // of the net, whole
    Piece& p = kept[(b & (KEPT - 1)) * KEPT + (a & (KEPT - 1))];
    if (p.i == a && p.j == b && p.full) return p;
    p.i = a;
    p.j = b;
    p.full = true;
    float* h = p.h;
    for (int j = 0; j <= TILE; ++j) for (int i = 0; i <= TILE; ++i, h += 2) h[0] = corner(a * TILE + i, b * TILE + j, &h[1]);
    return p;
}

}   // namespace

bool rangeNear(V3 place, double within) {
    const double up = dot(place, HERE.u), out = (RANGE_OUT + within) * 1.01;
    return up > 0 && dot(place, place) - up * up < out * out * (dot(place, place) / (RE * RE));
}

RangeMap rangeMap(V3 place) {
    const double k = RE / norm(place);
    return {dot(place, HERE.e) * k, dot(place, HERE.n) * k};
}
V3 rangePlace(double x, double y) { return (HERE.e * x + HERE.n * y + HERE.u * std::sqrt(RE * RE - x * x - y * y)) * (1 / RE); }

double rangeGround(double x, double y) {
    if (x * x + y * y >= RANGE_OUT * RANGE_OUT) return 0;
    prepare();
    const double u = (x + RANGE_HALF) * (1 / OC_RANGE_NET_M), v = (y + RANGE_HALF) * (1 / OC_RANGE_NET_M);
    const int i = (int)u, j = (int)v, a = i / TILE, b = j / TILE;
    const double s = u - i, t = v - j;
    Piece& p = kept[(b & (KEPT - 1)) * KEPT + (a & (KEPT - 1))];
    double sw, se, nw, ne;
    // A piece is worth making once it has been asked for a few times: a look far ahead comes by a place once.
    if (p.i == a && p.j == b && (p.full || ++p.missed > 6)) {
        const float* h = piece(a, b).h + 2 * ((j % TILE) * (TILE + 1) + i % TILE);
        sw = h[0]; se = h[2]; nw = h[2 * (TILE + 1)]; ne = h[2 * (TILE + 1) + 2];
        return s >= t ? sw + (se - sw) * s + (ne - se) * t : sw + (nw - sw) * t + (ne - nw) * s;
    }
    if (!(p.i == a && p.j == b)) { p.i = a; p.j = b; p.missed = 1; p.full = false; }
    float plain;
    sw = corner(i, j, &plain);
    ne = corner(i + 1, j + 1, &plain);
    if (s >= t) { se = corner(i + 1, j, &plain); return sw + (se - sw) * s + (ne - se) * t; }
    nw = corner(i, j + 1, &plain);
    return sw + (nw - sw) * t + (ne - nw) * s;
}

double rangeHighest(V3 from, V3 to, double over) {
    if (!rangeNear(from, 1000)) return 0;
    prepare();
    const RangeMap a = rangeMap(from), b = rangeMap(to);
    const double wide = BLOCK * RANGE_CELL;
    const auto at = [&](double v) { return (int)clampd(std::floor((v + RANGE_HALF) / wide), 0, BLOCKS - 1); };
    int most = 0;
    for (int j = at(std::fmin(a.y, b.y)); j <= at(std::fmax(a.y, b.y)); ++j) for (int i = at(std::fmin(a.x, b.x)); i <= at(std::fmax(a.x, b.x)); ++i) if (highest[j * BLOCKS + i] > most) most = highest[j * BLOCKS + i];
    if (most == 0 || most * (1.0 / RANGE_UNITS) + MORE <= over) return std::fmin(over, most * (1.0 / RANGE_UNITS) + MORE);
    const int n = 1 + (int)(std::sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y)) / 14);
    double found = 0;
    for (int k = 0; k <= n; ++k) found = std::fmax(found, rangeGround(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n));
    return found;
}
double rangeHeight(V3 place) {
    if (!rangeNear(place, 0)) return 0;
    const RangeMap m = rangeMap(place);
    return rangeGround(m.x, m.y);
}
double rangeMost() { return OC_RANGE_TOP_M; }

}   // namespace oc

extern "C" {

double oc_range_height(double lat, double lon) {
    if (!std::isfinite(lat) || !std::isfinite(lon)) return 0;
    return oc::rangeHeight(oc::axesAt(lat, lon).u * oc::RE);
}
const short* oc_range_table(void) { oc::prepare(); return oc::table; }
const float* oc_range_tile(int i, int j) {
    static const float none[(OC_RANGE_TILE + 1) * (OC_RANGE_TILE + 1) * 2] = {};
    if (i < 0 || j < 0 || i >= oc::TILES || j >= oc::TILES) return none;
    oc::prepare();
    return oc::piece(i, j).h;
}
const double* oc_range_way_out(void) { oc::prepare(); return oc::told.data(); }
int oc_range_way_out_len(void) { oc::prepare(); return (int)oc::told.size(); }

}
