// orbit_ring_air.h — the open Ring: the world with no roof over the band, and the air on its floor.
//
// handoff/RING_AIR_SPEC.md is the design. In the open world the band has no roof and no bulkheads, a yoke
// crosses it at each spoke's end (OC_YOKE_*, orbit_core.h), and its air is one function of the height over the
// floor: ordinary air, held by the spin as the Earth's is by its weight, up to OC_AIR_PLATEAU_M; then a skin in
// which a field holds the air down and touches nothing else, thinning to nothing at OC_AIR_TOP_M; vacuum above.
// The air turns with the Ring. The skin's field is this sketch's one fiction about the Ring, as the drive is the
// craft's.
//
// One function, used everywhere: whatever feels the Ring's air (the craft, its jets, a ball, a person, the sound,
// the picture) asks oc_ring_air, or a table filled from it, and nothing else in the core or the page holds the
// formula. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

/* The world. The roofed Ring, its deck an open sector in vacuum behind bulkheads, is the default, and with it
   nothing here changes any flight. oc_world asks for one or the other and returns the world now in force: it is
   refused, and changes nothing, while the craft is docked, on the deck or within OC_WORLD_CLEAR_M of the Ring's
   centre, where the walls would move under it. It is kept across oc_reset: a world is not a flight. */
enum { OC_WORLD_ROOFED = 0, OC_WORLD_OPEN = 1 };
#define OC_WORLD_CLEAR_M 8000.0
int oc_world(int world);
/* why the last oc_world was refused (OC_RA_REFUSED); an accepted one, or oc_reset, clears it */
enum {
    OC_RING_NO_NONE = 0,
    OC_RING_NO_SUCH = 1,      /* there is no such world */
    OC_RING_NO_DOCKED = 2,
    OC_RING_NO_ON_DECK = 3,
    OC_RING_NO_NEAR = 4       /* within OC_WORLD_CLEAR_M of the Ring's centre */
};

#define OC_AIR_PLATEAU_M 30.0       /* m over the floor: the air the spin itself holds, up to here */
#define OC_AIR_TOP_M 50.0           /* m: the skin's top; at it and above, vacuum, exactly */
#define OC_AIR_SKIN_M 7.0           /* m: how wide the skin's fall is (RING_AIR_SPEC.md, 2.1) */
#define OC_AIR_FLOOR_RHO 1.225      /* kg/m3 at the floor: sea level's */
#define OC_AIR_FLOOR_PA 101325.0    /* Pa at the floor: likewise, and the same air: rho R T to 2 parts in 10^8 */
#define OC_AIR_TEMP_K 288.15        /* K, everywhere in the layer */
#define OC_AIR_GAS 287.05287        /* J/(kg K), air */

/* what oc_ring_air writes */
enum {
    OC_AIR_RHO = 0,   /* kg/m3 */
    OC_AIR_PRESSURE,  /* Pa */
    OC_AIR_TEMP,      /* K */
    OC_AIR_SOUND,     /* m/s, the speed of sound */
    OC_AIR_SIGMA,     /* the density over the floor's: 1 at the floor, 0 in vacuum */
    OC_AIR_FIELDS
};
/* The Ring's air h m over the floor and y m from the Ring's plane along its axis. Pure: the same numbers whatever the
   world, the time or the flight (whether there is any such air just now is OC_RA_OPEN's to say). Under the floor, where
   a tyre or a plume may ask, it is the floor's, as far as the hull's outer face; past that, past the band's ends (|y|
   over half its width) and for what is not a number, there is none. Density, pressure and sigma are exactly 0 where
   there is none; the temperature and the speed of sound are the layer's own everywhere, so a Mach number can always
   be had. */
void oc_ring_air(double h, double y, double* out);

/* indices into oc_ring_air_out(): the open Ring and its air at the craft. In the roofed world all but HEIGHT and
   REFUSED read 0. */
