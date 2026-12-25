// The craft's own parts' tests (orbit_craft.h): the shares read out are those of the torque and the push the core flew
// with, at one when the law wants more than there is, and watching them changes nothing. Run one by name or all; ctest
// runs each line below that reads "// TEST: <name>". MIT.
//
// TEST: a_full_stick_uses_all_there_is
// TEST: a_turn_is_paid_back
// TEST: the_wheels_brakes_and_steering
// TEST: it_only_looks
// TEST: a_wreck_lies_where_it_struck

#include "../core/orbit_core.h"
#include "../core/orbit_craft.h"
#include "../core/orbit_scene.h"
#include "../core/internal.h"

#include <cmath>
#include <cstdio>
#include <cstring>

namespace {

int failures = 0;

#define CHECK(cond, ...)                                                   \
    do {                                                                   \
        if (!(cond)) {                                                     \
            std::printf("  FAIL %s:%d: %s — ", __FILE__, __LINE__, #cond); \
            std::printf(__VA_ARGS__);                                      \
            std::printf("\n");                                             \
            ++failures;                                                    \
        }                                                                  \
    } while (0)

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C, docs/provenance.md 1f

double craft(int i) { return oc_craft_out()[i]; }

void toOrbit() {
    oc_reset(LAT, LON, HDG);
    oc_step(775 * 50);
    oc_auto(OC_AUTO_OFF);
    oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
    oc_step(50);
}

// In orbit there is no air, so the small thrusters are all there is: a full stick asks for more than they have, and
// while it does the share is one and the craft's turning gathers at exactly their rate, RCS_ANG.
void aFullStick() {
    const struct { double p, r, y; int turn; double most; } hands[] = {
        {1, 0, 0, OC_CRAFT_TURN_Y, oc::RCS_ANG[1]}, {0, 1, 0, OC_CRAFT_TURN_X, oc::RCS_ANG[0]}, {0, 0, 1, OC_CRAFT_TURN_Z, oc::RCS_ANG[2]}, {-1, 0, 0, OC_CRAFT_TURN_Y, -oc::RCS_ANG[1]},
    };
    for (const auto& h : hands) {
        toOrbit();
        const oc::V3 w0 = oc::g.w;
        oc_controls(h.p, h.r, h.y, 0, 0, 0, 0, 0, 0);
        oc_step(10);
        const oc::V3 w1 = oc::g.w;
        const double got = (h.turn == OC_CRAFT_TURN_X ? w1.x - w0.x : h.turn == OC_CRAFT_TURN_Y ? w1.y - w0.y : w1.z - w0.z) / 0.2;
        std::printf("  stick (%g %g %g): share %.3f, %.4f rad/s2 of %.4f\n", h.p, h.r, h.y, craft(h.turn), got, h.most);
        CHECK(craft(h.turn) == (h.most > 0 ? 1.0 : -1.0), "share %g", craft(h.turn));
        CHECK(std::fabs(got - h.most) < 0.002, "%g rad/s2 against %g", got, h.most);
    }
    // and the push: the hands' own, as they gave it
    toOrbit();
    oc_controls(0, 0, 0, 0, 1, -0.5, 0.25, 0, 0);
    oc_step(1);
    CHECK(craft(OC_CRAFT_PUSH_X) == 1 && craft(OC_CRAFT_PUSH_Y) == -0.5 && craft(OC_CRAFT_PUSH_Z) == 0.25, "push %g %g %g", craft(OC_CRAFT_PUSH_X), craft(OC_CRAFT_PUSH_Y), craft(OC_CRAFT_PUSH_Z));
}

// Let go of, a turn in orbit is stopped by the thrusters that did not start it: the share's sum over the time, weighed
// by what the thrusters give, is the change of the turning, which comes back to nothing.
void aTurnIsPaidBack() {
    toOrbit();
    const double w0 = oc::g.w.y;
    double sum = 0, most = 0, least = 0;
    for (int i = 0; i < 750; ++i) {
        oc_controls(i < 60 ? 1 : 0, 0, 0, 0, 0, 0, 0, 0, 0);
        oc_step(1);
        const double u = craft(OC_CRAFT_TURN_Y);
        sum += u * oc::RCS_ANG[1] * OC_DT;
        most = std::fmax(most, u);
        least = std::fmin(least, u);
    }
    std::printf("  shares from %.2f to %.2f; their sum %.5f rad/s, the turning changed by %.5f\n", least, most, sum, oc::g.w.y - w0);
    CHECK(most == 1 && least < -0.5, "from %g to %g", least, most);
    CHECK(std::fabs(sum - (oc::g.w.y - w0)) < 2e-3, "the thrusters gave %g rad/s, the craft has %g", sum, oc::g.w.y - w0);
}

void theWheels() {
    oc_reset(LAT, LON, HDG);
    oc_step(10);
    CHECK(craft(OC_CRAFT_BRAKE) == 1, "waiting on the brakes, %g", craft(OC_CRAFT_BRAKE));
    oc_auto(OC_AUTO_OFF);
    oc_controls(0, 0, 1, 0, 0, 0, 0, 1, 0);
    oc_step(1);
    CHECK(craft(OC_CRAFT_BRAKE) == 0, "let go, %g", craft(OC_CRAFT_BRAKE));
    CHECK(craft(OC_CRAFT_STEER_DEG) > 25 && craft(OC_CRAFT_STEER_DEG) <= 30, "a full pedal standing turns the nose wheel %g degrees", craft(OC_CRAFT_STEER_DEG));
    CHECK(craft(OC_CRAFT_TURN_X) == 0 && craft(OC_CRAFT_TURN_Y) == 0 && craft(OC_CRAFT_TURN_Z) == 0, "nothing turns a craft standing on its wheels");
}

// The flight is the same whether the block is read or not, and every share is a number between -1 and 1 all the way up.
void itOnlyLooks() {
    oc_reset(LAT, LON, HDG);
    for (int i = 0; i < 760 * 50; ++i) {
        oc_step(1);
        for (int k = 0; k <= OC_CRAFT_BRAKE; ++k) {
            const double v = craft(k);
            if (!(v >= -1 && v <= 1)) { CHECK(false, "readout %d is %g at %g s", k, v, i * OC_DT); return; }
        }
    }
    const unsigned read = oc_hash();
    oc_reset(LAT, LON, HDG);
    oc_step(760 * 50);
    CHECK(oc_hash() == read, "%08x read, %08x not", read, oc_hash());
}

// Flown into the ground on the way in, the craft stays where it struck as anybody standing there sees it: the ground carries it
// round with it, and it does not slide away at the 390 m/s the Earth turns at there.
void aWreckLies() {
    oc_reset(LAT, LON, HDG);
    oc_scene(OC_SCENE_FINAL);
    oc_auto(OC_AUTO_OFF);
    oc_controls(-0.4, 0, 0, 0, 0, 0, 0, 0, 0);
    int k = 0;
    while (oc_out()[OC_CRASHED] == 0 && k++ < 60 * 50) oc_step(1);
    CHECK(oc_out()[OC_CRASHED] == 1, "it has not struck in a minute");
    const int at[] = {OC_SITE_E, OC_SITE_N, OC_SITE_U, OC_QW, OC_QX, OC_QY, OC_QZ};
    double was[7];
    for (int i = 0; i < 7; ++i) was[i] = oc_out()[at[i]];
    oc_step(120 * 50);
    const double far = std::hypot(std::hypot(oc_out()[OC_SITE_E] - was[0], oc_out()[OC_SITE_N] - was[1]), oc_out()[OC_SITE_U] - was[2]);
    double turned = 0;
    for (int i = 3; i < 7; ++i) turned = std::fmax(turned, std::fabs(oc_out()[at[i]] - was[i]));
    std::printf("  two minutes on: %.6f m from where it struck, turned by %.1e, at %.3f m/s\n", far, turned, oc_out()[OC_TAS]);
    CHECK(far < 0.01, "%.1f m away after two minutes", far);
    CHECK(turned < 1e-6, "turned by %g", turned);
    CHECK(oc_out()[OC_TAS] < 0.01, "a wreck at %.1f m/s through the air", oc_out()[OC_TAS]);
}

struct Test { const char* name; void (*run)(); };
const Test TESTS[] = {
    {"a_full_stick_uses_all_there_is", aFullStick}, {"a_turn_is_paid_back", aTurnIsPaidBack}, {"the_wheels_brakes_and_steering", theWheels}, {"it_only_looks", itOnlyLooks}, {"a_wreck_lies_where_it_struck", aWreckLies},
};

}   // namespace

int main(int argc, char** argv) {
    int ran = 0;
    for (const Test& t : TESTS) {
        if (argc > 1 && std::strcmp(argv[1], t.name)) continue;
        std::printf("%s\n", t.name);
        t.run();
        ++ran;
    }
    if (!ran) { std::printf("no such test\n"); return 2; }
    std::printf(failures ? "%d failed\n" : "all passed\n", failures);
    return failures ? 1 : 0;
}
