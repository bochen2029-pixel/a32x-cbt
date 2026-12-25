// sea.cpp — see orbit_sea.h: the Gulf's waves, as a height over the sphere at a place and a time of the flight. MIT.
//
// The surface is a sum of deep-water waves (Airy's: each turns at the root of g k tanh(k h) for its wavenumber k in water h deep, so
// that the long ones outrun the short), with what Stokes's second order adds where they stand on one another: for waves that go much
// the same way, half the real part of (the sum of a e^i0)(the sum of k a e^i0), which sharpens the crests and flattens the troughs
// and costs no further sine. The lengths, ways and heights are chosen: a swell of some eleven seconds from the south-east, and on it the
// waves a fresh wind from the south-south-east has raised, down to thirty metres long. Together they stand 3.6 m from trough to
// crest as sailors reckon it (the mean of the highest third).
//
// The great wave (greatAt) is added to that. Its height goes by how far a place lies ahead of its crest or behind it: before it breaks the
// solitary wave's third-order profile, S2 - 3/4 e S2 T2 + e2 (5/8 S2 T2 - 101/80 S4 T2) of its height, S2 and T2 the squares of sech and tanh of
// that way over the wave's length, e its height over the depth; the front and the back are given lengths of their own as it comes in to the
// shore. A water particle that such a wave passes is carried on, all told, by the wave's volume over the depth; so the other waves are
// looked up where the water was before it came, and ride up its face, closer together, and down its back.

#include "orbit_sea.h"
#include "shore.h"
#include "sea.h"
#include "skyline.h"

#include <cmath>
#include <cstring>

