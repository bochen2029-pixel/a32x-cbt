// orbit_rig.h — the platform in the Gulf (orbit_sea.h): six legs in a hundred and fifty metres of water, decks, a derrick, a crane, a flare, and on its
// seaward side a landing deck, fifty-six metres square, forty over the still sea, on which the craft stands as it does on the ground.
//
// It is made of boxes, as the towers of the downtowns are (orbit_skyline.h), and solid as they are: a craft flown into one is a wreck, and the
// guard keeps a craft it watches off them. There are twenty-one metres of air under its decks. The page draws it round the same boxes
// (web/src/rig*.js). Its own ways: along, the way to the shore and the way the great wave goes; aside, to the right of that; and up, from the still sea.
//
// The great wave goes over it. What it leaves standing is the legs and the lowest deck: OC_RIG_GONE says so, and from then on there is no
// deck to land on. No particular platform: it is made up. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_RIG_DECK_M 40.0             /* m over the still sea: the top of the landing deck */
#define OC_RIG_DECK_SIDE_M 56.0        /* m: its sides */
#define OC_RIG_DECK_ALONG_M (-46.0)    /* m: its middle, from the platform's: on the seaward side */

/* what each of the boxes is, for the page to build it by */
enum { OC_RIG_LEG = 0, OC_RIG_LANDING, OC_RIG_DECKS, OC_RIG_QUARTERS, OC_RIG_DERRICK, OC_RIG_CRANE, OC_RIG_FLARE, OC_RIG_LEFT /* what is left of the decks when the wave has gone over */ };
/* the boxes, OC_BOX_FIELDS numbers each; those of OC_RIG_LEFT stand only once the rest but the legs is gone */
enum {
    OC_BOX_ALONG = 0,                  /* m: its middle */
    OC_BOX_ASIDE,
    OC_BOX_LONG,                       /* m: its sides, the first along */
    OC_BOX_WIDE,
    OC_BOX_LOW,                        /* m over the still sea: its underside, */
    OC_BOX_TOP,                        /* and its top */
    OC_BOX_KIND,                       /* OC_RIG_* */
    OC_BOX_FIELDS
};
const double* oc_rig_boxes_out(void);
int oc_rig_boxes_out_len(void);

/* indices into oc_rig_out() */
enum {
    OC_RIG_ALONG = 0,                  /* m: the craft from the landing deck's middle, along */
    OC_RIG_ASIDE,                      /* and to the right of that */
    OC_RIG_ABOVE,                      /* m: its wheels over the deck, were they down; over the water beside it they may be under it */
    OC_RIG_ON_DECK,                    /* 1 while the craft stands on it */
    OC_RIG_GONE,                       /* 1 once the great wave has been over the platform */
    OC_RIG_COUNT
};
const double* oc_rig_out(void);
int oc_rig_out_len(void);

#ifdef __cplusplus
}
#endif
