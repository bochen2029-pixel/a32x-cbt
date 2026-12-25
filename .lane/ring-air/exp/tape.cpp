#include "ringfly_w2.h"
unsigned long long seedOf = 1;
double draw(double lo, double hi) { unsigned long long z = (seedOf += 0x9e3779b97f4a7c15ULL); z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL; z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL; return lo + (hi - lo) * ((z ^ (z >> 31)) >> 11) / 9007199254740992.0; }
int main() {
    start(); oc_ring_wind(12, 2); placeOver(330, 0, 18, 0, 0, 0, oc::PI);
    for (int k = 0; k < 80 && !get(OC_CRASHED); ++k) {
        seedOf = 77 + k; const double a = draw(-1, 1), b = draw(-1, 1);
        if (k < 20) { oc_sas(OC_SAS_DECK); oc_controls(k % 5 == 0 ? -1 : a, b, 0.3 * a, 0.5 + 0.2 * b, 0, 0, 0, 1, 0); }
        else if (k < 40) { oc_sas(OC_SAS_DECK); oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1); }
        else if (k < 55) { oc_sas(OC_SAS_HOLD); oc_controls(0, 0, 0.2 * a, 0.35, 0, 0, 0, 1, 0); }
        else oc_controls(k == 55 ? 0.45 : 0.01 * a, k % 4 == 0 ? 0.1 : k % 4 == 2 ? -0.1 : 0, 0, 0.08, 0, 0, 0, 0, 0);
        oc_step(50);
        V3 t; const oc::Local L = oc::ringFloor(oc::g, oc::localOf(oc::g), &t);
        std::printf("%d: h %.2f along %.1f across %.1f c %.1f hdg %.0f pitch %.1f roll %.1f ondeck %.0f tas %.0f law %.0f\n", k, dk(OC_DECK_HEIGHT), dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS), dk(OC_DECK_C), dk(OC_DECK_HEADING_DEG), L.pitch * oc::R2D, L.roll * oc::R2D, dk(OC_DECK_ON_DECK), get(OC_TAS), get(OC_AIR_LAW)); std::printf("      set %.2f %.2f cmd %.2f %.2f holding %d %d armed %d thr %.2f nz %.0f\n", oc::g.deck.setS, oc::g.deck.setC, oc::g.deck.cmdS, oc::g.deck.cmdC, oc::g.deck.holding, oc::g.deck.holdingC, oc::g.deck.armed, get(OC_THROTTLE), dk(OC_DECK_NOZZLE_DEG));
    }
    std::printf("crashed %.0f hit %.0f part %.0f\n", get(OC_CRASHED), oc_dock_out()[OC_DOCK_HIT], oc_dock_out()[OC_DOCK_HIT_PART]);
}
