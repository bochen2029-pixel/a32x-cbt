// hands.h — an ordinary hand pilot for the audit's flights: flies a sink rate, a speed and a bank on the stick a person has.
#pragma once
#include "orbit_core.h"
#include <cmath>
struct HandPilot {
  double alphaF = 5, vsi = 0;
  static double cl(double v, double a, double b) { return v < a ? a : v > b ? b : v; }
  double pitch(double vsWant) {   // the stick, for this climb rate
    const double* o = oc_out(); double V = std::fmax(40.0, o[OC_TAS]);
    alphaF += (o[OC_ALPHA_DEG] - alphaF) * 0.02;
    double e = vsWant - o[OC_VS]; vsi = cl(vsi + e * 0.02 * 0.25, -6, 6);
    double gamma = std::asin(cl((vsWant + 0.6 * e + vsi) / V, -0.9, 0.9)) * 57.29578;
    double theta = gamma + alphaF; return cl((theta - o[OC_PITCH_DEG]) * 0.5, -1, 1);
  }
  double throttle(double want) { const double* o = oc_out(); return cl(0.16 + 0.05 * (want - o[OC_TAS]), 0, 1); }
  double roll(double bankWant) { const double* o = oc_out(); return cl((bankWant - o[OC_ROLL_DEG]) * 0.03, -0.4, 0.4); }
};
