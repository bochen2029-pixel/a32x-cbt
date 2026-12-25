// orbit_guard.h — the guard: while a person flies, the craft is not let into the ground.
//
// A control law and nothing more. It knows one recovery, R: roll the lift upright the shorter way, pull as hard as the wing,
// the craft and the drive allow, and where the wing gives nothing point the thrust up and stand on it, turning the craft on the
// drive's gimballed bells as thrust vectoring does (tv.cpp), whether that mode is on or not. Each step it asks one question, of
// a fast model of the craft: if the pilot's step is taken, and R is flown from where it leads, how near the ground does any
// part of the craft come? While the answer is more than the clearance it keeps, the pilot's step stands and nobody is told.
// When it is not, the guard flies R's step in its place, and goes on until the path is safe again.
//
// WHY IT CAN PROMISE. Call a state safe if R, flown from it, keeps its clearance all the way. R gives the controls from the
// state alone, so its path from any state on a path is the rest of that path. Now start in a safe state. Either the pilot's
// step leads to a safe state, and it is taken; or it does not, and R's step is taken, which leads along R's own path, already
// found clear: to a safe state again. So every state that follows is safe, whatever the hands do and however long they do it.
// The guard never has to guess what the pilot will do, and need not act a step sooner than the last at which R still works.
// Nothing in that asks how the pilot flies: the stick, the throttle shut, thrust vectoring switched on or off in the middle of
// it, all come in as the state they lead to. R itself takes nothing from the hands. Slow or sideways, R is the best of three
// ways out and of both ways round, and the argument holds with "one of them" for "R".
//
// WHAT THAT RESTS ON, each measured in test/test_guard.cpp:
//   the model   is not the core. How far R's lowest point in the core lies under the model's is measured over thousands of
//               flights, and the clearance kept is more than that. It grows with the height the recovery takes.
//               And R is looked at again, ten times a second, while it is flown: if it falls short, the best from there is taken.
//   the edges   where a hair decides which way round R goes, it can go the other way than it was judged by. There the hands
//               are followed a sixth of a second further, and the craft is taken before the edge and not at it.
//   the looks   are not made every step far from the ground: only as often as the hands could use up what is left.
//   the start   must be safe. Switched on in a dive that R cannot pull out of, or with the tank empty, it flies the best it
//               has and says that it may not be enough (OC_GUARD_HOPELESS).
//   the air     it takes the wind it feels for the wind it will meet; gusts it cannot know, and keeps more clearance in them.
//
// With the gear down a touch is not a crash: it lets the craft down onto the ground as long as the touch is one the gear
// bears, and only takes a landing that is about to be too hard, too steep, banked or scraping (OC_GUARD_DO_FLARE).
//
// It flies only in a person's place. A crew that begins its own flight, the ground roll and the Ring's deck hold are left alone.
// A crew that a person calls, in a dive or upside down, waits while the guard brings the craft to where a crew can have it, and
// is watched as they were until the ground is out of its reach. Off, which is how the core starts, nothing here changes any
// flight; the page switches it on. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

void oc_guard(int on);   /* the switch; off at oc_reset */

/* why it is not watching, while it is on */
enum {
    OC_GUARD_NO_NONE = 0,
    OC_GUARD_NO_CREW = 1,    /* a crew is flying, and has long been clear of the ground */
    OC_GUARD_NO_GROUND = 2,  /* on the ground or the deck */
    OC_GUARD_NO_DECK = 3,    /* the deck's hold is flying (OC_SAS_DECK) */
    OC_GUARD_NO_HIGH = 4,    /* nothing to fly into: in orbit, or above the air on the way there */
    OC_GUARD_NO_WRECK = 5    /* crashed, or held by the Ring */
};

/* what it is doing with the craft */
enum {
    OC_GUARD_DO_NONE = 0,
    OC_GUARD_DO_ROLL = 1,    /* turning the lift upright */
    OC_GUARD_DO_PULL = 2,    /* pulling out */
    OC_GUARD_DO_STAND = 3,   /* too slow for the wing: standing on the drive */
    OC_GUARD_DO_FLARE = 4,   /* the gear down and the ground there: taking the sink off a landing */
    OC_GUARD_DO_EASE = 5,    /* the ground is cleared: easing onto a climb, to hand the craft back */
    OC_GUARD_DO_GLIDE = 6,   /* no propellant: making the speed last to a landing */
    /* near the Ring (ring_guard.cpp) */
    OC_GUARD_DO_BRAKE = 7,   /* stopping short of something, among the stars */
    OC_GUARD_DO_AWAY = 8,    /* too fast to stop: going round it */
    OC_GUARD_DO_HOVER = 9    /* over the Ring's floor: stopping with it, to a hover */
};

/* what stands on the Earth and is kept off, after the Ring's own parts (orbit_dock.h) */
enum {
    OC_GUARD_OFF_TOWER = 12,  /* a tower (orbit_skyline.h) */
    OC_GUARD_OFF_HILL = 13    /* a hill of the host's (oc_ground_by) */
};

/* indices into oc_guard_out() */
enum {
    OC_GUARD_ON = 0,      /* 1 while it is switched on */
    OC_GUARD_FLYING,      /* 1 while it has the craft: a person's, or for a crew they have called, which waits */
    OC_GUARD_DOING,       /* OC_GUARD_DO_*: what it is doing with it */
    OC_GUARD_SILENT,      /* OC_GUARD_NO_*: why it is not watching, while it is on */
    OC_GUARD_LOW_M,       /* the least clearance between the ground and any part of the craft, were it to recover now */
    OC_GUARD_KEEP_M,      /* the clearance it keeps: it takes the craft when LOW would come under this */
    OC_GUARD_LEFT,        /* s until it takes the craft, if the craft goes on the way it is going; OC_GUARD_LEFT_MOST if nothing is closing */
    OC_GUARD_CLOSE,       /* 0 to 1: how far those seconds have run out, 0 at OC_GUARD_SHOW_S of them, 1 when it takes the craft */
    OC_GUARD_WAY_E,       /* the way it bends the path, or would: a unit vector, site axes */
    OC_GUARD_WAY_N,
    OC_GUARD_WAY_U,
    OC_GUARD_LOAD,        /* g: the most it has pulled in this recovery, or in the last */
    OC_GUARD_SAVES,       /* how often it has taken the craft in this flight */
    OC_GUARD_SINCE,       /* s since it last took the craft or gave it back */
    OC_GUARD_HOPELESS,    /* 1 while even the recovery does not clear the ground from here: it flies the best it has */
    OC_GUARD_OFF,         /* while it flies: what it keeps the craft from, orbit_dock.h's OC_DOCK_HIT_* or one of OC_GUARD_OFF_*; 0 the ground */
    OC_GUARD_COUNT
};
#define OC_GUARD_LEFT_MOST 99.0  /* s: what LEFT reads when nothing is closing */
#define OC_GUARD_SHOW_S 4.0      /* s before it takes the craft in which CLOSE runs from 0 to 1 */
#define OC_GUARD_LOAD_G 9.0      /* the most the recovery asks of the wing */

const double* oc_guard_out(void);
int oc_guard_out_len(void);

#ifdef __cplusplus
}
#endif
