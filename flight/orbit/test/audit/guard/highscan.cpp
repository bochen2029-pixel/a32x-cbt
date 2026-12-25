// highscan — the same dive from many gates and throttles: was the first taking hopeless, what did it promise, how low did it go
#include "orbit_core.h"
#include "orbit_guard.h"
#include "orbit_scene.h"
#include <cstdio>
#include <cstdlib>
#include <cmath>
int main(int argc, char** argv) {
  double g0 = atof(argv[1]), g1 = atof(argv[2]), dg = atof(argv[3]); double thr = atof(argv[4]); double aim = argc > 5 ? atof(argv[5]) : -85;
  std::printf("gate_km thr | first take: alt vs tas mach low keep hopeless | 2nd: alt low | lowest alt, g max, saves, crashed\n");
  for (double gate = g0; gate <= g1; gate += dg) {
    oc_reset(32.91569901, -97.02600098, 180.3); oc_scene(OC_SCENE_EDGE); oc_auto(OC_AUTO_OFF); oc_guard(1);
    const double* o = oc_out(); const double* G = oc_guard_out(); int phase = 0; double t0 = o[OC_T]; double first[7] = {0}, second[2] = {0}; int saves = 0; double lowest = 1e9, gmax = 0;
    while (o[OC_T] - t0 < 900 && o[OC_CRASHED] < 0.5) {
      double p = 0, thrNow = 0;
      if (phase == 0) { thrNow = o[OC_ALT] < gate && o[OC_VS] < 1500 ? 1 : 0; if (o[OC_ALT] > gate || (o[OC_VS] < 0 && o[OC_ALT] > 60000)) phase = 1; }
      else if (phase == 1) { p = -1; if (o[OC_PITCH_DEG] < aim) phase = 2; }
      else { thrNow = thr; if ((o[OC_PITCH_DEG] > aim + 5 && o[OC_ALT] > 45000) || o[OC_ALT] < 45000) p = -1; }
      oc_controls(p, 0, 0, thrNow, 0, 0, 0, 0, 0); oc_step(1);
      if (phase == 2 && o[OC_ALT] < lowest) lowest = o[OC_ALT];
      if (o[OC_G] > gmax) gmax = o[OC_G];
      if ((int)G[OC_GUARD_SAVES] > saves) { saves = (int)G[OC_GUARD_SAVES]; if (saves == 1) { first[0] = o[OC_ALT]; first[1] = o[OC_VS]; first[2] = o[OC_TAS]; first[3] = o[OC_MACH]; first[4] = G[OC_GUARD_LOW_M]; first[5] = G[OC_GUARD_KEEP_M]; first[6] = G[OC_GUARD_HOPELESS]; } if (saves == 2) { second[0] = o[OC_ALT]; second[1] = G[OC_GUARD_LOW_M]; } }
      if (saves > 0 && o[OC_VS] > 0) break;
    }
    std::printf("%6.1f %.2f | %8.0f %7.0f %6.0f %5.2f %8.1f %7.1f %d | %7.0f %7.1f | %8.1f %5.1f %d %d\n", gate / 1000, thr, first[0], first[1], first[2], first[3], first[4], first[5], (int)first[6], second[0], second[1], lowest, gmax, saves, (int)o[OC_CRASHED]);
  }
}
