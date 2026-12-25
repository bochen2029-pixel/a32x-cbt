// landscan — ordinary hand-flown landings on 17C, guard on: how often does it take a landing that was going well, and does the pilot get it back?
// usage: landscan <first> <count> [guard 1/0] [verbose]
#include "internal.h"
#include "orbit_wind.h"
#include "hands.h"
#include <cstdio>
#include <cstdlib>
using namespace oc;
struct Rng { unsigned long long s; explicit Rng(unsigned long long k) : s(k * 0x9E3779B97F4A7C15ull + 0x1234567ull) { for (int i = 0; i < 4; ++i) u(); }
  double u() { s ^= s << 13; s ^= s >> 7; s ^= s << 17; return (double)(s >> 11) / 9007199254740992.0; } double r(double a, double b) { return a + (b - a) * u(); } };
int main(int argc, char** argv) {
  long first = atol(argv[1]), count = atol(argv[2]); int guard = argc > 3 ? atoi(argv[3]) : 1, verbose = argc > 4 ? atoi(argv[4]) : 0; double windMax = argc > 5 ? atof(argv[5]) : 0;
  int landed = 0, takenSoft = 0, taken = 0, lost = 0, crashed = 0, other = 0; double worst = 0;
  for (long seed = first; seed < first + count; ++seed) {
    Rng R(seed); double sink = R.r(2.5, 5.5), speed = R.r(68, 105), flareAt = R.r(9, 18), slope = R.r(0.35, 0.6), aim = R.r(0.5, 1.4); double prop = R.r(500, 12000);
    oc_reset(32.91569901, -97.02600098, 180.3); oc_scene(OC_SCENE_FINAL); oc_auto(OC_AUTO_OFF); g.prop = prop; if (windMax > 0) oc_wind((unsigned)seed, R.r(0, windMax)); oc_guard(guard);
    const double* o = oc_out(); const double* G = oc_guard_out(); double t0 = o[OC_T]; HandPilot H; double held = 0, longest = 0; int saves = 0; int soft = 0; int end = 0; double tkAlt = 0, tkVs = 0, tkV = 0; double tdVs = 0;
    while (o[OC_T] - t0 < 420) {
      double vs = o[OC_ALT] < flareAt ? -std::fmax(aim, (o[OC_ALT] - 3) * slope) : -sink; vs = std::fmax(vs, -sink);
      double p = H.pitch(vs), r = H.roll(0), thr = o[OC_ALT] < 8 ? 0.05 : H.throttle(speed), brake = 0; if (o[OC_ON_GROUND] > 0.5) { p = 0; thr = 0; brake = 1; if (!tdVs) tdVs = o[OC_VS]; }
      oc_controls(p, r, 0, thr, 0, 0, 0, 1, brake); oc_step(1);
      if ((int)G[OC_GUARD_SAVES] != saves) { if (!saves) { tkAlt = o[OC_ALT]; tkVs = o[OC_VS]; tkV = o[OC_TAS]; if (o[OC_VS] > -2.5) soft = 1; } saves = (int)G[OC_GUARD_SAVES]; }
      if (G[1] > 0.5) held += OC_DT; else held = 0; if (held > longest) longest = held;
      if (o[OC_CRASHED] > 0.5) { end = 2; break; }
      if (held > 40) { end = 3; break; }
      if (o[OC_ON_GROUND] > 0.5 && o[OC_TAS] < 20) { end = 1; break; }
    }
    if (end == 1) ++landed; else if (end == 2) ++crashed; else if (end == 3) ++lost; else ++other;
    if (saves) ++taken; if (soft) ++takenSoft; if (longest > worst) worst = longest;
    if (verbose) std::printf("seed %ld sink %.1f speed %.0f prop %.0f: end %s saves %d first at %.1f m %.2f m/s %.0f m/s, longest %.1f s\n", seed, sink, speed, prop, end == 1 ? "landed" : end == 2 ? "CRASHED" : end == 3 ? "TAKEN AWAY" : "other", saves, tkAlt, tkVs, tkV, longest);
  }
  std::printf("guard %d wind to %.1f: %ld landings: landed %d, crashed %d, the guard flew off with the craft for 40 s and more %d, other %d; taken at all %d (sinking under 2.5 m/s when taken: %d)\n", guard, windMax, count, landed, crashed, lost, other, taken, takenSoft);
}
