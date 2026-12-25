// internal.h — what the core's parts share: the maths, the craft's numbers, the state, and the laws a
// crew mode flies through. Not an API: orbit_core.h and the parts' own headers beside it (orbit_return.h,
// orbit_dock.h, orbit_deck.h, orbit_ring_air.h, ...) are. orbit_core.cpp owns everything here but the feature
// hooks at the end, which each part's own file defines. MIT.

#pragma once

#include "orbit_autoland.h"
#include "orbit_boom.h"
#include "orbit_core.h"
#include "orbit_deck.h"
#include "orbit_dock.h"
#include "orbit_fd.h"
#include "orbit_guard.h"
#include "orbit_return.h"
#include "orbit_rig.h"
#include "orbit_ring_air.h"
#include "orbit_scene.h"
#include "orbit_sea.h"
#include "orbit_show.h"
#include "orbit_tv.h"

#include <cmath>

namespace oc {

const double PI = 3.14159265358979323846;
const double D2R = PI / 180.0, R2D = 180.0 / PI;
const double MU = 3.986004418e14;   // m3/s2, the Earth's gravitational parameter
const double RE = 6371000.0;        // m, a sphere of the Earth's mean radius
const double WE = 7.2921159e-5;     // rad/s, the Earth's turn
const double G0 = 9.80665;

// ---- vectors and quaternions ------------------------------------------------------------------

struct V3 { double x, y, z; };
inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
inline V3 operator*(V3 a, double s) { return {a.x * s, a.y * s, a.z * s}; }
inline V3 operator*(double s, V3 a) { return a * s; }
inline double dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
inline double norm(V3 a) { return std::sqrt(dot(a, a)); }
inline V3 unit(V3 a) { const double n = norm(a); return n > 0 ? a * (1.0 / n) : V3{1, 0, 0}; }
inline double clampd(double v, double lo, double hi) { return v < lo ? lo : (v > hi ? hi : v); }
inline double wrap(double a) { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }

struct Q { double w, x, y, z; };
inline Q qmul(Q a, Q b) {
    return {a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
            a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w};
}
inline Q qconj(Q q) { return {q.w, -q.x, -q.y, -q.z}; }
inline Q qunit(Q q) {
    const double n = std::sqrt(q.w * q.w + q.x * q.x + q.y * q.y + q.z * q.z);
    return {q.w / n, q.x / n, q.y / n, q.z / n};
}
inline V3 rot(Q q, V3 v) {   // body -> world for a body->world quaternion
    const V3 u{q.x, q.y, q.z};
    return v + 2.0 * cross(u, cross(u, v) + q.w * v);
}
inline V3 irot(Q q, V3 v) { return rot(qconj(q), v); }

Q fromAxes(V3 x, V3 y, V3 z);                 // the quaternion of the frame whose axes are x, y, z
V3 rotateAbout(V3 v, V3 axis, double angle);  // Rodrigues

// ---- the air ------------------------------------------------------------------------------------

struct Air { double rho, p, temp, sound; };
Air atmosphere(double alt);   // the 1976 standard atmosphere, alt in m above the sphere

// ---- the craft (chosen) -------------------------------------------------------------------------
// A delta lifting body of sixty tonnes, half of it propellant. Its one fiction is the drive: 2,000 s
// of specific impulse at a thrust of 1.2 times the take-off weight.

const double M_DRY = 30000, M_PROP0 = 30000;
const double S_REF = 150, SPAN = 18, CHORD = 12;
const double IXX = 4.0e5, IYY = 2.5e6, IZZ = 2.8e6;
const double T_MAX = 1.2 * (M_DRY + M_PROP0) * G0;
const double ISP = 2000;
const double RCS_ACC = 0.5;                   // m/s2 per axis from the small thrusters
const double KP_LIFT = 2.4, KV_LIFT = 3.0;   // Polhamus: potential and vortex lift of a slender delta
const double CY_BETA = -0.6;
const double CM_ALPHA = -0.30, CM_Q = -2.0, CM_CTRL = 0.25;
const double CL_BETA = -0.08, CL_P = -0.35, CL_CTRL = 0.08;
const double CN_BETA = 0.12, CN_R = -0.25, CN_CTRL = 0.04;
// Past the burst, where a slender wing's vortices break up and it flies as a stalled plate (liftDrag, airForce,
// airMoment and surfaceGrip in orbit_core.cpp). The two angles are read off Wentz and Kohlman's measured wings for this
// craft's edge, swept some 73 degrees (web/src/craft-shape.js), and the plate's push is Viterna and Corrigan's; the rest is
// chosen, and docs/provenance.md, 1h, says by what. The Mach numbers are a choice made openly: README, "Past the stall".
const double ALPHA_BURST = 34 * D2R;           // the burst has come up from the wake to the trailing edge
const double ALPHA_APEX = 51 * D2R;            // and now it is at the apex: no vortex is left whole
const double MACH_BURST = 1.0, MACH_WHOLE = 1.5;   // it counts in full up to the first, and not at all from the second
// Past the speed of sound there is no burst, but there is a most that a stream can push: the pressure behind the shock on the face and
// nothing at the back. So there too the wing gives way to a plate, from ALPHA_BURST up to the first of these Mach numbers and
// from ALPHA_FAST from the second, for the flight home holds forty degrees from Mach 4.75 up and is what it always was.
const double MACH_STEEP = 4.0, MACH_ENTRY = 4.5, ALPHA_FAST = 45 * D2R;
const double AIR_TRACE = 0.5;   // Pa: under this, 120 km up and more, the wing flies whole at any attack as it always has: a few dozen newtons, and every orbit hangs on their last digits
const double PLATE_FACE = 0.9, PLATE_BACK = 0.45;   // of that pressure and of that nothing, what a plate has of them: 1.65 of the dynamic pressure broadside, from Mach 1.5 up
const double CN_PLATE = 1.11 + 0.018 * SPAN * SPAN / S_REF;   // 1.149: a stalled plate broadside to the air
const double CN_SWIRL = 0.35;                  // the share more that the burst vortices still give, by the cosine of the attack
const double CD_TAIL = 0.08;                   // flying backward, the blunt tail's
const double ARM_PLATE = 0.25, ARM_WALK = 0.125;   // chords the plate's push stands behind the centre of mass: broadside, and less nose-on
const double CM_Q_PLATE = -0.8, CL_P_PLATE = -0.19, CL_P_BURST = 0.20;   // the pitch damping left, the roll's, and what the burst crossing the wing takes off it
const double CL_BETA_PLATE = -0.03;            // the fins' own part, a quarter of the yaw they make, for they stand 3 m over the centre of mass and 12 behind; the wing's goes with its vortices
const double RCS_ANG[3] = {0.15, 0.10, 0.10};   // rad/s2 the thrusters can give, about x, y, z
const double TVC_ANG = 0.35;                    // rad/s2 the gimballed drive gives in pitch and yaw
// Jet-borne (deck.cpp): the drive swivels from aft to straight down through the centre of mass, and in its
// wings' roll posts and its nose's lift jet it bleeds up to 5 % of its thrust for attitude, in proportion
// to the thrust through the swivel. A roll post 4.5 m out: 0.05 T_MAX 4.5 m / IXX; the lift jet 10 m ahead
// of the centre of mass, trading with the aft nozzle: 0.05 T_MAX 10 m / IYY. Each at full thrust.
const double NOZZLE_MAX = 90 * D2R;
const double NOZZLE_RATE = OC_DECK_SWIVEL_DPS * D2R;   // rad/s
const double ROLL_POST_ANG = 0.40;              // rad/s2 about x
const double LIFT_JET_ANG = 0.14;               // rad/s2 about y
const double TAIL_X = -18.3;                    // m: the bells' mouths, the craft's hindmost (web/src/craft-shape.js)
const V3 GEAR[3] = {{10.0, 0, 3.0}, {-3.0, -3.5, 3.0}, {-3.0, 3.5, 3.0}};   // nose, left, right; body
const double GEAR_K[3] = {1.3e6, 2.0e6, 2.0e6}, GEAR_C[3] = {2.0e5, 3.0e5, 3.0e5};

void liftDrag(double alpha, double mach, double* cl, double* cd, double qbar = 1e3);   // qbar: Pa, only for whether this is air or its last trace (AIR_TRACE)
V3 airForce(double alpha, double beta, double mach, V3 along);   // the air's push over qbar S, body axes; along: the unit way through it
V3 airMoment(double qbar, double tas, double alpha, double beta, double mach, V3 w);   // body axes, N m
V3 surfaceGrip(double alpha, double beta, double mach);   // what the surfaces have left of their power about x, y and z: 1 below the burst
double burstShare(double alpha, double mach);   // 0 to 1: how much of the wing's vortex flow has burst
// The air's push on the craft, body axes, for its velocity vb through the air and its turn w against it: the force, N,
// into force, and the moment, N m, added to moment. None in next to no air, nor at `still` m/s and under: over the Earth
// half a metre a second, as this model has always had it; in the open Ring's air nought, since a hover there is flown at a
// few centimetres a second, and a push that went out with a step at a half would be felt.
const double STILL = 0.5;
void airPush(V3 vb, const Air& air, V3 w, double still, V3* force, V3* moment);

// ---- the flight's fixed numbers (chosen) --------------------------------------------------------

const double T_GO = 20.0;              // s: when the crew releases the brakes
const double H_TARGET = 500000.0;      // m: the orbit, and the ring's
const double AZIMUTH = 90 * D2R;       // the launch azimuth: due east
const double RING_AHEAD = 25000.0;     // m: where the ring waits, ahead of the crew's arrival
const double RING_SPIN = OC_RING_SPIN;

// ---- state --------------------------------------------------------------------------------------

struct Controls { double pitch, roll, yaw, throttle, tx, ty, tz; int gearDown; double brake; };

}   // namespace oc