namespace oc {

namespace {

double out[OC_SEA_COUNT];

struct Raised { double length, way, tall, phase; };   // m; degrees from north, clockwise, the way it goes; m; turns
const Raised RAISED[OC_SEA_WAVES] = {
    // the swell
    {214, 322, 0.50, 0.137}, {189, 313, 0.62, 0.713}, {171, 331, 0.46, 0.402}, {152, 318, 0.42, 0.926}, {134, 304, 0.30, 0.268},
    // the wind's own
    {103, 341, 0.34, 0.581}, {88, 322, 0.32, 0.049}, {76, 357, 0.29, 0.834}, {66, 336, 0.27, 0.345}, {57, 309, 0.22, 0.690},
    {49, 351, 0.19, 0.198}, {42, 12, 0.155, 0.477}, {36, 328, 0.135, 0.971}, {31, 345, 0.11, 0.619},
};
const double FULL_TO = 300000, GONE_AT = 450000;       // m from the platform: the waves whole, and no more of them
const double SHOAL = 40000, SHORE = 59500;             // m on the way to the shore: they begin to die away, and are gone
const double WEST = -270000, WEST_FULL = -215000;      // m east of the platform: Mexico's coast, and clear of it
const double NORTH = 75000, NORTH_FULL = 40000;        // m north of it: Louisiana's
const double KEPT = 2.5;                               // m: the level the guard takes the sea for. With the 3 m it keeps of its own over that, the highest crest there can be stays under the craft
// The great wave on its way in, by how far its crest has come from the platform, m: its height, the lengths of its front and its back, how far the
// sea is drawn down before it, how much of it has broken, and the depth it goes in. Level ground as far as the first; chosen from there on, after what
// solitary waves are seen to do on a slope as steep: higher and steeper until it breaks in some hundred metres of water, and then ever lower, with all its water behind it.
struct Stage { double at, high, front, back, draw, breaks, deep; };
const Stage STAGES[] = {
    {50000, OC_GREAT_M, 1, 1, OC_GREAT_DRAW_M, 0, OC_GULF_DEPTH_M}, {52300, 122, 0.55, 1.15, 16, 0.15, 108}, {54000, 100, 0.22, 1.6, 15, 0.7, 70}, {56000, 58, 0.12, 2.6, 13, 1, 32},
    {57500, 36, 0.09, 4, 12, 1, 12}, {OC_GULF_SHORE_M, 25, 0.08, 5, 11, 1, 3}, {62500, 11, 0.07, 6, 5, 1, 2}, {66000, 5, 0.08, 6, 2, 1, 4}, {72000, 0, 0.1, 6, 0, 1, 4},
};
const int LAST = (int)(sizeof STAGES / sizeof STAGES[0]) - 1;
const double RISES = 30;                               // s: it comes up out of the sea in
const double DRAW_AT = 4.4, DRAW_LONG = 1.75;          // of its length: how far ahead of the crest the sea is drawn down most, and over how long a way
const double HULL_WIDE = 19;                           // m: as wide as any part of the craft is from its middle, over which the guard takes it to be level
const double LOOKS = 26;                               // s: no look of the guard's lasts longer
const double DIP = 0.5;                                // m of the craft that may cut a crest, in spray, before it counts

struct Wave { double kx, ky, a, w, p, k; };
struct Gulf {
    V3 e, n, u;                  // the Gulf's level, Earth-fixed
    double toShoreX, toShoreY;
    double nearest;              // the least cosine from the platform at which any of it may be
    double most;                 // m: no crest stands higher
    Wave wave[OC_SEA_WAVES];
    double table[OC_SEA_WAVES * OC_WAVE_FIELDS];
    Gulf() {
        const double la = OC_GULF_LAT * D2R, lo = OC_GULF_LON * D2R, way = OC_GULF_SHORE_DEG * D2R;
        u = {std::cos(la) * std::cos(lo), std::cos(la) * std::sin(lo), std::sin(la)};
        e = {-std::sin(lo), std::cos(lo), 0};
        n = cross(u, e);
        toShoreX = std::sin(way);
        toShoreY = std::cos(way);
        nearest = std::cos(GONE_AT / RE);
        double tall = 0, steep = 0;
        for (int i = 0; i < OC_SEA_WAVES; ++i) {
            const Raised& r = RAISED[i];
            const double k = 2 * PI / r.length, a = r.way * D2R;
            wave[i] = {k * std::sin(a), k * std::cos(a), r.tall, std::sqrt(G0 * k * std::tanh(k * OC_GULF_DEPTH_M)), 2 * PI * r.phase, k};
            const double told[OC_WAVE_FIELDS] = {wave[i].kx, wave[i].ky, wave[i].a, wave[i].w, wave[i].p};
            for (int j = 0; j < OC_WAVE_FIELDS; ++j) table[i * OC_WAVE_FIELDS + j] = told[j];
            tall += r.tall;
            steep += k * r.tall;
        }
        most = tall + 0.5 * tall * steep;
    }
};
const Gulf GULF;

double smooth(double from, double to, double x) {
    const double t = clampd((x - from) / (to - from), 0, 1);
    return t * t * (3 - 2 * t);
}

// ---- the great wave ------------------------------------------------------------------------------------------------

const double TALL = OC_GREAT_M / OC_GULF_DEPTH_M;   // e: its height over the depth

Stage stageAt(double at) {   // its lengths here still in lengths of the wave's own
    if (at <= STAGES[0].at) return STAGES[0];
    if (at >= STAGES[LAST].at) return STAGES[LAST];
    int i = 0;
    while (at > STAGES[i + 1].at) ++i;
    const Stage &a = STAGES[i], &b = STAGES[i + 1];
    const double k = smooth(a.at, b.at, at);
    const auto mix = [&](double p, double q) { return p + (q - p) * k; };
    return {at, mix(a.high, b.high), mix(a.front, b.front), mix(a.back, b.back), mix(a.draw, b.draw), mix(a.breaks, b.breaks), mix(a.deep, b.deep)};
}

struct Run {   // the wave's pace and length in the deep, and where its crest is, second by second, from the first of its stages on
    enum { SECONDS = 3000 };
    double pace, length, most, at[SECONDS + 1];
    int spent;   // s from there until it is spent
    Run() {
        const double e = TALL;
        pace = std::sqrt(G0 * OC_GULF_DEPTH_M * (1 + e - e * e / 20 - 3 * e * e * e / 70));
        length = OC_GULF_DEPTH_M / (std::sqrt(0.75 * e) * (1 - 5 * e / 8 + 71 * e * e / 128));
        const double k = pace / std::sqrt(OC_GULF_DEPTH_M + OC_GREAT_M);   // on the slope it goes by the water there is under its crest
        at[0] = STAGES[0].at;
        most = spent = 0;
        for (const Stage& s : STAGES) most = std::fmax(most, s.high);
        for (int i = 0; i < SECONDS; ++i) {
            double x = at[i];
            for (int j = 0; j < 20; ++j) { const Stage s = stageAt(x); x += 0.05 * k * std::sqrt(std::fmax(4.0, s.deep + s.high)); }
            at[i + 1] = x;
            if (x < STAGES[LAST].at) spent = i + 1;
        }
    }
};
const Run RUN;

struct Great { bool on; double crest, high, front, back, draw, drawAt, drawLong, breaks, pace; };   // what it is at a time: m from the platform along its way, m, ...

double crestAt(double since) {   // since: s from when it was, or will be, at the platform
    const double way = RUN.pace * since;
    if (way <= STAGES[0].at) return way;
    const double t = clampd((way - STAGES[0].at) / RUN.pace, 0, Run::SECONDS - 1e-6);
    const int i = (int)t;
    return RUN.at[i] + (RUN.at[i + 1] - RUN.at[i]) * (t - i);
}

Great greatNow(double t) {
    const SeaState& w = g.sea;
    if (!w.wave || t <= w.waveFrom) return {};
    // the same for everybody who asks at one time: worked out once (a function of these three numbers and nothing else)
    static double was[3] = {-1, -1, -1};
    static Great kept{};
    if (was[0] == t && was[1] == w.waveFrom && was[2] == w.waveAt) return kept;
    const double since = t - w.waveAt, crest = crestAt(since), up = smooth(0, RISES, t - w.waveFrom);
    const Stage s = stageAt(crest);
    Great k{};
    k.on = crest < STAGES[LAST].at;
    if (k.on) {
        k.crest = crest;
        k.high = up * s.high;
        k.front = s.front * RUN.length;
        k.back = s.back * RUN.length;
        k.draw = up * s.draw;
        k.drawAt = DRAW_AT * RUN.length;
        k.drawLong = DRAW_LONG * RUN.length;
        k.breaks = s.breaks;
        k.pace = crestAt(since + 0.5) - crestAt(since - 0.5);
    }
    was[0] = t; was[1] = w.waveFrom; was[2] = w.waveAt;
    kept = k;
    return k;
}

// The solitary wave's profile, 1 at the crest: u, lengths from it.
double profile(double u) {
    const double a = std::exp(-std::fabs(u)), s = 2 * a / (1 + a * a), s2 = s * s, t2 = 1 - s2, e = TALL;
    return s2 - 0.75 * e * s2 * t2 + e * e * (0.625 * s2 * t2 - 1.2625 * s2 * s2 * t2);
}

// How much of its height it has so far to either side of its middle; and how its crest wanders along it, as no real one is ruled with a ruler:
// m further ahead, and shares of its height more.
double across(double aside) { return 1 - smooth(OC_GREAT_FULL_M, OC_GREAT_GONE_M, std::fabs(aside)); }
double ahead(double aside) { return 15 * std::sin(aside / 377) + 9 * std::sin(aside / 163 + 2) - aside * aside / (2 * OC_GREAT_BOW_M); }
double higher(double aside) { return 1 + 0.045 * std::sin(aside / 510 + 1.1) + 0.03 * std::sin(aside / 211 + 4); }
const double HIGHER = 1.075;

// Its height at a place so far along the way to the shore and to the right of it, m; and into `carried` how far on it has carried the water there.
// widened: as the guard has it: as wide as the craft on either side of itself, and with no trough before it.
double greatAt(const Great& k, double along, double aside, double* carried, bool widened = false) {
    if (carried) *carried = 0;
    if (!k.on || std::fabs(aside) >= OC_GREAT_GONE_M) return 0;
    double x = along - k.crest - ahead(aside);   // m ahead of its crest there
    const double reach = 9 * k.front + k.drawAt + 5 * k.drawLong;
    if (x > reach) return 0;
    const double much = across(aside);
    if (widened) x = x > 0 ? std::fmax(0.0, x - HULL_WIDE) : std::fmin(0.0, x + HULL_WIDE);
    const double u = x / (x > 0 ? k.front : k.back);
    double h = u < 9 && u > -9 ? k.high * higher(aside) * profile(u) : 0;
    if (!widened) {
        const double v = (x - k.drawAt) / k.drawLong;
        if (v < 5 && v > -5) { const double s = 2 / (std::exp(v) + std::exp(-v)); h -= k.draw * s * s; }
        if (carried) *carried = much * k.high * RUN.length / OC_GULF_DEPTH_M * (1 - std::tanh(clampd(u, -9, 9)));
    }
    return much * h;
}
void alongShoreward(double x, double y, double* along, double* aside) {
    *along = x * GULF.toShoreX + y * GULF.toShoreY;
    *aside = x * GULF.toShoreY - y * GULF.toShoreX;
}

// How much of the waves there is at a place on the Gulf's level, 0 to 1.
double share(double x, double y) {
    const double off2 = x * x + y * y;
    if (off2 >= GONE_AT * GONE_AT || x <= WEST || y >= NORTH) return 0;
    const double in = x * GULF.toShoreX + y * GULF.toShoreY;
    if (in >= SHORE) return 0;
    double s = 1;
    if (off2 > FULL_TO * FULL_TO) s = 1 - smooth(FULL_TO, GONE_AT, std::sqrt(off2));
    if (in > SHOAL) s *= 1 - smooth(SHOAL, SHORE, in);
    if (x < WEST_FULL) s *= smooth(WEST, WEST_FULL, x);
    if (y > NORTH_FULL) s *= 1 - smooth(NORTH_FULL, NORTH, y);
    return s;
}

double level(double x, double y, double t) {
    double much = share(x, y), lifted = 0, along, aside, carried;
    alongShoreward(x, y, &along, &aside);
    const Great k = greatNow(t);
    if (k.on) {
        lifted = greatAt(k, along, aside, &carried);
        x -= GULF.toShoreX * carried;   // where the water here was before it came
        y -= GULF.toShoreY * carried;
    }
    if (along > SURF_FROM) lifted += shoreSurf(along, aside, t) * (1 - smooth(0.5, 4, std::fabs(lifted)));   // the surf, but where the great wave is over it
    if (much <= 0) return lifted;
    double c = 0, s = 0, ck = 0, sk = 0;
    for (const Wave& w : GULF.wave) {
        const double at = w.kx * x + w.ky * y - w.w * t + w.p, ac = w.a * std::cos(at), as = w.a * std::sin(at);
        c += ac;
        s += as;
        ck += w.k * ac;
        sk += w.k * as;
    }
    return lifted + much * (c + 0.5 * much * (c * ck - s * sk));
}

bool here = true;

// Whether a place, Earth-fixed, lies over the Gulf or within so many m of it; and where on its level.
bool over(V3 place, double within) {
    if (!here) return false;
    const double up = dot(place, GULF.u);
    if (up <= 0) return false;
    const double r = norm(place);
    return up > r * (within > 0 ? std::cos((GONE_AT + within) / RE) : GULF.nearest);
}
void onLevel(V3 place, double* x, double* y) {
    const double k = RE / norm(place);
    *x = dot(place, GULF.e) * k;
    *y = dot(place, GULF.n) * k;
}

// The craft's outline, for the water to meet: skyline.cpp's for the walls, but only the points that can be the lowest or the furthest out.
const V3 HULL[] = {{18, 0, 0}, {15.5, 0, 0.5}, {9, 0, 1.25}, {0, 0, 1.25}, {-12, 0, 1.25}, {-14, -9, 0.6}, {-14, 9, 0.6}, {-2.3, -4.5, 0.6}, {-2.3, 4.5, 0.6}, {-14.6, -3.9, -5.1},
                   {-14.6, 3.9, -5.1}, {10.6, 0, -1.7}, {-2, 0, -2.1}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05}};
const double HULL_OUT = 18.1;

}   // namespace

