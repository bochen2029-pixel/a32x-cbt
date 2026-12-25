# Free hands: a fighter's law, and one thing it will not do

Asked for by the owner on 2026-12-24. The fly-by-wire is there to prevent crashes, above all a good craft flown into the ground, and
it must do that however much the pilot means to do it. But this is a spaceplane flown like a fighter, not an airliner: it should not
limit roll, yaw or pitch as such. Stunts are to be allowed, harder as that is than an airliner's protections with their alpha floor;
and perhaps stalls should be, since there is thrust vectoring: just not crashes. How they picture it: let the craft stall, and when it is
reckoned that on this trajectory it is going to hit the ground, do something like take-off / go-around power and whatever else it
takes to just miss, by a recovery built into it. The rest is left to us.

## What is so now (integration/wip, 2026-12-24)

- **The guard is what they picture.** It limits nothing. It asks, many times a second, whether a recovery begun now would clear the
  ground (`core/guard.cpp`; near the Ring `ring_guard.cpp`), and takes the craft at the last moment at which the answer is yes: full power,
  the bells and the swivel, nine g, out by a few metres, and the craft given straight back.
- **The hands are not.** Flown by hand without the thrust-vectoring key, `pilot()` in `core/orbit_core.cpp` is an airliner's law: the stick
  moves a pitch and a bank that are held, at 12 and 45 degrees a second, the nose within 80 degrees of the horizon and the bank
  within 75. No loop, no roll, no knife edge past that, no stall. Only the tilde key sets the stick free.

## What is wanted

1. **On the page, a person's hands are a fighter's from the first second in the air, with no key to press.** The stick asks for rates, not
   attitudes: roll as fast as a fighter's, pitch as hard as nine g and the wing's lift allow, the rudder a rudder; no limit on any
   angle. Let go, and it stops turning and holds what it has. Loops, rolls, split S, hammerheads, knife edge, inverted: all by hand,
   on the keyboard, by somebody who has never flown, and pleasant on a real stick.
2. **It may stall.** Slow, with the stick back, the wing lets go: felt (buffet, the nose heavy, a wing that may drop), shown, and left to the
   pilot, at any height. With the throttle open the drive's bells carry on where the wing stops, by themselves: what the tilde key
   gives now comes in without it. Nothing "protects" from the stall, the spin or the tail slide but the pilot, and the guard before the
   ground.
3. **Calm where calm is wanted.** On the runway, on an approach with the gear down, and in the Ring's hover the hands are as gentle as now:
   the change must not make a first take-off or landing harder. If a switch is wanted (free / calm) it is one, plainly named, free by
   default on a desktop.
4. **The guard stays the last word.** What the hands can now do in a tenth of a second is more than its looks were measured for
   (`usedUp`, `leftAlone`; `giveBack` hands over to a pitch and a bank held): measured again with these hands, and attacked again:
   `.lane/integration/attack.cpp`, every kind of it (held, player, nocrew, worst, fast, dives, takeoff, land, entry, ring), with nobody hurt. A loop
   begun at 150 m becomes a pull-out that misses the ground by metres, and the stunt's rest is the pilot's again.
5. **What must not change:** every crew's flight, to the bit (7b2cae00, the fingerprint); the core's own default; replays.

6. **Nor into anything that stands.** The owner says the ground, mountains, terrain. The Earth here is smooth, but the downtowns' towers, the sheds, the houses and
   the trees are drawn, and today the craft goes through them. The integrating session makes them solid in the core (`core/skyline.cpp`) and has the guard keep
   the craft off them, over or between, for flying between towers is a stunt too: its changes are in `judge()` and in when it looks again near a
   downtown, nowhere else in `core/guard.cpp`.

## Who

thrust-vectoring (it wrote the air past the stall and owns `pilot()`), with the guard's bounds; the page's words, help and START AT 2
with it. The integrating session attacks it before it goes to the owner.
