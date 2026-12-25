# The game

On 2026-12-24 the owner gave this push a free hand: make of it the best game a browser can hold; mountains, rivers, oceans, tidal waves,
whatever it takes; be creative; go all out. This is what that comes to. Every lane reads it, and where a lane's own brief says otherwise
about its own part, the brief is right.

Until now this was a flight one could take. It has everything a game needs but the game: nothing is asked, nothing is at stake, nothing is kept.

## In a paragraph

You fly Zero-One, the one spaceplane of a town that lives inside a wheel in orbit. It flies like a fighter, hovers like a hummingbird, breaks the
sound barrier with a double bang, and its computer will not let you die. The town needs things fetched, people brought home, and now and
then something done that nobody else could. Do it as neatly or as wildly as you like: the log keeps the score. Between jobs the whole
sky is yours, from a ledge in the mountains to a pad inside the wheel, without a cut.

## What makes it this game and no other

1. **Fear nothing.** Every other flying game punishes flying at things. This one's guard lets anybody fly at a mountain at Mach 1. So what is
   at stake is not life but *nerve*: how near, how fast, how long, by your own hand. When the guard has to save you, you live, and the chain is gone.
2. **One sky.** Runway, city, mountains, sea, storm, orbit, the wheel and the grass in it are one world with one clock. Places are started at, not loaded.
3. **The big things are true.** Sizes, speeds, light, the time a sound takes to come. A wave as tall as a tower does not hurry. Where something is
   chosen for the wonder of it, the README says so.
4. **Ten seconds to the first thrill,** with a keyboard, on a laptop, by somebody who has never flown. An hour to have seen it. Weeks to be good at it.
5. **It is warm.** People live in the wheel, and work on the platform, and wait on the ledge. They are glad when one comes. A voice on the radio has a dry
   sense of humour and never explains a control twice.

## Nerve

What the core sees at every step already: how far the hull is from the nearest thing that is solid, how fast it goes past it, which way up. Out of that a
running score, in the core, a pure function of the flight, so that a replay earns to the point what the flight did (`core/nerve.*`).

- **It runs while you are near and fast:** more the nearer (from about 40 m), more the faster (from about 60 m/s), more on edge, more upside down.
  A slow scrape along a wall is worth nothing; the hover beside a ledge has its own measure, steadiness.
- **Acts** have names and are called as they happen, small and quick, beside the craft: threading a gap, under a bridge, over a ridge with the belly to it, a
  loop below 200 m, a knife edge between two walls, Mach 1 below 300 m over water, spray off the sea, a tail slide, the shadow and the craft within a wingspan.
- **A chain** grows with every *different* act (one twice is worth less), and melts a few seconds after the last. Banked when it ends of itself.
- **The guard's save breaks it.** Nothing banked is lost. The word is SAVED, not FAILED.
- **Guard off, all counts double,** and the ground is real. That is the whole of the difficulty setting.

It must be readable at a glance, never cover the craft, and be off in the approach to the Ring unless one asks for it.

## The log: jobs

Each: a place, an hour, a weather, two sentences from the wheel's dispatcher, one thing to do and two one may, a time in minutes, a mark of three (done, done well, done
beautifully), the best kept in the browser. Any may be tried from the start; none is locked behind another but the last.

