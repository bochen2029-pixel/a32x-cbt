// land1 — a hand-flown landing on 17C with the guard on, and what the hands do just over the ground
// usage: land1 <sink on the approach> <speed> <height at which the hands change> <hands: 0 flare well, 1 stick forward, 2 stick back, 3 let go, 4 roll right, 5 yaw right> [verbose]
#include "internal.h"
#include "hands.h"
#include <cstdio>
#include <cstdlib>
using namespace oc;
int main(int argc, char** argv) {
  double sink = atof(argv[1]), speed = atof(argv[2]), at = atof(argv[3]); int what = atoi(argv[4]); int verbose = argc > 5 ? atoi(argv[5]) : 0; double secs = argc > 6 ? atof(argv[6]) : 60;
  oc_reset(32.91569901, -97.02600098, 180.3); oc_scene(OC_SCENE_FINAL); oc_auto(OC_AUTO_OFF); oc_guard(1);
  const double* o = oc_out(); const double* G = oc_guard_out(); double t0 = o[OC_T]; HandPilot H; bool changed = false; double tc = 0; int saves = 0; double heldFor = 0, longest = 0, high = 0; int touched = 0; double lastP = -9; double firstTouch = -1;
  while (o[OC_T] - t0 < 600) {
    double t = o[OC_T] - t0; double p, r = 0, y = 0, thr;
    if (!changed && o[OC_ALT] < at) { changed = true; tc = t; }
    if (!changed || what == 0) { double vs = o[OC_ALT] < 14 && what == 0 ? -std::fmax(0.7, (o[OC_ALT] - 3) * 0.45) : -sink; vs = std::fmax(vs, -sink); p = H.pitch(vs); r = H.roll(0); thr = o[OC_ALT] < 8 && what == 0 ? 0.05 : H.throttle(speed); if (o[OC_ON_GROUND] > 0.5) { p = 0; thr = 0; } }
    else { p = what == 1 ? -1 : what == 2 ? 1 : 0; r = what == 4 ? 1 : 0; y = what == 5 ? 1 : 0; thr = 0.16; }
    oc_controls(p, r, y, thr, 0, 0, 0, 1, o[OC_ON_GROUND] > 0.5 && what == 0 ? 1 : 0); oc_step(1);
    if (o[OC_ON_GROUND] > 0.5 && !touched) { touched = 1; firstTouch = t; std::printf("touch at %.2f: vs %.2f tas %.1f pitch %.1f roll %.1f guard flying %d saves %d\n", t, o[OC_VS], o[OC_TAS], o[OC_PITCH_DEG], o[OC_ROLL_DEG], (int)G[1], (int)G[OC_GUARD_SAVES]); }
    if (G[1] > 0.5) heldFor += OC_DT; else heldFor = 0; if (heldFor > longest) { longest = heldFor; high = o[OC_ALT]; }
    if ((int)G[OC_GUARD_SAVES] != saves) { saves = (int)G[OC_GUARD_SAVES]; if (saves < 8) std::printf("taken (%d) at %.2f: alt %.2f vs %.2f tas %.1f doing %d plan %d\n", saves, t, o[OC_ALT], o[OC_VS], o[OC_TAS], (int)G[2], g.guard.plan); }
    if (verbose && changed && t - lastP >= 1.0) { lastP = t; std::printf("   %.1f alt %7.2f vs %6.2f tas %6.1f pitch %5.1f roll %5.1f alpha %5.1f thr %.2f noz %.0f prop %.0f gnd %d | fly %d do %d plan %d\n", t, o[OC_ALT], o[OC_VS], o[OC_TAS], o[OC_PITCH_DEG], o[OC_ROLL_DEG], o[OC_ALPHA_DEG], o[OC_THROTTLE], g.nozzle * R2D, o[OC_PROP], (int)o[OC_ON_GROUND], (int)G[1], (int)G[2], g.guard.plan); }
    if (o[OC_CRASHED] > 0.5) { std::printf("CRASHED at %.2f: vs %.1f tas %.1f pitch %.1f roll %.1f; guard flying %d\n", t, o[OC_VS], o[OC_TAS], o[OC_PITCH_DEG], o[OC_ROLL_DEG], (int)G[1]); break; }
    if (changed && t - tc > secs) break;
  }
  std::printf("sink %.1f speed %.0f hands %d from %.0f m: the guard's longest hold %.1f s (then at %.1f m); saves %d; end alt %.1f tas %.1f on ground %d guard flying %d\n", sink, speed, what, at, longest, high, saves, o[OC_ALT], o[OC_TAS], (int)o[OC_ON_GROUND], (int)G[1]);
}
