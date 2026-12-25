// orbit_shore.h — the shore of the Gulf (orbit_sea.h), sixty kilometres on from the platform the way the swell goes: a long low island before the
// coast, made up, with a beach on the sea's side, two rows of dunes behind it, a flat back with a few houses, a lighthouse, and on the bay's side a pier with boats.
//
// Before it the bottom comes up in two bars, and the surf breaks on them and on the beach: what is left of the swell on its last mile, solid as the rest of
// the sea is. Behind it lies a bay, and behind that the mainland, whose line is the coastline's the page draws.
//
// It is ground: a craft stands on it, and one flown into a dune is a wreck. What stands on it is boxes, as the towers of the downtowns are
// (orbit_skyline.h), and solid as they are. The great wave comes over it some twenty-two minutes after it has been at the platform, twenty-five metres of white
// water; it takes the houses and leaves the lighthouse. MIT.
#pragma once

#include "orbit_rig.h"

#ifdef __cplusplus
extern "C" {
#endif

#define OC_SHORE_ALONG_M 60600.0       /* m from the platform on the way to the shore: the middle of the island, and of what stands on it */
#define OC_SHORE_LONG_M 14500.0        /* m from there to either end of it */
#define OC_SHORE_WIDE_M 1500.0         /* m across, about its middle */

/* The ground at a place, m over the still sea: along, from the platform's middle on the way to the shore; aside, to the right of that. Under nought it is the
   bottom, as far down as nine metres; a thousand under where there is none of it. */
double oc_shore_land(double along, double aside);

/* The surf at a place and a time of the flight, s: m over the still sea. One crest every OC_SURF_S seconds. */
#define OC_SURF_S 8.6
double oc_shore_surf(double along, double aside, double t);
/* m along: where the mainland begins, so far aside */
double oc_shore_coast(double aside);

/* what each of its boxes is; a palm's is as wide as its crown is thick, all the way down */
enum { OC_SHORE_LIGHT = 0, OC_SHORE_HOUSE, OC_SHORE_SHED, OC_SHORE_TANK, OC_SHORE_PIER, OC_SHORE_BOAT, OC_SHORE_PALM };
/* the boxes, OC_BOX_FIELDS numbers each (orbit_rig.h): along from OC_SHORE_ALONG_M, aside, their sides, underside and top over the still sea, and OC_SHORE_*.
   Those of OC_SHORE_LIGHT and OC_SHORE_PIER stand when the great wave has been over them. */
const double* oc_shore_boxes_out(void);
int oc_shore_boxes_out_len(void);
int oc_shore_gone(void);               /* 1 once it has */

#ifdef __cplusplus
}
#endif
