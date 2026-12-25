// scene.cpp — see orbit_scene.h. Each scene starts the flight again and leaves the craft somewhere worth flying from,
// in one of two ways: the core flies it there (the edge of space and the orbit: the crew's own climb, which takes the
// core some hundredths of a second), or it is set there directly, moving as a craft in steady flight there would
// (the air), or as the Ring does (the port, the deck), or as the crew's own flight home left it (the entry).
//
// Nothing here is a law of its own. What a scene sets is the state, whole: the clock (the Earth, the Sun and the Ring
// are where they are at its time), the craft's place, velocity, attitude and turn, its drive and its swivel already
// giving what the first step asks of them, its tank, its gear, who flies, and the hands as they would have to be; the
// rest is a new flight's. So a scene starts in balance, not falling into it, and what comes after is any flight's.
//
// The places in the air are measured from the start point's runway, and the ones near the Ring from the Ring, so the
// scenes go where those go. The times are chosen for the light. MIT.

#include "autoland_internal.h"
#include "internal.h"
#include "orbit_fd.h"
#include "range.h"
#include "range_plan.h"
#include "sea.h"
#include "skyline.h"

#include <cmath>
#include <initializer_list>

namespace oc {

namespace {

// ---- chosen: when, where, how fast, and how much is in the tank ------------------------------------------------

// Over Dallas: the city lies south-east of the field, and the craft flies at the field, so there is something ahead
// to fly round. Half a tank, so that the drive lifts the craft and six tenths of its weight more.
const double AERO_T = 9900, AERO_BEARING = 126 * D2R, AERO_RANGE = 17000, AERO_ALT = 3000, AERO_SPEED = 200, AERO_PROP = 15000;

// Long final: as the flight home flies it (return.cpp: FINAL_M, V_PATTERN, glidePath), level at the height the glide
// path has 14 km from the threshold and in line with the runway, 900 m short of where the path starts down, the gear
// down. Inside those 14 km the flight home, asked, would fly its whole circle first.
const double FINAL_T = 9300, FINAL_RANGE = 14900, FINAL_SPEED = 125, FINAL_PATH = 14000, FINAL_SLOPE = 3 * D2R, FINAL_OVER = 18, FINAL_PROP = 4150;

// Gliding at 17C with the tank dry: in line with it, 12 km out and 2,700 m over it, at the speed that takes the craft
// farthest for its height, 5.8 m to the metre (README.md, "Start points"). That is a quarter more height than the straight
// way in wants, for the pilot to be rid of. The gear is up, and the flight director off: what it shows wants a drive.
const double GLIDE_T = 9500, GLIDE_RANGE = 12000, GLIDE_ALT = 2700, GLIDE_SPEED = 122;

// In the Range, 930 km from the runway: over the river in the mouth of its broad valley, 200 m up, flying in, where the Way through the
// mountains begins 5 km on (range_plan.h). Half a tank, as over Dallas.
const double RANGE_T = 900, RANGE_UP = 200, RANGE_SPEED = 200, RANGE_PROP = 15000;
// Low over the Gulf, the platform ahead and the last of the afternoon's Sun behind it and to the right: the swell goes by from the left.
const double GULF_T = 12600, GULF_COURSE = 226 * D2R, GULF_RANGE = 8000, GULF_ALT = 50, GULF_SPEED = 200, GULF_PROP = 15000;

const double EDGE_ALT = 100000;   // m: the crew's climb, stopped here, where space is commonly said to begin
const double ORBIT_SETTLE = 40;   // s after the engine stops: its thrust run down and the nose come round to the Ring

// At the Ring: with what the crew's climb leaves in the tank, less what the way from there takes (README.md: the
// approach takes none, the deck's landing 0.7 t). The deck's day is 72 s long, half a turn of the Ring: the hover and
// the deck begin 14 s after its sunrise, the Sun over the bulkhead behind the craft and 38 degrees up.
const double PORT_T = 1100, PORT_PROP = 4380;
const double HOVER_T = 1125, HOVER_PROP = 4300;
const double DECK_T = 1125, DECK_PROP = 3680, DECK_SETTLE = 4;   // s on its legs before the scene begins
const int DECK_PAD = 1;                                         // the middle one

// On the way in to the open Ring, at the autoland's fix, the autoland flying: with what its capture leaves of the tank at the
// port. The Sun comes up over the craft some seconds after, and over the pad as it comes down to it.
const double APPROACH_T = 1230, APPROACH_PROP = 3950;
const int APPROACH_PAD = 1;

// The entry: the crew's flight home from its first orbit, RETURN pressed at 800 s, as it was at 4,780 s: 13 s before
// the air begins to glow (OC_RET_GLOW, at 4,793.3 s). Written down from that flight (its burn 127 m/s, 4,166 kg left;
// from here it lands on 17C), as the craft's place from the runway (the bearing and the way over the ground), its height,
// and its velocity over the turning Earth: the course, the speed, the climb.
const double ENTRY_T = 4780, ENTRY_BEARING = -77.603603 * D2R, ENTRY_RANGE = 11015153, ENTRY_ALT = 115360;
const double ENTRY_COURSE = 55.618117 * D2R, ENTRY_SPEED = 7542.50, ENTRY_CLIMB = -174.98, ENTRY_PROP = 4166;
const double ENTRY_ATTACK = 40 * D2R;   // belly down, the nose this far over the way it goes: the entry's (return.cpp)

// A flight begun anywhere (oc_begin): this much over the ground, at an attack that leaves the pilot some of the wing; and over
// this height it is not held up by the air at all, but thrown.
const double BEGIN_CLEAR = 20, BEGIN_ATTACK = 20 * D2R, BEGIN_AIR = 60000;

// ---- the clock, and who flies ------------------------------------------------------------------------------------

// The new flight's clock at t, a whole number of steps, off the runway and flown by who. The parts that hand the craft
// back when they refuse it are told who that is, as each step would have told them.
void startAt(double t, int who, int sas, int phase, double prop) {
    g.n = std::llround(t / OC_DT);
    g.autoMode = g.dock.autoBefore = g.deck.autoBefore = who;
    g.sas = sas;
    g.phase = phase;
    g.prop = prop;
    g.onGround = 0;
}

void handsAt(double throttle, int gearDown, double brake) {
    g.gear = gearDown;
    hands = {0, 0, 0, throttle, 0, 0, 0, gearDown, brake};
}

// ---- in the air ----------------------------------------------------------------------------------------------------

V3 spinEarth(V3 v) { return cross(V3{0, 0, WE}, v); }
V3 fromEarth(V3 x, double t) {   // a vector fixed in the Earth, among the stars at time t
    const double c = std::cos(WE * t), s = std::sin(WE * t);
    return {c * x.x - s * x.y, s * x.x + c * x.y, x.z};
}

// The point range over the ground from the runway's threshold along bearing (from north, clockwise), alt up: ECI.
V3 placeFrom(double bearing, double range, double alt, double t) {
    const V3 way = site.e * std::sin(bearing) + site.n * std::cos(bearing);
    return fromEarth(site.u * std::cos(range / RE) + way * std::sin(range / RE), t) * (RE + alt);
}

// The horizontal way at r toward the runway's threshold, and along a course.
V3 towardField(V3 r, double t) {
    const V3 up = unit(r), p = fromEarth(site.u, t);
    return unit(p - up * dot(p, up));
}
V3 alongCourse(V3 r, double course) {
    const V3 up = unit(r), east = unit(cross(V3{0, 0, 1}, up));
    return east * std::sin(course) + cross(up, east) * std::cos(course);
}

// Flight that goes on as it is: at r, at speed through the still air, the way given over the ground and down the slope given.
// The angle of attack and the bank that hold it, the throttle that keeps the speed, and the turn that keeps the craft level
// round the Earth. What has to be held up is what the craft weighs there, less what its path round the Earth takes, and the
// push of the Earth's turn on what moves over it, which wants a few hundredths of a degree of bank. Sets the craft so, and
// returns the push along the way that would keep the speed, N: what the drive gives, where it is lit.
double flySteady(V3 r, V3 way, double speed, double slope, bool lit) {
    const V3 up = unit(r);
    const double rm = norm(r), over = speed * std::cos(slope), climb = -speed * std::sin(slope);
    const V3 v = way * over + up * climb, to = v * (1 / speed);   // over the turning Earth
    // the acceleration of a point keeping this speed and slope: round the Earth's curve, and the Earth's own turn
    const V3 acc = up * (-over * over / rm) + way * (climb * over / rm) + spinEarth(v) * 2 + spinEarth(spinEarth(r));
    const V3 f = acc + r * (MU / (rm * rm * rm));   // what the air and the drive must give, a kilogram
    const double along = dot(f, to);
    const V3 across = f - to * along;
    const double hold = norm(across), mass = M_DRY + g.prop;
    const V3 lift = across * (1 / hold);
    const Air air = atmosphere(rm - RE);
    const double q = 0.5 * air.rho * speed * speed * S_REF;
    double alpha = 0, thrust = 0, wants = 0, cl, cd;
    for (int i = 0; i < 40; ++i) {   // the attack that lifts it, by halving, less the thrust's own part; the two settle in a few
        double lo = 0, hi = 30 * D2R;
        for (int k = 0; k < 50; ++k) {
            alpha = (lo + hi) / 2;
            liftDrag(alpha, speed / air.sound, &cl, &cd);
            (q * cl + thrust * std::sin(alpha) < mass * hold ? lo : hi) = alpha;
        }
        liftDrag(alpha, speed / air.sound, &cl, &cd);
        wants = mass * along + q * cd;
        if (lit) thrust = std::fmax(0.0, wants / std::cos(alpha));
    }
    const V3 x = to * std::cos(alpha) + lift * std::sin(alpha), z = to * std::sin(alpha) - lift * std::cos(alpha);
    g.r = r;
    g.v = v + spinEarth(r);
    g.q = fromAxes(x, cross(z, x), z);
    g.w = irot(g.q, V3{0, 0, WE} + cross(up, v) * (1 / rm));
    g.thr = clampd(thrust / T_MAX, 0, 1);
    return wants;
}

void flyLevel(V3 r, V3 way, double speed) { flySteady(r, way, speed, 0, true); }

// With no drive: down the slope on which the craft's own weight keeps the speed, found by halving.
void glideDown(V3 r, V3 way, double speed) {
    double lo = 0, hi = 45 * D2R;
    for (int i = 0; i < 50; ++i) {
        const double slope = (lo + hi) / 2;
        (flySteady(r, way, speed, slope, false) > 0 ? lo : hi) = slope;
    }
}

// A flight home is under way: the director shows the way to the runway, not to orbit (fd.cpp).
void homeward() { g.fd.home = 1; }

// ---- at the Ring ---------------------------------------------------------------------------------------------------

// Riding with the Ring's floor at the angle th about its axis (the spokes' convention), h over the floor, on the
// middle of the band: at rest against it, level, the nose spinward, turning with it.
void rideDeck(double th, double h, double t) {
    const V3 x = ringRef(t), y = ring.axis, z = cross(x, y);
    const V3 out = x * std::sin(th) + z * std::cos(th), spin = x * std::cos(th) - z * std::sin(th);
    const V3 at = out * (OC_RING_FLOOR_M - h);
    g.r = ringPos(t) + at;
    g.v = ringVel(t) + cross(y * RING_SPIN, at);
    g.q = fromAxes(spin, cross(out, spin), out);
    g.w = irot(g.q, y * RING_SPIN);
}
double padAngle(int k) { return OC_DECK_ANGLE_DEG * D2R + (k - (OC_DECK_PADS - 1) / 2.0) * OC_DECK_PAD_SPACING_M / OC_RING_FLOOR_M; }

// ---- the scenes ----------------------------------------------------------------------------------------------------

void aerobatics() {
    startAt(AERO_T, OC_AUTO_OFF, OC_SAS_HOLD, OC_PH_ORBIT, AERO_PROP);
    const V3 r = placeFrom(AERO_BEARING, AERO_RANGE, AERO_ALT, AERO_T);
    flyLevel(r, towardField(r, AERO_T), AERO_SPEED);
    handsAt(g.thr, 0, 0);
    homeward();
}

void onFinal() {
    startAt(FINAL_T, OC_AUTO_OFF, OC_SAS_HOLD, OC_PH_ORBIT, FINAL_PROP);
    const V3 r = placeFrom(site.hdg + PI, FINAL_RANGE, FINAL_OVER + FINAL_PATH * std::tan(FINAL_SLOPE), FINAL_T);
    flyLevel(r, towardField(r, FINAL_T), FINAL_SPEED);
    handsAt(g.thr, 1, 0);
    homeward();
}

void gliding() {
    startAt(GLIDE_T, OC_AUTO_OFF, OC_SAS_HOLD, OC_PH_ORBIT, 0);
    const V3 r = placeFrom(site.hdg + PI, GLIDE_RANGE, GLIDE_ALT, GLIDE_T);
    glideDown(r, towardField(r, GLIDE_T), GLIDE_SPEED);
    handsAt(0, 0, 0);
    homeward();
    oc_fd(0);
}

void intoTheRange() {
    startAt(RANGE_T, OC_AUTO_OFF, OC_SAS_HOLD, OC_PH_ORBIT, RANGE_PROP);
    const V3 here = rangePlace(RANGE_START_X, RANGE_START_Y), r = fromEarth(here, RANGE_T) * (RE + rangeGround(RANGE_START_X, RANGE_START_Y) + RANGE_UP);
    const V3 up = unit(r), to = fromEarth(rangePlace(RANGE_AHEAD_X, RANGE_AHEAD_Y), RANGE_T);
    flyLevel(r, unit(to - up * dot(to, up)), RANGE_SPEED);
    handsAt(g.thr, 0, 0);
    oc_fd(0);   // it would show the way to orbit
}

void overTheGulf() {
    startAt(GULF_T, OC_AUTO_OFF, OC_SAS_HOLD, OC_PH_ORBIT, GULF_PROP);
    const V3 r = fromEarth(seaPlace(-std::sin(GULF_COURSE) * GULF_RANGE, -std::cos(GULF_COURSE) * GULF_RANGE), GULF_T) * (RE + GULF_ALT);
    flyLevel(r, alongCourse(r, GULF_COURSE), GULF_SPEED);
    handsAt(g.thr, 0, 0);
    homeward();
    oc_fd(0);   // there is nowhere it should show the way to
}

// The crew's own climb, as far as done says: from the runway, where startFlight leaves the craft. False if it did not
// get there.
bool climb(bool (*done)(), double settle) {
    const long long limit = std::llround(3000 / OC_DT);
    while (!done() && !g.crashed && g.n < limit) stepOnce(g);
    if (!done() || g.crashed) return false;
    for (long long i = std::llround(settle / OC_DT); i > 0; --i) stepOnce(g);
    handsAt(g.thr, g.gear, 0);   // the hands follow the craft, for whoever takes it from the crew
    return true;
}

bool edge() { return climb([] { return norm(g.r) - RE >= EDGE_ALT; }, 0); }
bool orbit() { return climb([] { return g.phase == OC_PH_ORBIT; }, ORBIT_SETTLE); }

void atThePort() {   // where the approach's crew holds, lined up on the port and turning with it, the pilot's
    startAt(PORT_T, OC_AUTO_OFF, OC_SAS_PORT, OC_PH_ORBIT, PORT_PROP);
    g.r = holdPoint(PORT_T);
    g.v = ringVel(PORT_T);
    g.q = fromAxes(ring.axis, cross(ringRef(PORT_T), ring.axis) * -1.0, ringRef(PORT_T) * -1.0);   // nose into it, roof to its key (dock.cpp)
    g.w = {RING_SPIN, 0, 0};
    handsAt(0, 0, 0);
}

bool atTheFix() {   // in the open Ring, whichever it was: the walls are set round a craft that was nowhere near them
    startAt(APPROACH_T, OC_AUTO_AUTOLAND, OC_SAS_DECK, OC_PH_ORBIT, APPROACH_PROP);
    g.ringAir.open = OC_WORLD_OPEN;
    handsAt(0.5, 1, 0);
    return autolandAtFix(g, APPROACH_PAD);
}

void hovering() {   // over the middle pad, on the drive swivelled straight down, in the pilot's deck hold with the lever in its middle
    startAt(HOVER_T, OC_AUTO_OFF, OC_SAS_DECK, OC_PH_ORBIT, HOVER_PROP);
    rideDeck(padAngle(DECK_PAD), OC_DECK_HOVER_M, HOVER_T);
    g.nozzle = g.nozzleCmd = NOZZLE_MAX;
    g.thr = RING_SPIN * RING_SPIN * (OC_RING_FLOOR_M - OC_DECK_HOVER_M) * (M_DRY + g.prop) / T_MAX;
    g.deck.near = 1;
    handsAt(0.5, 1, 0);
}

void onTheDeck() {   // on the middle pad, as the crew's landing leaves it: the drive idle, the brakes on, the pilot's deck hold
    startAt(DECK_T - DECK_SETTLE, OC_AUTO_OFF, OC_SAS_DECK, OC_PH_ORBIT, DECK_PROP);
    // the legs pressed by the craft's weight, the nose leg's share 3 parts in 13 (GEAR); the core's own steps settle the rest
    const double weight = RING_SPIN * RING_SPIN * (OC_RING_FLOOR_M - GEAR[0].z) * (M_DRY + g.prop);
    const double nose = GEAR[0].x, main = -GEAR[1].x, press = weight * nose / (nose + main) / (GEAR_K[1] + GEAR_K[2]);
    rideDeck(padAngle(DECK_PAD), GEAR[0].z - press, DECK_T - DECK_SETTLE);
    g.nozzle = g.nozzleCmd = NOZZLE_MAX;   // the swivel still down from the landing: from aft, the take-off would wait on it
    g.deck.near = g.deck.onDeck = 1;       // it is on the deck already: no touchdown to judge
    g.deck.pad = DECK_PAD;
    handsAt(0.5, 1, 1);
    for (long long i = std::llround(DECK_SETTLE / OC_DT); i > 0; --i) stepOnce(g);
}

void entry() {   // the crew flying it home
    startAt(ENTRY_T, OC_AUTO_CREW, OC_SAS_HOLD, OC_PH_ORBIT, ENTRY_PROP);
    g.r = placeFrom(ENTRY_BEARING, ENTRY_RANGE, ENTRY_ALT, ENTRY_T);
    const V3 up = unit(g.r), way = alongCourse(g.r, ENTRY_COURSE);
    const V3 v = way * std::sqrt(ENTRY_SPEED * ENTRY_SPEED - ENTRY_CLIMB * ENTRY_CLIMB) + up * ENTRY_CLIMB;
    g.v = v + spinEarth(g.r);
    const V3 dir = unit(v), lift = unit(up - dir * dot(up, dir));
    const V3 x = dir * std::cos(ENTRY_ATTACK) + lift * std::sin(ENTRY_ATTACK), z = dir * std::sin(ENTRY_ATTACK) - lift * std::cos(ENTRY_ATTACK);
    g.q = fromAxes(x, cross(z, x), z);
    g.w = irot(g.q, cross(up, g.v) * (1 / norm(g.r)));
    handsAt(0, 0, 0);
    oc_auto(OC_AUTO_RETURN);
    g.dock.autoBefore = g.deck.autoBefore = OC_AUTO_RETURN;   // whoever refuses the craft hands it back to them
}

}   // namespace

}   // namespace oc

