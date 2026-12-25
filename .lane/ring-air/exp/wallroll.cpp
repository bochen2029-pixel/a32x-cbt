#define main test_main
#include "../quickw3/test/test_ring_guard.cpp"
#undef main
int main(int argc, char** argv) {
    const double head = argc > 1 ? atof(argv[1]) * oc::D2R : oc::PI / 2, push = argc > 2 ? atof(argv[2]) : 0.05, brake = argc > 4 ? atof(argv[4]) : 0; int fl = 0; const int on = argc > 3 ? atoi(argv[3]) : 1;
    fresh(OC_WORLD_OPEN, 3000); oc_guard(on); placeOver(30, 470, 2.95, 0, 0, 0, head, 0, 0); oc_sas(OC_SAS_HOLD); oc::g.thr = 0; oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1); oc_step(100);
    for (int i = 0; i < 12000 && get(OC_CRASHED) == 0; ++i) {
        const bool slow = std::fabs(dk(OC_DECK_ACROSS)) < push; oc_controls(0, 0, 0, 0, i > 100 && slow ? 1 : 0, 0, 0, 1, brake); oc_step(1); const int now = (int)gd(OC_GUARD_FLYING);
        const bool say = now != fl || (now && i % 25 == 0) || get(OC_CRASHED) > 0; fl = now; if (say) std::printf("%5.2f h %.2f c %.2f along %.2f across %.2f up %.2f onDeck %.0f thr %.2f nozzle %.0f | flying %.0f hopeless %.0f saves %.0f kind %d silent %.0f low %.2f crashed %.0f | brake %.0f rcs %.2f within %d%d%d%d\n", i * OC_DT, dk(OC_DECK_HEIGHT), dk(OC_DECK_C), dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS), dk(OC_DECK_VERTICAL), dk(OC_DECK_ON_DECK), oc::g.thr, oc::g.nozzle * oc::R2D, gd(OC_GUARD_FLYING), gd(OC_GUARD_HOPELESS), gd(OC_GUARD_SAVES), oc::g.ringGuard.kind, gd(OC_GUARD_SILENT), gd(OC_GUARD_LOW_M), get(OC_CRASHED), oc::g.brake, oc::g.rcs.x, !!oc::dockWithin(oc::g, 0.1), !!oc::dockWithin(oc::g, 0.5), !!oc::dockWithin(oc::g, 1.0), !!oc::dockWithin(oc::g, 1.4));
    }
}