| | job | where | what | needs |
|---|---|---|---|---|
| 1 | First Light | 17C, dawn | off the runway, out over the towers, through the sound barrier; ten minutes in the game and one has done it | what is there |
| 2 | Between Appointments | Dallas | a man on the fortieth floor wants to see the number on the side: down three streets between the towers, near enough to read | towers |
| 3 | The Milk Run | the Range | a crate to the hut under the glacier: through the gorge, below the ridges, for above them the wind is too strong | mountains |
| 4 | The Ledge | the Range | two climbers on a shelf in the gorge: hold beside it twelve seconds in a gusting wind while they step across; down to the valley with them | mountains, hover |
| 5 | Eye | the Gulf | through the wall of a hurricane into the calm in the middle, a stadium of cloud with the Sun in it; leave a probe; out again | storm |
| 6 | Twenty Seconds | the Gulf | a platform, a crew of nine, and the great wave on its way: set down on the deck, hold while they run aboard, off before it comes, over the crest | sea, wave, hover |
| 7 | House Call | runway to Ring | a doctor aboard: orbit and the hub in one go, never over three g, before the pads close | what is there |
| 8 | Knock Gently | the hub | dock by hand at a tenth of a metre a second | what is there |
| 9 | Night Shift | the Ring | the floodlights are out: down through the deep air by one's own lights and set down on the pad | deep air |
| 10 | Stones | off the Ring | rocks are coming; the drive's plume is the only broom: stand off each and blow it aside | what is there, a little physics |
| 11 | The Quiet One | the edge of space | a holed tank and one try at 17C, at dusk | what is there |
| 12 | Once Round | the Ring | a lap of the wheel's floor under the yokes, against the clock and one's own ghost | what is there |
| 13 | All of It | everywhere | the call comes on the pad, at night: down through the fire into the storm, the platform, the wave, up through the eye, home. One flight, twenty minutes | everything |

## Between flights

A title that is already the game (it is flying behind the words). THE LOG, FREE FLIGHT, THE TOUR, in that order. A job begins with three seconds of the place, its name set large, and the
hands are yours. It ends with what happened, said in a sentence, the marks, the replay running behind it, and one key for *again*. No screen between
two tries takes longer than a second.

## The places

- **Dallas**: there. The towers are solid and one flies between them, so they have to stand being looked at from twenty metres: streets, roofs, windows with the sky in them.
- **The Range**: mountains with a river in them, a gorge, a lake, snow. `MOUNTAINS.md`.
- **The Gulf**: open sea that moves, a coast, a platform, a ship; the great wave; later the hurricane. `OCEAN.md`.
- **The Ring**: there, and its air growing deep. `DEEP_AIR.md`.

## Who builds what

| lane | builds |
|---|---|
| game (22) | nerve and the jobs in the core; the log, the cards, the marks, the radio's words; the start points' menu, the challenges and the front are its files now (`scenes*.js`, `front*.js`, `challenges*.js`, `core/scene.cpp`) |
| mountains (21) | the Range |
| ocean (23) | the Gulf: the sea, the shore, the platform, the wave; then the storm |
| thrust-vectoring | free hands; then **a hover anywhere** on the Earth: held over a spot by the drive swivelled down (it lifts 1.2 times the full craft, twice the empty one), by hand or let go, over ground, deck or a platform that heaves |
| sonic-boom, sound, craft-fx, look, speed | what they are at; then what the places need of them |
| earth, when there is room for it | downtown from twenty metres; the storm's sky |

## The doors between them

- **What is solid.** `groundHeight(place, t)` (`core/skyline.cpp`): the higher of the mountains (`core/range.*`) and the water (`core/sea.*`) at a time of the flight. The wheels, the wreck and the
  guard ask it and nothing else, and it works: tried with a made-up range, 15 flights of 16 end in it without the guard and none of 24 with. A place's lane fills in its own file's three functions,
  keeps them cheap where it is not near, and draws from the same numbers. Things that stand on it (a bridge, a platform) are boxes, as the towers are (`Tower`).
- **What a flight is.** All of it in `oc::State`, in whole steps, replayed to the bit; the crews' flights unchanged (7b2cae00). Nerve and jobs too.
- **What it may cost.** Nothing at the start of the page: a place is made when one goes there, or in idle time, out of the frame's way. At medium on a laptop no place takes over 1.3 times the runway's frame.
  The page stays one file under 12 MB that fetches nothing.
- **Words** on the screen are few, plain and large enough. Jokes belong to the radio.

## What it must not become

No shooting at anybody, nobody dies before one's eyes. Nothing out of a film or another game that could be recognised. Nothing to buy, no account, no waiting. No tutorial that stops the flight. No
feature that is only a feature: if it does not make somebody lean forward, it goes.

## How to know that it is good

Somebody who has never seen it sits down. Within a minute they have flown between two towers and laughed. After ten they say *one more*. They show the wave to somebody else.
