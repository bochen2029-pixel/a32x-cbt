// orbit_range.h — the Range: a range of mountains to be flown through, 930 km north-west of 17C, between the Rio Grande and the plains.
//
// It stands on the core's sphere, whose plain it rises from, and is solid: the wheels, the wreck and the guard go by one function of a place, and
// a page that draws it asks the same one. That surface is a net of triangles OC_RANGE_NET_M apart, so that what is drawn with those very
// corners is what is met, everywhere and to the last bit in every build. A loop runs through it, the Way: up the broad valley from its
// mouth, through the gorge, over the lake, up past the glacier to the pass between two peaks, and down the long valley to where it began.
//
// Places are told on the Range's own level map, m east and north of its middle (OC_RANGE_LAT, OC_RANGE_LON), a place's by the plumb line
// onto the plane that touches the sphere there: X = RE dot(p, e), Y = RE dot(p, n), for the unit direction p of the place from the Earth's
// centre and the middle's own east and north e and n. Heights are m over the sphere. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_RANGE_LAT 37.5
#define OC_RANGE_LON -105.5
#define OC_RANGE_OUT_M 32768.0     /* m: beyond so far from its middle, east or west, north or south, there is none of it */
#define OC_RANGE_NET_M 4.0         /* m between the corners of the ground's triangles, each square cut from its south-west corner to its north-east */
#define OC_RANGE_TILE 32           /* squares to a side of the pieces oc_range_tile gives */
#define OC_RANGE_TABLE 2048        /* places to a side of the coarse table, 32 m apart from the south-west corner */
#define OC_RANGE_TOP_M 3600.0      /* m: no part of it is higher */

/* The ground's height at a latitude and a longitude, degrees, m; nought outside it. */
double oc_range_height(double lat_deg, double lon_deg);

#define OC_RANGE_UNITS 8           /* the coarse table's heights to a metre */
/* The coarse table: OC_RANGE_TABLE squared heights, OC_RANGE_UNITS to a metre, row by row from the south-west, 32 m apart: what the mountains are
   without what is finer than that. The first call that needs them unpacks them, some tens of milliseconds. */
const short* oc_range_table(void);

/* The corners of one piece of the net, OC_RANGE_TILE + 1 to a side, row by row from the south-west, for the piece i east and j north of the
   south-west corner of all: two floats each, m, the ground's height and the same without what is finer than the table. Good until the next call. */
const float* oc_range_tile(int i, int j);

/* The Way, places some 25 m apart in the order it is flown, OC_WAY_FIELDS numbers each; it closes on itself. */
enum {
    OC_WAY_X = 0,        /* m on the Range's map */
    OC_WAY_Y,
    OC_WAY_Z,            /* m over the sphere: the water's height there, or over the pass the ground's */
    OC_WAY_FLOOR,        /* m: half the width of the level ground */
    OC_WAY_RIM,          /* m over the water: how high the walls stand that close it in, before the mountain leans back; 0 in an open valley */
    OC_WAY_ALONG,        /* m from its start, in the broad valley */
    OC_WAY_HX,           /* which way it goes there, a unit vector on the map */
    OC_WAY_HY,
    OC_WAY_FIELDS
};
const double* oc_range_way_out(void);
int oc_range_way_out_len(void);

#ifdef __cplusplus
}
#endif
