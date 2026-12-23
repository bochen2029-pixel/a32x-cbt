// orbit_show.h — the display: a crew that flies thrust vectoring's figures over the field, one after another, and lands.
//
// oc_auto(OC_AUTO_SHOW). From the runway or from the air near it, it flies every figure on the stick a person has
// (orbit_tv.h), by what it sees, so whatever it does a person can; and whoever takes the controls in the middle of one
// has that law under their own hands. Last, the crew that flies home lands it on 17C. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_SHOW_PROP_KG 14000.0   /* begun at rest on the runway, the craft is loaded light for it: this, and no more */
#define OC_SHOW_CEILING_M 6000.0  /* begun in the air, no higher than this */

/* the figures, in the order they are flown; readout OC_SHOW_FIGURE */
enum {
    OC_SHOW_NONE = 0,
    OC_SHOW_ROLL = 1,        /* the take-off, for a display begun on the runway */
    OC_SHOW_UP = 2,          /* off the runway and straight up */
    OC_SHOW_STAND = 3,       /* to a stand on the thrust; the nose let down, and right round on the spot */
    OC_SHOW_COBRA = 4,       /* the nose past square to the wind, and back */
    OC_SHOW_SOMERSAULT = 5,  /* right over its own tail, flying on */
    OC_SHOW_OVER = 6,        /* over the top, rolled upright, and back the way it came */
    OC_SHOW_ROUND = 7,       /* the nose right round the horizon, the wings level */
    OC_SHOW_ROLLS = 8,       /* two rolls */
    OC_SHOW_SLIDE = 9,       /* straight up, the throttle closed on it, and back down on its tail */
    OC_SHOW_SPIN = 10,       /* flat, falling, and turning; and out */
    OC_SHOW_HOME = 11        /* over: the crew that flies home has it */
};

/* why the display did not begin (OC_SHOW_WHY) */
enum {
    OC_SHOW_NO_NONE = 0,
    OC_SHOW_NO_HIGH = 1,     /* too high, too fast or in space: it is flown near the ground */
    OC_SHOW_NO_PLACE = 2,    /* on the ground, but not lined up on a runway with room ahead: at rest past its first part, or across it */
    OC_SHOW_NO_PROP = 3,     /* too little propellant for it and the landing: 7 t */
    OC_SHOW_NO_CRAFT = 4     /* wrecked, docked, or on the Ring's deck */
};

/* indices into oc_show_out() */
enum {
    OC_SHOW_FIGURE = 0,      /* OC_SHOW_*: the figure flown, or the one the craft is being brought to; 0 when no display is on */
    OC_SHOW_SETTING,         /* 1 while it flies to where the figure starts, or settles after the last one */
    OC_SHOW_NUMBER,          /* which it is, from 1, and */
    OC_SHOW_OF,              /*   of how many */
    OC_SHOW_TURNED_DEG,      /* how far the figure has turned the craft */
    OC_SHOW_SECS,            /* s since it began */
    OC_SHOW_CENTRE_E,        /* the point it is flown over, site frame, m */
    OC_SHOW_CENTRE_N,
    OC_SHOW_LINE_DEG,        /* the display's line, a true heading */
    OC_SHOW_WHY,             /* OC_SHOW_NO_*: why the last asking was refused */
    OC_SHOW_COUNT
};
const double* oc_show_out(void);
int oc_show_out_len(void);

#ifdef __cplusplus
}
#endif
