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
    OC_SCENE_COUNT
};
int oc_scene(int scene);   /* 1 when the craft is there; 0, and nothing changed, for a scene there is not (yet) */

#ifdef __cplusplus
}
#endif