// See orbit_scene.h. What is asked for is tried, and what cannot be is put back as it was.
extern "C" int oc_begin(double lat_deg, double lon_deg, double heading_deg, double height_m, double speed, double prop_kg) {
    using namespace oc;
    for (double x : {lat_deg, lon_deg, heading_deg, height_m, speed, prop_kg}) if (!std::isfinite(x)) return 0;
    if (std::fabs(lat_deg) > 90 || speed < 0 || prop_kg < 0 || prop_kg > M_PROP0) return 0;
    const State was = g;
    const Controls handsWere = hands;
    const Site siteWas = site;
    const Ring ringWas = ring;
    const bool own = skylineOwn();
    oc_reset(lat_deg, lon_deg, heading_deg);
    skylineNone();     // the towers, the trees, the mountains and the sea here are this Earth's own
    ring.valid = 0;    // and so is the Ring: every part of the core that knows it sleeps
    const double hill = groundHeight(site.p0, 0);
    const V3 way = site.e * std::sin(site.hdg) + site.n * std::cos(site.hdg);
    bool there = std::isfinite(hill);
    if (speed == 0) {   // on its wheels
        g.prop = prop_kg;
        g.autoMode = g.dock.autoBefore = g.deck.autoBefore = OC_AUTO_OFF;
        g.r = site.u * (RE + hill + 2.9);
        g.v = spinEarth(g.r);
    } else {
        startAt(0, OC_AUTO_OFF, OC_SAS_HOLD, OC_PH_ORBIT, prop_kg);
        const V3 r = site.u * (RE + height_m);
        there = there && height_m > hill + BEGIN_CLEAR;
        if (height_m < BEGIN_AIR) {
            flyLevel(r, way, speed);
            const V3 through = irot(g.q, way);
            there = there && std::atan2(through.z, through.x) < BEGIN_ATTACK;
        } else {   // over the air nothing holds it: it goes as it is thrown, the nose along its way
            const V3 v = way * speed;
            g.r = r;
            g.v = v + spinEarth(r);
            g.q = fromAxes(way, cross(site.u * -1.0, way), site.u * -1.0);
            g.w = irot(g.q, V3{0, 0, WE} + cross(site.u, v) * (1 / norm(r)));
        }
        handsAt(g.thr, 0, 0);
    }
    oc_fd(0);          // the director shows the way to a runway that is not there
    if (!there) {
        site = siteWas;
        ring = ringWas;
        skylineReset(site);
        if (!own) skylineNone();   // the flight that goes on was begun here too
        g = was;
        hands = handsWere;
    }
    if (ring.normal.x != 0 || ring.normal.y != 0 || ring.normal.z != 0) writeOut();
    return there ? 1 : 0;
}

