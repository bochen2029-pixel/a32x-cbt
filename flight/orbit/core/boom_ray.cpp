// boom_ray.cpp — see boom_ray.h: the rays, the ray tubes and the shocks.
//
// Rays. In air at rest in layers, moving sideways only, a sound's wave fronts cross each layer with the same
// slowness along the ground, s (Snell's law with a wind). Where the speed of sound is a and the wind w, with
// u = 1 - s.w, the slowness downward is q = sqrt(u^2 / a^2 - s^2); a ray moves sideways by (s + w u / a^2) / q for
// each metre down and takes u / (a^2 q) for it, and turns back up where q would be nil. The Earth's curve comes in
// as m = RE / (RE + z), by which the ground is shorter than the way over it (Snell's law on a sphere: s r is kept).
//
// Strength. Blokhintzev's invariant (1946): along a ray tube p^2 cn^2 A / (rho a^3) is kept, cn being the wave
// front's own speed. The tube is a point source's, D = d(place) / d(slowness) giving its width, narrowed by the
// craft's motion: sound that left over a time dt arrives over 1/2 t'' dt^2 about the moment the arrival stands still,
// so the strength goes as 1 / sqrt(t''). In still, uniform air, straight and level, that is Whitham's cylinder:
// p = p_a gamma M^2 F(y) / sqrt(2 beta r) (Whitham 1952). A craft that speeds up or turns, or climbs steeply enough,
// makes t'' small somewhere, and there is the focus.
//
// Steepening. The louder parts of a wave travel faster, by (gamma + 1) / 2 p / (rho a): its front gets ahead of
// the nose's sound and becomes a shock where the areas it cuts off balance (Whitham). That is the age. MIT.

#include "boom_ray.h"

