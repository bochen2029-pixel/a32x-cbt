#define main test_main
#include "../quickw3/test/test_ring_guard.cpp"
#undef main
int main(int argc, char** argv) {
    const double top = argc > 1 ? atof(argv[1]) : 450, tank = argc > 2 ? atof(argv[2]) : 2000, from = argc > 3 ? atof(argv[3]) : 0;
    fresh(OC_WORLD_OPEN, tank); oc_guard(1); placeOver(30, 0, 300, 0, 0, 0, oc::PI, 0, 90); oc_sas(OC_SAS_DECK);
    int was = 0;
    for (int i = 0; i < 9000 && get(OC_CRASHED) == 0; ++i) {
        const double h = dk(OC_DECK_HEIGHT), t = i * OC_DT; oc_controls(0, 0, 0, h < top ? 0.9 : 0.5, 0, 0, 0, 1, 0); oc_step(1);
        const int now = (int)gd(OC_GUARD_FLYING);
        if (now != was || (t > from && (i % 100 == 0 || (t > 135 && t < 136.1))) || get(OC_CRASHED) > 0) { double low; int off, steps; const int got = oc::ringGuardLook(oc::g, &low, &off, &steps); const V3 u = oc::g.v - oc::ringVel(oc::timeOf(oc::g));
            std::printf("%6.2f %s h %.0f c %.0f up %.1f along %.1f speed %.0f prop %.0f thr %.2f nozzle %.0f sas %.0f | kind %d look way %d off %d steps %d | hopeless %.0f saves %.0f\n", t, now ? "GUARD" : "pilot", dk(OC_DECK_HEIGHT), dk(OC_DECK_C), dk(OC_DECK_VERTICAL), dk(OC_DECK_ALONG), oc::norm(u), get(OC_PROP), get(OC_THROTTLE), oc::g.nozzle * oc::R2D, get(OC_SAS), oc::g.ringGuard.kind, got - 1, off, steps, gd(OC_GUARD_HOPELESS), gd(OC_GUARD_SAVES)); }
        was = now;
    }
}
