// Air.cpp - see Bridge/Air.h. MIT.

#include "Bridge/Air.h"

#include "orbit_core.h"

#include <cmath>

#include "../Quiet.h"

namespace rtr {

namespace {

float at(const float* table, float top, double h) {
    if (!(h < top)) return 0;   // at the top and over it, and for what is not a number, vacuum
    const double x = (h > 0 ? h : 0) / top * AIR_ENTRIES;
    const int i = x < AIR_ENTRIES - 1 ? (int)x : AIR_ENTRIES - 1;
    return (float)(table[i] + (table[i + 1] - table[i]) * (x - i));
}

}   // namespace

float AirTable::sigmaAt(double h) const { return at(sigma, top, h); }
float AirTable::pressureAt(double h) const { return at(pressure, top, h); }

AirTable airTable() {
    AirTable t;
    t.top = (float)OC_AIR_TOP_M;
    for (int i = 0; i <= AIR_ENTRIES; ++i) {
        double a[OC_AIR_FIELDS];
        oc_ring_air(OC_AIR_TOP_M * i / AIR_ENTRIES, 0, a);
        t.sigma[i] = (float)a[OC_AIR_SIGMA];
        t.pressure[i] = (float)a[OC_AIR_PRESSURE];
    }
    return t;
}

double earthPressure(double altitude) {
    double rho, p, temp, sound;
    oc_atmosphere(altitude, &rho, &p, &temp, &sound);
    return p;
}

}   // namespace rtr
