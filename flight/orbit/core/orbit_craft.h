// orbit_craft.h — what the craft's own parts are doing: the shares of its control that the last step's law used, for
// whoever draws the surfaces move and the small thrusters fire, or sounds them.
//
// A law asks for a torque and for a push from the small thrusters, and the core gives them whole, inside what the
// craft has; it does not say which part gives how much. This block does, by one rule: everything that can turn the
// craft about an axis (the control surfaces, by the dynamic pressure; the small thrusters, off the ground; the
// drive's gimbal; jet-borne, the roll posts and the lift jet) works at the same share of its most. It only observes:
// nothing here pushes on the craft, and nothing of it is in the flight's hash. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

/* indices into oc_craft_out() */
enum {
    OC_CRAFT_TURN_X = 0,   /* -1 to 1: the share of the most the craft can turn itself with: + right wing down */
    OC_CRAFT_TURN_Y,       /* + nose up */
    OC_CRAFT_TURN_Z,       /* + nose right */
    OC_CRAFT_PUSH_X,       /* -1 to 1: the share of the small thrusters' push, + forward */
    OC_CRAFT_PUSH_Y,       /* + to the right wing */
    OC_CRAFT_PUSH_Z,       /* + down, out of the belly's side */
    OC_CRAFT_BRAKE,        /* 0 to 1: the wheels' brakes */
    OC_CRAFT_STEER_DEG,    /* the nose wheel, + to the right */
    OC_CRAFT_COUNT
};
const double* oc_craft_out(void);
int oc_craft_out_len(void);

#ifdef __cplusplus
}
#endif
