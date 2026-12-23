// orbit_autoland.h — the autoland (OC_AUTO_AUTOLAND): into the open Ring as an airliner flies an approach.
//
// handoff/RING_AIR_SPEC.md, section 4, is the design. The craft comes in along the band against the spin, nose
// first, down a glide path fixed in the Ring's turning frame: a straight line in the floor's own coordinates, so
// that seen from the stars the craft is in one long turn about the Ring's axis, and the pull it feels grows from
// about 0.4 g to 1 g as it slows. At the decision point, just over the air, it converts: the swivel goes down as
// the speed goes, through the skin into the air, to a hover over the pad; then the deck's own descent and touchdown
// (orbit_deck.h). It needs the open Ring (orbit_ring_air.h). MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

/* The path, over the pad: heights of the centre of mass over the floor, and speeds along the path (chosen;
   RING_AIR_SPEC.md, 4.3). It is aimed at the hover's height over the pad's centre, OC_DECK_HOVER_M, so it is
   OC_DECK_HOVER_M + s tan(OC_AL_GLIDE_DEG) up at s metres of the floor's arc from the pad: the fix is 3,435 m out,
   the decision point 763 m. The speeds are the schedule's there (autoland.cpp): on the way down it is slowed by a
   thrust that leans back at a constant angle, so it eases faster as the weight comes on. */
#define OC_AL_GLIDE_DEG 3.0        /* the glide path's angle to the floor, an airliner's */
#define OC_AL_FIX_M 200.0          /* m: the final approach fix's height */
#define OC_AL_DECIDE_M 60.0        /* m: the decision point's */
#define OC_AL_FIX_SPEED 80.0       /* m/s at the fix */
#define OC_AL_DECIDE_SPEED 47.6    /* m/s at the decision point; nought over the pad */
#define OC_AL_RESERVE_KG 1500.0    /* kg: the crew refuses if it would land with less: enough to lift off and fly home */

/* The pad it is to land on: 0, 1 or 2, as OC_DECK_PAD, or -1 for the crew's choice, the nearest. Kept for the next
   time it is asked for, until oc_reset. Flying already it takes another pad while it coasts, if there is a plan to it that
   leaves OC_AL_PAD_LATE_S before the push to the fix; if not it keeps the one it has. Returns the pad it is flying to, or
   would by choice; -1 when that is still the crew's to choose. */
#define OC_AL_PAD_LATE_S 12.0
int oc_autoland_pad(int pad);

/* where the autoland stands */
enum {
    OC_AL_PH_NONE = 0,      /* not flying it */
    OC_AL_PH_TRANSFER = 1,  /* to the approach's hold point, round the Ring if it must */
    OC_AL_PH_DEPART = 2,    /* the burn out into the wheel */
    OC_AL_PH_CAPTURE = 3,   /* coasting, weightless, then the burn that puts it on the path at the fix */
    OC_AL_PH_FINAL = 4,     /* down the path, in vacuum */
    OC_AL_PH_CONVERT = 5,   /* past the decision point: slowing to the hover, the swivel going down, into the air */
    OC_AL_PH_HOVER = 6,     /* over the pad */
    OC_AL_PH_DESCEND = 7,   /* down onto it */
    OC_AL_PH_LANDED = 8,    /* on the deck, the drive idle, the brakes on */
    OC_AL_PH_WAVEOFF = 9    /* off the path: stopping over the air, then the pad from the hover */
};

/* why oc_auto(OC_AUTO_AUTOLAND) was refused; a refusal leaves whoever was flying in charge. 1 to 11 are the
   deck's (OC_DECK_NO_*, orbit_deck.h), for the same reasons */
enum {
    OC_AL_NO_NONE = 0,
    OC_AL_NO_ROOFED = 12,   /* the Ring is roofed: the path runs along the open band (oc_world) */
    OC_AL_NO_RESERVE = 13,  /* it would land with less than OC_AL_RESERVE_KG */
    OC_AL_NO_BUILT = 14     /* not built yet */
};

/* why it last waved off */
enum {
    OC_AL_WO_NONE = 0,
    OC_AL_WO_PATH = 1,      /* too far above or below the glide path */
    OC_AL_WO_LINE = 2,      /* too far to a side of the pad's line */
    OC_AL_WO_SPEED = 3,     /* too fast or too slow for the place */
    OC_AL_WO_PAD = 4        /* the pad is not clear: oc_autoland_waveoff, there being no other craft here to see */
};
/* Call the wave-off: on the final or in the conversion it breaks off there and then, and comes to a hover over the pad
   above the air, from which it goes down. 1 if it has; 0, and nothing changed, at any other time. */
int oc_autoland_waveoff(void);

/* indices into oc_autoland_out() */
enum {
    OC_AL_PHASE = 0,     /* OC_AL_PH_* */
    OC_AL_PAD,           /* the pad it is for, as OC_DECK_PAD; -1 none */
    OC_AL_TO_GO,         /* m of the floor's arc to the pad's centre, the way the craft is going: + short of it */
    OC_AL_TIME,          /* s to the touchdown, as the schedule has it; 0 when not known */
    OC_AL_GS_M,          /* m above the glide path */
    OC_AL_LOC_M,         /* m off the pad's line, + toward +axis */
    OC_AL_SPEED,         /* m/s against the floor, along the path */
    OC_AL_SPEED_REF,     /* m/s: what the schedule wants there */
    OC_AL_HEIGHT,        /* m, the centre of mass over the floor */
    OC_AL_SINK,          /* m/s toward the floor */
    OC_AL_PULL,          /* g: the weight the turning frame gives the craft's motion */
    OC_AL_PROP_USED,     /* kg since it was asked for */
    OC_AL_PROP_NEED,     /* kg the crew reckons it still needs to the touchdown */
    OC_AL_REFUSED,       /* OC_AL_NO_*, or the deck's OC_DECK_NO_* */
    OC_AL_WAVED,         /* OC_AL_WO_* */
    OC_AL_FD_VALID,      /* 1 while the velocity below is the guidance's: what a person flying the path by hand follows */
    OC_AL_FD_ALONG,      /* m/s against the deck, as OC_DECK_ALONG, ACROSS, VERTICAL */
    OC_AL_FD_ACROSS,
    OC_AL_FD_VERTICAL,
    OC_AL_COUNT
};
const double* oc_autoland_out(void);
int oc_autoland_out_len(void);

#ifdef __cplusplus
}
#endif
