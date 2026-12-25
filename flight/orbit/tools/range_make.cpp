// range_make.cpp — makes the Range's mountains, once, on somebody's own machine: the plan's valleys (core/range_plan.h) are held at their heights
// while the land between them is raised and worn down by its own rivers until every slope has one, then the walls of the gorge, the lake's bed and the
// valley floors are cut; and what comes of it is packed small into core/range_data.inc, which the core unpacks (core/range_pack.h). Not part of the
// build of anything. MIT.
//
//   g++ -O3 -std=c++17 -Icore tools/range_make.cpp -o build/range_make -lpthread && build/range_make core/range_data.inc [folder for pictures' raw data]
//
// The wearing down is the stream power law, a river cutting as the root of the land it drains times its slope, solved one step at a time from
// the mouth upward (Braun and Willett 2013), with water led out of every hollow over its lowest sill (Barnes and others 2014), and no
// slope left steeper than its rock can stand.

#include "range_pack.h"
#include "range_plan.h"
#include "range_way.h"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <queue>
#include <string>
#include <vector>

using namespace oc;

namespace {

double clamp(double v, double a, double b) { return v < a ? a : v > b ? b : v; }
double smooth(double a, double b, double v) { const double t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

// ---- noise: gradients from a hash of whole numbers ----------------------------------------------------------------

uint32_t mix(uint32_t x, uint32_t y, uint32_t seed) {
    uint32_t h = seed ^ x * 0x8da6b343u ^ y * 0xd8163841u;
    h = (h ^ (h >> 13)) * 0x5bd1e995u;
    h = (h ^ (h >> 15)) * 0x27d4eb2du;
    return h ^ (h >> 16);
}
double noise(double x, double y, uint32_t seed) {   // -1 to 1, nought at whole places
    const double fx = std::floor(x), fy = std::floor(y), u = x - fx, v = y - fy;
    const int ix = (int)fx, iy = (int)fy;
    const auto g = [&](int a, int b) { const uint32_t h = mix((uint32_t)(ix + a), (uint32_t)(iy + b), seed); const double th = (h & 0xffff) * (6.283185307 / 65536); return std::cos(th) * (u - a) + std::sin(th) * (v - b); };
    const double su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10);
    const double p = g(0, 0), q = g(1, 0), r = g(0, 1), s = g(1, 1);
    return 1.5 * (p + (q - p) * su + (r - p + (s - r - q + p) * su) * sv);
}
double fbm(double x, double y, int octaves, uint32_t seed, double gain = 0.5) {
    double sum = 0, a = 1, all = 0;
    for (int i = 0; i < octaves; ++i) { sum += a * noise(x, y, seed + 101 * i); all += a; a *= gain; const double t = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2; x = t; }
    return sum / all;
}

// ---- the land -------------------------------------------------------------------------------------------------

struct Land {
    int n;                       // places a side
    double cell;                 // m between them
    std::vector<float> h, held;  // the height, and where it is held, that height (else a large number under nought)
    std::vector<float> lift, hard, steep;   // how fast it rises, m a step; how much its rock resists the rivers; and the steepest it stands
    std::vector<float> ox, oy;   // where in its cell each place really is, in cells: strewn about, or the water would learn the grid's eight ways
    double x(int i) const { return i * cell - RANGE_HALF; }
    double far(int k, int o) const { const double a = o % n - k % n + ox[(size_t)o] - ox[(size_t)k], b = o / n - k / n + oy[(size_t)o] - oy[(size_t)k]; return cell * std::sqrt(a * a + b * b); }
};
const float FREE = -1e9f;

struct Near { float d; int at; float side; };   // m to the way, the place on it, and which side: right of it over nought

// What is nearest on a line to every place: passed on from neighbour to neighbour (Danielsson 1980), then measured.
std::vector<Near> nearest(const std::vector<WayAt>& way, int n, double cell, bool closed) {
    std::vector<int> best((size_t)n * n, -1);
    const auto X = [&](int i) { return i * cell - RANGE_HALF; };
    const auto far = [&](int i, int j, int k) { const double dx = X(i) - way[(size_t)k].x, dy = X(j) - way[(size_t)k].y; return dx * dx + dy * dy; };
    for (size_t k = 0; k < way.size(); ++k) {
        const int i = (int)std::lround((way[k].x + RANGE_HALF) / cell), j = (int)std::lround((way[k].y + RANGE_HALF) / cell);
        if (i < 0 || j < 0 || i >= n || j >= n) continue;
        int& b = best[(size_t)j * n + i];
        if (b < 0 || far(i, j, (int)k) < far(i, j, b)) b = (int)k;
    }
    const auto take = [&](int i, int j, int di, int dj) {
        const int a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= n || b >= n) return;
        const int o = best[(size_t)b * n + a];
        int& m = best[(size_t)j * n + i];
        if (o >= 0 && (m < 0 || far(i, j, o) < far(i, j, m))) m = o;
    };
    for (int round = 0; round < 2; ++round) {
        for (int j = 0; j < n; ++j) { for (int i = 0; i < n; ++i) { take(i, j, -1, 0); take(i, j, 0, -1); take(i, j, -1, -1); take(i, j, 1, -1); } for (int i = n; i-- > 0;) take(i, j, 1, 0); }
        for (int j = n; j-- > 0;) { for (int i = n; i-- > 0;) { take(i, j, 1, 0); take(i, j, 0, 1); take(i, j, 1, 1); take(i, j, -1, 1); } for (int i = 0; i < n; ++i) take(i, j, -1, 0); }
    }
    std::vector<Near> out((size_t)n * n);
    const int m = (int)way.size();
    for (int j = 0; j < n; ++j) for (int i = 0; i < n; ++i) {
        int k = best[(size_t)j * n + i];
        for (bool on = true; on;) {   // a few places either way, for what the passing on got a little wrong
            on = false;
            for (int o : {-3, -2, -1, 1, 2, 3}) { int c = k + o; if (closed) c = (c + m) % m; if (c >= 0 && c < m && far(i, j, c) < far(i, j, k)) { k = c; on = true; } }
        }
        const WayAt& w = way[(size_t)k];
        const double dx = X(i) - w.x, dy = X(j) - w.y, across = dx * w.hy - dy * w.hx, along = dx * w.hx + dy * w.hy;
        const bool end = !closed && (k == 0 || k == m - 1);
        out[(size_t)j * n + i] = {(float)(end ? std::hypot(dx, dy) : std::fabs(along) < 14 ? std::fabs(across) : std::hypot(dx, dy)), k, (float)(across >= 0 ? 1 : -1)};
    }
    return out;
}

