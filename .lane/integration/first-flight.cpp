// The smallest host there is: the spaceplane begun in the air over mountains of the host's own, flown by a very bad pilot, who dives at them again and again.
// Build and run it from this folder, with nothing but a C++17 compiler:
//
//   g++ -O2 -std=c++17 -I../Source/flight/orbit/core first-flight.cpp ../Source/flight/orbit/core/*.cpp -o first-flight && ./first-flight
//   cl /O2 /std:c++17 /EHsc /I..\Source\flight\orbit\core first-flight.cpp ..\Source\flight\orbit\core\*.cpp        (Windows; not tried)
#include "orbit_core.h"
#include "orbit_boom.h"
#include "orbit_guard.h"
#include "orbit_scene.h"
#include "orbit_skyline.h"
#include "orbit_tv.h"

#include <cmath>
#include <cstdio>

// The host's ground, m over the sphere. Yours comes from a grid of heights you keep round the craft: this is asked hundreds of times a step.
double hills(double lat, double lon, void*) { return 1500 + 900 * std::sin(lat * 260) * std::sin(lon * 210); }

int main() {
    const double R = 6371000.0, D = 3.14159265358979 / 180;   // the core's Earth: a sphere of this radius, turning
    oc_ground_by(hills, nullptr, 2400);                        // first the ground, then the flight
    if (!oc_begin(46.5, 8.0, 40, 5200, 230, 12000)) { std::puts("refused"); return 1; }   // latitude, longitude, heading, m up, m/s, kg of propellant
    oc_hands(OC_HANDS_FREE);                                   // a fighter's stick: rates, no limit on any angle
    oc_guard(1);                                               // the crash avoidance
    double low = 1e9;
    int saves = 0, booms = 0;
    for (int frame = 0; frame < 60 * 60; ++frame) {            // a minute at sixty frames a second: whole steps of 0.02 s out of the time that has gone by
        static double debt = 0;
        debt += 1.0 / 60;
        const double sinks = -oc_out()[OC_VS], roll = -oc_out()[OC_ROLL_DEG] * 0.03;
        oc_controls(sinks < 90 ? -0.4 : 0.1, roll, 0, 0.7, 0, 0, 0, 0, 0);   // pitch, roll, yaw, throttle, three small thrusters, gear, brake: always down
        for (; debt >= 0.02; debt -= 0.02) oc_step(1);
        double r[3], v[3];
        oc_eci(r, v);                                          // where it is, in axes that do not turn with the Earth
        const double* o = oc_out();
        const double t = o[OC_T], w = 7.2921159e-5 * t, x = std::cos(w) * r[0] + std::sin(w) * r[1], y = -std::sin(w) * r[0] + std::cos(w) * r[1];
        const double n = std::sqrt(x * x + y * y + r[2] * r[2]), lat = std::asin(r[2] / n) / D, lon = std::atan2(y, x) / D, over = n - R - hills(lat, lon, nullptr);
        low = std::fmin(low, over);
        if ((int)oc_guard_out()[OC_GUARD_SAVES] > saves) { saves = (int)oc_guard_out()[OC_GUARD_SAVES]; std::printf("%6.1f s  the guard takes it %4.0f m over the mountain, at %3.0f m/s\n", t, over, o[OC_TAS]); }
        if ((int)oc_boom_out()[OC_BOOM_CROSSINGS] > booms) { booms = (int)oc_boom_out()[OC_BOOM_CROSSINGS]; std::printf("%6.1f s  MACH 1: sound goes %.1f m/s here, at %.0f m\n", t, oc_boom_out()[OC_BOOM_SOUND], n - R); }
        if (o[OC_CRASHED] > 0) { std::printf("%6.1f s  crashed\n", t); return 1; }
    }
    std::printf("a minute of diving at mountains: saved %d times, its middle never nearer to them than %.1f m, Mach 1 passed %d times, still flying\n", saves, low, booms);
}
