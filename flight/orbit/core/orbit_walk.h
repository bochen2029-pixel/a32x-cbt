// orbit_walk.h — a person inside the ring, in its turning frame: the hub's lobby, a spoke's lift, the
// floor. Its own state and its own fixed step (OC_DT), apart from the flight's; the same inputs give the
// same walk. SI units, radians. Every number marked chosen is this sketch's choice, not a measurement of
// anyone. MIT.
//
// The ring's frame turns with the ring at OC_RING_SPIN about its axis, and in it nothing of the ring
// moves but the lift cars. A place in it is given unrolled: theta, the angle round the ring counted as
// the spokes are (spoke k stands at 2 pi k / OC_RING_SPOKES; theta grows spinward), or s, the arc that
// angle makes on the rim floor; c, along the axis from the ring's plane; h, above the floor. Up is toward
// the axis, everywhere. The walker's own axes are spinward, along the axis, and up; facing spinward, the
// axis points to the right hand.
//
// In that frame a body feels two forces that no one applies: the centrifugal one, omega^2 r outward,
// which is the ring's gravity, and Coriolis's, -2 omega x v, which is why a walker weighs more going
// spinward, why a jump comes down spinward of where it left and a dropped ball antispinward, and why a
// lift pushes its riders sideways. Seen from outside the ring both are nothing: a body let go moves in a
// straight line. The tests hold the two views equal.
//
// A walk is in the world the flight is in when it starts (orbit_ring_air.h, oc_world). In the roofed Ring it is
// the hub, the lifts and the town under the roof. In the open one the flight deck is floor like the rest, in the
// open air: a craft landed on it with its drive off is where a walk can start and end, and from it a walker can go
// anywhere on the land, up a mast out of the air, or into the hangar by the pads.

#pragma once