#include "deck_state.h"     // oc::DeckState: deck.cpp's own, in the state so a run replays
#include "dock_state.h"     // oc::DockState: dock.cpp's own
#include "return_state.h"   // oc::ReturnState: return.cpp's own
#include "fd_state.h"       // oc::FdState: fd.cpp's own
#include "wind_state.h"     // oc::WindState: wind.cpp's own
#include "sea_state.h"      // oc::SeaState: sea.cpp's own
#include "ring_air_state.h" // oc::RingAirState: ring_air.cpp's own
#include "autoland_state.h" // oc::AutolandState: autoland.cpp's own
#include "tv_state.h"       // oc::TvState: tv.cpp's own
#include "show_state.h"     // oc::ShowState: show.cpp's own
#include "boom_state.h"     // oc::BoomState: boom.cpp's own
#include "ring_guard_state.h"   // oc::RingGuardState: ring_guard.cpp's own
#include "guard_state.h"    // oc::GuardState: guard.cpp's own

namespace oc {

struct State {
    long long n;       // steps since the start
    V3 r, v;           // ECI
    Q q;               // body -> ECI
    V3 w;              // body rates
    double prop;       // kg
    double thr;        // what the engine gives, 0..1
    int gear;          // 1 down
    int onGround, crashed;
    int autoMode, sas, phase;
    // the hand-flying law's memory
    int atmoLaw;
    double thetaT, phiT;
    // the crew's insertion guidance: the sine of the thrust's elevation is f0 + f1 (t - pegAt)
    double pegF0, pegF1, pegT, pegAt;
    int pegValid;
    Q hold;
    int holdValid;
    // the step's commands, held across it
    V3 torque;         // N m, body
    V3 rcs;            // m/s2, body
    double steer, brake;
    double nozzle;     // rad: the drive's swivel, 0 aft to NOZZLE_MAX down; it follows nozzleCmd at NOZZLE_RATE
    double nozzleCmd;  // rad: what the step's law asks of it; a law that does not ask leaves it aft
    // the features' own
    ReturnState ret;
    DockState dock;
    DeckState deck;
    FdState fd;
    WindState wind;
    SeaState sea;
    RingAirState ringAir;
    AutolandState autoland;
    TvState tv;
    ShowState show;
    BoomState boom;
    GuardState guard;
    RingGuardState ringGuard;
};

struct Site { double lat, lon, hdg; V3 e, n, u, p0; };   // the start point, Earth-fixed
struct Ring { V3 normal, e1, axis, ref0; double radius, rate, tArr; int valid; };

extern State g;
extern Site site;
extern Ring ring;
extern V3 sunEci;
extern Controls hands;

inline double timeOf(const State& s) { return s.n * OC_DT; }

// ---- where the craft is -------------------------------------------------------------------------

struct Local {
    V3 up, east, north;
    double alt, heading, pitch, roll;
    V3 vAirBody;
    double tas, mach, qbar, alpha, beta, vs;
    Air air;
    int inRing;      // 1 in the open Ring's air (ring_air.cpp): then the air data above, vAirBody to beta and air, are that air's
    V3 airTurn;      // rad/s, body axes: how the air itself turns among the stars, with the Ring; nought over the Earth
    double pull;     // m/s2: what a bank turns the craft against in the hand-flying law: g0, or over the Ring's floor what holds it down there
    int wheels;      // 1 on its wheels on the open Ring's floor, in its air: there the hand-flying law flies as on the runway
};
Local localOf(const State& s);

struct Orbit { double apo, peri, inc, tApo, a, e; };
Orbit orbitOf(const State& s);

V3 ringPos(double t);     // the ring's centre, ECI
V3 ringVel(double t);
V3 ringRef(double t);     // the unit vector fixed in the ring, in its plane, that turns with it; ECI
V3 holdPoint(double t);   // OC_STANDOFF_M off the hub's port, on the axis; ECI

// The site frame, Earth-fixed, at time t: an ECI vector's (east, north, up) components there, and a
// point's from the start point.
V3 siteDir(V3 eci, double t);
V3 sitePos(V3 eci, double t);

// ---- forces and the step ------------------------------------------------------------------------

struct GearLoad { V3 force, moment; int contact; };   // force in ECI, moment in the body
GearLoad gearLoad(const State& s, V3 r, V3 v, Q q, V3 w, double hill = 0);   // hill: m, the ground under it over the sphere
V3 thrustAxis(double nozzle);   // the drive's thrust, a unit vector in the body, with the swivel at nozzle
void integrate(State& s);   // one RK4 step of OC_DT
void whoFlies(State& s, const Local& L, double* throttle);   // a step's commands, the pilot's or the crew's that has been called
void takesUpAfresh(State& s, const Local& L);                // a crew that had to wait begins from here
void driveFollows(State& s, double throttle);   // the thrust and the swivel, a step of them, toward what the step's law asked
void pilot(State& s, const Local& L, double* throttle);   // a step's commands from the pilot's hands
double cd0(double mach);    // the drag coefficient at no lift

// ---- the laws a crew mode flies through ---------------------------------------------------------

Q attitudeToward(V3 dir, V3 up, double roll, Q fallback);   // nose along dir, belly to the Earth
V3 ratesToward(const State& s, Q target, double gain, double limit);
void rateLoop(State& s, const Local& L, V3 wc);           // body rates in, torque out (sets s.torque)
V3 airLaw(State& s, const Local& L, double yawRate);      // hold s.thetaT and s.phiT, turn in balance
V3 holdRates(State& s, const Local& L, Q hold, double gain, double limit);   // hands off, above the air's law: toward hold, or what the pilot's hold points at (s.sas)
V3 alongTrack(const State& s, const Local& L);
V3 point(const State& s, const Local& L, V3 dir, double gain, double limit);
void pegSolve(State& s, const Local& L);   // the crew's insertion guidance: sets pegF0, pegF1, pegT, pegAt
void crew(State& s, const Local& L, double* throttle);   // the crew to orbit: a step's commands
int crewPhaseFor(const State& s, const Local& L);        // the phase the crew picks up from, where the craft is (oc_auto)

// What the step's law last aimed the craft at: an attitude (ratesToward's target), or in the air law a pitch
// and a bank to hold. Not state: the flight director clears it before it asks a law for a command and reads
// it straight after (fd.cpp), as return.cpp sets its model from the state at each entry into its guidance.
struct Aim { int set, air; Q q; double theta, phi; };
extern Aim aim;

// ---- the features' hooks ------------------------------------------------------------------------
// return.cpp: the flight home (OC_AUTO_RETURN). dock.cpp: docking at the hub and contact with the ring
// (OC_AUTO_DOCK). Each keeps its state in State (ret, dock), so a run replays; each writes its own
// readouts block and folds its state into the hash.

void returnReset(State& s);                                    // at oc_reset
int returnRefusal(const State& s);                             // OC_RET_NO_*: why oc_auto(OC_AUTO_RETURN) may not start here; 0 if it may
void returnEngage(State& s);                                   // oc_auto(OC_AUTO_RETURN)
void returnCrew(State& s, const Local& L, double* throttle);   // a step's commands, flying home
void returnAfterStep(State& s);                                // after each step, whoever flies
void returnWriteOut(const State& s);
void returnHash(const State& s, unsigned& h);

void dockReset(State& s);
void dockEngage(State& s);                                     // oc_auto(OC_AUTO_DOCK)
bool dockRide(State& s);                                       // true while held by the ring: the step is the ring's
void dockCrew(State& s, const Local& L, double* throttle);
void dockAfterStep(State& s);                                  // contact with the ring, capture
void dockWriteOut(const State& s);
void dockHash(const State& s, unsigned& h);
V3 dockHoldRates(const State& s);                              // OC_SAS_PORT: lined up on the port, turning with it
V3 dockSafeAim(const State& s, V3 goal);                       // goal, or the next corner of a way to it round the ring
V3 dockSafeAim(V3 r, double t, V3 goal);                       // the same from a place r (ECI) at a time t
void dockWreck(State& s, int what, int part, double back);     // a crash on the ring elsewhere: the wreck stays, carried
int dockSolidAt(const State& s, double t, V3 p, double r);    // for the guard (ring_guard.cpp): the same at time t, with the mast and its arrays
int dockWithin(const State& s, double margin);                // what any part of the craft stands within margin of
double dockSwept(double rho, double y, bool open);            // m from what the Ring sweeps through as it turns, and its air
double dockRests(const State& s);                             // the same from the craft's nearest part
int dockTouches(const State& s, V3 p, double r);               // what of the ring's turning structure a sphere of radius r at p, in the ring's frame, touches in this world: OC_DOCK_HIT_*, 0 nothing (the floor's upper face apart: deck.cpp's)

// deck.cpp: the flight deck (OC_AUTO_DECK, OC_SAS_DECK). Its contact with the gear is part of the force
// model, beside gearLoad, at the time of each of RK4's stages; the band round its open sector is part of
// docking's contact with the ring.
void deckReset(State& s);
void deckEngage(State& s);                                     // oc_auto(OC_AUTO_DECK)
void deckTakeoff(State& s);                                    // oc_auto(OC_AUTO_TAKEOFF)
void deckCrew(State& s, const Local& L, double* throttle);     // a step's commands, landing on the deck or taking off from it
bool deckPilot(State& s, const Local& L, double* throttle);    // OC_SAS_DECK: the pilot's hold, true where it applies
void deckAfterStep(State& s);                                  // the hard points against the deck, the touchdown
void deckWriteOut(const State& s);
void deckHash(const State& s, unsigned& h);
GearLoad deckGearLoad(const State& s, double t, V3 r, V3 v, Q q, V3 w);   // the gear on the deck, at time t
int deckBand(V3 p, double r);   // the band round the open sector, for a sphere at p in the ring's frame: OC_DOCK_HIT_*, or -1 away from it

// fd.cpp: the flight director (orbit_fd.h). Before the step's law, the crew's guidance runs on a copy of the
// state, beside the crew to orbit or in the pilot's place; after it, the flight home's own command is read.
// Nothing of the flight is written: only s.fd.
void fdReset(State& s);
void fdHanded(State& s, int from);   // oc_auto changed who flies
void fdBefore(State& s, const Local& L);
void fdAfter(State& s, const Local& L, double throttle);
void fdWriteOut(const State& s, double* out);   // its readouts, the last of oc_out's
void fdHash(const State& s, unsigned& h);
// wind.cpp: the wind (orbit_wind.h). windAt is the air's velocity over the turning Earth at r (ECI) and t,
// in ECI axes, nil with the wind off; orbit_core.cpp takes it off the craft's velocity where the air pushes
// (localOf, deriv) and nothing else reads it: the crew learns the wind from its instruments. windCalls
// counts its evaluations, for tests; nothing in flight reads it.
V3 windAt(const WindState& w, V3 r, double t);
void windMean(const WindState& w, double lat, double lon, double alt, double t, double* e, double* n);   // its mean part alone, m/s east and north, at a place (rad, m): what carries a sound through the layers (boom_ray.cpp)
void windReset(State& s);
void windWriteOut(const State& s);
void windHash(const State& s, unsigned& h);   // folds nothing in with the wind off, so the hash is what it was
extern long long windCalls;

// ring_air.cpp: the open Ring and its air (orbit_ring_air.h). The world is part of the state, so a run replays in
// the world it was flown in, and is kept across oc_reset. In the roofed world nothing of this part touches a flight.
// ringAirAt says what air is at r (ECI) at time t: oc_ring_air's fields into air (OC_AIR_*), and the air's own
// velocity among the stars into vAir, which is the Ring's turning there (it is set in vacuum too). False, and the
// fields nil, where there is no air of the Ring's: in the roofed world always.
// ringSuck is the jets' suck-down, N, ECI, for a craft at r and q whose drive gives `thrust` N through the swivel; and
// ringPush what the Ring's air does to a craft at r, moving at v, turned to q, giving that thrust at time t, in a wind of
// `wind` m/s, ECI: its push and the suck-down, m/s2, ECI: what the deck's laws take off the force they ask of the drive
// (deck.cpp, lessAir), as the air's own law has it. ringWind is the wind over the floor at r and t, ECI, as air data
// against navigation tell it to a craft there. All nought in the roofed world. ringFloor is the
// craft's air data with its attitude over the Ring's floor in place of the Earth's, for the hand-flying law in that air,
// and into turn how fast, rad/s, ECI, that floor's level turns among the stars under the craft.
inline bool ringOpen(const State& s) { return s.ringAir.open == OC_WORLD_OPEN; }
bool ringAirAt(const State& s, double t, V3 r, double* air, V3* vAir);
V3 ringSuck(const State& s, double t, V3 r, Q q, double thrust);
V3 ringPush(const State& s, double t, V3 r, V3 v, Q q, double thrust, V3 wind);
V3 ringWind(const State& s, double t, V3 r);
inline V3 ringPush(const State& s, double t, V3 r, V3 v, Q q, double thrust) { return ringPush(s, t, r, v, q, thrust, ringWind(s, t, r)); }   // in the wind there is there
Local ringFloor(const State& s, Local L, V3* turn);
// ring_wind.cpp: the wind over the open floor (oc_ring_wind), m/s: its parts along the floor (+ spinward), across (toward
// +axis) and up at the angle th about the axis (the spokes' convention), c across and h up, at time t; nought with none
// set. ringAirAt adds it to the air's velocity, and nothing else asks for it but its readouts.
V3 ringWindAt(const RingAirState& w, double th, double c, double h, double t);
void ringAirReset(State& s);                       // at oc_reset: what is the flight's own; the world stays
void ringAirWriteOut(const State& s);
void ringAirHash(const State& s, unsigned& h);     // folds nothing in while the Ring is roofed, so the hash is what it was

// autoland.cpp: down the glide path into the open Ring (OC_AUTO_AUTOLAND; orbit_autoland.h).
void autolandReset(State& s);
void autolandEngage(State& s, int was);            // oc_auto(OC_AUTO_AUTOLAND); refused, it sets s.autoMode back to was and nothing else but why
void autolandCrew(State& s, const Local& L, double* throttle);   // a step's commands
void autolandAfterStep(State& s);
void autolandWriteOut(const State& s);
void autolandHash(const State& s, unsigned& h);    // folds nothing in until it is first asked for

// tv.cpp: thrust vectoring for a pilot (orbit_tv.h). pilot() asks it before its own laws; true, and it flew the step.
// While it flies, the drive pushes where its bells point: tvDrive gives the push, N, and its moment about the centre of
// mass, N m, in the body, for deriv's stages. When the mode ends with the craft past the stall, whoever is to fly next
// waits while tvBack, true as long as it flies, brings it to level flight.
void tvReset(State& s);
void tvLeaves(State& s, const Local& L);   // whether a person is taking off, seen to each step they fly
double tvTailLets(const State& s, const Local& L, double rate);   // of this nose-up rate, rad/s, what the tail has room for then
bool tvPilot(State& s, const Local& L, double* throttle);
bool tvBack(State& s, const Local& L, double* throttle);
void tvYield(State& s, int why);   // another law flies: nothing of the mode is left but the switch, and why it waits (OC_TV_NO_*)
void tvDrive(const State& s, double thrust, V3* push, V3* turn);
void tvWriteOut(const State& s);
void tvHash(const State& s, unsigned& h);          // folds nothing in with the mode off

// show.cpp: the display (OC_AUTO_SHOW; orbit_show.h), flown by thrust vectoring's law (tv_internal.h).
void showReset(State& s);
void showEngage(State& s, int was);                // oc_auto(OC_AUTO_SHOW); refused, it sets s.autoMode back to was and says why
void showCrew(State& s, const Local& L, double* throttle);   // a step's commands
void showWriteOut(const State& s);
void showHash(const State& s, unsigned& h);        // folds nothing in but while the display is on

// boom.cpp: the sound barrier (orbit_boom.h). It is shown each step's air data and writes only s.boom, which is in
// no hash: it observes.
void boomReset(State& s);
void boomSee(State& s, const Local& L);            // at the start of each step the craft flies
void boomWriteOut(const State& s);
void boomHash(const State& s, unsigned& h);        // its own hash's (oc_boom_hash), not the flight's

// craft.cpp: what the craft's own parts are doing (orbit_craft.h), read from the state; it too only observes.
void craftWriteOut(const State& s);

// guard.cpp: the guard against flying into the ground (orbit_guard.h). Switched on, it stands in pilot()'s place: it lets
// the pilot's step stand while the recovery it would fly from where that step leads still clears the ground, and flies the
// recovery when it would not. groundHeight is the ground, for whoever asks: m over the sphere at a place,
// Earth-fixed, and a time of the flight, for water moves (skyline.cpp).
double groundHeight(V3 place, double t);
double hillAt(V3 r, double t, bool wheels = false);   // the same under a place in the core's own axes, for a craft: nought at once where all is flat (orbit_core.cpp); for its wheels, what bears them, which water does not
void guardReset(State& s);
void guardPilot(State& s, const Local& L, double* throttle);   // a step's commands, the pilot's or its own
double guardLook(const State& s);                              // m: the least clearance of the best of its recoveries flown from s, by its model
double guardReach(const State& s, const Local& L);             // m of height from which up no recovery can reach the ground, so that it need not look
int guardAlone(const State& s);                                // steps, near the ground, that it would leave the hands alone from here before it looks again; 0, it looks at the next: for tests
bool guardCan(const State& s);                                 // whether a recovery begun here keeps what it should off the ground: for tests
void guardTake(State& s, const Local& L);                      // has it take the craft here and now, by the best of its ways: for tests
int guardFly(State& s, const Local& L, double* throttle);      // a step's commands of that recovery; 1 once the craft can be given back
extern long long guardLooks, guardSteps;   // recoveries looked at, and the model's steps in them: for tests, nothing in flight reads them
void guardWriteOut(const State& s);
void guardHash(const State& s, unsigned& h);       // folds nothing in while it is off
// ring_guard.cpp: the guard's other half, where the Ring is what there is to fly into. guard.cpp hands it the watch.
bool ringGuardHas(const State& s);                                   // near enough to the Ring, or coming at it fast enough, for it to have the watch
void ringGuardPilot(State& s, const Local& L, double* throttle);     // in guardPilot's place there
bool ringGuardHolds(const State& s);                                 // a crew called now would wait until the craft is in order
void ringGuardWriteOut(const State& s, double* out);                 // oc_guard_out's numbers there
void ringGuardHash(const State& s, unsigned& h);
int ringGuardTry(State& s, int kind, V3 to, double turn, int steps, bool on);   // for tests: a way flown, until it is over or on: steps, -1 struck, -2 not over
int ringGuardLook(const State& s, double* low, int* off, int* steps);   // for tests: the recovery that serves from here, counted from 1; 0 none

// sea.cpp: the Gulf's water (orbit_sea.h; sea.h for what the ground, the wreck and the guard ask of it).
void seaWriteOut(const State& s);
void rigWriteOut(const State& s);                  // rig.cpp: the platform's (orbit_rig.h)
void seaHash(const State& s, unsigned& h);         // folds nothing in until the great wave has been let go

void writeOut();   // orbit_core.cpp: every readouts block, from the state as it stands
void startFlight();   // orbit_core.cpp: the flight as it begins, on the runway at the start point there is; oc_reset's, and a scene's (scene.cpp)
void stepOnce(State& s);   // orbit_core.cpp: one step, OC_DT, whoever flies

// sky.cpp: where the Sun and the Moon are, for the flight's date and time (orbit_sky.h); sets sunEci
// at oc_reset and, with its own readouts block, whenever the readouts are written.
void skyReset(const Site& site);
void skyWriteOut(const State& s);

// FNV-1a over bytes, for the state hash
inline void hashBytes(unsigned& h, const void* p, unsigned long n) {
    const unsigned char* b = static_cast<const unsigned char*>(p);
    for (unsigned long i = 0; i < n; ++i) { h ^= b[i]; h *= 16777619u; }
}
inline void hashDoubles(unsigned& h, const double* v, int n) { hashBytes(h, v, sizeof(double) * (unsigned long)n); }

}   // namespace oc
