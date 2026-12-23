// deck_internal.h — what the flight deck's crews share: the deck's frame and the craft's place over it, the
// craft as a jet (a force turned into an attitude, a swivel and a throttle), the hover, the descent, and the
// crew's plans. deck.cpp has it all, with why; the autoland (autoland.cpp) flies with the same hands. Not for
// the page: orbit_deck.h is the deck's interface. Every number marked as chosen is a design choice for the
// sketch, not a measurement of any aircraft, ship or station. MIT.
#ifndef ORBIT_DECK_INTERNAL_H
#define ORBIT_DECK_INTERNAL_H

#include "internal.h"

#include "deck_plan.h"

#include <cmath>

namespace oc {
namespace deck {

// ---- the deck's shape (orbit_core.h) ----------------------------------------------------------------

const double R = OC_RING_FLOOR_M;
const double W2 = OC_RING_WIDTH_M / 2;
const double A0 = OC_DECK_ANGLE_DEG * D2R;               // the sector's centre, in the spokes' convention
const double BETA = OC_DECK_ARC_M / 2 / OC_RING_FLOOR_M;  // its half angle: 0.15 rad, 8.6 degrees
const double W = RING_SPIN;

// ---- chosen -----------------------------------------------------------------------------------------

const double H_HOVER = OC_DECK_HOVER_M;
const double H_CONTACT = 3.0;    // m: the centre of mass over the floor with the legs just touching (orbit_core.cpp's GEAR)
// the hover: the height in a place loop at 0.3 /s inside a velocity loop at 1.0 /s, which the throttle alone
// serves; along and across slower, at 0.15 /s and 0.6 /s, critically damped, since a push sideways waits on a
// bank that takes the craft about a second, and at most 3 m/s2 (17 degrees of bank)
const double K_HP = 0.3, K_HV = 1.0, V_HOVER_MAX = 6;
const double K_HP_H = 0.15, K_HV_H = 0.6, A_HOVER_H = 3.0;
const double F_DRIVE = 0.6;                  // m/s2: under this the small thrusters do it, and the attitude stays level
const double T_ORIENT = 6;           // s a plan from rest leaves the craft to turn for its first burn
const double GATE_H = OC_DECK_GATE_M, GATE_SINK = 1.5;   // a landing plan's end: the centre of mass over the pad, sinking
const double OFF_PLAN_R = 10, OFF_PLAN_V = 2.0;   // m and m/s off the plan in a burn that make it again, at most once a second
const double TAU_LEAD = 0.4;         // s: the throttle's lag (orbit_core.cpp), by which the plan's force is fed forward
const double DESCENT_BOX = 1.0;      // m from the pad's centre within which the descent goes on from the gate
const double A_DESCENT = 0.45;       // m/s2: the descent from the gate eases its sink steadily to V_TD, H_AIM over the floor
const double H_AIM = 3.75;           // m: the centre of mass where the descent has eased to V_TD, 0.75 m over the legs' touch: the
                                     // navigation's error in height (README: 0.3 m in the Monte Carlo) is taken at V_TD
const double V_TD = 0.3;             // m/s
const double SIGMA_BURN = 1.0;       // m/s2: a plan's interval at more than this is a burn
const double K_TRACK_P = 0.5, K_TRACK_D = 1.3;    // the tracking: a second-order loop at 0.71 rad/s, nine tenths of critical

// ---- the Ring's frame, and the craft over the deck -------------------------------------------------

struct Frame { V3 c, vc, x, y, z; };

Frame frameAt(double t);
inline V3 toRing(const Frame& f, V3 v) { return {dot(v, f.x), dot(v, f.y), dot(v, f.z)}; }
inline V3 fromRing(const Frame& f, V3 v) { return f.x * v.x + f.y * v.y + f.z * v.z; }
inline V3 pull(V3 r) { const double m = norm(r); return r * (-MU / (m * m * m)); }

struct Over {
    V3 p, u;            // place and velocity in the turning frame, the Ring's axes
    double rho, th;     // from the axis; the angle about it, the spokes' convention
    V3 out, spin;       // outward and spinward at the craft, the Ring's axes
    double h, c;        // over the floor, across
    double us;          // the velocity against the deck along: spinward
    double sd, hd, cd;  // the rates of the floor's arc, the height and across
    double psid;        // the craft's turn about the axis among the stars
};

Over overOf(V3 r, V3 v, const Frame& f);
Over navOf(const State& s, const Frame& f);   // as the crew's navigation has it
double padAngle(int k);
inline double arcTo(const Over& o, double angle) { return R * wrap(o.th - angle); }   // the floor's arc from angle to the craft, + spinward
V3 forceFor(const Over& o, const Frame& f, double sdd, double hdd, double cdd, V3 tide);

// ---- the craft as a jet -------------------------------------------------------------------------------

struct Jet { Q attitude; double nozzle; };   // how the craft gives a force: its attitude, and the drive's swivel

// A force to be given, m/s2, ECI: `drive` what the attitude, the swivel and the throttle are set for, the drive answering
// through its lag; `now` what the small thrusters make the drive's up to at once. lessAir is that for a force fs asked of
// the craft with what the open Ring's air gives it by itself taken off, its push and the jets' suck-down; in the roofed
// world both are fs. A law takes the air off once: vectored does it, and one that calls allocate and push itself does it
// with lessAir, allocates for `drive` and hands push the pair.
struct Asked { V3 drive, now; };
Asked lessAir(const State& s, V3 fs, V3 spin);   // spin: how fast the attitude flown turns among the stars, ECI

Jet allocate(const State& s, V3 fs, V3 nose, V3 up, double tilt);
void push(State& s, const Asked& a, double nozzle, double* throttle);
inline void push(State& s, V3 fs, double nozzle, double* throttle) { push(s, Asked{fs, fs}, nozzle, throttle); }
void vectored(State& s, const Local& L, V3 fs, V3 nose, V3 up, V3 spin, double tilt, double* throttle);   // both, and the turn to it
void idle(State& s, double* throttle);
V3 noseOver(const Over& o, const Frame& f, double heading);

// ---- the pads, and the approach's cone ---------------------------------------------------------------

struct Pad { V3 at, up, spin; double tanS, tanA, tanC; };

int nearestPad(const Over& o);
Pad padOf(int k);

// ---- where a landing may begin ----------------------------------------------------------------------------

int landingBarred(const State& s);     // OC_DECK_NO_*: why none may, whichever crew would fly it; 0 if one may
bool ridingWith(const Over& o);        // near the band and moving with it
bool planFromHere(const Over& o);      // plan from here, or by way of the approach's hold point

// ---- the crew's plans ----------------------------------------------------------------------------------

struct Start { double t; V3 r, v; double m; V3 u; };

inline V3 v3(const double* a) { return {a[0], a[1], a[2]}; }
V3 steadyForce(V3 r, V3 v);
V3 driveNominal(const State& s, const Frame& f);
V3 forceNow(const State& s, const Frame& f);
Start startNow(const State& s, double t);
bool planFrom(const State& s, const Start& st, double tf, const double* zRef, double share, PlanResult& res);
void beginSearch(State& s, double t, double lo, double hi);
int searchStep(State& s, double t);   // 0 still at it, 1 the plan is flown from now, -1 none to be had
void replan(State& s, double t, bool urgent);
bool burning(const Flown& p, double t);
bool lastBurn(const Flown& p, double t);
bool burnAhead(const Flown& p, double t, double within, V3* u);
double crewHeading(const DeckState& k);
void track(State& s, const Local& L, const Frame& f, const Over& o, double t, double tilt, double* throttle);
void offPlan(const DeckState& k, const Over& o, double t, double* dr, double* dv);
void freshPlan(DeckState& k, int kind);

// ---- the hover, and the descent -------------------------------------------------------------------------

void hover(State& s, const Local& L, const Frame& f, const Over& o, V3 tide, double height, double sink, double vMax, double kp, double* throttle);
double crewDescent(double h);
double descentDrift(double h);

}   // namespace deck
}   // namespace oc

#endif
