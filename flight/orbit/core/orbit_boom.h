// orbit_boom.h — the sound barrier: Mach 1 where the craft is, the shocks it makes, and who hears them.
//
// It only observes. Nothing here pushes on the craft, and nothing of it is in the flight's hash.
//
// Where the craft is:
//   Mach    its speed through the wind over the speed of sound there, which goes with the square root of the air's
//           temperature: 340 m/s at 15 C, 295 m/s in the cold at 11 km. Mach 1 itself moves.
//   buffet  the shaking of the first shocks on the wings: from Mach 0.85, worst between 0.94 and 1.0, gone by 1.1,
//           and in proportion to the dynamic pressure, so violent low down and gentle high up.
//   shocks  the jumps of pressure at the bow and the tail shock near by, by Whitham's equal-area rule.
// On the ground:
//   rays    the shocks travel square to the Mach cone and are carried down through the standard atmosphere and the
//           day's mean wind, bent by both. Below the cut-off Mach number, and past the edge of the carpet, no ray
//           comes down.
//   booms   H. W. Carlson's simplified sonic-boom prediction (NASA TP-1122, 1978): the craft's shape and lift made
//           into his one shape factor; and in place of his charts of the atmosphere, this flight's own ray tubes,
//           thinned by the way, narrowed where the craft speeds up or turns, so that a focus comes out where one is.
//   ears    listeners at fixed places. For each the core follows when the sound leaving the craft now will arrive;
//           where that hour stands still a shock wave comes, and it is queued with its time, pressure and length.
//           Someone on the ground hears nothing until then.
// docs/provenance.md, 1h, cites the sources. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_BOOM_LENGTH_M 34.3   /* the craft from its nose to the bells' mouths */
#define OC_BOOM_TOP_M 90000.0   /* m: no boom is looked for from above this, */
#define OC_BOOM_FAR_M 300000.0  /* m: nor for an ear farther than this from under the craft */
#define OC_BOOM_EARS 3          /* listeners: ear 0 stands beside the runway from oc_reset on; the others where they are put */

/* the kinds of shock wave an ear hears */
enum {
    OC_BOOM_KIND_NONE = 0,
    OC_BOOM_KIND_N = 1,   /* straight off the cone: the boom, an N-wave */
    OC_BOOM_KIND_U = 2    /* of a craft speeding up, folded once at its focus on the way: later, a U-wave */
};

/* indices into oc_boom_out(). A time is the flight's, s, as OC_T */
enum {
    OC_BOOM_MACH = 0,     /* the true airspeed over the speed of sound where the craft is */
    OC_BOOM_SOUND,        /* m/s: that speed of sound, which goes with the air's temperature alone */
    OC_BOOM_TEMP,         /* K: that temperature */
    OC_BOOM_CONE_DEG,     /* the Mach cone's half angle, asin(1/M); 90 at Mach 1, 0 below it */
    OC_BOOM_BUFFET,       /* 0 to 1: the transonic buffet, by the Mach number and the dynamic pressure; 1 at its worst at sea level */
    OC_BOOM_CROSSINGS,    /* how often the craft has gone up through Mach 1 since the start */
    OC_BOOM_CROSS_T,      /* s: when it last went through, either way */
    OC_BOOM_CROSS_UP,     /* 1 if that was upward, 0 if back down */
    OC_BOOM_CROSS_ALT,    /* m: how high */
    OC_BOOM_CROSS_TAS,    /* m/s: how fast: the speed of sound there and then */
    OC_BOOM_CROSS_LAT_DEG,
    OC_BOOM_CROSS_LON_DEG,
    OC_BOOM_CROSS_TEMP,   /* K */
    OC_BOOM_CROSS_QBAR,   /* Pa */
    OC_BOOM_DOWNS,        /* how often it has gone back down through it */
    OC_BOOM_TAS,          /* m/s */
    OC_BOOM_ONSET,        /* 0 to 1: the buffet by the Mach number alone */
    OC_BOOM_BUFFET_G,     /* g, rms: how hard it shakes the craft */
    OC_BOOM_KS,           /* Carlson's shape factor, for the shape, the lift and the exhaust as they are, straight down; 0 below Mach 1 */
    OC_BOOM_CUTOFF,       /* Mach: flying level this way at this height, slower than this is not heard on the ground */
    OC_BOOM_EFFECTIVE,    /* the level flight's Mach number that would send the lowest ray down as steeply; 0 if it goes up */
    OC_BOOM_REACHES,      /* 1: rays leaving now come down on the ground, the lowest of them */
    OC_BOOM_GROUND_LAT_DEG,   /* here, */
    OC_BOOM_GROUND_LON_DEG,
    OC_BOOM_GROUND_T,     /* then, */
    OC_BOOM_GROUND_DP,    /* this hard, Pa, */
    OC_BOOM_GROUND_DUR,   /* this long from bow to tail shock, s, */
    OC_BOOM_GROUND_FOCUS, /* this many times harder than from a craft flying straight and steady the same way, */
    OC_BOOM_GROUND_RANGE, /* this far from under the craft, m */
    OC_BOOM_CARPET_LEFT,  /* m to the left and the right of the track on the ground that the shocks leaving now still reach; 0 none */
    OC_BOOM_CARPET_RIGHT,
    OC_BOOM_COUNT
};
const double* oc_boom_out(void);
int oc_boom_out_len(void);

