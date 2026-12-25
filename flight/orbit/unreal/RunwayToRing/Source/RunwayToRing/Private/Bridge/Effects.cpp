// Effects.cpp - see Bridge/Effects.h. MIT.

#include "Bridge/Effects.h"

#include "../Quiet.h"

namespace rtr {

namespace {

constexpr double RHO0 = 1.225;      // kg/m3, sea level's and the Ring's floor's
constexpr double P0 = 101325.0;     // Pa
constexpr double BELL_EXIT_M = 1.08;

double sat(double v) { return v > 0 ? std::fmin(v, 1) : 0; }   // and nothing for what is not a number

// The air at the craft, in units of sea level's: from the speed and the pressure it makes where the craft moves, by the
// height where it does not (at rest neither ratio exists); and the Ring's, when it is in that.
double densityAt(const Snapshot& s) {
    const double tas = s.out[OC_TAS], earth = tas > 5 ? 2 * s.out[OC_QBAR] / (tas * tas) : RHO0 * std::exp(-std::fmax(0, s.out[OC_ALT]) / 8400);
    return sat(earth / RHO0 + s.ringAir[OC_RA_SIGMA]);
}

}   // namespace

Plume plume(const Snapshot& s) {
    Plume p;
    p.throttle = sat(s.out[OC_THROTTLE]);
    p.swivel = s.deck[OC_DECK_NOZZLE_DEG];
    p.pressure = earthPressure(s.out[OC_ALT]) + s.ringAir[OC_RA_NOZZLE_PRESSURE];
    // The page fades its plume from the air's shape to the vacuum's between 15 and 60 km. In the Ring's skin the air
    // goes in 20 m, so here the pressure says it: 12 kPa is the Earth's at 15 km, 20 Pa its at 60.
    p.vacuum = p.pressure > 0 ? smooth(std::log(12000.0), std::log(20.0), std::log(p.pressure)) : 1;
    p.ratio = p.pressure > EXIT_PRESSURE_PA / RATIO_OPEN ? EXIT_PRESSURE_PA / p.pressure : RATIO_OPEN;
    const double t = p.throttle, v = p.vacuum;
    p.length = (8 + 34 * t) * (1 - 0.35 * v) + 30 * v * t;
    p.radius = (1.0 + 0.4 * t) * (1 + 7 * v * v);
    p.diamonds = (1 - v) * t;
    p.spacing = BELL_EXIT_M * 2 * (1.25 + 3 * v);
    p.heat = sat(1.4 * t);
    // Dust: the jet turned down onto a floor, near it, with air there to lift it in. Over the deck by the nozzle's height
    // over it and the Ring's air; over the ground by the craft's.
    const double down = std::sin(clamp(p.swivel, 0, 90) * RAD) * t;
    const double overDeck = s.ringAir[OC_RA_OPEN] > 0.5 ? s.ringAir[OC_RA_NOZZLE_SIGMA] * (1 - smooth(5, 30, s.ringAir[OC_RA_NOZZLE_HEIGHT])) : 0;
    const double overGround = (1 - smooth(5, 30, s.out[OC_ALT])) * sat(p.pressure / P0);
    p.dust = sat(down * overDeck + std::fmax(down, 0.3 * t) * overGround);
    return p;
}

Sound sound(const Snapshot& before, const Snapshot& now, bool aboard, double warp) {
    Sound o;
    const double* s = now.out;
    const double thr = sat(s[OC_THROTTLE]), mach = std::fmax(0, s[OC_MACH]), tas = std::fmax(0, s[OC_TAS]), q = std::fmax(0, s[OC_QBAR]);
    const bool grounded = s[OC_ON_GROUND] > 0.5, alive = !(s[OC_CRASHED] > 0.5);
    o.air = densityAt(now);
    o.aboard = aboard ? 1 : 0;

    o.roar = std::pow(thr, 0.8) * o.air;
    o.roarHz = 170 + 420 * thr;
    o.crackle = 0.5 * std::sqrt(thr) * o.air;
    o.rumble = 0.34 * std::pow(thr, 0.8);
    o.hum = 0.2 * std::pow(thr, 0.6);
    o.humHz = 29 + 19 * thr;

    const double qn = std::fmin(1.3, q / 36600);   // the ascent's highest
    const double gearOut = !grounded && s[OC_GEAR] > 0.5 ? std::fmin(1, q / 6000) : 0;
    o.wind = 0.5 * std::fmin(1, std::pow(qn, 0.6) + 0.25 * gearOut);
    o.windHz = 280 + 520 * std::fmin(1, mach) + 240 * std::fmin(1, mach / 4);
    // a wing past its smooth angle; and the transonic shudder, the core's own (orbit_boom.h)
    o.buffet = grounded ? 0 : std::fmax(0.4 * smooth(14, 28, std::fabs(s[OC_ALPHA_DEG])) * std::fmin(1, q / 8000), 0.4 * sat(now.boom[OC_BOOM_BUFFET]));
    o.plasma = 0.6 * std::pow(sat(now.ret[OC_RET_HEAT] / 5.0e5), 0.7);

    // The small thrusters: above the air with the drive off, whatever the craft feels is their push (0.5 m/s2 an axis);
    // and what turns it there without the drive is theirs too.
    if (!grounded && !(thr > 0.01) && q < 5 && now.dock[OC_DOCK_DOCKED] < 0.5) {
        const double push = sat(s[OC_G] * 9.80665 / 0.5);
        const double c = std::fmin(1, std::fabs(dot(before.turn(), now.turn())));
        const double turning = before.step < now.step ? 2 * std::acos(c) / OC_DT : 0;   // rad/s
        o.thrusters = 0.2 * std::fmax(push, 0.4 * smooth(0.02, 0.2, turning));
    }

    const double rolling = grounded ? std::fmin(1, tas / 95) : 0;
    o.roll = 0.3 * std::pow(rolling, 0.7);
    o.rollHz = 90 + 3 * std::fmin(tas, 120);

    const double jet = thr * std::sin(clamp(now.deck[OC_DECK_NOZZLE_DEG], 0, 90) * RAD);
    o.hover = 0.14 * std::pow(jet, 0.8);
    o.whine = 0.05 * std::pow(jet, 0.7);
    o.whineHz = 2100 + 900 * jet;

    o.fans = aboard ? 0.12 : 0;
    if (!aboard) {   // outside, the structure's voices come only as far as the air carries them
        o.rumble *= 0.9 * o.air;
        o.hum *= 0.9 * o.air;
        o.hover *= 0.9 * o.air;
        o.whine *= 0.9 * o.air;
        o.thrusters *= 0.9 * o.air;
    }
    // compressed time is not played as if it were real: 3 dB down at each doubling, nothing from 50 times, nor stopped
    o.master = !alive || warp <= 0 || warp >= 50 ? 0 : warp <= 1 ? 1 : 1 / std::sqrt(warp);
    return o;
}

const char* const* effectNames() {
    static const char* const names[] = {
        "PlumeThrottle", "PlumeVacuum", "PlumeLength", "PlumeRadius", "PlumeDiamonds", "PlumeSpacing", "PlumeSwivel", "PlumeRatio", "PlumeDust", "PlumeHeat",
        "SoundRoar", "SoundRoarHz", "SoundCrackle", "SoundRumble", "SoundHum", "SoundHumHz", "SoundWind", "SoundWindHz", "SoundBuffet", "SoundPlasma",
        "SoundThrusters", "SoundRoll", "SoundRollHz", "SoundHover", "SoundWhine", "SoundWhineHz", "SoundFans", "SoundAir", "SoundMaster", "SoundAboard",
    };
    static_assert(sizeof names / sizeof names[0] == EFFECTS, "a name for every effect");
    return names;
}

void effectValues(const Plume& p, const Sound& s, float out[EFFECTS]) {
    const double v[] = {
        p.throttle, p.vacuum, p.length, p.radius, p.diamonds, p.spacing, p.swivel, p.ratio, p.dust, p.heat,
        s.roar, s.roarHz, s.crackle, s.rumble, s.hum, s.humHz, s.wind, s.windHz, s.buffet, s.plasma,
        s.thrusters, s.roll, s.rollHz, s.hover, s.whine, s.whineHz, s.fans, s.air, s.master, s.aboard,
    };
    static_assert(sizeof v / sizeof v[0] == EFFECTS, "a value for every effect");
    for (int i = 0; i < EFFECTS; ++i) out[i] = (float)v[i];
}

}   // namespace rtr
