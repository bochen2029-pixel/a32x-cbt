// The page's test 7 in the core: over the deck at 7 m, turned, thrown about, let go: what does it strike?
#include "ringfly.h"
int main() {
    start(3500, 1); placeOver(30, 0, 7.24, 0, 0, 0, 0); oc_sas(OC_SAS_DECK);
    auto fly = [](double sec, double p, double r, double y) { for (int i = 0; i < sec * 50; ++i) { oc_controls(p, r, y, 0.5, 0, 0, 0, 1, 0); oc_step(1);
        if (get(OC_CRASHED) > 0) { std::printf("CRASHED %d s in, hit %g part %g; h %.2f along %.2f across %.2f up %.2f\n", (int)(i * 0.02), oc_dock_out()[OC_DOCK_HIT], oc_dock_out()[OC_DOCK_HIT_PART], dk(OC_DECK_HEIGHT), dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS), dk(OC_DECK_VERTICAL)); return false; }
    } return true; };
    auto say = [](const char* w) { V3 turn; const oc::Local L = oc::ringFloor(oc::g, oc::localOf(oc::g), &turn); std::printf("%-10s h %.2f along %.2f across %.2f pitch %.1f bank %.1f thr %.2f nozzle %.0f prop %.0f\n", w, dk(OC_DECK_HEIGHT), dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS), L.pitch * oc::R2D, L.roll * oc::R2D, get(OC_THROTTLE), oc::g.nozzle * oc::R2D, get(OC_PROP)); };
    for (double turn : {0.0, 4.0, 7.0}) { fly(turn, 0, 0, 1); fly(3, 0, 0, 0); say("turned");
        double st[4][2] = {{-1, 0}, {0, 1}, {1, 0}, {0, -1}};
        for (auto& q : st) { if (!fly(3, q[0], q[1], 0)) return 0; say("stick"); if (!fly(14, 0, 0, 0)) return 0; say("let go"); } }
}