void seaHere(bool is) { here = is; }
bool seaThere(V3 place) { return over(place, 0); }
bool seaNear(V3 place, double within) { return over(place, within) && norm(place) - RE < within + seaMost(); }

double seaHeight(V3 place, double t) {
    if (!over(place, 0)) return 0;
    double x, y;
    onLevel(place, &x, &y);
    return level(x, y, t);
}

void seaAlong(V3 place, double* along, double* aside) {
    double x, y;
    onLevel(place, &x, &y);
    alongShoreward(x, y, along, aside);
}
void seaWays(V3* along, V3* aside, V3* up) {
    *along = GULF.e * GULF.toShoreX + GULF.n * GULF.toShoreY;
    *aside = GULF.e * GULF.toShoreY - GULF.n * GULF.toShoreX;
    *up = GULF.u;
}
V3 seaPlace(double x, double y) { return (GULF.u * std::sqrt(RE * RE - x * x - y * y) + GULF.e * x + GULF.n * y) * (1 / RE); }

double seaMost() { return GULF.most + (g.sea.wave ? HIGHER * RUN.most : 0); }
double seaKept(V3 place, double within) { return over(place, within) ? KEPT : 0; }
double seaKeptAt(V3 place, double t) {
    if (!over(place, 0)) return 0;
    const Great k = greatNow(t);
    if (!k.on) return KEPT;
    double x, y, along, aside;
    onLevel(place, &x, &y);
    alongShoreward(x, y, &along, &aside);
    return KEPT + greatAt(k, along, aside, nullptr, true);
}
bool seaRises(V3 place, double within, double t) {
    if (!g.sea.wave || !over(place, within)) return false;
    const Great k = greatNow(t), then = greatNow(t + LOOKS);
    if ((!k.on && !then.on) || norm(place) - RE > within + HIGHER * RUN.most) return false;
    double x, y, along, aside;
    onLevel(place, &x, &y);
    alongShoreward(x, y, &along, &aside);
    const double from = (k.on ? k.crest : then.crest) + ahead(aside), to = (then.on ? then.crest : k.crest) + ahead(aside), long_ = 4.5 * RUN.length;
    return std::fabs(aside) < OC_GREAT_GONE_M + within && along > from - 4.5 * std::fmax(k.back, then.back) - within && along < to + long_ + within;
}

