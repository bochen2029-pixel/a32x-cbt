#include "../core/internal.h"
#include "../core/orbit_ring_air.h"
#include <cstdio>
#include <cmath>
#include <cstdlib>
#include <initializer_list>
namespace oc { extern double dbgK; }
double get(int i) { return oc_out()[i]; }
double dk(int i) { return oc_deck_out()[i]; }
int main(int argc, char** argv) {
    for (double k : {-1.0, 0.0, 1.0, 2.0}) {   // -1: the roofed world
        oc_reset(32.91569901, -97.02600098, 180.3);
        oc_world(k >= 0);
        oc::dbgK = k;
        while (get(OC_PHASE) != OC_PH_ORBIT) oc_step(1);
        oc_step(250);
        oc_auto(OC_AUTO_APPROACH);
        double last = 1e30;
        while (get(OC_CRASHED) == 0) { oc_step(50); if (get(OC_PORT_RANGE) < 5 && std::fabs(get(OC_PORT_RANGE) - last) < 0.2) break; last = get(OC_PORT_RANGE); }
        const double p0 = get(OC_PROP), t0 = get(OC_T);
        oc_auto(OC_AUTO_DECK);
        double qmax = 0, tasmax = 0;
        while (get(OC_T) - t0 < 600 && get(OC_CRASHED) == 0 && !(dk(OC_DECK_PHASE) == OC_DECK_PH_LANDED && get(OC_AUTO) == OC_AUTO_OFF)) {
            oc_step(1);
            if (dk(OC_DECK_HEIGHT) < 50) { qmax = std::fmax(qmax, get(OC_QBAR)); tasmax = std::fmax(tasmax, get(OC_TAS)); }
        }
        std::printf("suck-down x%.0f: landed after %.1f s, crashed %.0f, verdict %.0f, sink %.3f, drift %.3f, off %.2f, prop %.1f kg; q at most %.0f Pa, tas %.1f; learnt %.4f\n", k, get(OC_T) - t0, get(OC_CRASHED),
                    dk(OC_DECK_TD_VERDICT), dk(OC_DECK_TD_SINK), dk(OC_DECK_TD_DRIFT), dk(OC_DECK_TD_OFF), p0 - get(OC_PROP), qmax, tasmax, oc::g.deck.kT);
    }
}