namespace oc {

namespace {

const double GAMMA = 1.4;
// Gauss and Legendre's points and weights on (-1, 1), ten of them
const double GL_X[5] = {0.1488743389816312, 0.4333953941292472, 0.6794095682990244, 0.8650633666889845, 0.9739065285171717};
const double GL_W[5] = {0.2955242247147529, 0.2692667193099963, 0.2190863625159820, 0.1494513491505806, 0.0666713443086881};

// The standard atmosphere's speed of sound alone: its temperature is straight lines in geopotential height, so this
// needs none of the pressure's powers, and a ray asks for it at every point (test: the_sound_is_the_standards).
const double R0 = 6356766.0;
double standardSound(double z) {
    static const double hb[] = {0, 11000, 20000, 32000, 47000, 51000, 71000, 84852}, lapse[] = {-0.0065, 0, 0.001, 0.0028, 0, -0.0028, -0.002};
    double T = 186.87;
    if (z <= 86000) {
        const double h = R0 * z / (R0 + z);
        T = 288.15;
        for (int i = 0; i < 7; ++i) {
            const double top = i == 6 ? 1e9 : hb[i + 1];
            T += lapse[i] * ((h < top ? h : top) - hb[i]);
            if (h <= top) break;
        }
    }
    return std::sqrt(1.4 * 287.05287 * T);
}

void standardAir(const Column& c, double z, double* sound, double* we, double* wn) {
    *sound = standardSound(z);
    windMean(c.wind, c.lat, c.lon, z, c.t, we, wn);
}
void standardGas(const Column&, double z, double* p, double* rho) {
    const Air a = atmosphere(z);
    *p = a.p;
    *rho = a.rho;
}

PathPoint pointAt(const Column& c, double z, double dz) {
    PathPoint k;
    k.z = z;
    k.m = c.flat ? 1 : RE / (RE + z);
    c.air(c, z, &k.a, &k.we, &k.wn);
    k.dz = dz;
    return k;
}

// A ray in the air of one point: what it does there.
struct Local2 { double sx, sy, u, q, px, py; };   // local slowness, u, slowness down, and the slope sideways per metre down
bool inAir(const PathPoint& k, double sx, double sy, Local2* o) {
    o->sx = sx * k.m;
    o->sy = sy * k.m;
    o->u = 1 - o->sx * k.we - o->sy * k.wn;
    const double q2 = o->u * o->u / (k.a * k.a) - o->sx * o->sx - o->sy * o->sy;
    if (!(q2 > 0) || !(o->u > 0)) return false;
    o->q = std::sqrt(q2);
    o->px = (o->sx + k.we * o->u / (k.a * k.a)) / o->q;
    o->py = (o->sy + k.wn * o->u / (k.a * k.a)) / o->q;
    return true;
}

void add(Carried& c, const PathPoint& k, const Local2& o, double dz) {
    const double a2 = k.a * k.a, m2 = k.m * k.m / o.q * dz;
    c.x += k.m * o.px * dz;
    c.y += k.m * o.py * dz;
    c.fall += o.q * dz;
    c.dxx += m2 * (1 - k.we * k.we / a2 + o.px * o.px);
    c.dxy += m2 * (-k.we * k.wn / a2 + o.px * o.py);
    c.dyy += m2 * (1 - k.wn * k.wn / a2 + o.py * o.py);
}

}   // namespace

Column standardColumn(const WindState& w, double lat, double lon, double t) {
    // the standard's layers, 11, 20, 32, 47, 51 and 71 km of geopotential height, as heights over its sphere
    static const double still[] = {R0 * 11000 / (R0 - 11000), R0 * 20000 / (R0 - 20000), R0 * 32000 / (R0 - 32000), R0 * 47000 / (R0 - 47000), R0 * 51000 / (R0 - 51000), R0 * 71000 / (R0 - 71000)};
    // and with a wind, the ground's own layers of it (wind.cpp): the log law's below 1 m and to 1,000 ft
    static const double windy[] = {1, 30, 304.8, 3000, still[0], still[1], still[2], 35000, still[3], still[4], still[5], 80000};
    Column c;
    c.air = standardAir;
    c.gas = standardGas;
    const bool blows = w.strength > 0;
    c.kinks = blows ? windy : still;
    c.nKinks = blows ? 12 : 6;
    c.flat = 0;
    c.wind = w;
    c.lat = lat;
    c.lon = lon;
    c.t = t;
    c.own = nullptr;
    return c;
}

bool pathDown(const Column& c, double zTop, double zLow, Path* out) {
    out->n = 0;
    out->zTop = zTop;
    out->zLow = zLow;
    if (!(zTop > zLow)) return false;
    out->top = pointAt(c, zTop, 0);
    out->low = pointAt(c, zLow, 0);
    out->first = 0;
    double lo = zLow;
    for (int i = 0; i <= c.nKinks && lo < zTop; ++i) {
        const double hi = i < c.nKinks && c.kinks[i] < zTop ? c.kinks[i] : zTop;
        if (hi <= lo) continue;
        // z = middle - half cos(pi e), e from 0 to 1: the points crowd to both ends, where a grazing ray turns and where
        // a ray that has only just left is still thin, and the square roots there are smooth in e
        const double mid = 0.5 * (hi + lo), half = 0.5 * (hi - lo);
        if (out->n == 0) { out->first = hi - lo; out->over = pointAt(c, lo + std::fmin(10.0, 0.05 * (hi - lo)), 0); }
        for (int j = 0; j < 10 && out->n < PATH_MAX; ++j) {
            const int g = j < 5 ? 4 - j : j - 5;
            const double e = 0.5 + 0.5 * (j < 5 ? -GL_X[g] : GL_X[g]);
            out->k[out->n++] = pointAt(c, mid - half * std::cos(PI * e), 0.5 * GL_W[g] * half * PI * std::sin(PI * e));
        }
        lo = hi;
    }
    return out->n > 0;
}

Carried carry(const Path& p, double sx, double sy) {
    Carried c{0, 0, 0, 0, 0, 0, 0, false};
    Local2 o;
    if (!inAir(p.top, sx, sy, &o) || !inAir(p.low, sx, sy, &o)) return c;
    // A ray that comes in nearly level has its way along the ground in the last few metres, going as 1 / q there and its tube's
    // width as 1 / q^3, sharper than any points can see. But q^2 goes straight up from the ground, so what is sharp has a closed
    // form: it is taken off the points of the lowest layer, and put on whole.
    Local2 up;
    double q0 = o.q * o.q, q1 = 0, X = 0, Y = 0;
    if (inAir(p.over, sx, sy, &up)) q1 = (up.q * up.q - q0) / (p.over.z - p.low.z);
    if (q1 > 0) {
        X = p.low.m * o.px * o.q;
        Y = p.low.m * o.py * o.q;
        const double top = std::sqrt(q0 + q1 * p.first), w = 2 / q1 * (top - o.q), w3 = 2 / q1 * (1 / o.q - 1 / top);
        c.x = X * w;
        c.y = Y * w;
        c.fall = 2 / (3 * q1) * (top * top * top - q0 * o.q);
        c.dxx = X * X * w3;
        c.dxy = X * Y * w3;
        c.dyy = Y * Y * w3;
    }
    for (int i = 0; i < p.n; ++i) {
        const PathPoint& k = p.k[i];
        if (!inAir(k, sx, sy, &o)) return c;
        add(c, k, o, k.dz);
        if (i < 10 && q1 > 0) {
            const double q2 = q0 + q1 * (k.z - p.low.z), w = k.dz / std::sqrt(q2), w3 = w / q2;
            c.fall -= w * q2;
            c.x -= X * w;
            c.y -= Y * w;
            c.dxx -= X * X * w3;
            c.dxy -= X * Y * w3;
            c.dyy -= Y * Y * w3;
        }
    }
    // the time is the slowness times the way, along and down: s x + the integral of q. Counted so, and not by the sum of
    // u / (a^2 q), a ray's time to a given place is right to the square of what the slowness is off by (Fermat), and has
    // no 1 / q in it to go wrong where the ray grazes
    c.t = sx * c.x + sy * c.y + c.fall;
    c.through = true;
    return c;
}

double slownessLimit(const Path& p, double ex, double ey) {
    double most = p.top.m * (p.top.a + ex * p.top.we + ey * p.top.wn);
    auto see = [&](const PathPoint& k) { most = std::fmax(most, k.m * (k.a + ex * k.we + ey * k.wn)); };
    see(p.low);
    for (int i = 0; i < p.n; ++i) see(p.k[i]);
    return most > 0 ? 1 / most : 1e9;
}

bool aimAt(const Path& p, double x, double y, double* sx, double* sy, Carried* out) {
    const double far = std::hypot(x, y), z = p.zTop - p.zLow;
    double s0 = *sx, s1 = *sy;
    if (s0 == 0 && s1 == 0 && far > 0) {   // no ray to start from: the straight line's
        const double k = 1 / (p.low.a * std::sqrt(far * far + z * z));
        s0 = x * k;
        s1 = y * k;
    }
    const double tol = 1e-4 + 1e-9 * far;   // m
    Carried c = carry(p, s0, s1);
    for (int i = 0; i < 40; ++i) {
        if (!c.through) {   // past the limit: back inside
            const double n = std::hypot(s0, s1), lim = n > 0 ? slownessLimit(p, s0 / n, s1 / n) : 1;
            const double back = n > lim ? 0.999 * lim / n : 0.9;
            s0 *= back;
            s1 *= back;
            c = carry(p, s0, s1);
            continue;
        }
        const double ex = x - c.x, ey = y - c.y;
        if (std::hypot(ex, ey) < tol) { *sx = s0; *sy = s1; *out = c; out->t += s0 * ex + s1 * ey; return true; }
        const double det = c.dxx * c.dyy - c.dxy * c.dxy;
        double n0 = s0 + (c.dyy * ex - c.dxy * ey) / det, n1 = s1 + (c.dxx * ey - c.dxy * ex) / det;
        const double n = std::hypot(n0, n1);
        if (n > 0) {
            const double lim = slownessLimit(p, n0 / n, n1 / n), was = std::hypot(s0, s1);
            if (n >= lim) {   // Newton's step goes past the last ray there is: half way to it instead
                if (was > lim * (1 - 1e-13)) return false;   // and that is as far as sound goes: the shadow
                const double to = 0.5 * (std::fmin(was, lim) + lim);
                n0 *= to / n;
                n1 *= to / n;
            }
        }
        s0 = n0;
        s1 = n1;
        c = carry(p, s0, s1);
    }
    return false;
}

// ---- the shape ----------------------------------------------------------------------------------

BoomShape shapeOf(double amax, double le, double ratio) {
    BoomShape b{amax, le, ratio, le, 0};
    // F(y) = (k1 / sqrt(y) + 4 k2 sqrt(y)) / 2 pi for an area k1 x + k2 x^2: nil at y = -k1 / 4 k2, if that is on the body
    const double k1 = 4 * ratio - 1, k2 = 2 - 4 * ratio;
    if (k2 < 0 && -k1 / (4 * k2) < 1) b.y0 = -k1 / (4 * k2) * le;
    b.impulse = fArea(b, b.y0);
    return b;
}

double fOf(const BoomShape& b, double y) {
    const double u = y / b.le;
    return b.amax / (2 * PI * std::pow(b.le, 1.5)) * ((4 * b.ratio - 1) / std::sqrt(u) + 4 * (2 - 4 * b.ratio) * std::sqrt(u));
}

double fArea(const BoomShape& b, double y) {
    const double u = y / b.le, r = std::sqrt(u);
    return b.amax / (2 * PI * std::sqrt(b.le)) * (2 * (4 * b.ratio - 1) * r + 8.0 / 3.0 * (2 - 4 * b.ratio) * u * r);
}

// Carlson's equation (1) is Whitham's far field with K_S l^3/4 for 2^(1/4) gamma / sqrt(gamma + 1) sqrt(impulse).
double shapeFactor(const BoomShape& b, double length) {
    return std::pow(2.0, 0.25) * GAMMA / std::sqrt(GAMMA + 1) * std::sqrt(b.impulse) / std::pow(length, 0.75);
}

// The craft's own area, m2, a station each metre from the nose, square to its axis: the skin and the fins, and past
// the tail the bells and what they blow; and how much of its planform lies ahead of each. Both are craft-shape.js's
// (web/test/boom.test.mjs holds them to it).
const int STATIONS = 35;
const double AREA[STATIONS] = {0.00, 0.67, 1.67, 2.85, 4.62, 6.27, 7.22, 7.79, 8.18, 8.87, 9.52, 10.15, 10.76, 11.32, 11.83, 12.28, 12.71, 13.16,
                               13.68, 14.28, 14.89, 15.49, 16.15, 16.85, 17.47, 17.88, 17.87, 17.40, 16.50, 15.33, 13.80, 11.67, 6.36, 6.28, 6.28};
const double PLAN[STATIONS] = {0.0000, 0.0026, 0.0080, 0.0155, 0.0247, 0.0354, 0.0476, 0.0612, 0.0762, 0.0929, 0.1112, 0.1310, 0.1525, 0.1755, 0.2001, 0.2263, 0.2541, 0.2835,
                               0.3147, 0.3482, 0.3841, 0.4230, 0.4650, 0.5100, 0.5583, 0.6097, 0.6642, 0.7218, 0.7822, 0.8441, 0.9065, 0.9688, 1.0000, 1.0000, 1.0000};
const double MOUTHS = 6.28;   // m2: the two bells', AREA's last

BoomShape craftShape(double mach, double qbar, double lift) {
    // Carlson's steps: the area due to lift, sqrt(M^2 - 1) L / 2 q times the planform ahead (his 1.4 p M^2 is 2 q),
    // on top of the craft's own; the greatest and where; and the area half way there
    const double B = qbar > 0 ? std::sqrt(std::fmax(0.0, mach * mach - 1)) * lift / (2 * qbar) : 0;
    double e[STATIONS];
    int at = 1;
    for (int i = 0; i < STATIONS; ++i) {
        e[i] = std::fmax(0.0, AREA[i] + B * PLAN[i]);
        if (e[i] > e[at]) at = i;
    }
    const double half = 0.5 * at;
    const int i = (int)half;
    const double mid = e[i] + (e[i + 1] - e[i]) * (half - i);
    return shapeOf(std::fmax(e[at], 0.1), at, clampd(mid / std::fmax(e[at], 0.1), 0.26, 1));
}

bool exhaustShape(double thrust, double p, BoomShape* out) {
    // High up the exhaust swells to a body behind the craft bigger than the craft. TP-1122's third sample gives the
    // one point it is scaled from (chosen): five F-1 engines, 38.8 MN near vacuum, at 490 Pa made 14,700 m2 over 160 m,
    // so 0.186 of the thrust over the pressure, and a length 1.32 of that area's root; half way along, 0.39 of it.
    // The bells' own mouths are in the craft's area already: only what the exhaust swells to beyond them is new.
    const double area = thrust > 0 && p > 0 ? 0.186 * thrust / p - MOUTHS : 0;
    if (!(area > 0.5)) return false;
    *out = shapeOf(area, 1.32 * std::sqrt(area), 0.39);
    return true;
}

// The craft's wave and the exhaust's run together: the one that has the stronger bow shock at this age is heard, and
// the whole is as long as the longer.
Shocks loudest(const BoomShape& craft, const BoomShape* exhaust, double age, double body) {
    Shocks o = shocksOf(craft, age, body);
    if (!exhaust) return o;
    const Shocks x = shocksOf(*exhaust, age, body);
    const double length = std::fmax(o.length, x.length);
    if (x.bow > o.bow) o = x;
    o.length = length;
    return o;
}

Shocks shocksOf(const BoomShape& b, double age, double body) {
    Shocks o{0, 0, body};
    if (!(age > 0)) return o;
    // the equal-area rule: the bow shock stands on the part of the wave whose F it has: 1/2 age F^2 = the F-function's
    // area it has cut off, between the nose, where F is without bound, and y0, where it is nil
    double lo = 0, hi = b.y0;
    for (int i = 0; i < 60; ++i) {
        const double y = 0.5 * (lo + hi), f = fOf(b, y);
        if (0.5 * age * f * f > fArea(b, y)) lo = y; else hi = y;
    }
    const double y1 = 0.5 * (lo + hi);
    o.bow = std::sqrt(2 * fArea(b, y1) / age);
    o.lead = age * o.bow - y1;
    // From bow to tail shock: the craft's own length near by; far off, where all of the front has gone into the shock,
    // twice the way from the bow shock to the middle, for the N-wave's halves are alike (Carlson). Between, by how much
    // of the front the shock has cut off (chosen).
    o.length = body + 2 * std::fmax(0.0, o.lead) + (2 * b.y0 - body) * (y1 / b.y0);
    return o;
}

// ---- what is heard -----------------------------------------------------------------------------

namespace {

// How the arrival's rate changes as the craft flies on, for a listener D away: with the craft's own acceleration, and
// without, as of one flying straight and steady.
struct Curve { double curve, steady; };
struct Leave {   // the ray as it leaves the craft, and how the air changes there with height
    PathPoint k;
    Local2 o;
    double da, dwe, dwn;
};
Curve curveOf(const Leave& L, const Source& s, bool flat, double dxx, double dxy, double dyy) {
    const PathPoint& k = L.k;
    const Local2& o = L.o;
    // the ground's place under the craft moves, and the ray's own slope as it climbs: the slowness must follow
    const double gx = -k.m * (s.ve + o.px * s.vu), gy = -k.m * (s.vn + o.py * s.vu), det = dxx * dyy - dxy * dxy;
    const double dsx = (dyy * gx - dxy * gy) / det, dsy = (dxx * gy - dxy * gx) / det;
    const double dm = flat ? 0 : -k.m / RE;   // (1/m) dm/dz
    const double lx = k.m * dsx + o.sx * dm * s.vu, ly = k.m * dsy + o.sy * dm * s.vu;
    const double du = -lx * k.we - ly * k.wn - (o.sx * L.dwe + o.sy * L.dwn) * s.vu;
    const double dq = (o.u * du / (k.a * k.a) - o.u * o.u * L.da * s.vu / (k.a * k.a * k.a) - o.sx * lx - o.sy * ly) / o.q;
    const double steady = -(lx * s.ve + ly * s.vn - dq * s.vu);
    return {steady - (o.sx * s.ae + o.sy * s.an - o.q * s.au), steady};
}

bool leaveAt(const Column& c, const Path& p, double sx, double sy, Leave* L) {
    L->k = p.top;
    if (!inAir(L->k, sx, sy, &L->o)) return false;
    const PathPoint below = pointAt(c, p.zTop - 1, 0);   // the air's change with height, on the ray's side of a kink
    L->da = L->k.a - below.a;
    L->dwe = L->k.we - below.we;
    L->dwn = L->k.wn - below.wn;
    return true;
}

// t''', for the place the ray comes down at: t'' of the rays to that same place a moment before and a moment after, the
// craft flying on as it does. (The rate at which D changes has no short form in moving layers.) With a ray on one side
// only, by that one; 0 with none.
double thirdOf(const Column& c, const Path& p, const Source& s, double sx, double sy, const Carried& r, double now) {
    const double dt = std::fmin(0.25, 0.05 * r.t), m = p.top.m;
    double at[2] = {0, 0};
    bool lit[2];
    for (int i = 0; i < 2; ++i) {
        const double h = i ? dt : -dt;
        Source n = s;
        n.z += (s.vu + 0.5 * s.au * h) * h;
        n.ve += s.ae * h; n.vn += s.an * h; n.vu += s.au * h;
        Path q;
        Leave L;
        Carried k;
        double ax = sx, ay = sy;
        lit[i] = pathDown(c, n.z, p.zLow, &q) && aimAt(q, r.x - m * (s.ve + 0.5 * s.ae * h) * h, r.y - m * (s.vn + 0.5 * s.an * h) * h, &ax, &ay, &k) && leaveAt(c, q, ax, ay, &L);
        if (lit[i]) at[i] = curveOf(L, n, c.flat, k.dxx, k.dxy, k.dyy).curve;
    }
    return lit[0] && lit[1] ? (at[1] - at[0]) / (2 * dt) : lit[1] ? (at[1] - now) / dt : lit[0] ? (now - at[0]) / dt : 0;
}

// A focus is as sharp as the wave is short: where t'' goes to nought the third derivative still spreads the arrival,
// and sound that leaves within dt adds up only while 1/6 t''' dt^3 is less than the time the shock's own spike takes.
// So 1 / sqrt(t'') is held to 6^(1/3) / sqrt(2) spike^(-1/6) t'''^(-1/3), the caustic's cube-root law. The spike is
// chosen, FOCUS_S, for the two to five times that flights have measured (docs/provenance.md, 1h); near by, where the
// wave has not had the way to lengthen in, it is shorter, in proportion to how far off under FOCUS_M.
const double FOCUS_S = 0.01, FOCUS_M = 200;
double held(double curve, double third, double way) {   // 1 / sqrt(t''), held at a focus
    const double t2 = std::fabs(curve), t3 = std::fabs(third), spike = FOCUS_S * clampd(way / FOCUS_M, 1e-3, 1);
    const double most = t3 > 0 ? 1.28493 * std::pow(spike, -1.0 / 6.0) * std::pow(t3, -1.0 / 3.0) : 1e9;
    return t2 * most * most > 1 ? 1 / std::sqrt(t2) : most;
}

// The mean of 1 / sqrt(|A|) over a stretch where A runs straight from a to b, through nought or not.
double meanInverseRoot(double a, double b) {
    const double x = std::sqrt(std::fabs(a)), y = std::sqrt(std::fabs(b));
    if (!(x + y > 0)) return 0;
    return (a < 0) == (b < 0) || a == 0 || b == 0 ? 2 / (x + y) : 2 * (x + y) / (x * x + y * y);
}

}   // namespace

Heard hear(const Column& c, const Path& p, const Source& s, double sx, double sy, const Carried& r, bool loud) {
    Heard h{};
    Leave L;
    if (!leaveAt(c, p, sx, sy, &L)) return h;
    double p1, rho1, rhoL, pL;
    c.gas(c, p.zTop, &p1, &rho1);
    c.gas(c, p.zLow, &pL, &rhoL);
    const PathPoint& k1 = L.k;
    const double wx = s.ve - k1.we, wy = s.vn - k1.wn, wz = s.vu, air = std::sqrt(wx * wx + wy * wy + wz * wz);
    h.mach = air / k1.a;
    h.close = 1 - (L.o.sx * s.ve + L.o.sy * s.vn - L.o.q * s.vu);
    Local2 low;
    if (!inAir(p.low, sx, sy, &low)) return h;
    const double cn = p.low.a / low.u;
    h.el = std::asin(clampd(low.q * cn, -1, 1));
    h.az = std::atan2(-low.sx, -low.sy);
    if (h.az < 0) h.az += 2 * PI;
    // the point source's spreading: how far away in still, uniform air it would be as thin (Blokhintzev's invariant).
    // Its square is det D times what the air is at either end
    const double u1p4 = L.o.u * L.o.u * L.o.u * L.o.u;
    auto ends = [&](const Local2& o, double m, double rho) { return rho1 / rho * o.q * L.o.q * u1p4 / (o.u * o.u * k1.m * k1.m * m * m); };
    h.spread = std::sqrt(std::fmax(0.0, ends(low, p.low.m, rhoL) * (r.dxx * r.dyy - r.dxy * r.dxy)));
    const Curve end = curveOf(L, s, c.flat, r.dxx, r.dxy, r.dyy);
    h.curve = end.curve;
    if (h.mach <= 1 || !loud) return h;

    // the lift's part toward this ray, and so the shape
    const double n1 = k1.a / L.o.u, nx = L.o.sx * n1, ny = L.o.sy * n1, nz = -L.o.q * n1;   // the wave front's normal
    const double along = (nx * wx + ny * wy + nz * wz) / air;
    const double ox = nx - along * wx / air, oy = ny - along * wy / air, oz = nz - along * wz / air, across = std::sqrt(ox * ox + oy * oy + oz * oz);
    const double toward = across > 1e-9 ? -(ox * s.lift[0] + oy * s.lift[1] + oz * s.lift[2]) / across : 0;
    const BoomShape craft = craftShape(h.mach, 0.5 * rho1 * air * air, toward);
    BoomShape exhaust;
    const bool blows = exhaustShape(s.thrust, p1, &exhaust);

    // The age, from the craft down, a slice at a time. What it adds up has 1 / sqrt(R^2 t'') in it: no end to it at the
    // craft, where the tube is nothing wide, nor where a fold crosses the way; but it runs nearly straight from one end of a
    // slice to the other, so its root's inverse is averaged over the slice in closed form, through such a place or not.
    const double P1 = p1 * GAMMA * h.mach * h.mach * std::sqrt(h.mach * k1.a / 2);
    double lambda = 0, hi = p.zTop, was = 0;
    Carried d{0, 0, 0, 0, 0, 0, 0, true};
    const int SLICES = 12;
    for (int i = c.nKinks; i >= 0 && hi > p.zLow; --i) {
        const double lo = i > 0 && c.kinks[i - 1] > p.zLow ? c.kinks[i - 1] : p.zLow;
        if (lo >= hi) continue;
        const double mid = 0.5 * (hi + lo), half = 0.5 * (hi - lo);
        for (int j = 0; j < SLICES; ++j) {
            const double from = std::cos(PI * j / SLICES), to = std::cos(PI * (j + 1) / SLICES), dz = half * (from - to);
            const PathPoint k = pointAt(c, mid + 0.5 * half * (from + to), 0);
            Local2 o;
            if (!inAir(k, sx, sy, &o)) return h;
            add(d, k, o, dz);
            double pk, rho;
            c.gas(c, k.z, &pk, &rho);
            const double now = (d.dxx * d.dyy - d.dxy * d.dxy) * curveOf(L, s, c.flat, d.dxx, d.dxy, d.dyy).curve / L.o.u;
            lambda += 0.5 * (GAMMA + 1) * P1 * o.u * o.u / (rho * k.a * k.a * k.a * k.a * o.q) * meanInverseRoot(was, now) / std::sqrt(ends(o, k.m, rho)) * dz;
            was = now;
        }
        hi = lo;
    }
    const double pass = air / L.o.u;   // m/s: how fast the wave's length goes by one standing still
    h.age = lambda * pass;
    const double third = thirdOf(c, p, s, sx, sy, r, end.curve) / L.o.u;
    const double g = held(end.curve / L.o.u, third, h.spread);
    h.focus = g / held(end.steady / L.o.u, third, h.spread);
    const Shocks k = loudest(craft, blows ? &exhaust : nullptr, h.age, OC_BOOM_LENGTH_M);
    h.dp = P1 * k.bow * g / h.spread;
    h.dur = k.length / pass;
    h.lead = k.lead / pass;
    return h;
}

double flattest(const Path& p, double sx, double sy) {
    Local2 o;
    if (!inAir(p.low, sx, sy, &o)) return 0;
    const double ground = o.q * p.low.a / o.u;
    double least = ground;
    for (int i = 0; i < p.n; ++i) {
        if (!inAir(p.k[i], sx, sy, &o)) return 0;
        least = std::fmin(least, o.q * p.k[i].a / o.u);
    }
    return least < ground * (1 - 1e-9) ? std::asin(least) : 0.5 * PI;
}

bool coneRay(const Column& c, const Source& s, double around, double* sx, double* sy) {
    const PathPoint k = pointAt(c, s.z, 0);
    const V3 w{s.ve - k.we, s.vn - k.wn, s.vu};
    const double air = norm(w), mach = air / k.a;
    if (!(mach > 1)) return false;
    const V3 x = w * (1 / air);
    V3 down = V3{0, 0, -1} - x * dot(V3{0, 0, -1}, x);
    if (norm(down) < 1e-6) down = {0, 1, 0};   // straight up or down: any side is as low as another
    down = unit(down);
    const V3 right = cross(down, x);
    const V3 n = x * (1 / mach) + (down * std::cos(around) + right * std::sin(around)) * std::sqrt(1 - 1 / (mach * mach));
    const double cn = k.a + n.x * k.we + n.y * k.wn;
    if (!(n.z < 0) || !(cn > 0)) return false;
    *sx = n.x / cn / k.m;
    *sy = n.y / cn / k.m;
    return true;
}

}   // namespace oc
