// crewkey — the guard on, a person flying low by random hands; one key calls a crew. How often does the craft hit the ground, with that crew
// still flying it, or after the person has taken it back a moment later?   usage: crewkey <mode OC_AUTO_*> <first> <count> <hold s: 0 = leave it on> [verbose seed]
#include "internal.h"
#include <cstdio>
#include <cstdlib>
#include <cmath>
using namespace oc;
struct Rng { unsigned long long s; explicit Rng(unsigned long long k) : s(k * 0x9E3779B97F4A7C15ull + 0x1234567ull) { for (int i = 0; i < 4; ++i) u(); }
  double u() { s ^= s << 13; s ^= s >> 7; s ^= s << 17; return (double)(s >> 11) / 9007199254740992.0; }
  double r(double a, double b) { return a + (b - a) * u(); } int i(int n) { return (int)(u() * n); } };
int main(int argc, char** argv) {
  int mode = atoi(argv[1]); long first = atol(argv[2]), count = atol(argv[3]); double hold = atof(argv[4]); long show = argc > 5 ? atol(argv[5]) : -1;
  int wreck = 0, refused = 0, flying = 0, wreckFlying = 0, done = 0, staleFlag = 0;
  for (long seed = first; seed < first + count; ++seed) {
    Rng R(seed); oc_reset(32.91569901, -97.02600098, 180.3); oc_scene(OC_SCENE_AEROBATICS); oc_auto(OC_AUTO_OFF); oc_guard(1); oc_tv(R.u() < 0.3);
    const double* o = oc_out(); const double* G = oc_guard_out(); double p = 0, r = 0, y = 0, t = 0.6, next = 0; double when = R.r(15, 40); bool pressed = false; double pressedAt = 0; int wasFlying = 0; int took = 0;
    // hands that keep it low: down, and at random
    for (long k = 0; k < 6000; ++k) {
      double T = k * OC_DT;
      if (T >= next) { p = o[OC_ALT] > 700 ? -1 : R.i(3) - 1; r = R.i(3) - 1; y = R.i(3) - 1; t = R.u(); next = T + R.r(0.2, 2.5); }
      if (!pressed && T >= when && o[OC_ALT] < 600) { oc_controls(p, r, y, t, 0, 0, 0, 0, 0); wasFlying = (int)G[OC_GUARD_FLYING]; oc_auto(mode); pressed = true; pressedAt = T; took = (int)o[OC_AUTO] == mode; if (seed == show) std::printf("pressed at %.2f: alt %.1f vs %.1f tas %.1f pitch %.1f roll %.1f guard flying %d took %d\n", T, o[OC_ALT], o[OC_VS], o[OC_TAS], o[OC_PITCH_DEG], o[OC_ROLL_DEG], wasFlying, took); }
      if (pressed && hold > 0 && T - pressedAt >= hold && o[OC_AUTO] > 0.5) oc_auto(OC_AUTO_OFF);
      oc_controls(p, r, y, t, 0, 0, 0, 0, 0); oc_step(1);
      if (pressed && o[OC_AUTO] > 0.5 && T - pressedAt > 0.1 && G[OC_GUARD_FLYING] > 0.5 && !staleFlag) staleFlag = (int)seed;
      if (seed == show && pressed && k % 10 == 0) std::printf("  %.2f alt %.1f vs %.1f tas %.1f pitch %.1f roll %.1f g %.2f auto %d guard fly %d low %.1f\n", T, o[OC_ALT], o[OC_VS], o[OC_TAS], o[OC_PITCH_DEG], o[OC_ROLL_DEG], o[OC_G], (int)o[OC_AUTO], (int)G[1], G[OC_GUARD_LOW_M]);
      if (o[OC_CRASHED] > 0.5) { ++wreck; if (wasFlying) ++wreckFlying; if (wreck <= 5) std::printf("  wreck: seed %ld, %.1f s after the key, guard flying then %d, auto now %d, vs %.1f tas %.1f pitch %.1f roll %.1f\n", seed, T - pressedAt, wasFlying, (int)o[OC_AUTO], o[OC_VS], o[OC_TAS], o[OC_PITCH_DEG], o[OC_ROLL_DEG]); break; }
      if (pressed && T - pressedAt > 45) break;
    }
    if (!pressed) continue;
    ++done; if (!took) ++refused; if (wasFlying) ++flying;
  }
  std::printf("mode %d hold %.1f s: %d flights, key refused %d, guard was flying in %d; wrecks %d (%d of them out of the guard's hands); guard still says it flies while the crew does: seed %d\n", mode, hold, done, refused, flying, wreck, wreckFlying, staleFlag);
}
