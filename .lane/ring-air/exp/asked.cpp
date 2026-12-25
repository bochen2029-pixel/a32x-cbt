#include "ringfly_w2.h"
const char* hitn(int h) { static const char* n[] = {"nothing", "hull", "roof", "wall", "spoke", "hub", "port", "deck", "bulkhead", "radiator", "mast", "yoke"}; return n[h]; }
int main() {
    const char* names[] = {"off", "CREW", "APPROACH (T)", "RETURN (R)", "DOCK (P)", "DECK (C)", "TAKEOFF (7)", "AUTOLAND"};
    for (int world : {0, 1}) for (double deg : {30.0, 34.0, 90.0, 120.0, 122.0}) for (double h : {25.0, 3.0}) {
        if (!world && deg > 40) continue;
        for (int mode : {1, 2, 3, 4, 5, 6}) {
            start(4000, world); placeOver(deg, 0, h, 0, 0, 0, 0.5); if (h < 5) oc::g.thr = 0;
            oc_sas(OC_SAS_DECK); oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0); if (h < 5) oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1); oc_step(h < 5 ? 150 : 50);
            const unsigned h0 = oc_hash(); oc_auto(mode); const bool taken = (int)get(OC_AUTO) == mode; const bool same = oc_hash() == h0;
            const double t0 = get(OC_T); double p0 = get(OC_PROP);
            while (get(OC_T) - t0 < 400 && !get(OC_CRASHED) && (int)get(OC_AUTO) == mode) oc_step(5);
            std::printf("%s %5.0f deg h %2.0f %-13s: %s%s; after %3.0f s %s%s%s, port %6.0f m, %4.0f kg, deck no %.0f dock no %.0f ret no %.0f\n", world ? "open  " : "roofed", deg, h, names[mode], taken ? "taken" : "refused", taken || same ? "" : " (the hash changed)", get(OC_T) - t0, get(OC_CRASHED) ? "WRECKED on the " : "flying, auto ",
                get(OC_CRASHED) ? hitn((int)oc_dock_out()[OC_DOCK_HIT]) : names[(int)get(OC_AUTO)], "", get(OC_PORT_RANGE), p0 - get(OC_PROP), dk(OC_DECK_REFUSED), oc_dock_out()[OC_DOCK_REFUSED], oc_return_out()[OC_RET_REFUSED]);
        }
    }
}