bool seaHas(V3 place) {
    if (!over(place, 0)) return false;
    double x, y, along, aside;
    onLevel(place, &x, &y);
    alongShoreward(x, y, &along, &aside);
    return along < shoreCoast(aside) && (share(x, y) > 0 || (along >= SURF_FROM && std::fabs(aside) < 125000));   // the shallows, and the bay behind the island (shore.cpp)
}
double seaCrest(double t) { return g.sea.wave ? crestAt(t - g.sea.waveAt) : -1e5; }
double seaLevelBy(double along, double aside, double t) { return level(along * GULF.toShoreX + aside * GULF.toShoreY, along * GULF.toShoreY - aside * GULF.toShoreX, t); }
double seaCarried(double along, double aside, double t) {
    double carried = 0;
    greatAt(greatNow(t), along, aside, &carried);
    return carried;
}

bool seaTakes(const State& s) {
    const double t = timeOf(s), high = norm(s.r) - RE;
    if (high > seaMost() + HULL_OUT) return false;
    const V3 place = earthFixed(s.r, t);
    if (!over(place, 0)) return false;
    double x, y;
    onLevel(place, &x, &y);
    if (!greatNow(t).on && !(share(x, y) > 0) && !seaHas(place)) return false;
    if (high - level(x, y, t) > 3 * HULL_OUT) return false;   // no water here is so steep that the wing could be in it
    const auto under = [&](V3 p, double by) {
        const V3 at = earthFixed(s.r + rot(s.q, p), t);
        return norm(at) - RE < seaHeight(at, t) - by;
    };
    if (s.gear) for (const V3& w : GEAR) if (under(w, 0)) return true;
    for (const V3& h : HULL) if (under(h, DIP)) return true;
    return false;
}

