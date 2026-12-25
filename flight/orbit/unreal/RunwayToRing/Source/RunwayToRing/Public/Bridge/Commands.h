// Commands.h - everything that can be asked of the core, as one small thing that can be sent, taped and asked again.
//
// The core's functions are called on the thread that flies and nowhere else. The game sends a Command by value; the
// flying thread gives it to the core between two steps and writes it on the tape with the step's number. Its arguments
// are doubles, whatever the core's function takes, so that the tape has one kind of row. MIT.
#pragma once

#include "Api.h"

#include <type_traits>

namespace rtr {

enum class Call : int {
    Start,          // a flight from the ground: latitude, longitude, heading (degrees), the epoch (JD, UTC), the world (OC_WORLD_*)
    Scene,          // oc_scene: a start point; it begins a flight too, when there is such a one
    Controls,       // oc_controls: the pilot's hands, nine numbers
    Auto,           // oc_auto: who flies
    Sas,            // oc_sas: what the hold points at
    Undock,         // oc_undock
    Director,       // oc_fd: 1 on, 0 off
    Vectoring,      // oc_tv: 1 on, 0 off
    Wind,           // oc_wind: the seed, the strength
    World,          // oc_world: OC_WORLD_*
    Epoch,          // oc_sky_set_epoch: the Julian Date at the flight's start
    Walk,           // 1: a person walks the Ring, and the walk's steps go with the flight's; 0: nobody does
    WalkFrom,       // oc_walk_reset: OC_WALK_AT_*
    WalkPut,        // oc_walk_put: s, c
    WalkControls,   // oc_walk_controls: seven numbers
    WalkBall,       // oc_walk_ball: how high, how fast
    DeckDisturb,    // oc_deck_disturb: what makes the deck crew's flight harder, for tests; six numbers
    ReturnDisturb,  // oc_return_disturb: the same for the flight home; four
    ReturnModel,    // oc_return_model_error: five
    AutolandPad,    // oc_autoland_pad: the pad to land on, or -1 for the crew's choice
    Waveoff,        // oc_autoland_waveoff
    RingWind,       // oc_ring_wind: the wind over the open Ring's floor: the seed, the strength
    Guard,          // oc_guard: 1 on, 0 off
    Count
};

struct Command {
    Call call = Call::Director;
    double a[9] = {};
};
static_assert(std::is_trivially_copyable<Command>::value, "a Command crosses between threads as bytes");

// Its name on a tape, and how many of a[] it takes. An unknown call has no name and takes none.
RTR_API const char* nameOf(Call c);
RTR_API int argumentsOf(Call c);
RTR_API bool callNamed(const char* name, Call* c);

inline Command command(Call c, double a0 = 0, double a1 = 0, double a2 = 0, double a3 = 0, double a4 = 0, double a5 = 0, double a6 = 0,
                       double a7 = 0, double a8 = 0) {
    return Command{c, {a0, a1, a2, a3, a4, a5, a6, a7, a8}};
}

// Give it to the core. 1 if the core took it, 0 if it refused it, or if an argument is not a number (the core refuses
// those of a control's; nothing here lets one through to be turned into an integer). On the flying thread.
RTR_API int give(const Command& c);

}   // namespace rtr
