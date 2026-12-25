// orbit_skyline.h — what stands on the Earth about the start point: the towers of the downtowns within sight of 17C.
//
// They are boxes. The page draws them (web/src/earth-lights.js, towers(), which makes the same ones out of the same whole numbers;
// web/test/skyline.test.mjs holds the two together), and here they are solid: a craft flown into one is a wreck, and the guard
// (orbit_guard.h) keeps a craft it watches off them, between them as well as over them. Where the downtowns are is on any map;
// the towers are made up. Everything else about the Earth is smooth: it has no hills here. Of the houses, the sheds and the trees
// round the field, none higher than OC_TREETOPS_M, only the guard knows, and only that they are there: with the wheels up it keeps
// a craft over their tops, but on the airfield's own ground.
//
// With another start point than 17C's the towers stand where they stand, and are left out where they would be out of its sight. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_TREETOPS_M 13.0     /* m: the tallest tree, the tallest shed (web/src/earth-standing.js) */

/* what oc_towers writes of each */
enum {
    OC_TOWER_EAST = 0,         /* m from the start point, on the level there: its middle */
    OC_TOWER_NORTH,
    OC_TOWER_WIDE,             /* m: its sides, the first along its own east */
    OC_TOWER_DEEP,
    OC_TOWER_TALL,             /* m over the ground */
    OC_TOWER_TURN,             /* rad, its own east from the start point's, to the north */
    OC_TOWER_SEED,             /* 0 to 1: what the page paints it by */
    OC_TOWER_FIELDS
};
/* The towers there are, into `out` as many as `most` of them, OC_TOWER_FIELDS numbers each; returns how many there are. */
int oc_towers(double* out, int most);
/* The ground's height, for a host whose Earth has hills (this one's is smooth, and with no such function nothing here changes any
   flight): m over the core's sphere at a latitude and a longitude, degrees, and never more than `highest`. The wheels, the wreck and the guard go by it; the
   crews do not, who know one runway, and that at nought. It is asked some tens of times a step, or some hundreds with the guard on
   and hills near, on the thread that steps the core, and must give the same answer to the same question: a grid of heights kept by the
   host, not a trace into its world. A null takes it away. oc_reset keeps it: hills are not a flight. */
void oc_ground_by(double (*height)(double lat_deg, double lon_deg, void* who), void* who, double highest);
/* the block oc_towers_out points at holds them all, for a caller with no memory of its own to give: its length in numbers */
const double* oc_towers_out(void);
int oc_towers_out_len(void);

#ifdef __cplusplus
}
#endif
