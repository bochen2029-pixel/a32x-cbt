// Clock.h - the core's fixed step under the game's uneven frames.
//
// The core advances in whole steps of OC_DT, 0.02 s, and never sees how long a frame took. Each frame adds its time,
// run at `warp`, to a debt; the whole steps in the debt are run; what is left over is less than a step, and says
// where between the last two steps the picture is to be drawn. A frame that owes more than a tenth of a second of the
// player's time (a load, a breakpoint, a machine too slow) does not have it made up in a burst nor in longer steps:
// past the cap the debt is dropped, and counted. The page does the same (web/src/main.js). MIT.
#pragma once

#include "orbit_core.h"

#include <cmath>

namespace rtr {

struct Due {
    int steps = 0;         // whole steps to run now
    double part = 0;       // 0 to under 1: how far past the last of them the clock stands, in steps
    double dropped = 0;    // s of the flight's time given up this frame
};

class Clock {
public:
    // How fast the flight runs: 1 is the player's own time, 0 stops it. Any number that is not one is refused.
    void setWarp(double w) {
        if (w >= 0 && w <= 1000) warp_ = w;
    }
    double warp() const { return warp_; }

    // A frame that took this long, in seconds of the player's.
    Due frame(double seconds) {
        // a quarter of a second at most, as the page has it; and never backwards, nor a time that is not a number
        const double dt = seconds > 0 ? std::fmin(seconds, 0.25) : 0;
        debt_ += dt * warp_;
        Due d;
        const double whole = std::floor(debt_ / OC_DT);
        const double cap = std::fmax(5.0, std::ceil(warp_ * 0.1 / OC_DT));
        if (whole > cap) {
            d.steps = (int)cap;
            d.dropped = debt_ - cap * OC_DT;
            debt_ = 0;
        } else {
            d.steps = (int)whole;
            debt_ -= whole * OC_DT;
        }
        d.part = std::fmin(std::fmax(debt_ / OC_DT, 0.0), 1 - 1e-9);
        return d;
    }

    // Forget what is owed: after a skip ahead, or when time has just been put back to the player's own.
    void settle() { debt_ = 0; }

private:
    double debt_ = 0;   // s of the flight's time not yet run
    double warp_ = 1;
};

}   // namespace rtr
