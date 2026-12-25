// The air's table, the plume and the sound as numbers: the core's own air, and effects that say what the flight says. MIT.
//
// TEST: the_table_is_the_cores_air
// TEST: the_plume_opens_as_the_air_goes
// TEST: a_vacuum_carries_no_sound
// TEST: every_number_is_one
// TEST: every_name_has_its_own_number

#include "Bridge/Desk.h"
#include "check.h"

using namespace rtr;

namespace {

Snapshot take() { Snapshot s; read(&s); return s; }

// RING_AIR_SPEC.md, 2.7: one function. Read as a texture is read, the table is that function to 2 parts in 10,000 of the
// floor's density, and exactly nothing where the layer has ended.
void theTableIsTheCoresAir() {
    const AirTable t = airTable();
    double worst = 0, at = 0, pressure = 0;
    for (int i = 0; i <= 60000; ++i) {
        const double h = i * 0.001;
        double a[OC_AIR_FIELDS];
        oc_ring_air(h, 0, a);
        const double e = std::fabs(t.sigmaAt(h) - a[OC_AIR_SIGMA]);
        if (e > worst) { worst = e; at = h; }
        pressure = std::fmax(pressure, std::fabs(t.pressureAt(h) - a[OC_AIR_PRESSURE]));
        if (h >= OC_AIR_TOP_M) CHECK(t.sigmaAt(h) == 0 && t.pressureAt(h) == 0, "air at %.3f m, over the top", h);
    }
    std::printf("  at worst %.6f of the floor's density off, %.3f m up; %.1f Pa of 101,325\n", worst, at, pressure);
    CHECK(worst < 2e-4, "the table is %.6f off", worst);
    CHECK(t.sigmaAt(0) == 1.0f && t.sigmaAt(-3) == 1.0f, "the floor's air is not whole");
    CHECK(t.sigmaAt(std::nan("")) == 0, "a height that is no number has air");
    CHECK(t.sigmaAt(1.7) > 0.999f && std::fabs(t.sigmaAt(40) - 0.34823) < 2e-4, "the specification's own values (2.2)");
}

// Up through the Earth's air the plume lengthens, widens and loses its diamonds, never going back; and over the open
// Ring's deck, where the layer is 50 m thick, it closes to a column as the craft comes down through it.
void thePlumeOpensAsTheAirGoes() {
    oc_world(OC_WORLD_ROOFED);
    oc_reset(32.91569901, -97.02600098, 180.3);
    Snapshot s = take();
    Plume was;
    for (int i = 0; i <= 200; ++i) {
        s.out[OC_ALT] = i * 500.0;
        s.out[OC_THROTTLE] = 1;
        const Plume p = plume(s);
        if (i > 0) CHECK(p.radius >= was.radius && p.vacuum >= was.vacuum && p.diamonds <= was.diamonds && p.ratio >= was.ratio, "going up through %.1f km the plume closes", s.out[OC_ALT] / 1000);
        was = p;
        if (i % 40 == 0) std::printf("  %5.0f km: %.1f m long, %.1f wide, diamonds %.2f, pressure ratio %.3g\n", s.out[OC_ALT] / 1000, p.length, p.radius, p.diamonds, p.ratio);
    }
    CHECK(was.vacuum == 1 && was.diamonds == 0, "above the air there are diamonds");
    s.out[OC_ALT] = 0;
    CHECK(plume(s).vacuum == 0 && plume(s).diamonds == 1, "on the runway the plume is a vacuum's");

    s.out[OC_ALT] = 500000;
    s.ringAir[OC_RA_OPEN] = 1;
    s.deck[OC_DECK_NOZZLE_DEG] = 90;
    was = Plume{};
    for (double h = 60; h >= 2; h -= 0.5) {
        double a[OC_AIR_FIELDS];
        oc_ring_air(h, 0, a);
        s.ringAir[OC_RA_NOZZLE_HEIGHT] = h;
        s.ringAir[OC_RA_NOZZLE_PRESSURE] = a[OC_AIR_PRESSURE];
        s.ringAir[OC_RA_NOZZLE_SIGMA] = a[OC_AIR_SIGMA];
        const Plume p = plume(s);
        if (h < 60) CHECK(p.radius <= was.radius && p.dust >= was.dust, "coming down through %.1f m the plume opens", h);
        if (h >= OC_AIR_TOP_M) CHECK(p.dust == 0 && p.vacuum == 1, "dust, or air, over the layer's top");
        was = p;
    }
    std::printf("  at the open deck, the nozzle 2 m up: %.1f m wide, dust %.2f\n", was.radius, was.dust);
    CHECK(was.vacuum == 0 && was.dust > 0.9, "on the deck's air the plume is a vacuum's");
}

// Outside the craft nothing is heard but what the air brings; above it, nothing at all. Aboard, the structure still sounds.
void aVacuumCarriesNoSound() {
    oc_reset(32.91569901, -97.02600098, 180.3);
    oc_step(20000);   // 400 s: at 150 km and more, the drive full on
    const Snapshot s = take();
    CHECK(s.out[OC_ALT] > 100000 && s.out[OC_THROTTLE] > 0.5, "not in space with the drive lit: %.0f m", s.out[OC_ALT]);
    const Sound out = sound(s, s, false, 1), in = sound(s, s, true, 1);
    std::printf("  at %.0f km, outside: roar %.2g, rumble %.2g; aboard: roar %.2g, rumble %.2f, hum %.2f\n", s.out[OC_ALT] / 1000, out.roar, out.rumble, in.roar, in.rumble, in.hum);
    CHECK(out.roar < 1e-6 && out.rumble < 1e-6 && out.crackle < 1e-6 && out.hum < 1e-6 && out.fans == 0, "a sound in a vacuum");
    CHECK(in.rumble > 0.1 && in.hum > 0.1 && in.fans > 0 && in.roar < 1e-6, "aboard, nothing comes through the structure");
    oc_reset(32.91569901, -97.02600098, 180.3);
    oc_step(1500);
    const Snapshot g = take();
    CHECK(sound(g, g, false, 1).roar > 0.4 && sound(g, g, false, 1).roll > 0.1, "a take-off roll that is not heard");
    CHECK(sound(g, g, false, 50).master == 0 && sound(g, g, false, 0).master == 0 && std::fabs(sound(g, g, false, 4).master - 0.5) < 1e-12, "the clock's rate does not quiet it");
}

// Every effect a finite float, through the crews' flights to the deck and home; and none of them on a scale an engine's
// parameter was not told of.
void everyNumberIsOne() {
    int marks = 0;
    float most[EFFECTS] = {};
    const auto look = [&](const Snapshot& a, const Snapshot& b) {
        for (int aboard = 0; aboard < 2; ++aboard) {
            float v[EFFECTS];
            effectValues(plume(b), sound(a, b, aboard, 1), v);
            for (int i = 0; i < EFFECTS; ++i) {
                CHECK(std::isfinite(v[i]) && v[i] >= 0, "%s is %g at t %.1f", effectNames()[i], v[i], b.out[OC_T]);
                most[i] = std::fmax(most[i], v[i]);
            }
        }
        ++marks;
    };
    const auto fly = [&](int seconds) { for (int i = 0; i < seconds && check::failures < 5; ++i) { oc_step(49); const Snapshot a = take(); oc_step(1); look(a, take()); } };
    oc_reset(32.91569901, -97.02600098, 180.3);
    fly(760);
    oc_auto(OC_AUTO_DECK);
    fly(1300);
    CHECK(oc_deck_out()[OC_DECK_ON_DECK] > 0.5, "the deck was not reached");
    oc_reset(32.91569901, -97.02600098, 180.3);
    oc_step(38000);
    oc_auto(OC_AUTO_RETURN);
    fly(7000);
    CHECK(oc_return_out()[OC_RET_STOPPED] > 0.5, "home was not reached");
    std::printf("  %d marks. The most of each:", marks);
    for (int i = 0; i < EFFECTS; ++i) std::printf("%s%s %.3g", i % 6 ? ", " : "\n    ", effectNames()[i], most[i]);
    std::printf("\n");
}

// An engine sets them by name, so a name must be its own number's and no other's.
void everyNameHasItsOwnNumber() {
    Plume p;
    Sound s;
    double* const fields[] = {&p.throttle, &p.vacuum, &p.length, &p.radius, &p.diamonds, &p.spacing, &p.swivel, &p.ratio, &p.dust, &p.heat,
        &s.roar, &s.roarHz, &s.crackle, &s.rumble, &s.hum, &s.humHz, &s.wind, &s.windHz, &s.buffet, &s.plasma, &s.thrusters, &s.roll, &s.rollHz, &s.hover, &s.whine, &s.whineHz, &s.fans, &s.air, &s.master, &s.aboard};
    const char* const names[] = {"PlumeThrottle", "PlumeVacuum", "PlumeLength", "PlumeRadius", "PlumeDiamonds", "PlumeSpacing", "PlumeSwivel", "PlumeRatio", "PlumeDust", "PlumeHeat",
        "SoundRoar", "SoundRoarHz", "SoundCrackle", "SoundRumble", "SoundHum", "SoundHumHz", "SoundWind", "SoundWindHz", "SoundBuffet", "SoundPlasma", "SoundThrusters", "SoundRoll", "SoundRollHz", "SoundHover", "SoundWhine", "SoundWhineHz", "SoundFans", "SoundAir", "SoundMaster", "SoundAboard"};
    static_assert(sizeof fields / sizeof fields[0] == EFFECTS && sizeof names / sizeof names[0] == EFFECTS, "all of them");
    for (int i = 0; i < EFFECTS; ++i) *fields[i] = 100 + i;
    float v[EFFECTS];
    effectValues(p, s, v);
    for (int i = 0; i < EFFECTS; ++i) {
        int at = -1;
        for (int k = 0; k < EFFECTS; ++k) if (std::strcmp(effectNames()[k], names[i]) == 0) at = k;
        CHECK(at >= 0, "nothing is called %s", names[i]);
        if (at >= 0) CHECK(v[at] == 100 + i, "%s is another's number", names[i]);
    }
}

}   // namespace

int main(int argc, char** argv) {
    static const check::Test TESTS[] = {
        {"the_table_is_the_cores_air", theTableIsTheCoresAir},
        {"the_plume_opens_as_the_air_goes", thePlumeOpensAsTheAirGoes},
        {"a_vacuum_carries_no_sound", aVacuumCarriesNoSound},
        {"every_number_is_one", everyNumberIsOne},
        {"every_name_has_its_own_number", everyNameHasItsOwnNumber},
    };
    return check::main(TESTS, argc, argv);
}
