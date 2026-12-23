// orbit_boom.h — the sound barrier: Mach 1 where the craft is, the shocks it makes, and who hears them.
//
// It only observes. Nothing here pushes on the craft, and nothing of it is in the flight's hash. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

/* indices into oc_boom_out() */
enum {
    OC_BOOM_MACH = 0,     /* the true airspeed over the speed of sound where the craft is */
    OC_BOOM_SOUND,        /* m/s: that speed of sound, which goes with the air's temperature alone */
    OC_BOOM_TEMP,         /* K: that temperature */
    OC_BOOM_CONE_DEG,     /* the Mach cone's half angle, asin(1/M); 90 at Mach 1, 0 below it */
    OC_BOOM_BUFFET,       /* 0 to 1: the transonic buffet, by the Mach number and the dynamic pressure */
    OC_BOOM_CROSSINGS,    /* how often the craft has gone up through Mach 1 since the start */
    OC_BOOM_CROSS_T,      /* s: when it last went through, either way */
    OC_BOOM_CROSS_UP,     /* 1 if that was upward, 0 if back down */
    OC_BOOM_CROSS_ALT,    /* m: how high */
    OC_BOOM_CROSS_TAS,    /* m/s: how fast: the speed of sound there and then */
    OC_BOOM_COUNT
};
const double* oc_boom_out(void);
int oc_boom_out_len(void);

#ifdef __cplusplus
}
#endif