enum {
    OC_RA_OPEN = 0,        /* 1 in the open world */
    OC_RA_HEIGHT,          /* m, the centre of mass over the floor: the floor's radius less the craft's distance from the axis */
    OC_RA_INSIDE,          /* 1 while the centre of mass is in the layer: over the band, under OC_AIR_TOP_M */
    OC_RA_SIGMA,           /* the density at the centre of mass over the floor's */
    OC_RA_PRESSURE,        /* Pa, at the centre of mass */
    OC_RA_NOZZLE_SIGMA,    /* the same at the drive's nozzle */
    OC_RA_NOZZLE_PRESSURE, /* Pa */
    OC_RA_NOZZLE_HEIGHT,   /* m, the nozzle over the floor */
    OC_RA_AIRSPEED,        /* m/s, the craft's speed through the Ring's air (its speed in the turning frame, less any wind there: oc_ring_wind) */
    OC_RA_QBAR,            /* Pa, that speed's dynamic pressure */
    OC_RA_SUCK,            /* N, the jets' suck-down: toward the floor (RING_AIR_SPEC.md, 3.3) */
    /* where the drive's jet strikes the floor, and how hard: for the dust, the glow on the plating and the sound.
       Nothing here pushes on anything. All nought unless OC_RA_JET_ON */
    OC_RA_JET_ON,          /* 1 while it does: the drive lit and turned toward the floor, the band's floor in its way within 300 m */
    OC_RA_JET_S,           /* m along the floor from the deck's centre to the middle of the strike, + spinward, as OC_DECK_SECTOR_S */
    OC_RA_JET_C,           /* m across, along the Ring's axis, as OC_DECK_C */
    OC_RA_JET_RANGE,       /* m, the nozzle to there */
    OC_RA_JET_SLANT_DEG,   /* how far the jet leans from square to the floor: 0 straight down */
    OC_RA_JET_RADIUS,      /* m from the middle to where it presses half as hard: wide while it comes through vacuum, tight in air */
    OC_RA_JET_PRESSURE,    /* Pa on the floor at its middle, over the air's own */
    OC_RA_JET_WASH,        /* m/s, how fast it comes at the floor, and sweeps out along it at its fastest */
    OC_RA_JET_DUST,        /* m from the middle to where that wash falls under 10 m/s: the dust it lifts */
    OC_RA_WIND,            /* the strength of the wind over the floor, 0 none (oc_ring_wind) */
    OC_RA_WIND_ALONG,      /* m/s, that wind where the craft is, against the floor: spinward; 0 over the layer */
    OC_RA_WIND_ACROSS,     /* m/s, toward +axis */
    OC_RA_WIND_UP,         /* m/s */
    OC_RA_REFUSED,         /* OC_RING_NO_*: why oc_world last refused; in either world */
    OC_RA_PITCH_DEG,       /* the craft's attitude over the Ring's floor, whose up is the way to the axis: the nose over its level */
    OC_RA_BANK_DEG,        /* and the bank, right wing down +; what the hand-flying law holds in the Ring's air */
    OC_RA_COUNT
};
const double* oc_ring_air_out(void);
int oc_ring_air_out_len(void);

/* A wind over the open floor, off unless set: seed picks it, strength scales it, 0 none (the default) to
   OC_RING_WIND_MAX; a strength outside that, or not a number, is refused and changes nothing. At 1 a gentle breeze along
   the band, some 3 m/s 10 m up and wandering between the walls, with gusts of half a metre a second; 3 is a fresh one. It
   moves the layer's air in the Ring's frame and nothing else, so nothing feels it over OC_AIR_TOP_M, nor in the roofed
   world. Kept through everything but oc_reset, which takes it away. */
#define OC_RING_WIND_MAX 3.0
void oc_ring_wind(unsigned seed, double strength);
/* That wind now, at s m along the floor from the deck's centre (+ spinward, as OC_DECK_SECTOR_S), c m across (toward
   +axis) and h m up: m/s along, across and up into w3. For what else moves in it: dust, smoke, flags, grass, a person. */
void oc_ring_wind_at(double s, double c, double h, double* w3);

/* For tests of robustness, as oc_deck_disturb is: the jets' suck-down made (1 + suck) times what its law says, which is
   what the crew reckons with. Kept through oc_auto, cleared by oc_reset; refused under -1 and for what is not a number. */
void oc_ring_air_disturb(double suck);

#ifdef __cplusplus
}
#endif