void seaWriteOut(const State& s) {
    std::memset(out, 0, sizeof out);
    const double t = timeOf(s);
    const V3 place = earthFixed(s.r, t);
    out[OC_SEA_MOST] = seaMost();
    if (s.sea.wave) {
        const Great k = greatNow(t);
        double x, y, along, aside;
        onLevel(place, &x, &y);
        alongShoreward(x, y, &along, &aside);
        out[OC_SEA_WAVE] = k.on;
        out[OC_SEA_WAVE_ETA] = s.sea.waveAt - t;
        out[OC_SEA_WAVE_AWAY] = k.on ? along - k.crest - ahead(aside) : 0;
        out[OC_SEA_WAVE_HIGH] = k.high;
        out[OC_SEA_WAVE_PACE] = k.pace;
        out[OC_SEA_WAVE_CREST] = k.crest;
        out[OC_SEA_WAVE_FRONT] = k.front;
        out[OC_SEA_WAVE_BACK] = k.back;
        out[OC_SEA_WAVE_DRAW] = k.draw;
        out[OC_SEA_WAVE_DRAW_AT] = k.drawAt;
        out[OC_SEA_WAVE_DRAW_LONG] = k.drawLong;
        out[OC_SEA_WAVE_BREAKS] = k.breaks;
    }
    out[OC_SEA_OVER] = norm(place) - RE;
    if (!over(place, 0)) return;
    onLevel(place, &out[OC_SEA_X], &out[OC_SEA_Y]);
    out[OC_SEA_NEAR] = share(out[OC_SEA_X], out[OC_SEA_Y]);
    out[OC_SEA_HEIGHT] = level(out[OC_SEA_X], out[OC_SEA_Y], t);
    out[OC_SEA_OVER] -= out[OC_SEA_HEIGHT];
}

