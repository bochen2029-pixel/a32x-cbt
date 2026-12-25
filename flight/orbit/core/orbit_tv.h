// orbit_tv.h — thrust vectoring: a law for a pilot who wants the nose where they point it, past the stall.
//
// Switched on, and flown by a person with the drive lit, the stick asks for body rates and nothing holds the attack down:
// the drive's two bells, turned up to OC_TV_GIMBAL_DEG on their gimbals, turn the craft on its own thrust while it slides
// on the way it was going. Hands off, it keeps the attitude it was left in. Three things are still kept: the wing's load, the
// sideslip the roll can be held in, and two fast rates at once to what there is to answer them (tv.cpp, bounded, answered).
//
// The hang: the throttle near the weight, and the craft slow with its nose 28 degrees up or more, or left with it 60 up at
// any speed under 160 m/s: the law takes the throttle, brings the craft to a stand on its thrust, stops its drift and keeps
// its height; the yaw then turns it about the vertical. Moving the throttle away ends it; left alone it lasts as long as the
// propellant. The deck's swivel, up to 60 degrees of it, helps carry the weight whenever the craft is slow.
//
// It lets go by itself under OC_TV_THROTTLE_OUT, on the ground, with no propellant, and to a crew. Let go past the stall, or
// switched off there, it first brings the craft back to level flight (OC_TV_BACK), and only then hands it over, at a pitch
// the throttle it is left with can hold.
// README.md, "Thrust vectoring", has the numbers. Off, nothing here changes any flight. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_TV_GIMBAL_DEG 20.0    /* each bell, any way */
#define OC_TV_GIMBAL_DPS 80.0    /* and how fast it turns */
#define OC_TV_THROTTLE_OUT 0.20  /* under this much throttle the mode lets go */
#define OC_TV_THROTTLE_IN 0.25   /* and from this much it takes up again */
#define OC_TV_LOAD_G 9.0         /* the most the wing is let bear */

void oc_tv(int on);   /* the mode, for a pilot: kept until it is switched off or the flight starts again */

/* FREE HANDS. What the stick asks for when a person flies by hand in the air, with no mode switched on.
   Calm, which is how the core starts every flight, is an airliner's: the stick moves a pitch and a bank that are held, at 12 and
   45 degrees a second, within 80 and 75 degrees. Free is a fighter's: the stick asks for the craft's own turning, as fast as its
   surfaces and the wing's nine g allow, with no limit on any angle; let go, it stops turning and keeps what it has, a bank as a
   turn in balance. It loops, rolls and flies on its back or its side; the pedals are a rudder. Nothing keeps it from the stall:
   where the wing's lift ends the stick is heavy for a second, and held through that the nose goes on, on the drive's bells if the
   throttle is open and not for long if it is shut. Low and slow with the wheels down, coming in to land or just off the runway,
   and at the Ring and in space, free hands are the calm ones. Kept until it is set again or the flight starts again.
   Easy is calm with one thing more, which free hands have too: taking off, the nose is let up no faster than the tail has room to
   come down for, so that the bells stay over the runway however hard the stick is hauled back. */
enum { OC_HANDS_CALM = 0, OC_HANDS_FREE = 1, OC_HANDS_EASY = 2 };
void oc_hands(int law);
#define OC_HANDS_LOAD_DOWN_G 4.0   /* the most free hands push on the wing from above, with the stick forward */

/* why the law is not flying although the mode is on */
enum {
    OC_TV_NO_NONE = 0,
    OC_TV_NO_CREW = 1,      /* a crew is flying */
    OC_TV_NO_GROUND = 2,    /* on the ground or the deck, or not yet ten metres off the runway */
    OC_TV_NO_THRUST = 3,    /* too little throttle to turn the craft on */
    OC_TV_NO_PROP = 4,      /* no propellant */
    OC_TV_NO_DECK = 5       /* the deck's hold is flying (OC_SAS_DECK) */
};

/* indices into oc_tv_out() */
enum {
    OC_TV_ON = 0,             /* 1 while the mode is on */
    OC_TV_FLYING,             /* 1 while its law flies the craft, bringing it back too */
    OC_TV_WHY,                /* OC_TV_NO_*: why not, while it is on; and while it is bringing the craft back, why it let go */
    OC_TV_GIMBAL_PITCH_DEG,   /* the drive's gimbal: + turns the nose up */
    OC_TV_GIMBAL_YAW_DEG,     /* + turns the nose right */
    OC_TV_ATTACK_DEG,         /* the angle between the nose and the way the craft goes through the air, 0 to 180 */
    OC_TV_BURST,              /* 0 to 1: how much of the wing's vortex lift has burst away */
    OC_TV_GRIP,               /* 0 to 1: how much of their power the control surfaces have left */
    OC_TV_ROLL_RATE_DEG,      /* deg/s, body axes: right wing down, nose up, nose right */
    OC_TV_PITCH_RATE_DEG,
    OC_TV_YAW_RATE_DEG,
    OC_TV_HANG,               /* 1 while the craft stands on its thrust, the throttle the law's */
    OC_TV_BACK,               /* 1 while the law brings the craft back to level flight: the stick is not the pilot's */
    OC_TV_GIMBAL_ROLL_DEG,    /* the bells set apart: + rolls right */
    OC_TV_SWIVEL_DEG,         /* the drive's swivel: 0 aft, up to 60 in this mode */
    OC_TV_HOVER,              /* 0 to 1: the throttle whose thrust is the craft's weight here */
    OC_TV_LOAD,               /* g: the air's push square to the wing, + from below */
    OC_TV_HANDS,              /* OC_HANDS_*: the hands as they were set */
    OC_TV_FREE,               /* 1 while free hands fly the craft: FLYING is 1 then too */
    OC_TV_WING,               /* 0 to 1: how far the craft flies on its wing; under it, on the drive or not at all */
    OC_TV_SHAKE,              /* 0 to 1: the buffet, from where the vortices begin to burst, by the air's push */
    OC_TV_COUNT
};
const double* oc_tv_out(void);
int oc_tv_out_len(void);

#ifdef __cplusplus
}
#endif
