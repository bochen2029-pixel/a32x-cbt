// orbit_tv.h — thrust vectoring: a law for a pilot who wants the nose where they point it, past the stall.
//
// README.md, "What is coming", is the design. Switched on, and flown by a person with the drive lit, the stick asks
// for body rates and nothing holds the attack down: the gimbal, widened for it, turns the craft on its own thrust.
// Off, nothing here changes any flight. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

void oc_tv(int on);   /* the mode, for a pilot: kept until it is switched off or the flight starts again */

/* why the law is not flying although the mode is on */
enum {
    OC_TV_NO_NONE = 0,
    OC_TV_NO_CREW = 1,      /* a crew is flying */
    OC_TV_NO_GROUND = 2,    /* on the ground or the deck */
    OC_TV_NO_THRUST = 3,    /* too little throttle to turn the craft on */
    OC_TV_NO_PROP = 4,      /* no propellant */
    OC_TV_NO_DECK = 5,      /* the deck's hold is flying (OC_SAS_DECK) */
    OC_TV_NO_BUILT = 6      /* not built yet */
};

/* indices into oc_tv_out() */
enum {
    OC_TV_ON = 0,             /* 1 while the mode is on */
    OC_TV_FLYING,             /* 1 while its law flies the craft */
    OC_TV_WHY,                /* OC_TV_NO_*: why not, while it is on */
    OC_TV_GIMBAL_PITCH_DEG,   /* the drive's gimbal: + turns the nose up */
    OC_TV_GIMBAL_YAW_DEG,     /* + turns the nose right */
    OC_TV_ATTACK_DEG,         /* the angle between the nose and the way the craft goes through the air, 0 to 180 */
    OC_TV_BURST,              /* 0 to 1: how much of the wing's vortex lift has burst away */
    OC_TV_GRIP,               /* 0 to 1: how much of their power the control surfaces have left */
    OC_TV_ROLL_RATE_DEG,      /* deg/s, body axes: right wing down, nose up, nose right */
    OC_TV_PITCH_RATE_DEG,
    OC_TV_YAW_RATE_DEG,
    OC_TV_COUNT
};
const double* oc_tv_out(void);
int oc_tv_out_len(void);

#ifdef __cplusplus
}
#endif
