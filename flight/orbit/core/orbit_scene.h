// orbit_scene.h — start points: the craft put somewhere worth flying from, whole and ready, the same every time.
//
// oc_scene starts the flight again (oc_reset) and puts the craft in the scene's state; from there everything goes on
// as in any flight, and a run from a scene replays as any run does. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

enum {
    OC_SCENE_RUNWAY = 0,      /* on 17C, as every flight starts */
    OC_SCENE_AEROBATICS = 1,  /* in the air over Dallas, level, the drive lit */
    OC_SCENE_FINAL = 2,       /* on long final to 17C */
    OC_SCENE_EDGE = 3,        /* at the edge of space, climbing */
    OC_SCENE_ORBIT = 4,       /* in orbit, the Ring 25 km ahead */
    OC_SCENE_PORT = 5,        /* at the hold point off the hub's port */
    OC_SCENE_APPROACH = 6,    /* in the open Ring, at the autoland's fix */
    OC_SCENE_HOVER = 7,       /* hovering over the deck */
    OC_SCENE_DECK = 8,        /* on a pad */
    OC_SCENE_ENTRY = 9,       /* coming home: the edge of the air, tail burnt, belly down */
    OC_SCENE_GLIDE = 10,      /* in line with 17C, high, the tank dry: a glide, and one try */
    OC_SCENE_RANGE = 11,      /* in the mouth of the Range's broad valley (orbit_range.h), low over its river, flying in */
    OC_SCENE_GULF = 12,       /* low over the Gulf in late light, the platform ahead */
    OC_SCENE_COUNT
};
int oc_scene(int scene);   /* 1 when the craft is there; 0, and nothing changed, for a scene there is not (yet) */

/* A flight begun anywhere, for a host with an Earth of its own: the flight starts again with its start point under the craft, at a
   latitude and a longitude, and its nose along a heading, degrees; by hand, prop kilograms in the tank (at most 30,000, a full one),
   the clock at nought. With a speed, m/s through the still air, it is in the air at height, m over the sea, flying level, the gear
   up and the drive giving what keeps the speed if it can; over 60 km, where no air holds it, it goes as it is thrown. With none it
   stands on its wheels on the ground there, whatever the height, the brakes on. This Earth's towers and trees (orbit_skyline.h) are
   left out, and so is the Ring, with every part of the core that knows it, until the next oc_reset: a host has its own, and tells
   of its hills by oc_ground_by, before it asks this. 1 when the craft is there; 0, and nothing changed, for a number that is none, a
   height within 20 m of the ground, or a speed too low to hold it up there. */
int oc_begin(double lat_deg, double lon_deg, double heading_deg, double height_m, double speed, double prop_kg);

#ifdef __cplusplus
}
#endif
