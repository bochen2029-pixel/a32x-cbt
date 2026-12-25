// boom.cpp — see orbit_boom.h: Mach 1 where the craft is and when it goes through it, the buffet about it, and who
// hears the boom, where, when and how hard. The rays and the shocks are boom_ray.cpp's; this watches the flight and
// follows each listener. It pushes on nothing.
//
// An ear. The sound leaving the craft at t arrives at t + T. While that hour goes by forward the craft is slower
// toward the ear than its own sound; when it goes back, what leaves later is heard first. Where it stands still, all
// that leaves about then arrives at once, and that is the shock wave: at its earliest, the Mach cone going by; at its
// latest, the other wave of a craft speeding up, which has been through its focus. So an ear needs no history of the
// flight, only its last look; and the look keeps to steps that are multiples of LOOK, so that a flight stepped in any
// pieces hears the same. MIT.

#include "boom_ray.h"

#include <cstring>
#include <initializer_list>

namespace oc {

long long boomWatched = 0;

namespace {

double out[OC_BOOM_COUNT];
double earsOut[OC_BOOM_EARS * OC_BOOM_EAR_COUNT];

static_assert(sizeof(BoomState::ear) / sizeof(BoomEar) == OC_BOOM_EARS, "boom_state.h's ears are not orbit_boom.h's");

// ---- the numbers (chosen, but where a source is named) ------------------------------------------

const double MACH_ONSET = 0.85, MACH_FULL = 0.94, MACH_ONE = 1.0, MACH_SMOOTH = 1.10;   // the buffet's rise, its worst, and its end
const double BUFFET_CN = 0.012;          // its force, rms, over the dynamic pressure and the wing: 0.2 g low down, heavy buffet; 0.06 g at 10 km
const double Q_ONE = 0.5 * 1.4 * 101325; // Pa: the dynamic pressure of Mach 1 at sea level, where the buffet reads 1
const double CLEAR = 0.02;               // of Mach: past this from Mach 1, the next passing of it counts at once; short of it, a gust's flutter
const int LOOK = 5;                      // steps between an ear's looks, 0.1 s; every step with the craft within NEAR_M
const double NEAR_M = 3000;
const double NOSE_M = 16;                // m from the centre of mass: the shocks' sound is counted from the nose (craft-shape.js)
const double EAR0_ALONG = 1800, EAR0_ASIDE = 130, EAR0_H = 1.7;   // m: beside the runway, from its start along it and to its left; standing
const double PUSH_S = 0.4;               // s: over how long the craft's acceleration is smoothed before a focus is made of it: sound that leaves within about a second adds up, and a gust's jerk cannot focus it
const double FLAT = 2 * D2R;             // rad: a ray lying flatter than this somewhere over the ground is lost (TP-1122's program stops there too)
const double REFLECTED_BELOW = 10;       // m: an ear lower than this hears the ground's reflection with the wave: twice the pressure (Carlson's K_R)

double smooth(double a, double b, double x) { const double t = clampd((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
double onset(double mach) { return smooth(MACH_ONSET, MACH_FULL, mach) * (1 - smooth(MACH_ONE, MACH_SMOOTH, mach)); }

V3 toEarth(V3 x, double t) { const double th = WE * t, c = std::cos(th), s = std::sin(th); return {c * x.x + s * x.y, -s * x.x + c * x.y, x.z}; }

// The craft over the ground: where its nose is, and how it moves there in the local east, north and up.
struct Over { V3 up, east, north; double lat, lon, z; double ve, vn, vu; };
Over overGround(const State& s) {
    const double t = timeOf(s);
    const V3 p = toEarth(s.r + rot(s.q, V3{NOSE_M, 0, 0}), t), v = toEarth(s.v - cross(V3{0, 0, WE}, s.r), t);
    Over o;
    const double r = norm(p);
    o.up = p * (1 / r);
    o.z = r - RE;
    const V3 e = cross(V3{0, 0, 1}, o.up);
    o.east = norm(e) > 1e-12 ? unit(e) : V3{0, 1, 0};
    o.north = cross(o.up, o.east);
    o.lat = std::asin(clampd(o.up.z, -1, 1));
    o.lon = std::atan2(p.y, p.x);
    o.ve = dot(v, o.east);
    o.vn = dot(v, o.north);
    o.vu = dot(v, o.up);
    return o;
}

Source sourceOf(const State& s, const Local& L, const Over& o) {
    Source src;
    src.z = o.z;
    src.ve = o.ve; src.vn = o.vn; src.vu = o.vu;
    src.ae = s.boom.ae; src.an = s.boom.an; src.au = s.boom.au;
    double cl = 0, cd = 0;
    V3 lift{0, 0, 0};
    if (L.tas > 1) {   // as orbit_core.cpp pushes the craft: across the wind, in its plane of symmetry
        liftDrag(L.alpha, L.mach, &cl, &cd, L.qbar);
        lift = toEarth(rot(s.q, unit(cross(V3{0, 1, 0}, L.vAirBody * (1 / L.tas)))), timeOf(s)) * (cl * L.qbar * S_REF);
    }
    src.lift[0] = dot(lift, o.east);
    src.lift[1] = dot(lift, o.north);
    src.lift[2] = dot(lift, o.up);
    src.thrust = s.prop > 0 ? s.thr * T_MAX : 0;
    return src;
}

bool watched(const State& s, double z) { return !s.crashed && z < OC_BOOM_TOP_M && z > 0; }

// ---- an ear -------------------------------------------------------------------------------------

// The way from the craft to an ear on the ground, east and north, m.
void wayTo(const Over& o, const BoomEar& e, double* x, double* y) {
    const V3 up{std::cos(e.lat) * std::cos(e.lon), std::cos(e.lat) * std::sin(e.lon), std::sin(e.lat)};
    const V3 off = up - o.up * dot(up, o.up);
    const double sine = norm(off), way = RE * std::atan2(sine, dot(up, o.up));
    *x = sine > 0 ? dot(off, o.east) / sine * way : 0;
    *y = sine > 0 ? dot(off, o.north) / sine * way : 0;
}

void queue(BoomEar& e, const BoomArrival& a) {   // the soonest first; full, the weakest goes
    if (e.waiting == BOOM_QUEUE) {
        int weak = 0;
        for (int i = 1; i < BOOM_QUEUE; ++i) if (e.next[i].dp < e.next[weak].dp) weak = i;
        if (a.dp <= e.next[weak].dp) return;
        for (int i = weak; i < BOOM_QUEUE - 1; ++i) e.next[i] = e.next[i + 1];
        --e.waiting;
    }
    int at = e.waiting++;
    for (; at > 0 && e.next[at - 1].t > a.t; --at) e.next[at] = e.next[at - 1];
    e.next[at] = a;
}

struct Glance { bool lit; double sx, sy; Carried r; Heard h; };
Glance glance(const Column& c, const Source& src, const BoomEar& e, double x, double y, double sx, double sy, bool loud = false) {
    Glance g{};
    Path p;
    if (!pathDown(c, src.z, e.h, &p)) return g;
    g.sx = sx;
    g.sy = sy;
    if (!aimAt(p, x, y, &g.sx, &g.sy, &g.r)) return g;
    g.h = hear(c, p, src, g.sx, g.sy, g.r, loud);
    g.lit = g.h.spread > 0;
    return g;
}

void look(BoomEar& e, const Column& c, const Source& src, const Over& o, double t) {
    double x, y;
    wayTo(o, e, &x, &y);
    const bool was = e.lit;
    if (!(src.z > e.h + 1) || std::hypot(x, y) > OC_BOOM_FAR_M) { e.lit = 0; return; }
    const Glance g = glance(c, src, e, x, y, was ? e.sx : 0, was ? e.sy : 0);
    if (!g.lit) { e.lit = 0; return; }
    if (was && (e.close < 0) != (g.h.close < 0) && t > e.t) {
        // Between the last look and this the arrival stood still. Where: the flight between them, a cubic through both
        // places and velocities, asked again at each guess until the rate there is nought (the secant, kept inside).
        double f0 = 0, c0 = e.close, f1 = 1, c1 = g.h.close;
        const double dt = t - e.t;
        Source at = src;
        Glance k = g;
        double f = 1, px = x, py = y;
        for (int i = 0; i < 12; ++i) {
            f = f0 + (f1 - f0) * clampd(c0 / (c0 - c1), 0.02, 0.98);
            const double f2 = f * f, f3 = f2 * f, a = 2 * f3 - 3 * f2 + 1, b = f3 - 2 * f2 + f, cc = -2 * f3 + 3 * f2, d = f3 - f2;
            const double m = RE / (RE + src.z);
            px = a * e.x + b * dt * (-e.ve * m) + cc * x + d * dt * (-src.ve * m);
            py = a * e.y + b * dt * (-e.vn * m) + cc * y + d * dt * (-src.vn * m);
            at.z = a * e.z + b * dt * e.vu + cc * src.z + d * dt * src.vu;
            at.ve = e.ve + (src.ve - e.ve) * f;
            at.vn = e.vn + (src.vn - e.vn) * f;
            at.vu = e.vu + (src.vu - e.vu) * f;
            k = glance(c, at, e, px, py, k.sx, k.sy);
            if (!k.lit) break;
            if (std::fabs(k.h.close) < 1e-9) break;
            if ((k.h.close < 0) == (c0 < 0)) { f0 = f; c0 = k.h.close; } else { f1 = f; c1 = k.h.close; }
        }
        if (k.lit) k = glance(c, at, e, px, py, k.sx, k.sy, true);   // and how hard it is
        if (k.lit && k.h.dp > 0) {
            BoomArrival a{};
            a.left = e.t + f * dt;
            a.t = a.left + k.r.t - k.h.lead;
            a.dur = k.h.dur;
            a.lead = k.h.lead;
            a.dp = k.h.dp * (e.h < REFLECTED_BELOW ? 2 : 1);
            a.focus = k.h.focus;
            a.az = k.h.az;
            a.el = k.h.el;
            a.kind = k.h.curve > 0 ? OC_BOOM_KIND_N : OC_BOOM_KIND_U;
            queue(e, a);
        }
    }
    e.lit = 1;
    e.t = t;
    e.at = t + g.r.t;
    e.close = g.h.close;
    e.sx = g.sx; e.sy = g.sy;
    e.x = x; e.y = y; e.z = src.z;
    e.ve = src.ve; e.vn = src.vn; e.vu = src.vu;
    e.spread = g.h.spread;
    e.az = g.h.az; e.el = g.h.el;
}

// How many of the queued waves have come by t.
int comeBy(const BoomEar& e, double t) { int n = 0; while (n < e.waiting && e.next[n].t <= t) ++n; return n; }

void place(BoomEar& e, double lat, double lon, double h) {
    e = BoomEar{};
    e.on = 1;
    e.lat = lat;
    e.lon = lon;
    e.h = h;
}

}   // namespace

void boomReset(State& s) {
    s.boom = BoomState{};
    s.boom.armed = 1;
    // beside the runway, on its left
    const V3 fwd = site.e * std::sin(site.hdg) + site.n * std::cos(site.hdg), left = cross(site.u, fwd);
    const V3 p = unit(site.p0 + fwd * EAR0_ALONG + left * EAR0_ASIDE);
    place(s.boom.ear[0], std::asin(clampd(p.z, -1, 1)), std::atan2(p.y, p.x), EAR0_H);
}

void boomSee(State& s, const Local& L) {
    if (&s != &g) return;   // the flight itself, not the copies the core flies ahead (placeRing's)
    ++boomWatched;
    BoomState& b = s.boom;
    const Over o = overGround(s);
    const double t = timeOf(s);
    // Another air is another sound: flying into the open Ring's, or out of it, or down into the Earth's from where there is
    // none to speak of, passes no barrier, whatever the Mach numbers on either side.
    const int air = L.inRing ? 2 : o.z < OC_BOOM_TOP_M ? 1 : 0;
    if (air != b.air || air == 0) b.valid = 0;
    b.air = air;
    // Mach 1. In smooth air each passing of it counts, at the step it happens; in gusts the airspeed may flutter
    // about it, so after one the craft must have been CLEAR of it before the next counts at once, and else the
    // passing counts when it is CLEAR on the other side, with the hour it last went through.
    if (b.valid && (b.machLast < 1) != (L.mach < 1)) {
        const double now[8] = {t, L.alt, L.tas, o.lat, o.lon, L.air.temp, L.air.sound, L.qbar};
        std::memcpy(b.pass, now, sizeof now);
    }
    if (std::fabs(L.mach - 1) > CLEAR && (L.mach > 1) == (b.super != 0)) b.armed = 1;
    if (b.valid && (L.mach >= 1) != (b.super != 0) && (b.armed || std::fabs(L.mach - 1) > CLEAR)) {
        b.super = L.mach >= 1;
        b.armed = std::fabs(L.mach - 1) > CLEAR;
        b.crossUp = b.super;
        ++(b.super ? b.crossings : b.downs);
        b.crossT = b.pass[0]; b.crossAlt = b.pass[1]; b.crossTas = b.pass[2]; b.crossLat = b.pass[3];
        b.crossLon = b.pass[4]; b.crossTemp = b.pass[5]; b.crossSound = b.pass[6]; b.crossQbar = b.pass[7];
    }
    if (b.valid) {
        const double k = 1 / PUSH_S;
        b.ae += (o.ve - b.veLast - b.ae * OC_DT) * k;
        b.an += (o.vn - b.vnLast - b.an * OC_DT) * k;
        b.au += (o.vu - b.vuLast - b.au * OC_DT) * k;
    } else {
        b.super = L.mach >= 1;
        b.ae = b.an = b.au = 0;
    }
    b.machLast = L.mach;
    b.veLast = o.ve; b.vnLast = o.vn; b.vuLast = o.vu;
    b.valid = 1;

    const bool looks = watched(s, o.z) && !s.onGround;
    const Column c = standardColumn(s.wind, o.lat, o.lon, t);
    Source src;
    bool have = false;
    for (int i = 0; i < OC_BOOM_EARS; ++i) {
        BoomEar& e = b.ear[i];
        if (!e.on) continue;
        for (int n = comeBy(e, t); n > 0; --n) {   // gone by: the queue moves up
            e.last = e.next[0];
            ++e.heard;
            for (int k = 0; k + 1 < e.waiting; ++k) e.next[k] = e.next[k + 1];
            e.next[--e.waiting] = BoomArrival{};
        }
        if (!looks) { e.lit = 0; continue; }
        const bool close = e.lit && std::hypot(e.x, e.y) + e.z < NEAR_M;
        if (s.n % LOOK != 0 && !close) continue;
        if (!have) { src = sourceOf(s, L, o); have = true; }
        look(e, c, src, o, t);
    }
}

void boomWriteOut(const State& s) {
    std::memset(out, 0, sizeof out);
    std::memset(earsOut, 0, sizeof earsOut);
    const Local L = localOf(s);
    const BoomState& b = s.boom;
    const double t = timeOf(s);
    out[OC_BOOM_MACH] = L.mach;
    out[OC_BOOM_SOUND] = L.air.sound;
    out[OC_BOOM_TEMP] = L.air.temp;
    out[OC_BOOM_CONE_DEG] = L.mach >= 1 ? std::asin(1 / L.mach) * R2D : 0;
    out[OC_BOOM_CROSSINGS] = b.crossings;
    out[OC_BOOM_DOWNS] = b.downs;
    out[OC_BOOM_CROSS_T] = b.crossT;
    out[OC_BOOM_CROSS_UP] = b.crossUp;
    out[OC_BOOM_CROSS_ALT] = b.crossAlt;
    out[OC_BOOM_CROSS_TAS] = b.crossTas;
    out[OC_BOOM_CROSS_LAT_DEG] = b.crossLat * R2D;
    out[OC_BOOM_CROSS_LON_DEG] = b.crossLon * R2D;
    out[OC_BOOM_CROSS_TEMP] = b.crossTemp;
    out[OC_BOOM_CROSS_QBAR] = b.crossQbar;
    out[OC_BOOM_TAS] = L.tas;
    const double on = s.onGround || s.crashed ? 0 : onset(L.mach);
    out[OC_BOOM_ONSET] = on;
    out[OC_BOOM_BUFFET] = on * std::fmin(1.0, L.qbar / Q_ONE);
    out[OC_BOOM_BUFFET_G] = on * BUFFET_CN * L.qbar * S_REF / ((M_DRY + s.prop) * G0);

    for (int i = 0; i < OC_BOOM_EARS; ++i) {
        const BoomEar& e = b.ear[i];
        double* w = earsOut + i * OC_BOOM_EAR_COUNT;
        if (!e.on) continue;
        const int by = comeBy(e, t);   // counted here too: a craft down or docked is not watched, and its booms still come
        w[OC_BOOM_EAR_ON] = 1;
        w[OC_BOOM_EAR_LAT_DEG] = e.lat * R2D;
        w[OC_BOOM_EAR_LON_DEG] = e.lon * R2D;
        w[OC_BOOM_EAR_HEIGHT] = e.h;
        w[OC_BOOM_EAR_LIT] = e.lit;
        if (e.lit) {
            w[OC_BOOM_EAR_SOUND_AT] = e.at + e.close * (t - e.t);   // since the look: carried on at its rate
            w[OC_BOOM_EAR_CLOSING] = e.close;
            w[OC_BOOM_EAR_SPREAD] = e.spread;
            w[OC_BOOM_EAR_AZ_DEG] = e.az * R2D;
            w[OC_BOOM_EAR_EL_DEG] = e.el * R2D;
        }
        const BoomArrival& a = by > 0 ? e.next[by - 1] : e.last;
        w[OC_BOOM_EAR_HEARD] = e.heard + by;
        w[OC_BOOM_EAR_LAST_T] = a.t;
        w[OC_BOOM_EAR_LAST_DUR] = a.dur;
        w[OC_BOOM_EAR_LAST_DP] = a.dp;
        w[OC_BOOM_EAR_LAST_KIND] = a.kind;
        w[OC_BOOM_EAR_LAST_AZ_DEG] = a.az * R2D;
        w[OC_BOOM_EAR_LAST_EL_DEG] = a.el * R2D;
        w[OC_BOOM_EAR_WAITING] = e.waiting - by;
        if (by < e.waiting) {
            const BoomArrival& n = e.next[by];
            w[OC_BOOM_EAR_NEXT_T] = n.t;
            w[OC_BOOM_EAR_NEXT_DUR] = n.dur;
            w[OC_BOOM_EAR_NEXT_DP] = n.dp;
            w[OC_BOOM_EAR_NEXT_KIND] = n.kind;
            w[OC_BOOM_EAR_NEXT_AZ_DEG] = n.az * R2D;
            w[OC_BOOM_EAR_NEXT_EL_DEG] = n.el * R2D;
            w[OC_BOOM_EAR_NEXT_LEFT_T] = n.left;
            w[OC_BOOM_EAR_NEXT_FOCUS] = n.focus;
        }
    }

    // the shocks leaving now, and the ground under them
    const Over o = overGround(s);
    if (!watched(s, o.z) || s.onGround || L.mach < 0.7) return;
    const Column c = standardColumn(s.wind, o.lat, o.lon, t);
    Path p;
    if (!pathDown(c, o.z, 0, &p)) return;
    const double vh = std::hypot(o.ve, o.vn);
    if (vh > 1) {   // flying level this way: its shocks' slowness along the ground is one over its ground speed
        const double ex = o.ve / vh, ey = o.vn / vh, along = ex * p.top.we + ey * p.top.wn, across = ex * p.top.wn - ey * p.top.we;
        out[OC_BOOM_CUTOFF] = std::hypot(1 / (p.top.m * slownessLimit(p, ex, ey)) - along, across) / p.top.a;
    }
    if (!(L.mach > 1)) return;
    const Source src = sourceOf(s, L, o);
    const V3 w{o.ve - p.top.we, o.vn - p.top.wn, o.vu};
    const double air = norm(w), mach = air / p.top.a;
    if (mach > 1) {
        const V3 x = w * (1 / air), down = V3{0, 0, -1} - x * dot(V3{0, 0, -1}, x);
        const V3 side = norm(down) > 1e-6 ? unit(down) : V3{0, 1, 0};
        const double toward = -(side.x * src.lift[0] + side.y * src.lift[1] + side.z * src.lift[2]);
        BoomShape exhaust;   // far off the larger impulse makes the stronger shock
        const double jet = exhaustShape(src.thrust, L.air.p, &exhaust) ? shapeFactor(exhaust, OC_BOOM_LENGTH_M) : 0;
        out[OC_BOOM_KS] = std::fmax(shapeFactor(craftShape(mach, L.qbar, toward), OC_BOOM_LENGTH_M), jet);
    }
    double sx, sy;
    if (coneRay(c, src, 0, &sx, &sy)) {
        const double sn = std::hypot(sx, sy) * p.top.m, u = 1 - (sx * p.top.we + sy * p.top.wn) * p.top.m;
        out[OC_BOOM_EFFECTIVE] = sn > 0 ? u / (p.top.a * sn) : 0;   // one over the wave front's horizontal part (Carlson's M_e)
    }
    // Every ray of the cone, by its angle from straight down: whether it comes down, and how far to the right of the track
    struct Ray { bool down; double sx, sy, right; Carried r; };
    auto ray = [&](double around) {
        Ray k{};
        if (!coneRay(c, src, around, &k.sx, &k.sy)) return k;
        k.r = carry(p, k.sx, k.sy);
        k.down = k.r.through && flattest(p, k.sx, k.sy) > FLAT;
        k.right = vh > 1 ? (k.r.x * o.vn - k.r.y * o.ve) / vh : 0;
        return k;
    };
    // The one that is told of is the one straight under, if it comes down. In a cross wind another may where that does not: the
    // one that is farthest from turning back, by its slowness against the most there is a way through for (the golden section)
    const double STEP = 10 * D2R;
    Ray mid = ray(0);
    double at = 0;
    if (!mid.down && c.wind.strength > 0) {
        auto turning = [&](double around) {   // under 1 it comes down
            double x, y;
            if (!coneRay(c, src, around, &x, &y)) return 1e9;
            const double n = std::hypot(x, y);
            return n > 0 ? n / slownessLimit(p, x / n, y / n) : 0;
        };
        const double G = 0.6180339887498949;
        double lo = -70 * D2R, hi = 70 * D2R, a = hi - G * (hi - lo), b = lo + G * (hi - lo), fa = turning(a), fb = turning(b);
        for (int i = 0; i < 22; ++i) {
            if (fa < fb) { hi = b; b = a; fb = fa; a = hi - G * (hi - lo); fa = turning(a); }
            else { lo = a; a = b; fa = fb; b = lo + G * (hi - lo); fb = turning(b); }
        }
        at = 0.5 * (lo + hi);
        mid = ray(at);
    }
    if (!mid.down) return;
    const Carried r = mid.r;
    sx = mid.sx;
    sy = mid.sy;
    const Heard h = hear(c, p, src, sx, sy, r);
    out[OC_BOOM_REACHES] = 1;
    const double way = std::hypot(r.x, r.y), an = way / RE;
    const V3 to = way > 0 ? o.up * std::cos(an) + (o.east * (r.x / way) + o.north * (r.y / way)) * std::sin(an) : o.up;
    out[OC_BOOM_GROUND_LAT_DEG] = std::asin(clampd(to.z, -1, 1)) * R2D;
    out[OC_BOOM_GROUND_LON_DEG] = std::atan2(to.y, to.x) * R2D;
    out[OC_BOOM_GROUND_T] = t + r.t - h.lead;
    out[OC_BOOM_GROUND_DP] = 2 * h.dp;
    out[OC_BOOM_GROUND_DUR] = h.dur;
    out[OC_BOOM_GROUND_FOCUS] = h.focus;
    out[OC_BOOM_GROUND_RANGE] = way;
    // the carpet's edges: how far to each side of the track any ray still comes down. Mostly that is the last to come down
    // before they stay up; in a steep dive it is one before it
    if (vh > 1) for (int side = -1; side <= 1; side += 2) {
        double far = std::fmax(0.0, side * mid.right), lo = at, hi = 1e9;
        for (int i = 1; i * STEP <= PI + 1e-9; ++i) {
            const double a = at + side * i * STEP;
            const Ray k = ray(a);
            if (!k.down) { hi = a; break; }
            lo = a;
            far = std::fmax(far, side * k.right);
        }
        for (int i = 0; i < 14 && hi < 1e8; ++i) {
            const double m = 0.5 * (lo + hi);
            const Ray k = ray(m);
            if (!k.down) { hi = m; continue; }
            lo = m;
            far = std::fmax(far, side * k.right);
        }
        out[side > 0 ? OC_BOOM_CARPET_RIGHT : OC_BOOM_CARPET_LEFT] = far;
    }
}

void boomHash(const State& s, unsigned& h) {
    const BoomState& b = s.boom;
    auto d = [&](std::initializer_list<double> v) { hashDoubles(h, v.begin(), (int)v.size()); };
    d({(double)b.valid, (double)b.air, b.machLast, b.veLast, b.vnLast, b.vuLast, b.ae, b.an, b.au, (double)b.super, (double)b.armed, (double)b.crossings, (double)b.downs, (double)b.crossUp,
       b.crossT, b.crossAlt, b.crossTas, b.crossLat, b.crossLon, b.crossTemp, b.crossSound, b.crossQbar});
    hashDoubles(h, b.pass, 8);
    auto wave = [&](const BoomArrival& a) { d({a.t, a.dur, a.dp, a.lead, a.focus, a.left, a.az, a.el, (double)a.kind}); };
    for (const BoomEar& e : b.ear) {
        d({(double)e.on, (double)e.lit, e.lat, e.lon, e.h, e.t, e.at, e.close, e.sx, e.sy, e.x, e.y, e.z, e.ve, e.vn, e.vu, e.spread, e.az, e.el, (double)e.heard, (double)e.waiting});
        wave(e.last);
        for (const BoomArrival& a : e.next) wave(a);
    }
}

}   // namespace oc

using namespace oc;

extern "C" {

const double* oc_boom_out(void) { return oc::out; }
int oc_boom_out_len(void) { return OC_BOOM_COUNT; }
const double* oc_boom_ears_out(void) { return earsOut; }
int oc_boom_ears_out_len(void) { return OC_BOOM_EARS * OC_BOOM_EAR_COUNT; }

void oc_boom_ear(int ear, double lat_deg, double lon_deg, double height_m) {
    if (ear < 0 || ear >= OC_BOOM_EARS || !std::isfinite(lon_deg) || !(std::fabs(lat_deg) <= 90) || !(height_m >= 0 && height_m <= 10000)) return;   // refused
    place(g.boom.ear[ear], lat_deg * D2R, lon_deg * D2R, height_m);
    writeOut();
}

void oc_boom_ear_off(int ear) {
    if (ear < 0 || ear >= OC_BOOM_EARS) return;
    g.boom.ear[ear] = BoomEar{};
    writeOut();
}

void oc_boom_near(double r, double* out4) {
    out4[0] = out4[1] = out4[2] = out4[3] = 0;
    const Local L = localOf(g);
    if (!(r >= 1) || !std::isfinite(r) || !(L.mach > 1) || !(L.qbar > 0)) return;
    double cl, cd;
    liftDrag(L.alpha, L.mach, &cl, &cd, L.qbar);
    const BoomShape b = craftShape(L.mach, L.qbar, cl * L.qbar * S_REF);
    BoomShape exhaust;
    const bool blows = exhaustShape(g.prop > 0 ? g.thr * T_MAX : 0, L.air.p, &exhaust);
    // Whitham's cylinder: k sqrt(r) of age, and the pressure p gamma M^2 F / sqrt(2 beta r)
    const double m2 = L.mach * L.mach, beta = std::sqrt(m2 - 1), age = 2.4 / std::sqrt(2.0) * m2 * m2 / std::pow(beta, 1.5) * std::sqrt(r);
    const Shocks k = loudest(b, blows ? &exhaust : nullptr, age, OC_BOOM_LENGTH_M);
    out4[0] = L.air.p * 1.4 * m2 * k.bow / std::sqrt(2 * beta * r);
    out4[1] = k.length;
    out4[2] = k.lead;
    out4[3] = std::fmax(shapeFactor(b, OC_BOOM_LENGTH_M), blows ? shapeFactor(exhaust, OC_BOOM_LENGTH_M) : 0);
}

unsigned oc_boom_hash(void) {
    unsigned h = 2166136261u;
    boomHash(g, h);
    return h;
}

}   // extern "C"
