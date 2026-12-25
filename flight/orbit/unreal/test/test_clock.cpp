// The fixed step under uneven frames: no time made up, none lost without being counted, none taken from a clock that
// lies. MIT.
//
// TEST: the_steps_do_not_depend_on_the_frames
// TEST: debt_past_the_cap_is_dropped_and_counted
// TEST: warp_runs_more_steps_not_longer_ones
// TEST: a_time_that_is_not_one_is_nothing

#include "Bridge/Clock.h"
#include "check.h"

#include <limits>
#include <random>

using namespace rtr;

namespace {

// A minute of frames of any lengths: the steps run, and what is left in the debt, are the minute.
void theStepsDoNotDependOnTheFrames() {
    std::mt19937 rng(1);
    std::uniform_real_distribution<double> uneven(0.002, 0.09);
    const double fixedRates[] = {1.0 / 30, 1.0 / 60, 1.0 / 144, 1.0 / 1000, 0};   // 0: uneven
    for (double each : fixedRates) {
        Clock c;
        double t = 0, dropped = 0;
        long steps = 0;
        int frames = 0;
        Due d;
        while (t < 60) {
            const double dt = each > 0 ? each : uneven(rng);
            d = c.frame(dt);
            t += dt;
            steps += d.steps;
            dropped += d.dropped;
            ++frames;
            CHECK(d.part >= 0 && d.part < 1, "drawn %.3f of a step past the last", d.part);
        }
        const double run = (steps + d.part) * OC_DT;
        std::printf("  %5d frames, %4ld steps and %.3f of one: %.9f s of %.9f\n", frames, steps, d.part, run, t);
        CHECK(std::fabs(run - t) < 1e-9 && dropped == 0, "%.3g s went astray", run - t);
    }
}

void debtPastTheCapIsDroppedAndCounted() {
    Clock c;
    Due d = c.frame(0.25);   // a quarter of a second in one frame, at one to one: five steps, a tenth, are run
    std::printf("  a frame of 0.25 s runs %d steps and drops %.3f s\n", d.steps, d.dropped);
    CHECK(d.steps == 5 && std::fabs(d.dropped - 0.15) < 1e-12 && d.part == 0, "%d steps, %.3f s dropped", d.steps, d.dropped);
    d = c.frame(3600);       // the machine asleep for an hour: no more than a frame of a quarter of a second
    CHECK(d.steps == 5 && std::fabs(d.dropped - 0.15) < 1e-12, "%d steps, %.3f s dropped", d.steps, d.dropped);
    d = c.frame(0.02);
    CHECK(d.steps == 1 && d.dropped == 0, "the clock does not go on after it: %d steps", d.steps);
    c.frame(0.019);
    c.settle();
    CHECK(c.frame(0.019).steps == 0, "a debt settled was still owed");
}

void warpRunsMoreStepsNotLongerOnes() {
    for (double w : {0.0, 1.0, 2.0, 5.0, 10.0, 25.0, 50.0, 100.0}) {
        Clock c;
        c.setWarp(w);
        long steps = 0;
        double dropped = 0;
        for (int i = 0; i < 600; ++i) { const Due d = c.frame(1.0 / 60); steps += d.steps; dropped += d.dropped; }
        CHECK(std::labs(steps - std::lround(10 * w / OC_DT)) <= 1 && dropped == 0, "at %g times, ten seconds ran %ld steps", w, steps);
    }
    Clock c;
    c.setWarp(-1);
    CHECK(c.warp() == 1, "a clock was run backwards");
    c.setWarp(std::numeric_limits<double>::quiet_NaN());
    CHECK(c.warp() == 1, "a clock was run at no number");
}

void aTimeThatIsNotOneIsNothing() {
    Clock c;
    c.frame(0.013);
    for (double bad : {-1.0, 0.0, std::numeric_limits<double>::quiet_NaN(), -std::numeric_limits<double>::infinity()}) {
        const Due d = c.frame(bad);
        CHECK(d.steps == 0 && std::fabs(d.part - 0.65) < 1e-9, "a frame of %g s moved the clock to %.3f", bad, d.part);
    }
}

}   // namespace

int main(int argc, char** argv) {
    static const check::Test TESTS[] = {
        {"the_steps_do_not_depend_on_the_frames", theStepsDoNotDependOnTheFrames},
        {"debt_past_the_cap_is_dropped_and_counted", debtPastTheCapIsDroppedAndCounted},
        {"warp_runs_more_steps_not_longer_ones", warpRunsMoreStepsNotLongerOnes},
        {"a_time_that_is_not_one_is_nothing", aTimeThatIsNotOneIsNothing},
    };
    return check::main(TESTS, argc, argv);
}
