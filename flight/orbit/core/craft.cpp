// craft.cpp — see orbit_craft.h. Reads the state the step left and writes one block of readouts. MIT.

#include "internal.h"
#include "orbit_craft.h"

#include <cmath>
#include <cstring>

namespace oc {

namespace {
double out[OC_CRAFT_COUNT];

double share(double asked, double most) { return most > 1 ? clampd(asked / most, -1, 1) : 0; }   // under 1 N m or m/s2 there is nothing to share
}

// The most each axis has is rateLoop's (orbit_core.cpp): what the surfaces give at this dynamic pressure and, off the
// ground, the small thrusters, the gimbal at this thrust and the jets through the swivel.
void craftWriteOut(const State& s) {
    std::memset(out, 0, sizeof out);
    if (s.crashed) return;
    const double q = localOf(s).qbar * S_REF, air = s.onGround ? 0 : 1, gimbal = air * TVC_ANG * s.thr, jet = air * s.thr * std::sin(s.nozzle);
    out[OC_CRAFT_TURN_X] = share(s.torque.x, q * SPAN * CL_CTRL + IXX * (RCS_ANG[0] * air + ROLL_POST_ANG * jet));
    out[OC_CRAFT_TURN_Y] = share(s.torque.y, q * CHORD * CM_CTRL + IYY * (RCS_ANG[1] * air + gimbal + LIFT_JET_ANG * jet));
    out[OC_CRAFT_TURN_Z] = share(s.torque.z, q * SPAN * CN_CTRL + IZZ * (RCS_ANG[2] * air + gimbal));
    out[OC_CRAFT_PUSH_X] = clampd(s.rcs.x / RCS_ACC, -1, 1);
    out[OC_CRAFT_PUSH_Y] = clampd(s.rcs.y / RCS_ACC, -1, 1);
    out[OC_CRAFT_PUSH_Z] = clampd(s.rcs.z / RCS_ACC, -1, 1);
    out[OC_CRAFT_BRAKE] = s.brake;
    out[OC_CRAFT_STEER_DEG] = s.steer * R2D;
}

}   // namespace oc

extern "C" {

const double* oc_craft_out(void) { return oc::out; }
int oc_craft_out_len(void) { return OC_CRAFT_COUNT; }

}   // extern "C"
