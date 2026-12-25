// what the pilot's hands were about to do at the step the guard took the craft: flown on without it, from the same state
#include "internal.h"
#include "hands.h"
#include "orbit_guard.h"
#include <cstdio>
#include <cstdlib>
using namespace oc;
struct Rng { unsigned long long s; explicit Rng(unsigned long long k) : s(k * 0x9E3779B97F4A7C15ull + 0x1234567ull) { for (int i = 0; i < 4; ++i) u(); }
  double u() { s ^= s << 13; s ^= s >> 7; s ^= s << 17; return (double)(s >> 11) / 9007199254740992.0; } double r(double a, double b) { return a + (b - a) * u(); } };
int main(int argc, char** argv) {
  for (long seed = atol(argv[1]); seed < atol(argv[2]); ++seed) {
    Rng R(seed); double sink = R.r(2.5, 5.5), speed = R.r(68, 105), flareAt = R.r(9, 18), slope = R.r(0.35, 0.6), aim = R.r(0.5, 1.4); double prop = R.r(500, 12000);
    oc_reset(32.91569901, -97.02600098, 180.3); oc_scene(OC_SCENE_FINAL); oc_auto(OC_AUTO_OFF); g.prop = prop; oc_guard(1);
    const double* o = oc_out(); const double* G = oc_guard_out(); double t0 = o[OC_T]; HandPilot H; bool said = false;
    while (o[OC_T] - t0 < 420) {
      double vs = o[OC_ALT] < flareAt ? -std::fmax(aim, (o[OC_ALT] - 3) * slope) : -sink; vs = std::fmax(vs, -sink);
      double p = H.pitch(vs), r = H.roll(0), thr = o[OC_ALT] < 8 ? 0.05 : H.throttle(speed), brake = 0; if (o[OC_ON_GROUND] > 0.5) { p = 0; thr = 0; brake = 1; }
      const State was = g; const Controls hw = hands; const HandPilot Hw = H; const double alt = o[OC_ALT], v = o[OC_VS], pit = o[OC_PITCH_DEG], rol = o[OC_ROLL_DEG];
      oc_controls(p, r, 0, thr, 0, 0, 0, 1, brake); oc_step(1);
      if (!said && G[1] > 0.5) { said = true; const State now = g; const Controls hn = hands; const double low = G[OC_GUARD_LOW_M], keep = G[OC_GUARD_KEEP_M]; const int plan = g.guard.plan, dest = (int)G[2];
        // the same pilot flying on by themselves, no guard
        g = was; hands = hw; HandPilot Hh = Hw; oc_guard(0); double tv = 0, th = 0, ta = 0; int k = 0;
        for (; k < 1500 && o[OC_ON_GROUND] < 0.5; ++k) { double w = o[OC_ALT] < flareAt ? -std::fmax(aim, (o[OC_ALT] - 3) * slope) : -sink; w = std::fmax(w, -sink); tv = o[OC_VS]; th = o[OC_PITCH_DEG]; ta = o[OC_ROLL_DEG]; oc_controls(Hh.pitch(w), Hh.roll(0), 0, o[OC_ALT] < 8 ? 0.05 : Hh.throttle(speed), 0, 0, 0, 1, 0); oc_step(1); }
        std::printf("seed %ld: taken %.1f m up at %.2f m/s, pitch %.1f bank %.1f stick %+.2f %+.2f, plan %d doing %d low %.2f keep %.2f; alone it touches %.2f s on at %.2f m/s, pitch %.1f bank %.1f\n", seed, alt, v, pit, rol, p, r, plan, dest, low, keep, k * 0.02, tv, th, ta);
        g = now; hands = hn; break; }
      if (o[OC_ON_GROUND] > 0.5) break;
    }
  }
}
