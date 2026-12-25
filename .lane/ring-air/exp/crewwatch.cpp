// The crews as a person calls them, at the page's places at the Ring: watched by the guard, does it ever step in?
#define main test_main
#include "../quickw3/test/test_ring_guard.cpp"
#undef main
extern "C" int oc_scene(int);
int main() {
    const char* names[] = {"off", "crew", "approach", "return", "dock", "deck", "take-off", "autoland", "show"}; const char* scenes[] = {"runway", "aerobatics", "final", "edge", "orbit", "port", "approach", "hover", "deck", "entry"};
    for (int world = 1; world >= 0; --world) for (int scene : {4, 5, 6, 7, 8}) for (int crew : {OC_AUTO_APPROACH, OC_AUTO_DOCK, OC_AUTO_DECK, OC_AUTO_TAKEOFF, OC_AUTO_AUTOLAND}) {
        double at[2][4]; int saves = 0, crashed[2], after = 0, engaged = 0; double when = 0, ms = 0; long n = 0;
        for (int on = 0; on < 2; ++on) {
            oc_reset(32.8968, -97.0380, 180.0); oc_world(world); if (oc_scene(scene) != 1) { crashed[on] = -1; continue; }
            oc_guard(on); if (get(OC_AUTO) != 0) oc_auto(OC_AUTO_OFF); oc_sas(scene == 7 || scene == 8 ? OC_SAS_DECK : OC_SAS_HOLD); oc_step(50); oc_auto(crew); engaged = (int)get(OC_AUTO) == crew;
            for (int i = 0; i < 50 * 420 && get(OC_CRASHED) == 0; ++i) { const double s0 = gd(OC_GUARD_SAVES); oc_step(1); if (on && gd(OC_GUARD_SAVES) > s0 && when == 0) when = i * OC_DT; }
            const V3 p = oc::g.r - oc::ringPos(oc::timeOf(oc::g)); at[on][0] = p.x; at[on][1] = p.y; at[on][2] = p.z; at[on][3] = get(OC_PROP); crashed[on] = (int)get(OC_CRASHED); if (on) { saves = (int)gd(OC_GUARD_SAVES); after = (int)get(OC_AUTO); }
        }
        if (crashed[1] == -1 || !engaged) continue;
        const double off = std::hypot(at[0][0] - at[1][0], std::hypot(at[0][1] - at[1][1], at[0][2] - at[1][2]));
        std::printf("%s, %-8s %-9s: crashed %d without, %d with; saves %d (first after %.1f s); the end %s (%.3g m apart), auto then %d\n", world ? "open  " : "roofed", scenes[scene], names[crew], crashed[0], crashed[1], saves, when, off == 0 && at[0][3] == at[1][3] ? "the same to the bit" : "differs", off, after);
    }
}
