// at the approach's start point: the controls taken for a while, the hands still or a little busy, and the autoland asked for again
#include "internal.h"
#include "orbit_autoland.h"
#include "orbit_core.h"
#include "orbit_dock.h"
#include "orbit_guard.h"
#include "orbit_scene.h"
#include "orbit_ring_air.h"
#include "orbit_deck.h"
#include <cstdio>
#include <initializer_list>
int main() {
    for (int guard : {0, 1}) {
        int wrecks = 0, refused = 0, landed = 0, all = 0;
        for (int hands = 0; hands < 4; ++hands) for (double wait : {0.1, 0.5, 1.0, 1.5, 2.0, 3.0, 4.0, 6.0, 8.0, 12.0, 20.0, 30.0}) {
            oc_reset(32.8968, -97.0380, 180.0); oc_world(1); if (!oc_scene(6)) { puts("no scene"); return 1; }
            oc_guard(guard); oc_auto(OC_AUTO_OFF);
            const double thr = oc::hands.throttle, p = hands == 1 ? -1 : hands == 2 ? 1 : 0, r = hands == 3 ? 1 : 0;
            oc_controls(p, r, 0, thr, 0, 0, 0, 1, 0); oc_step((int)(wait * 50)); oc_controls(0, 0, 0, thr, 0, 0, 0, 1, 0);
            const int before = oc::g.crashed; oc_auto(OC_AUTO_AUTOLAND); const int took = (int)oc_out()[OC_AUTO] == OC_AUTO_AUTOLAND;
            int k = 0; for (; k < 50 * 400 && !oc::g.crashed && !(oc_deck_out()[OC_DECK_ON_DECK] > 0.5 && k > 500); ++k) oc_step(1);
            ++all; refused += !took; wrecks += oc::g.crashed && !before; landed += !oc::g.crashed && oc_deck_out()[OC_DECK_ON_DECK] > 0.5;
            if (oc::g.crashed) printf("  guard %d, hands %d, %.1f s: %s, wrecked %.1f s on%s\n", guard, hands, wait, took ? "taken" : "refused", k * OC_DT, before ? " (before it was asked)" : "");
        }
        printf("guard %s: %d tries, %d refused, %d landed, %d wrecked\n", guard ? "on" : "off", all, refused, landed, wrecks);
    }
}
