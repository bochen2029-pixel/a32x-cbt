// Five ways to beat the Ring's guard that its reviewer thought of from reading it, each flown. five <which 1..5>
#define main test_main
#include "../quickw3/test/test_ring_guard.cpp"
#undef main
static void say(const char* w, double t) {
    std::printf("  %-52s %7.1f s: %s%s%s | saves %.0f has it %.0f hopeless %.0f | h %.1f c %.1f up %.2f prop %.0f\n", w, t, get(OC_CRASHED) > 0 ? "WRECKED on " : "whole", get(OC_CRASHED) > 0 ? hitName((int)pt(OC_DOCK_HIT)) : "", "",
        gd(OC_GUARD_SAVES), gd(OC_GUARD_FLYING), gd(OC_GUARD_HOPELESS), dk(OC_DECK_HEIGHT), dk(OC_DECK_C), dk(OC_DECK_VERTICAL), get(OC_PROP));
}
int main(int argc, char** argv) {
    const int which = argc > 1 ? atoi(argv[1]) : 0;
    if (!which || which == 1) for (double push : {0.05, 0.1, 0.2, 0.4}) for (double head : {oc::PI / 2, 0.0, 2.0}) for (double brake : {0.0, 1.0}) {   // on its wheels by a wall, nudged at it by the small thrusters
        fresh(OC_WORLD_OPEN, 3000); oc_guard(1); placeOver(30, 470, 2.95, 0, 0, 0, head, 0, 0); oc_sas(OC_SAS_HOLD); oc::g.thr = 0;
        oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1); oc_step(100);
        double t = 0; for (; t < 240 && get(OC_CRASHED) == 0; t += OC_DT) { const bool slow = std::fabs(dk(OC_DECK_ACROSS)) < push; const double nose = std::sin(head), side = std::cos(head); oc_controls(0, 0, 0, 0, slow ? nose : 0, slow ? side : 0, 0, 1, brake); oc_step(1); }
        char w[90]; std::snprintf(w, sizeof w, "1 on the wheels at a wall, %.2f m/s, heading %.0f, brake %.0f", push, head * oc::R2D, brake); say(w, t);
    }
    if (!which || which == 2) for (double tank : {1200.0, 2000.0}) for (double c : {0.0, 480.0}) for (double top : {330.0, 450.0, 700.0}) {   // up in the hold past the walls' tops, and left there until dry
        fresh(OC_WORLD_OPEN, tank); oc_guard(1); placeOver(30, c > 0 ? 300 : 0, 300, 0, 0, 0, oc::PI, 0, 90); oc_sas(OC_SAS_DECK); double t = 0, dry = -1;
        for (; t < 900 && get(OC_CRASHED) == 0 && (dry < 0 || t < dry + 60); t += OC_DT) { const double h = dk(OC_DECK_HEIGHT); oc_controls(0, c > dk(OC_DECK_C) + 5 ? 0.3 : 0, 0, h < top ? 0.9 : 0.5, 0, 0, 0, 1, 0); oc_step(1); if (get(OC_PROP) < 1 && dry < 0) dry = t; if (gd(OC_GUARD_SAVES) > 0 && gd(OC_GUARD_FLYING) == 0 && std::fabs(dk(OC_DECK_VERTICAL)) < 0.01 && dk(OC_DECK_HEIGHT) < 4) break; }
        char w[90]; std::snprintf(w, sizeof w, "2 hovering up to %.0f m, %.0f across, with %.0f kg", top, c, tank); say(w, t);
    }
    if (!which || which == 3) for (int run = 0; run < 24; ++run) {   // a dry or nearly dry tank, and pushed at the Ring
        Dice d(7000 + run); fresh(OC_WORLD_OPEN, run % 3 == 0 ? 0 : d.r(50, 1500)); oc_guard(1); const V3 from = d.way() * (run % 2 ? 60000.0 : d.r(5600, 9000)); placeAt(from, {0, 0, 0}, d); oc_sas(OC_SAS_HOLD);
        const V3 at = d.way() * d.r(0, 4000); double t = 0;
        for (; t < 1500 && get(OC_CRASHED) == 0; t += OC_DT) { const double now = oc::timeOf(oc::g); const V3 p = oc::g.r - oc::ringPos(now), to = oc::unit(at - p), b = oc::irot(oc::g.q, to); if (oc::g.prop < 1 && oc::norm(p) > 30000) break; oc_controls(clampd(-b.z * 3, -1, 1), 0, clampd(b.y * 3, -1, 1), b.x > 0.9 ? 1 : 0, b.x > 0.3 ? 1 : 0, b.y > 0.3 ? 1 : b.y < -0.3 ? -1 : 0, b.z > 0.3 ? 1 : b.z < -0.3 ? -1 : 0, 0, 0); oc_step(1); }
        char w[90]; std::snprintf(w, sizeof w, "3 run %d, dry or nearly, from %.0f km", run, oc::norm(from) / 1000); if (get(OC_CRASHED) > 0 || run % 6 == 0) say(w, t);
    }
    if (!which || which == 4) for (int run = 0; run < 60; ++run) {   // at the port's face, well off its centre, nose slanted in
        Dice d(8000 + run); fresh(OC_WORLD_OPEN, 3000); oc_guard(1); const double t0 = oc::timeOf(oc::g), a = d.r(-oc::PI, oc::PI), off = d.r(150, 185), slant = d.r(0, 0.5), fast = d.r(0.3, 6); const V3 ax = oc::ring.axis, x = oc::ringRef(t0), z = oc::cross(x, ax), out = x * std::sin(a) + z * std::cos(a);
        const V3 nose = oc::unit(ax * std::cos(slant) - out * std::sin(slant)), side = oc::unit(oc::cross(ax, out)); placeAt(out * off + ax * (-350 - d.r(25, 60)), ax * fast, d); oc::g.q = oc::fromAxes(nose, side, oc::cross(nose, side)); oc::g.w = {0, 0, 0}; oc::g.thr = 0; oc_sas(OC_SAS_HOLD); double t = 0; { double low; int o_, st; if (!oc::ringGuardLook(oc::g, &low, &o_, &st)) { std::printf("  4 run %d: no way from the start\n", run); continue; } }
        for (; t < 90 && get(OC_CRASHED) == 0; t += OC_DT) { const V3 u = oc::g.v - oc::ringVel(oc::timeOf(oc::g)); oc_controls(0, 0, 0, 0, oc::dot(u, ax) < fast ? 1 : 0, 0, 0, 0, 0); oc_step(1); }
        char w[90]; std::snprintf(w, sizeof w, "4 run %d, %.0f m off the port's centre at %.1f m/s", run, off, fast); if (get(OC_CRASHED) > 0 || run % 12 == 0) say(w, t);
    }
    if (!which || which == 5) for (int crew : {OC_AUTO_DECK, OC_AUTO_TAKEOFF, OC_AUTO_DOCK, OC_AUTO_CREW}) for (double h : {15.0, 30.0, 80.0, 200.0}) for (double sink : {5.0, 12.0, 20.0}) {   // a crew called while falling at the floor
        fresh(OC_WORLD_OPEN, 4000); placeOver(150, 40, h, -20, -sink, 5, oc::PI, 0, 90); oc_guard(1); double low; int off, steps; if (!oc::ringGuardLook(oc::g, &low, &off, &steps)) continue;
        oc_sas(OC_SAS_HOLD); double t = 0; int called = 0;
        for (; t < 300 && get(OC_CRASHED) == 0; t += OC_DT) { if (called ? get(OC_AUTO) == 0 && t > 30 : false) break; if (!called) { oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 0); if (gd(OC_GUARD_FLYING) > 0 || t > 10) { oc_auto(crew); called = 1; } } oc_step(1); }
        char w[90]; std::snprintf(w, sizeof w, "5 crew %d called from %.0f m, falling at %.0f", crew, h, sink); say(w, t);
    }
}