#ifdef __cplusplus
extern "C" {
#endif

/* ---- the walker (chosen) ---- */
#define OC_WALK_TALL_M 1.8    /* feet to the top of the head */
#define OC_WALK_EYE_M 1.7     /* the eye above the feet */
#define OC_WALK_CM_M 1.0      /* the centre of mass above the feet: the point the forces act on */
#define OC_WALK_RADIUS_M 0.3  /* how near a wall the walker's middle comes */
#define OC_WALK_PACE 1.4      /* m/s, walking */
#define OC_WALK_RUN 4.0       /* m/s, running */
#define OC_WALK_JUMP 4.43     /* m/s off the floor: a rise of one metre at one g */
#define OC_WALK_PUSH 4.0      /* m/s2: the hardest the legs push along the floor */
#define OC_WALK_MU 0.7        /* a sole's friction on the floor: the push it can pass on is mu times the weight */
#define OC_WALK_GRIP 1.0      /* m/s2: what the hub lobby's grip floor adds to a sole's hold, where weight is next to nothing */
#define OC_WALK_BALL_M 0.11   /* the ball's radius */

/* ---- the hub's lobby (chosen): a drum inside the hub, about the axis, where the lifts start ---- */
#define OC_WALK_LOBBY_M 150.0    /* radius of its floor: 0.03 g */
#define OC_WALK_LOBBY_C0_M 10.0  /* its end walls, along the axis: the hatch to the craft is in this one, at spoke 0 */
#define OC_WALK_LOBBY_C1_M 90.0

/* ---- the lifts (chosen): a car in a tube down each spoke's +axis face, lobby floor to rim floor. While a
   car moves its riders hold the rail and go where it takes them; at a station its door opens and they walk. ---- */
#define OC_WALK_LIFT_C_M 48.0     /* the tube's centre line, along the axis from the spoke's */
#define OC_WALK_CAR_M 5.0         /* a car's floor, square */
#define OC_WALK_CAR_TALL_M 3.0    /* floor to ceiling */
#define OC_WALK_DOOR_M 2.0        /* the door's width, in the car's +axis wall */
#define OC_WALK_DOOR_TALL_M 2.4
#define OC_WALK_SHAFT_WALL_M 0.5  /* the tube's wall round the car at a station */
#define OC_WALK_LIFT_PUSH 1.5     /* m/s2: the sideways push the cruise is held to; the speed is this over 2 omega */
#define OC_WALK_LIFT_EASE 0.5     /* leaving and reaching the hub, the car falls away from its riders at this part of their weight */
#define OC_WALK_LIFT_BRAKE 1.0    /* m/s2: starting from and stopping at the rim */

/* ---- the floor's plan (chosen): what the page paints and what the walker meets. The flight deck's open
   sector (orbit_core.h's OC_DECK_*) is no part of it: a bulkhead seals each end, the canal ends at a lock
   gate in front of each, and no block stands within 15 m of them. ---- */
#define OC_WALK_STREETS 60          /* cross streets round the ring, each over the canal on a bridge; every tenth is a spoke's plaza */
#define OC_WALK_STREET_M 5.0        /* half a cross street's width */
#define OC_WALK_CANAL_M 30.0        /* half the canal's width; it runs down the middle of the band */
#define OC_WALK_PARAPET_M 0.4       /* the parapets along its banks: this thick, */
#define OC_WALK_PARAPET_TALL_M 1.1  /* this tall: more than a jump clears */
#define OC_WALK_PLAZA_DECK_M 60.0   /* at a spoke, the plaza decks the canal over this far each way along the ring */
#define OC_WALK_PLAZA_M 120.0       /* the plaza's half-size, along the ring and along the axis */
#define OC_WALK_PROMENADE_M 37.0    /* centre line of the paths along the canal, from the ring's plane */
#define OC_WALK_PROMENADE_W_M 8.0   /* their width */
#define OC_WALK_LANE_M 224.0        /* centre line of the lanes through the districts */
#define OC_WALK_LANE_W_M 5.0
#define OC_WALK_WALLPATH_M 492.0    /* centre line of the paths under the rim walls */
#define OC_WALK_WALLPATH_W_M 10.0

/* ---- the open world (chosen, but where another part's numbers are named) ---- */

/* The craft where it stands. Its ladder comes down on the left by the cockpit, its foot OC_WALK_LADDER_X_M ahead of the
   centre of mass and OC_WALK_LADDER_Y_M to the left of the middle. To a walker its three gear legs are posts
   OC_WALK_LEG_M in radius; the rest of it is overhead, its belly OC_WALK_BELLY_M over the deck. */
#define OC_WALK_LADDER_X_M 10.4
#define OC_WALK_LADDER_Y_M 2.9
#define OC_WALK_LEG_M 0.6
#define OC_WALK_BELLY_M 2.0
#define OC_WALK_REACH_M 1.8       /* how near a walker must be to use a thing: the ladder, the mast's, the screen */

/* The deck's own things. A hangar beside pad 1, its mouth spinward, toward the pad; a mast by it, up through the top of
   the air (orbit_ring_air.h, OC_AIR_TOP_M), with a ladder on its side toward the deck's middle and a grating round it to
   stand on at two heights; and along each of the deck's ends, from rim wall to rim wall, a low wall of glass against the
   jets, with three gates in it, one in the middle and two on the footpaths of the land outside. In the hangar's back corner, a
   screen. S is m of floor from spoke 0, C m along the axis, as everywhere here. */
#define OC_WALK_HANGAR_S0_M 2040.0   /* its back wall, */
#define OC_WALK_HANGAR_S1_M 2100.0   /*   and its mouth */
#define OC_WALK_HANGAR_C0_M 90.0
#define OC_WALK_HANGAR_C1_M 142.0
#define OC_WALK_HANGAR_TALL_M 12.0   /* to its roof */
#define OC_WALK_HANGAR_WALL_M 0.5
#define OC_WALK_SCREEN_S_M 2041.0    /* the screen's middle, on the bench along the back wall */
#define OC_WALK_SCREEN_C_M 138.2
#define OC_WALK_MAST_S_M 2024.0
#define OC_WALK_MAST_C_M 176.0
#define OC_WALK_MAST_M 48.0          /* its top */
#define OC_WALK_MAST_W_M 1.0         /* half its width */
#define OC_WALK_MAST_LOW_M 20.0      /* its gratings: this one in air as thick as the floor's, */
#define OC_WALK_MAST_HIGH_M 40.0     /*   this one in a third of it */
#define OC_WALK_GRATE_M 2.5          /* half a grating's width, square about the mast, its rail just inside its edge */
#define OC_WALK_CLIMB 0.8            /* m/s up or down a ladder */
#define OC_WALK_END_TALL_M 2.2       /* the end walls */
#define OC_WALK_END_WALL_M 0.3
#define OC_WALK_GATE_M 8.0           /* a gate's width */
#define OC_WALK_GATE_A0_M -101.0     /* and where they are: at the antispinward end, one in the middle and two on the land's footpaths; */
#define OC_WALK_GATE_A1_M 101.0
#define OC_WALK_GATE_B0_M -73.0      /* at the spinward end, the same */
#define OC_WALK_GATE_B1_M 81.0

/* The land between the deck's ends, all the way round, is another part's plan (web/src/ring-land.js, which the Ring is
   drawn from), and the walk is told it rather than keeping a second: oc_walk_tile. The floor is cut into tiles,
   OC_WALK_TILES_ROUND of them once round and OC_WALK_TILES_ACROSS across the band from rim wall to rim wall, each a grid of
   OC_WALK_TILE_N by OC_WALK_TILE_N squares about a metre across. Between the land and each rim wall stand the wall's
   terraces: the land is OC_WALK_LAND_M to either side of the Ring's plane. Its water stands OC_WALK_WATER_M under the floor
   (in minus metres over it), and its bed falls away from a shore OC_WALK_BED_M at once and OC_WALK_BED_FALL for each metre
   out, no deeper than OC_WALK_BED_LOW_M. A walker wades to OC_WALK_WADE_M of water; where the ground stands over the water in a
   wall, as at a quay, there is a rail, and they stop at it. */
#define OC_WALK_TILES_ROUND 980
#define OC_WALK_TILES_ACROSS 32
#define OC_WALK_TILE_N 32
#define OC_WALK_TILE_SOLIDS 96    /* the most solid things a tile may hold */
#define OC_WALK_LAND_M 434.0
#define OC_WALK_WATER_M -0.9
#define OC_WALK_BED_M 0.25
#define OC_WALK_BED_FALL 0.12
#define OC_WALK_BED_LOW_M -3.2
#define OC_WALK_WADE_M 0.95
#define OC_WALK_STEP_M 0.5        /* the highest step taken in the walker's stride: up it, or down it */
#define OC_WALK_RAIL_M 0.35       /* how far a quay's rail keeps the walker's middle from its edge */

/* The air. The ball is a football's weight and a smooth sphere's drag, in the air the Ring has at its height. A light
   breeze goes round the band, OC_WALK_BREEZE m/s on the mean: one wind, that moves the ball and that the page moves the
   leaves by. In thin air a breath runs out: in none, in OC_WALK_BREATH_S seconds; at OC_WALK_BREATH_PA and more it does not,
   and comes back in OC_WALK_BREATH_BACK_S. With less than OC_WALK_BREATH_HANDS of it left the hands will not take the walker
   higher, and with none they bring them down to air. (The times are of the order of those pilots are taught for these
   pressures, a little shorter, since a climber works.) */
#define OC_WALK_BALL_KG 0.43
#define OC_WALK_BALL_CD 0.47
#define OC_WALK_BALL_HIGH_M 30.0  /* the highest a ball is let go over what the walker stands on */
#define OC_WALK_BREEZE 1.1
#define OC_WALK_BREATH_PA 70000.0
#define OC_WALK_BREATH_S 7.0
#define OC_WALK_BREATH_BACK_S 15.0
#define OC_WALK_BREATH_HANDS 0.45

/* where oc_walk_reset puts the walker */
enum {
    OC_WALK_AT_HATCH = 0, /* in the hub's lobby, just inside the hatch to the craft; the cars wait at the hub */
    OC_WALK_AT_LIFT = 1,  /* in spoke 0's car, at the hub */
    OC_WALK_AT_FLOOR = 2, /* on the rim floor, outside spoke 0's lift, its car there */
    OC_WALK_AT_CRAFT = 3  /* in the open world: at the foot of the craft's ladder, the craft standing on the deck, its drive off */
};

/* why a walk cannot start at a place now (oc_walk_refusal) */
enum {
    OC_WALK_NO_NONE = 0,  /* it can */
    OC_WALK_NO_PLACE = 1, /* there is no such place */
    OC_WALK_NO_AIR = 2,   /* the deck is a vacuum: the Ring is roofed */
    OC_WALK_NO_CRAFT = 3, /* the craft does not stand on the deck, whole and at rest */
    OC_WALK_NO_DRIVE = 4  /* its drive is lit */
};

/* where the walker is */
enum { OC_WALK_IN_HUB = 0, OC_WALK_IN_LIFT = 1, OC_WALK_ON_FLOOR = 2 };

/* a lift car */
enum { OC_LIFT_AT_HUB = 0, OC_LIFT_DOWN = 1, OC_LIFT_AT_FLOOR = 2, OC_LIFT_UP = 3 };

/* what use would do where the walker stands */
enum {
    OC_USE_NOTHING = 0,
    OC_USE_HATCH = 1, /* go back aboard the craft */
    OC_USE_CALL = 2,  /* call this spoke's car from the other end */
    OC_USE_RIDE = 3,  /* in a waiting car: shut the door and go */
    OC_USE_BOARD = 4, /* up the craft's ladder and back aboard */
    OC_USE_CLIMB = 5, /* onto the mast's ladder: then forward is up and back is down */
    OC_USE_OFF = 6,   /* off the ladder, at its foot or at a grating */
    OC_USE_SCREEN = 7 /* look at the hangar's screen: the page's to do, nothing here changes */
};

/* the ball */
enum { OC_BALL_NONE = 0, OC_BALL_FLYING = 1, OC_BALL_RESTING = 2 };

/* the solid things, oc_walk_boxes(): each OC_WALK_BOX_FIELDS doubles */
enum {
    OC_WALK_BOX_ZONE = 0, /* OC_WALK_IN_HUB or OC_WALK_ON_FLOOR: whose floor it stands on */
    OC_WALK_BOX_KIND,     /* OC_BOX_* */
    OC_WALK_BOX_S,        /* its middle, m of arc along that floor from spoke 0, spinward */
    OC_WALK_BOX_HALF,     /* half its length along the floor */
    OC_WALK_BOX_C0,       /* from, along the axis */
    OC_WALK_BOX_C1,       /* to */
    OC_WALK_BOX_H0,       /* from, above the floor */
    OC_WALK_BOX_H1,       /* to */
    OC_WALK_BOX_FIELDS
};
enum {
    OC_BOX_BLOCK = 0,    /* a building's block, unfurnished */
    OC_BOX_PARAPET = 1,  /* along the canal and across it at a bridge's sides */
    OC_BOX_PYLON = 2,    /* a spoke's foot, from the floor through the roof */
    OC_BOX_SHAFT = 3,    /* a lift tube's wall at a station */
    OC_BOX_BULKHEAD = 4, /* a pressure bulkhead at an end of the flight deck (orbit_core.h's OC_DECK_*) */
    OC_BOX_LOCK = 5,     /* a lock gate, where the canal ends at a bulkhead */
    /* the open world's */
    OC_BOX_HANGAR = 6,   /* the hangar's walls */
    OC_BOX_ROOF = 7,     /* its roof */
    OC_BOX_BENCH = 8,    /* a bench along its walls: the screen stands on one */
    OC_BOX_SHELF = 9,    /* shelves, floor to head height and over */
    OC_BOX_CRATE = 10,
    OC_BOX_MAST = 11,    /* the mast */
    OC_BOX_GRATE = 12,   /* a grating round it */
    OC_BOX_RAIL = 13,    /* a grating's rail */
    OC_BOX_END = 14      /* the glass wall along an end of the deck */
};

/* a solid thing of the told land, oc_walk_tile(): each OC_WALK_SOLID_FIELDS doubles */
enum {
    OC_WALK_SOLID_SHAPE = 0, /* OC_SOLID_* */
    OC_WALK_SOLID_S,         /* its middle, m of floor from spoke 0, spinward */
    OC_WALK_SOLID_C,         /*   and along the axis */
    OC_WALK_SOLID_TURN,      /* rad: its length's turn from spinward toward the axis */
    OC_WALK_SOLID_A,         /* half its length; a post's radius */
    OC_WALK_SOLID_B,         /* half its width; not read for a post */
    OC_WALK_SOLID_H0,        /* from, above the floor; a bridge's: its ends */
    OC_WALK_SOLID_H1,        /* to; a bridge's: its crown */
    OC_WALK_SOLID_FIELDS
};
enum {
    OC_SOLID_BOX = 0,
    OC_SOLID_POST = 1,   /* a tree's trunk, a lamp's post */
    OC_SOLID_BRIDGE = 2  /* a way over water, arched from its ends to its crown: walked on, and passed under */
};

/* indices into oc_walk_out() */
enum {
    OC_WALK_T = 0,       /* s since oc_walk_reset */
    OC_WALK_WHERE,       /* OC_WALK_IN_* */
    OC_WALK_SPOKE,       /* the spoke whose lift this is: the car's, in a car; else the nearest */
    OC_WALK_THETA,       /* rad: the walker's angle round the ring, 0..2 pi */
    OC_WALK_S,           /* m: that angle's arc on the rim floor */
    OC_WALK_C,           /* m along the axis */
    OC_WALK_H,           /* m: the feet above the floor of the place: the lobby's, the car's, the rim's */
    OC_WALK_R,           /* m: the centre of mass from the axis */
    OC_WALK_UP_THETA,    /* rad: the angle whose inward radius is the walker's up: their own, or in a car its spoke's */
    OC_WALK_EYE_X,       /* the eye in the ring's frame, m: along ref, */
    OC_WALK_EYE_Y,       /*   the axis, */
    OC_WALK_EYE_Z,       /*   ref x axis */
    OC_WALK_VS,          /* velocity in the ring's frame, m/s: spinward, */
    OC_WALK_VC,          /*   along the axis, */
    OC_WALK_VH,          /*   up */
    OC_WALK_SPEED,       /* m/s over the floor of the place */
    OC_WALK_HEADING,     /* rad: where the walker faces: 0 spinward, pi/2 along the axis */
    OC_WALK_PITCH,       /* rad: the look above the level */
    OC_WALK_GROUND,      /* 1 with the feet on something */
    OC_WALK_G,           /* the walker's weight: the push of what holds them, over 9.80665; 0 in the air */
    OC_WALK_FELT_S,      /* apparent gravity, the opposite of that push, m/s2: spinward, */
    OC_WALK_FELT_C,      /*   along the axis, */
    OC_WALK_FELT_H,      /*   up (negative is down) */
    OC_WALK_CENTRIFUGAL, /* m/s2: omega^2 r at the centre of mass, outward */
    OC_WALK_COR_S,       /* Coriolis acceleration, -2 omega x v, m/s2: spinward, */
    OC_WALK_COR_C,       /*   along the axis, */
    OC_WALK_COR_H,       /*   up */
    OC_WALK_LIFT,        /* that spoke's car: OC_LIFT_* */
    OC_WALK_LIFT_R,      /* m: its floor from the axis */
    OC_WALK_LIFT_V,      /* m/s, outward positive */
    OC_WALK_LIFT_A,      /* m/s2, outward positive */
    OC_WALK_USE,         /* what use would do here: OC_USE_* */
    OC_WALK_ABOARD,      /* 1 once the walker has gone back through the hatch */
    OC_WALK_JUMPS,       /* jumps landed */
    OC_WALK_JUMP_DS,     /* the last of them: where it came down from where it left, m of arc on the floor, spinward, */
    OC_WALK_JUMP_DC,     /*   and along the axis; */
    OC_WALK_JUMP_T,      /*   its time in the air, s; */
    OC_WALK_JUMP_RISE,   /*   and its highest, m */
    OC_WALK_BALL,        /* OC_BALL_* */
    OC_WALK_BALL_X,      /* the ball in the ring's frame, m */
    OC_WALK_BALL_Y,
    OC_WALK_BALL_Z,
    OC_WALK_BALL_FALLS,  /* balls that have come down since the reset */
    OC_WALK_BALL_DS,     /* the last of them: where it first touched from under where it was let go, m of arc, spinward, */
    OC_WALK_BALL_DC,     /*   and along the axis; */
    OC_WALK_BALL_T,      /*   and how long it fell, s */
    OC_WALK_CAR_R0,      /* each spoke's car: its floor from the axis, m */
    OC_WALK_CAR_R1,
    OC_WALK_CAR_R2,
    OC_WALK_CAR_R3,
    OC_WALK_CAR_R4,
    OC_WALK_CAR_R5,
    OC_WALK_OPEN,        /* 1 in the open world */
    OC_WALK_PRESSURE,    /* Pa: the air at the walker's head, by oc_ring_air; under the roof, in the hub and in a car, the floor's */
    OC_WALK_SIGMA,       /* its density over the floor's */
    OC_WALK_BREATH,      /* 1 with the lungs full of good air, down to 0 */
    OC_WALK_WIND_S,      /* the breeze at the walker, m/s: spinward, */
    OC_WALK_WIND_C,      /*   and along the axis */
    OC_WALK_WADING,      /* m of water over the feet */
    OC_WALK_CLIMBING,    /* 1 on the mast's ladder */
    OC_WALK_WALKED,      /* m walked since the start: what footsteps fall by */
    OC_WALK_CRAFT,       /* 1 while the craft the walker left stands on the deck; its place there: */
    OC_WALK_CRAFT_S,     /*   its centre of mass, m of floor from spoke 0, */
    OC_WALK_CRAFT_C,     /*   along the axis, */
    OC_WALK_CRAFT_TURN,  /*   and its nose, rad from spinward toward the axis */
    OC_WALK_TOLD,        /* 1 where the land under the walker is known: on the deck always; else once its tile is told */
    OC_WALK_COUNT
};

/* Start the walk at one of the places above, at rest, in the world the flight is in. A place that oc_walk_refusal finds
   against is refused and nothing changes. The flight's own state is read and never written: whatever a walk does, the
   flight goes on as it would have. */
void oc_walk_reset(int place);
int oc_walk_refusal(int place);   /* OC_WALK_NO_*: what stands in the way of starting there now */

/* Tell the walk a tile of the open land: tile i of OC_WALK_TILES_ROUND, from s = i of their length, and j of
   OC_WALK_TILES_ACROSS, from c = -OC_RING_WIDTH_M / 2. land: at each corner of its squares, row by row along the axis within
   column by column spinward ((OC_WALK_TILE_N + 1) squared of them), two doubles: the ground over the floor as if there were no
   water, and the metres of water from there to its shore, positive in the water. solids: n of them, every one that stands in the tile
   or within a walker's width of it. Returns 1; or 0, and nothing changed, for a tile there is not, a number that is not finite, or more
   solids than a tile holds. The walk keeps the last told of any seven by seven tiles together: tell it those round the
   walker as they go. Until the first is told the land is bare floor; from then on a walker stops at the edge of what
   has been. What is told is the world's, not the walk's: a start keeps it, and it is not in the hash. */
int oc_walk_tile(int i, int j, const double* land, const double* solids, int n);

/* The breeze at a moment (s since the walk's start) and a place on the floor: out2, m/s spinward and along the axis. */
void oc_walk_breeze(double t, double s_m, double c_m, double* out2);

/* Stand the walker at rest on the rim floor at s (m of arc, any number of turns) and c. Refused, with
   nothing changed and 0 returned, where the floor is not free: in a block, the canal, a wall, on the flight
   deck or in its bulkheads. For tests and for looking round. */
int oc_walk_put(double s_m, double c_m);

/* What the walker means to do: fwd and right, each -1..1, along and across the heading, at a walk or a
   run; heading, radians, turning from spinward (0) toward the axis (pi/2); pitch, the look's elevation;
   jump and use act when they go from 0 to 1. */
void oc_walk_controls(double fwd, double right, double heading, double pitch, int run, int jump, int use);

/* Let a ball go: from height_m above what the walker stands on, half a metre ahead, with the walker's
   velocity and speed (m/s) more along the look. One ball at a time. Under the roof nothing slows it; in the open
   world the air does, and the breeze carries it. */
void oc_walk_ball(double height_m, double speed);

/* Advance n whole steps of OC_DT. */
void oc_walk_step(int n);

/* The readouts, OC_WALK_COUNT doubles, valid until the next call. */
const double* oc_walk_out(void);
int oc_walk_out_len(void);

/* The solid things of the lobby and the floor, for the page to draw: oc_walk_box_count() of them, each
   OC_WALK_BOX_FIELDS doubles. The same list the walker walks into; the lift doors, which open and shut,
   are not in it, nor the craft, nor the told land's. The list is the walk's world's; before a walk has started, the
   flight's. */
int oc_walk_box_count(void);
const double* oc_walk_boxes(void);

/* A hash of the whole state: two walks with the same inputs give the same number. */
unsigned oc_walk_hash(void);

#ifdef __cplusplus
}
#endif