extern "C" int oc_scene(int scene) {
    using namespace oc;
    if (scene < 0 || scene >= OC_SCENE_COUNT) return 0;   // no such scene
    if (!ring.valid) return 0;   // no flight has been started: there is no runway to start from (oc_reset)
    const State was = g;
    const Controls handsWere = hands;
    startFlight();
    bool there = true;
    switch (scene) {
    case OC_SCENE_AEROBATICS: aerobatics(); break;
    case OC_SCENE_FINAL: onFinal(); break;
    case OC_SCENE_EDGE: there = edge(); break;
    case OC_SCENE_ORBIT: there = orbit(); break;
    case OC_SCENE_PORT: atThePort(); break;
    case OC_SCENE_APPROACH: there = atTheFix(); break;
    case OC_SCENE_HOVER: hovering(); break;
    case OC_SCENE_DECK: onTheDeck(); break;
    case OC_SCENE_ENTRY: entry(); break;
    case OC_SCENE_GLIDE: gliding(); break;
    case OC_SCENE_RANGE: intoTheRange(); break;
    case OC_SCENE_GULF: overTheGulf(); break;
    case OC_SCENE_RUNWAY: break;   // as every flight starts
    default: there = false;        // not built yet
    }
    if (!there) { g = was; hands = handsWere; }   // the crew did not make the climb from this start point: nothing changed
    writeOut();
    return there ? 1 : 0;
}
