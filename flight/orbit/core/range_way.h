// range_way.h — the way through the Range (range_plan.h) as a line: places a step of twenty-five metres apart along a curve through the
// plan's own, each with the water's height there and how wide and how deep the valley is; and what is nearest on it to a place. For the tool
// that makes the mountains (tools/range_make.cpp) and for the core, which must have the same line. Sums, products and roots only, so that
// every build has it to the bit. MIT.
#pragma once

#include "range_plan.h"

#include <cmath>
#include <vector>

namespace oc {

struct WayAt { double x, y, z, floor, rim, run, s, hx, hy; };   // a place on it: m; s from its start; and which way it goes there

// The cubic B-spline of the places, closed on itself or not.
inline std::vector<WayAt> rangeLine(const RangePlace* p, int n, bool closed, double step = 25) {
    std::vector<WayAt> out;
    double s = 0, owed = 0, lx = 0, ly = 0;
    const auto at = [&](int i) -> const RangePlace& { return p[closed ? (i % n + n) % n : i < 0 ? 0 : i >= n ? n - 1 : i]; };
    const int spans = closed ? n : n - 1, FINE = 512;
    for (int i = 0; i < spans; ++i) {
        const RangePlace &a = at(i - 1), &b = at(i), &c = at(i + 1), &d = at(i + 2);
        for (int k = 0; k < FINE; ++k) {
            const double t = (double)k / FINE, t2 = t * t, t3 = t2 * t;
            const auto run = [&](double u, double v, double w, double x) { return (u + 4 * v + w + 3 * (w - u) * t + 3 * (u - 2 * v + w) * t2 + (3 * v - u - 3 * w + x) * t3) / 6; };
            const auto way = [&](double u, double v, double w, double x) { return ((w - u) + 2 * (u - 2 * v + w) * t + (3 * v - u - 3 * w + x) * t2) / 2; };
            const double x = run(a.x, b.x, c.x, d.x), y = run(a.y, b.y, c.y, d.y), gone = i + k > 0 ? std::sqrt((x - lx) * (x - lx) + (y - ly) * (y - ly)) : 0;
            s += gone;
            owed -= gone;
            lx = x;
            ly = y;
            if (owed > 0 && !(i == 0 && k == 0)) continue;
            owed += step;
            const double hx = way(a.x, b.x, c.x, d.x), hy = way(a.y, b.y, c.y, d.y), h = std::sqrt(hx * hx + hy * hy), e = t2 * (3 - 2 * t);
            const auto mix = [&](double u, double v) { return u + (v - u) * e; };
            // the height by Fritsch and Carlson's curve, which never goes over a place it should only pass: water does not run uphill
            const double up = c.z - b.z, before = b.z - a.z, after = d.z - c.z;
            const auto slope = [](double u, double v) { return u * v <= 0 ? 0 : 2 * u * v / (u + v); };
            const double m0 = slope(before, up), m1 = slope(up, after);
            const double z = (2 * t3 - 3 * t2 + 1) * b.z + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c.z + (t3 - t2) * m1;
            out.push_back({x, y, z, mix(b.floor, c.floor), mix(b.rim, c.rim), mix(b.run, c.run), s, hx / h, hy / h});
        }
    }
    return out;
}

inline std::vector<WayAt> rangeWay() { return rangeLine(RANGE_WAY, RANGE_WAY_PLACES, true); }
inline std::vector<WayAt> rangeOutlet() { return rangeLine(RANGE_OUTLET, RANGE_OUTLET_PLACES, false); }

}   // namespace oc
