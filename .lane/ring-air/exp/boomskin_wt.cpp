#include "ringfly_wt.h"
int main() {
    start(); placeOver(140, 0, 20);
    oc_sas(OC_SAS_DECK); oc_controls(0, 0, 0, 1, 0, 0, 0, 1, 0);
    int last = 0; const double c0 = oc_boom_out()[OC_BOOM_CROSSINGS];
    for (int i = 0; i < 1500; ++i) { oc_step(1); if (i % 100 == 0 || (int)ra(OC_RA_INSIDE) != last) std::printf("t %.2f h %.2f inside %.0f mach %.2f boom mach %.2f crossings %.0f up %.0f at %.1f m/s\n", i * .02, dk(OC_DECK_HEIGHT), ra(OC_RA_INSIDE), get(OC_MACH), oc_boom_out()[OC_BOOM_MACH], oc_boom_out()[OC_BOOM_CROSSINGS] - c0, oc_boom_out()[OC_BOOM_CROSS_UP], oc_boom_out()[OC_BOOM_CROSS_TAS]); last = (int)ra(OC_RA_INSIDE); }
}