/* indices into oc_boom_ears_out(), OC_BOOM_EAR_COUNT for each ear, one after another */
enum {
    OC_BOOM_EAR_ON = 0,
    OC_BOOM_EAR_LAT_DEG,
    OC_BOOM_EAR_LON_DEG,
    OC_BOOM_EAR_HEIGHT,   /* m over the ground */
    OC_BOOM_EAR_LIT,      /* 1: the sound leaving the craft now will reach it; 0: it is in the sound's shadow, or too far */
    OC_BOOM_EAR_SOUND_AT, /* s: when, the engines' and the shocks' alike */
    OC_BOOM_EAR_CLOSING,  /* s of arriving for each s of leaving: 1 from a craft standing still, 0 as its cone passes, less when it outruns its own sound */
    OC_BOOM_EAR_SPREAD,   /* m: as thin as still air would make it over this distance */
    OC_BOOM_EAR_AZ_DEG,   /* where that sound will come from: its bearing, true, */
    OC_BOOM_EAR_EL_DEG,   /* and its height over the horizon */
    OC_BOOM_EAR_HEARD,    /* the shock waves that have gone by it, */
    OC_BOOM_EAR_LAST_T,   /* and the last of them: when its bow shock came, */
    OC_BOOM_EAR_LAST_DUR, /* how long after it the tail shock, s, */
    OC_BOOM_EAR_LAST_DP,  /* how hard, Pa, */
    OC_BOOM_EAR_LAST_KIND, /* of which kind, */
    OC_BOOM_EAR_LAST_AZ_DEG, /* and from where */
    OC_BOOM_EAR_LAST_EL_DEG,
    OC_BOOM_EAR_WAITING,  /* those on their way to it, */
    OC_BOOM_EAR_NEXT_T,   /* and the next of them */
    OC_BOOM_EAR_NEXT_DUR,
    OC_BOOM_EAR_NEXT_DP,
    OC_BOOM_EAR_NEXT_KIND,
    OC_BOOM_EAR_NEXT_AZ_DEG,
    OC_BOOM_EAR_NEXT_EL_DEG,
    OC_BOOM_EAR_NEXT_LEFT_T, /* s: when it left the craft */
    OC_BOOM_EAR_NEXT_FOCUS,
    OC_BOOM_EAR_COUNT
};
const double* oc_boom_ears_out(void);
int oc_boom_ears_out_len(void);

/* Put a listener somewhere, height_m over the ground. It hears what leaves the craft from now on. An ear there is
   not, or a place that is none (not a number, a latitude past a pole, a height below 0 or over 10 km), is refused
   and changes nothing. */
void oc_boom_ear(int ear, double lat_deg, double lon_deg, double height_m);
void oc_boom_ear_off(int ear);

/* The shocks near by, in the air the craft is in now: r metres out from its path, on the side its lift pushes the air
   to. out4: the bow shock's jump, Pa; the metres from it to the tail shock, along the path; how far ahead of the
   Mach line from the nose it stands, m; and K_S. All 0 below Mach 1, or for an r under 1 m or not a number. */
void oc_boom_near(double r, double* out4);

/* A hash of all it keeps: it changes nothing of the flight, so oc_hash has none of it. */
unsigned oc_boom_hash(void);

#ifdef __cplusplus
}
#endif