// ---- rivers ----------------------------------------------------------------------------------------------------

struct Rivers { std::vector<int> order, to; std::vector<float> drains; };

const int DX[8] = {1, -1, 0, 0, 1, 1, -1, -1}, DY[8] = {0, 0, 1, -1, 1, -1, 1, -1};

// Every place's way down and the land it drains, m2: from the held places upward, the lowest first, water in a hollow leaving over its lowest sill.
void route(const Land& L, Rivers& R) {
    const int n = L.n;
    const size_t all = (size_t)n * n;
    typedef std::pair<float, int> At;
    std::priority_queue<At, std::vector<At>, std::greater<At>> open;
    std::vector<float> level(all, 1e9f);
    std::vector<uint8_t> seen(all, 0);
    R.order.clear();
    R.order.reserve(all);
    R.to.assign(all, -1);
    for (size_t k = 0; k < all; ++k) if (L.held[k] > FREE) { level[k] = L.h[k]; seen[k] = 1; open.push({level[k], (int)k}); }
    while (!open.empty()) {
        const At a = open.top();
        open.pop();
        const int k = a.second, i = k % n, j = k / n;
        R.order.push_back(k);
        for (int d = 0; d < 8; ++d) {
            const int p = i + DX[d], q = j + DY[d];
            if (p < 0 || q < 0 || p >= n || q >= n) continue;
            const int o = q * n + p;
            if (seen[(size_t)o]) continue;
            seen[(size_t)o] = 1;
            R.to[(size_t)o] = k;
            level[(size_t)o] = std::max(L.h[(size_t)o], a.first + 1e-3f);
            open.push({level[(size_t)o], o});
        }
    }
    // down the steepest way there is, where there is one steeper than the one the water was let in by
    for (size_t k = 0; k < all; ++k) {
        if (R.to[k] < 0) continue;
        const int i = (int)(k % n), j = (int)(k / n);
        double best = (level[k] - level[(size_t)R.to[k]]) / L.far((int)k, R.to[k]);
        for (int d = 0; d < 8; ++d) {
            const int p = i + DX[d], q = j + DY[d];
            if (p < 0 || q < 0 || p >= n || q >= n) continue;
            if (level[(size_t)q * n + p] >= level[k]) continue;
            const double s = (level[k] - level[(size_t)q * n + p]) / L.far((int)k, q * n + p);
            if (s > best) { best = s; R.to[k] = q * n + p; }
        }
    }
    R.drains.assign(all, (float)(L.cell * L.cell));
    for (size_t o = R.order.size(); o-- > 0;) { const int k = R.order[o], t = R.to[(size_t)k]; if (t >= 0) R.drains[(size_t)t] += R.drains[(size_t)k]; }
}

