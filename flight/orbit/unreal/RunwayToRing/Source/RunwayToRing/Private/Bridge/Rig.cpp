// Rig.cpp - see Bridge/Rig.h. MIT.
//
// In here the axes are the page's: x forward, y up, z to the right wing, metres. The numbers are its craft's
// (craft-shape.js: GEAR, HINGE, FIN, DUCT, DOORS) and its motion's (craft-motion.js: TIMES, THROW); the hinges' heights
// are its skin's there, worked out once and written down. rig.test.mjs fails when any of them is no longer the page's.

#include "Bridge/Rig.h"

#include <cstring>

#include "../Quiet.h"

namespace rtr {

namespace {

const char* const NAMES[BONES] = {
    "body", "elevonInL", "elevonOutL", "rudderL", "elevonInR", "elevonOutR", "rudderR", "ductL0", "ductL1", "ductL2", "ductL3", "ductL4", "ductR0", "ductR1", "ductR2", "ductR3", "ductR4",
    "legN", "pistonN", "wheelN", "legL", "pistonL", "wheelL", "legR", "pistonR", "wheelR", "noseDoorL", "innerDoorL", "legDoorL", "jetTopL", "jetLowL", "postL", "noseDoorR", "innerDoorR", "legDoorR", "jetTopR", "jetLowR", "postR",
    "probe", "probeDoor", "pilot", "stick", "lever",
};
enum Bone { Body, ElevonInL, ElevonOutL, RudderL, ElevonInR, ElevonOutR, RudderR, DuctL0, DuctR0 = DuctL0 + 5, LegN = DuctR0 + 5, PistonN, WheelN, LegL, PistonL, WheelL, LegR, PistonR, WheelR, NoseDoorL, InnerDoorL, LegDoorL, JetTopL, JetLowL, PostL,
            NoseDoorR, InnerDoorR, LegDoorR, JetTopR, JetLowR, PostR, Probe, ProbeDoor, Pilot, Stick, Lever };
static_assert(Lever == BONES - 1, "a name for every bone, in order");

struct Leg { double x, z, wheel, trunnion; };
const Leg LEGS[3] = {{10, 0, 0.45, -0.42}, {-3, -3.5, 0.55, -0.47}, {-3, 3.5, 0.55, -0.47}};
constexpr double FOOT = -3, QUARTER = PI_D / 2, HINGE_X = -13.4, SHRINK = 0.32;
constexpr int JOINTS = 5;
constexpr double JOINT_X = -15.65, JOINT_STEP = 0.32, DUCT_Y = 0.05, DUCT_Z = 1.35, MOUTH_X = -18.3;
const Vec3 RUDDER_FOOT{-13.012250674530318, 1.2755668659267032, 2.2507817475545542}, RUDDER_TOP{-15.034400000000002, 4.4732500313130990, 3.6744820193127774};

// how long each thing takes from end to end, s; how far it goes, rad
constexpr double GEAR_S = 2.8, SURFACE_S = 0.10, JET_S = 1.1, PROBE_S = 3.2, GIMBAL_S = 0.08, JUMP_S = 5;
constexpr double ELEVON = 24 * RAD, AILERON = 16 * RAD, RUDDER = 22 * RAD, GIMBAL = 8 * RAD;

struct Rigid {   // turned by q, then moved by d
    Quat q;
    Vec3 d;
    Vec3 operator()(Vec3 p) const { return rotate(q, p) + d; }
};
Rigid operator*(const Rigid& a, const Rigid& b) { return {a.q * b.q, rotate(a.q, b.d) + a.d}; }
Rigid shift(double x, double y, double z) { return {Quat{}, {x, y, z}}; }
// by an angle about the line through p along the unit vector d
Rigid turn(Vec3 p, Vec3 d, double angle) {
    const double s = std::sin(angle / 2);
    const Quat q{std::cos(angle / 2), d.x * s, d.y * s, d.z * s};
    return {q, p - rotate(q, p)};
}
const Vec3 X{1, 0, 0}, Y{0, 1, 0}, Z{0, 0, 1};

// The same motion in the craft's actor. The way there swaps y and z, a mirror, so an axis comes out turned about.
Pose inActor(const Rigid& r) { return {toMesh(r.d), Quat{r.q.w, -r.q.x, -r.q.z, -r.q.y}}; }

void ducts(int side, const Actuators& a, Rigid out[JOINTS]) {
    Rigid m;
    for (int k = 0; k < JOINTS; ++k) {
        const Vec3 p{JOINT_X - k * JOINT_STEP, DUCT_Y, side * DUCT_Z};
        m = m * turn(p, Z, a.swivel / JOINTS);
        if (k == JOINTS - 1) m = m * turn(p, Z, -(a.gimbalPitch + side * a.gimbalRoll)) * turn(p, Y, a.gimbalYaw);
        out[k] = m;
    }
}

double toward(double x, double to, double step) { return std::fabs(to - x) <= step ? to : x + (to > x ? step : -step); }
double ease(double x, double to, double dt, double tau) { return to + (x - to) * std::exp(-dt / tau); }

}   // namespace

const char* boneName(int bone) { return bone >= 0 && bone < BONES ? NAMES[bone] : ""; }
int boneNamed(const char* name) {
    for (int k = 0; k < BONES; ++k) if (std::strcmp(NAMES[k], name) == 0) return k;
    return -1;
}

void pose(const Actuators& a, Pose out[BONES]) {
    Rigid m[BONES];
    // the gear's travel: the doors open first, the legs swing, and the big inner doors shut again behind them
    const double leg = smooth(0.18, 0.82, a.gear), stretch = smooth(0.5, 0.88, a.gear), small = smooth(0, 0.24, a.gear), big = smooth(0, 0.22, a.gear) * (1 - smooth(0.8, 1, a.gear));
    for (int i = 0; i < 2; ++i) {
        const double s = i ? 1 : -1;
        const bool r = i == 1;
        m[r ? ElevonOutR : ElevonOutL] = turn({HINGE_X, -0.6, 0}, Z, a.elevon[r ? 3 : 0]);
        m[r ? ElevonInR : ElevonInL] = turn({HINGE_X, -0.6, 0}, Z, a.elevon[r ? 2 : 1]);
        const Vec3 foot{RUDDER_FOOT.x, RUDDER_FOOT.y, s * RUDDER_FOOT.z}, top{RUDDER_TOP.x, RUDDER_TOP.y, s * RUDDER_TOP.z};
        m[r ? RudderR : RudderL] = turn(foot, unit(top - foot), a.rudder[i]);
        ducts((int)s, a, m + (r ? DuctR0 : DuctL0));
        const Leg& g = LEGS[i + 1];
        const Rigid swing = turn({g.x, g.trunnion, g.z}, X, s * QUARTER * (1 - leg)), piston = swing * shift(0, a.compress[i + 1] + SHRINK * (1 - stretch), 0);
        m[r ? LegR : LegL] = swing;
        m[r ? PistonR : PistonL] = piston;
        m[r ? WheelR : WheelL] = piston * turn({g.x, FOOT + g.wheel, g.z}, Z, a.spin[i + 1]);
        m[r ? InnerDoorR : InnerDoorL] = turn({0, -1.0, s * 1.0}, X, s * QUARTER * 0.97 * big);
        m[r ? LegDoorR : LegDoorL] = turn({0, -0.89099657374795549, s * 3.95}, X, -s * QUARTER * 0.92 * small);
        m[r ? NoseDoorR : NoseDoorL] = turn({0, -0.99278392330982990, s * 0.46}, X, -s * QUARTER * 1.02 * small);
        m[r ? JetTopR : JetTopL] = turn({0, 1.6095633472070858, s * 0.74}, X, s * 1.95 * a.jet);
        m[r ? JetLowR : JetLowL] = turn({0, -1.0, s * 0.55}, X, -s * QUARTER * 0.95 * a.jet);
        m[r ? PostR : PostL] = turn({0, -0.92513286251415905, s * 4.85}, X, -s * QUARTER * 0.95 * a.jet);
    }
    const Leg& n = LEGS[0];
    const Rigid nose = turn({n.x, n.trunnion, 0}, Z, -QUARTER * (1 - leg)) * turn({n.x, 0, 0}, Y, a.steer), piston = nose * shift(0, a.compress[0] + SHRINK * (1 - stretch), 0);
    m[LegN] = nose;
    m[PistonN] = piston;
    m[WheelN] = piston * turn({n.x, FOOT + n.wheel, 0}, Z, a.spin[0]);
    m[Probe] = shift(-2.85 * (1 - a.probe), 0, 0);
    const Vec3 grip{10.98, 0.62, 0};   // the foot of the stick, between the pilot's knees
    m[Stick] = turn(grip, Z, 0.24 * a.stick[0]) * turn(grip, X, 0.24 * a.stick[1]);
    m[Lever] = shift(0.26 * a.lever, 0, 0);
    m[ProbeDoor] = turn({15.32, 0.21, 0}, Z, 1.9 * smooth(0, 0.35, a.probe));
    for (int k = 0; k < BONES; ++k) out[k] = inActor(m[k]);
}

Pose ductMouth(int side, const Actuators& a) {
    Rigid m[JOINTS];
    ducts(side < 0 ? -1 : 1, a, m);
    const Rigid& last = m[JOINTS - 1];
    return {toMesh(last({MOUTH_X, DUCT_Y, side * DUCT_Z})), along(dirToMesh(rotate(last.q, X)))};
}

Floor floorUnder(const Snapshot& s) {
    Floor f;
    const double* o = s.out;
    if (o[OC_ALT] < 400) {
        f.there = true;
        f.up = verticalAt(s.craft());
        f.height = o[OC_ALT];
        f.speed = std::sqrt(std::fmax(0, o[OC_TAS] * o[OC_TAS] - o[OC_VS] * o[OC_VS]));
        return f;
    }
    if (!(o[OC_RING_RANGE] < OC_RING_HULL_M + 800)) return f;
    const Vec3 axis = s.ringAxis(), rel = s.craft() - s.ring();
    const double y = dot(rel, axis);
    const Vec3 out = rel - axis * y;
    const double r = length(out), height = OC_RING_FLOOR_M - r;
    if (!(height > -1 && height < 400) || std::fabs(y) > OC_RING_WIDTH_M / 2 - 5) return f;
    if (!(s.ringAir[OC_RA_OPEN] > 0.5) && std::fabs(s.deck[OC_DECK_SECTOR_S]) > OC_DECK_ARC_M / 2 - 5) return f;
    f.there = f.deck = true;
    f.up = out * (-1 / r);
    f.height = height;
    f.speed = std::hypot(s.deck[OC_DECK_ALONG], s.deck[OC_DECK_ACROSS]);
    return f;
}

const Actuators& Motion::step(const Snapshot& s) {
    const double* o = s.out;
    const double* c = s.parts;
    const Floor floor = floorUnder(s);
    const bool onDeck = floor.deck && s.deck[OC_DECK_ON_DECK] > 0.5, onFloor = o[OC_ON_GROUND] > 0.5 || onDeck, inAir = floor.deck && s.ringAir[OC_RA_OPEN] > 0.5;
    const double dt = o[OC_T] - t_;
    const bool set = flight_ != s.flight || dt < -1e-6 || dt > JUMP_S;   // nothing is followed over a jump, only set
    flight_ = s.flight;
    t_ = o[OC_T];
    const double d = set ? 0 : std::fmax(0, dt);

    const double gear = o[OC_GEAR] > 0.5 ? 1 : 0, probe = o[OC_QBAR] < 5 && o[OC_ALT] > 9e4 && !(onDeck && inAir) ? 1 : 0;
    a_.swivel = s.deck[OC_DECK_NOZZLE_DEG] * RAD;
    const double jet = std::sin(a_.swivel) > 0.05 ? 1 : 0;
    a_.gear = set ? gear : toward(a_.gear, gear, d / GEAR_S);
    a_.probe = set ? probe : toward(a_.probe, probe, d / PROBE_S);
    a_.jet = set ? jet : toward(a_.jet, jet, d / JET_S);

    // The surfaces: the share of the control that the step used, over the droop with which a stable craft holds its attack.
    // In air too thin to push on they lie faired.
    const double live = clamp((o[OC_QBAR] - 20) / 200, 0, 1), trim = clamp(-1.2 * (o[OC_ALPHA_DEG] * RAD), -0.6, 0.6);
    const double pitch = live * clamp(-c[OC_CRAFT_TURN_Y] + trim, -1, 1) * ELEVON, roll = live * c[OC_CRAFT_TURN_X] * AILERON, yaw = live * c[OC_CRAFT_TURN_Z] * RUDDER;
    const double want[4] = {pitch + roll, pitch + 0.45 * roll, pitch - 0.45 * roll, pitch - roll};
    for (int k = 0; k < 4; ++k) a_.elevon[k] = set ? want[k] : ease(a_.elevon[k], want[k], d, SURFACE_S);
    for (double& r : a_.rudder) r = set ? yaw : ease(r, yaw, d, SURFACE_S);
    const bool gimballed = s.tv[OC_TV_FLYING] > 0.5;
    const double drive = o[OC_THROTTLE] > 0.02 && !onFloor ? 1 : 0;
    a_.gimbalPitch = set ? 0 : ease(a_.gimbalPitch, gimballed ? s.tv[OC_TV_GIMBAL_PITCH_DEG] * RAD : drive * c[OC_CRAFT_TURN_Y] * GIMBAL, d, GIMBAL_S);
    a_.gimbalRoll = set ? 0 : ease(a_.gimbalRoll, gimballed ? s.tv[OC_TV_GIMBAL_ROLL_DEG] * RAD : 0, d, GIMBAL_S);
    a_.gimbalYaw = set ? 0 : ease(a_.gimbalYaw, gimballed ? s.tv[OC_TV_GIMBAL_YAW_DEG] * RAD : drive * c[OC_CRAFT_TURN_Z] * GIMBAL, d, GIMBAL_S);

    // In the cockpit, what the step used of each: the pilot's own hands, where they fly, are the caller's to put in (steer).
    a_.stick[0] = c[OC_CRAFT_TURN_Y];
    a_.stick[1] = c[OC_CRAFT_TURN_X];
    a_.lever = o[OC_THROTTLE];

    // The legs and the wheels: pressed as the floor presses them, turning with it while they touch it.
    a_.steer = -c[OC_CRAFT_STEER_DEG] * RAD;
    const BodyAxes body = bodyAxes(s.turn());
    const Vec3 up{dot(floor.up, body.fwd), -dot(floor.up, body.down), dot(floor.up, body.right)};
    for (int k = 0; k < 3; ++k) {
        const Leg& g = LEGS[k];
        const double h = floor.height + up.x * g.x + up.y * FOOT + up.z * g.z;
        a_.compress[k] = !floor.there || floor.height >= 12 || a_.gear < 1 ? 0 : clamp(-h / std::fmax(0.5, up.y), 0, 0.42);
        rate_[k] = a_.compress[k] > 0 ? floor.speed / g.wheel : set ? 0 : ease(rate_[k], 0, d, gear > 0.5 ? 9 : 0.5);   // brought to rest before they are stowed
        a_.spin[k] = std::fmod(a_.spin[k] - rate_[k] * d, 2 * PI_D);
    }
    // The brakes: what they take from the craft heats them, the air cools them.
    for (int k = 0; k < 2; ++k) {
        const double work = a_.compress[k + 1] > 0 ? c[OC_CRAFT_BRAKE] * std::fabs(floor.speed) : 0;
        heat_[k] = set ? 0 : clamp(ease(heat_[k], 0, d, 90) + work * d * 1.35e-3, 0, 1);
    }
    return a_;
}

}   // namespace rtr
