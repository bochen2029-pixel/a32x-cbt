// Air.h - the open Ring's air as a table, filled from the core's own function when the game starts.
//
// handoff/RING_AIR_SPEC.md, 2.7: one function, used everywhere. The picture, the sound and the dust of the Ring's 50 m
// of air sample this table, which calls oc_ring_air at each of its heights; the formula is written nowhere but in
// core/ring_air.cpp, and nobody here retypes it. Read in a straight line between its entries, as a texture's filter
// reads them. MIT.
#pragma once

#include "Api.h"

#include "orbit_ring_air.h"

namespace rtr {

constexpr int AIR_ENTRIES = 256;   // spans; one more height than that. In a straight line between them within 0.0002 of the core's

struct AirTable {
    float sigma[AIR_ENTRIES + 1] = {};      // the density over the floor's, from the floor (0) to OC_AIR_TOP_M (the last)
    float pressure[AIR_ENTRIES + 1] = {};   // Pa
    float top = 0;                          // m: the last entry's height; above it, vacuum

    RTR_API float sigmaAt(double h) const;
    RTR_API float pressureAt(double h) const;
};
RTR_API AirTable airTable();

// The Earth's air by height over the sphere, or the Ring's by the readouts: Pa, whichever the point is in.
RTR_API double earthPressure(double altitude);

}   // namespace rtr