void wear(Land& L, Rivers& R, double cuts) {
    route(L, R);
    for (int k : R.order) {
        const size_t c = (size_t)k;
        if (L.held[c] > FREE) { L.h[c] = L.held[c]; continue; }
        const int t = R.to[c];
        const double far = L.far(k, t), low = L.h[(size_t)t];
        const double F = cuts / L.hard[c] * std::sqrt((double)R.drains[c]) / far;
        double h = (L.h[c] + L.lift[c] + F * low) / (1 + F);
        h = std::min(h, low + L.steep[c] * far);
        L.h[c] = (float)std::max(h, low + 0.002 * far);
    }
}

}   // namespace

int main(int argc, char** argv) {
    const auto began = std::chrono::steady_clock::now();
    const auto secs = [&] { return std::chrono::duration<double>(std::chrono::steady_clock::now() - began).count(); };
    const std::string out = argc > 1 ? argv[1] : "core/range_data.inc", raw = argc > 2 ? argv[2] : "";
    const std::vector<WayAt> way = rangeWay(), outlet = rangeOutlet();
    std::printf("the way through: %.1f km round, %d places; the river's way out %.1f km\n", way.back().s / 1000, (int)way.size(), outlet.back().s / 1000);
    double tight = 1e9;
    for (size_t i = 0; i < way.size(); ++i) {
        const WayAt &a = way[i], &b = way[(i + 8) % way.size()];
        const double turn = std::acos(clamp(a.hx * b.hx + a.hy * b.hy, -1, 1)), gone = i + 8 < way.size() ? b.s - a.s : 200;
        if (turn > 1e-6) tight = std::min(tight, gone / turn);
    }
    std::printf("its tightest bend %.0f m\n", tight);

    // what rises, how hard it is and how steep it stands
    struct Peak { double x, y, wide, more; };
    const Peak PEAKS[] = {{900, 1700, 3600, 0.75}, {-3900, -300, 1500, 0.40}, {-8300, -1500, 2000, 0.60}, {-2700, 13400, 3000, 0.45}, {13200, 3000, 3600, 0.35}, {-12500, 6000, 3500, 0.35}, {4800, 12800, 3000, 0.35}, {-1000, -10800, 3400, 0.30}, {11800, -3500, 1500, 0.0}};
    Land L;
    Rivers R;
    const bool worn = argc > 3;   // a third argument: the land as it was left in that folder by a run before, for trying the packing
    if (worn) {
        L.n = RANGE_CELLS;
        L.cell = 2 * RANGE_HALF / L.n;
        L.h.resize((size_t)L.n * L.n);
        std::FILE* f = std::fopen((raw + "/land.f32").c_str(), "rb");
        if (!f || std::fread(L.h.data(), 4, L.h.size(), f) != L.h.size()) { std::printf("no land there\n"); return 1; }
        std::fclose(f);
    }
    for (int n = worn ? 2 * RANGE_CELLS : 256; n <= RANGE_CELLS; n *= 2) {
        Land M;
        M.n = n;
        M.cell = 2 * RANGE_HALF / n;
        const size_t all = (size_t)n * n;
        M.h.assign(all, 0);
        M.held.assign(all, FREE);
        M.lift.assign(all, 0);
        M.hard.assign(all, 1);
        M.steep.assign(all, 1);
        M.ox.resize(all);
        M.oy.resize(all);
        for (size_t k = 0; k < all; ++k) { const uint32_t r = mix((uint32_t)(k % n), (uint32_t)(k / n), 5000u + n); M.ox[k] = (float)(0.76 * ((r & 0xffff) / 65535.0 - 0.5)); M.oy[k] = (float)(0.76 * ((r >> 16) / 65535.0 - 0.5)); }
        const std::vector<Near> near = nearest(way, n, M.cell, true), leaves = nearest(outlet, n, M.cell, false);
        for (int j = 0; j < n; ++j) for (int i = 0; i < n; ++i) {
            const size_t k = (size_t)j * n + i;
            const double x = M.x(i), y = M.x(j), wx = x + 1500 * fbm(x / 5200, y / 5200, 3, 7), wy = y + 1500 * fbm(x / 5200, y / 5200, 3, 8);
            const double r = std::hypot(wx, wy) + 2600 * fbm(x / 9000, y / 9000, 2, 21);
            double lift = 1 - smooth(13500, 27500, r);
            lift = 0.92 * lift + 0.10 * (1 - smooth(22000, 30000, r));
            for (const Peak& p : PEAKS) { const double q = ((wx - p.x) * (wx - p.x) + (wy - p.y) * (wy - p.y)) / (p.wide * p.wide); lift += p.more * std::exp(-q) * (1 - smooth(20000, 28000, r)); }
            lift *= 1 + 0.35 * fbm(x / 3100, y / 3100, 4, 33);
            M.lift[k] = (float)(60 * std::max(0.0, lift));
            const double grain = fbm(x / 2300, y / 2300, 5, 55, 0.6);
            M.hard[k] = (float)std::exp(0.75 * grain);
            M.steep[k] = (float)clamp(0.98 + 0.55 * fbm(x / 1300, y / 1300, 5, 77, 0.65) + 0.25 * lift, 0.45, 2.2);
            if (n == 256) M.h[k] = (float)(20 * lift + 30 * (1 + fbm(x / 2500, y / 2500, 5, 91)) * smooth(0, 0.2, lift));
            else {   // the coarser land, read between its places, and a little unevenness for new gullies to start in
                const double u = clamp(i * 0.5, 0, L.n - 1.001), v = clamp(j * 0.5, 0, L.n - 1.001);
                const int a = (int)u, b = (int)v;
                const double fu = u - a, fv = v - b;
                const auto P = [&](int p, int q) { return (double)L.h[(size_t)std::min(q, L.n - 1) * L.n + std::min(p, L.n - 1)]; };
                const double h = (P(a, b) * (1 - fu) + P(a + 1, b) * fu) * (1 - fv) + (P(a, b + 1) * (1 - fu) + P(a + 1, b + 1) * fu) * fv;
                M.h[k] = (float)(h + smooth(0, 60, h) * M.cell * 0.22 * noise(x / M.cell / 1.7, y / M.cell / 1.7, 400 + n));
            }
            // held: the plain, and the valleys of the plan at the height of their old floors, over whatever gorge is cut in them after
            const Near &w = near[k], &o = leaves[k];
            const WayAt &p = way[(size_t)w.at], &q = outlet[(size_t)o.at];
            if (std::hypot(x, y) > RANGE_OUT) M.held[k] = 0;
            if (w.d < std::max(p.floor + p.run, 0.75 * M.cell)) M.held[k] = (float)(p.z + p.rim);
            else if (o.d < q.floor) M.held[k] = (float)q.z;
            if (M.held[k] > FREE) M.h[k] = M.held[k];
        }
        const int steps = n == 256 ? 260 : n == 512 ? 90 : n == 1024 ? 34 : 16;
        for (int s = 0; s < steps; ++s) wear(M, R, 60.0 / 330);
        L = std::move(M);
        double top = 0;
        for (float h : L.h) top = std::max(top, (double)h);
        std::printf("%d a side: %d steps, its top %.0f m, %.1f s\n", n, steps, top, secs());
    }

    // the walls cut under the old floors: the gorge, the lake's sides, the glacier's trough
    const int n = L.n;
    if (!worn) {
        const std::vector<Near> near = nearest(way, n, L.cell, true);
        for (int j = 0; j < n; ++j) for (int i = 0; i < n; ++i) {
            const size_t k = (size_t)j * n + i;
            const double x = L.x(i), y = L.x(j);
            const WayAt& p = way[(size_t)near[k].at];
            const double d = near[k].d;
            if (d > p.floor + p.run + 1200) continue;
            const double jut = 0.28 * p.run * fbm(x / 420, y / 420, 4, 301) + 0.10 * p.run * noise(x / 90, y / 90, 302);
            const double t = clamp((d - p.floor - std::max(-0.4 * p.run, jut)) / std::max(1.0, p.run), 0, 1);
            const double wall = p.z + p.rim * (p.rim > 0 ? t : 0);
            if (p.rim > 0 && t < 1) L.h[k] = (float)std::min((double)L.h[k], wall);
            if (d < p.floor * 0.9) L.h[k] = (float)p.z;
        }
    }
    double top = 0;
    int at = 0;
    for (size_t k = 0; k < L.h.size(); ++k) if (L.h[k] > top) { top = L.h[k]; at = (int)k; }
    std::printf("the top: %.0f m, at %.0f, %.0f; %.1f s\n", top, L.x(at % n), L.x(at / n), secs());

    if (!raw.empty()) if (FILE* f = std::fopen((raw + "/land.f32").c_str(), "wb")) { std::fwrite(L.h.data(), 4, L.h.size(), f); std::fclose(f); }

    // packed, unpacked and held against what it was
    std::vector<int16_t> whole(L.h.size());
    for (size_t k = 0; k < whole.size(); ++k) whole[k] = (int16_t)std::lround(clamp(L.h[k], 0, 8000) * RANGE_UNITS);
    // told exactly where one flies, and roughly where one only sees it
    const int blocks = n / RANGE_COARSE;
    std::vector<uint8_t> loose((size_t)blocks * blocks, 6);
    for (int b = 0; b < blocks * blocks; ++b) {
        const double x = (b % blocks + 0.5) * RANGE_COARSE * L.cell - RANGE_HALF, y = (b / blocks + 0.5) * RANGE_COARSE * L.cell - RANGE_HALF;
        double off = 1e9;
        for (const WayAt& w : way) off = std::min(off, std::hypot(w.x - x, w.y - y));
        loose[(size_t)b] = off < 2400 ? 1 : off < 4200 ? 2 : off < 7500 ? 4 : 6;
    }
    const std::vector<uint8_t> packed = rangePack(whole.data(), loose, n);
    std::vector<int16_t> back(whole.size());
    if (!rangeUnpack(packed.data(), (int)packed.size(), back.data(), n)) { std::printf("it does not unpack\n"); return 1; }
    double worst = 0, sum = 0;
    for (size_t k = 0; k < whole.size(); ++k) { const double e = std::fabs((whole[k] - back[k]) / (double)RANGE_UNITS); worst = std::max(worst, e); sum += e * e; }
    std::printf("packed: %d bytes, %.2f bits a place; off by %.2f m at the most, %.2f m on the root of the mean square; %.1f s\n", (int)packed.size(), 8.0 * packed.size() / whole.size(), worst, std::sqrt(sum / whole.size()), secs());
    if (FILE* f = std::fopen(out.c_str(), "wb")) {
        std::fprintf(f, "// made by tools/range_make.cpp from range_plan.h: the Range's heights, packed (range_pack.h). Not to be changed by hand.\n");
        rangeWrite(f, packed);
        std::fclose(f);
    }
    if (!raw.empty()) if (FILE* f = std::fopen((raw + "/range.i16").c_str(), "wb")) { std::fwrite(back.data(), 2, back.size(), f); std::fclose(f); }
    return 0;
}
