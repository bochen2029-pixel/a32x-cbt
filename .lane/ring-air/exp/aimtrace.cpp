// The aimed hands of test_ring_guard.cpp, one attempt, its last seconds step by step.
#define main test_main
#include "../quickw3/test/test_ring_guard.cpp"
#undef main
int main(int argc, char** argv) {
    const int run = atoi(argv[1]); const bool band = atoi(argv[2]) != 0; const double back = argc > 3 ? atof(argv[3]) : 3;
    double end = 1e9;
    for (int pass = 0; pass < 2; ++pass) {
        Dice d(9000 + run); fresh(OC_WORLD_OPEN, 6000); oc_guard(1);
        bool fair = false; for (int tries = 0; tries < 50 && !fair; ++tries) { if (!begin(band ? BAND : run % 2 ? WHEEL : HUB, OC_WORLD_OPEN, d)) break; oc::g.nozzle = oc::g.nozzleCmd = 0; double low; int off, steps; fair = oc::ringGuardLook(oc::g, &low, &off, &steps) != 0; }
        if (!fair) return 1; oc_sas(OC_SAS_HOLD); if (run % 3 == 0) oc_tv(1);
        Mark m = markOf(d, band); double since = 0, was = gd(OC_GUARD_SAVES); int flying = 0;
        for (int i = 0; i < 90 * 50 && get(OC_CRASHED) == 0; ++i) {
            const double t = i * OC_DT;
            aim(m, run % 2 ? 1 : 0.6); since += OC_DT;
            const int now = (int)gd(OC_GUARD_FLYING);
            if (pass && t > end - back) { V3 turn; const oc::Local L = oc::ringFloor(oc::g, oc::localOf(oc::g), &turn); double low; int off, steps; const int got = oc::ringGuardLook(oc::g, &low, &off, &steps); const oc::RingGuardState& q = oc::g.ringGuard;
                if (now != flying || i % 5 == 0 || t > end - 0.2) std::printf("%6.2f %s kind %d | look: way %d low %.2f off %d steps %d hopeless %.0f | h %.2f c %.0f along %.1f across %.1f up %.2f | pitch %.0f bank %.0f w %.2f %.2f %.2f swivel %.0f thr %.2f gear %d q %.0f alpha %.0f askew %.2f sas %d tv %d\n", t, now ? "GUARD" : "pilot", q.kind, got - 1, low, off, steps, gd(OC_GUARD_HOPELESS), dk(OC_DECK_HEIGHT), dk(OC_DECK_C), dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS), dk(OC_DECK_VERTICAL), L.pitch * oc::R2D, L.roll * oc::R2D, oc::g.w.x, oc::g.w.y, oc::g.w.z, oc::g.nozzle * oc::R2D, oc::g.thr, oc::g.gear, L.qbar, L.alpha * oc::R2D, q.askew, oc::g.sas, oc::g.tv.on); }
            flying = now;
            if (since > 30 || (gd(OC_GUARD_SAVES) > was && gd(OC_GUARD_FLYING) == 0)) { m = markOf(d, band); since = 0; was = gd(OC_GUARD_SAVES); if (oc::g.sas != OC_SAS_HOLD) oc_sas(OC_SAS_HOLD); }
            if (get(OC_CRASHED) > 0) { if (!pass) end = t; else std::printf("%6.2f struck %s with part %g\n", t, hitName((int)pt(OC_DOCK_HIT)), pt(OC_DOCK_HIT_PART)); }
        }
        if (end > 1e8) { std::printf("attempt %d struck nothing\n", run); return 0; }
    }
}