void seaHash(const State& s, unsigned& h) {
    if (!s.sea.wave) return;
    const double v[] = {(double)s.sea.wave, s.sea.waveFrom, s.sea.waveAt};
    hashDoubles(h, v, sizeof v / sizeof v[0]);
}

}   // namespace oc

extern "C" {

const double* oc_sea_waves_out(void) { return oc::GULF.table; }
int oc_sea_waves_out_len(void) { return OC_SEA_WAVES * OC_WAVE_FIELDS; }
const double* oc_sea_out(void) { return oc::out; }
int oc_sea_out_len(void) { return OC_SEA_COUNT; }
double oc_sea_at(double lat_deg, double lon_deg) {
    const double la = lat_deg * oc::D2R, lo = lon_deg * oc::D2R;
    return oc::seaHeight(oc::V3{std::cos(la) * std::cos(lo), std::cos(la) * std::sin(lo), std::sin(la)} * oc::RE, oc::timeOf(oc::g));
}
double oc_sea_level_at(double x, double y, double t) { return oc::level(x, y, t); }
int oc_wave(double seconds) {
    if (seconds == 0) oc::g.sea = oc::SeaState{};
    else if (seconds >= OC_WAVE_SOON && seconds <= OC_WAVE_LATE) oc::g.sea = {1, oc::timeOf(oc::g), oc::timeOf(oc::g) + seconds};
    else return 0;   // not a number among them
    oc::writeOut();
    return 1;
}
double oc_wave_at(double along, double aside, double t) { return oc::greatAt(oc::greatNow(t), along, aside, nullptr); }

}
