#include "ringfly_wt.h"
// once round the Ring on the wings, off the floor and onto it again, by oc_controls alone
int main(int argc, char** argv) {
    const double cruise = argc > 1 ? std::atof(argv[1]) : 100, thr0 = argc > 2 ? std::atof(argv[2]) : 0.5;
    const bool talk = argc > 3;
    start(); placeOver(37, 0, 2.95, 0, 0, 0, oc::PI);
    oc::g.thr = 0; oc::g.nozzle = oc::g.nozzleCmd = 0;
    oc_sas(OC_SAS_DECK); oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1); oc_step(150);
    oc_sas(OC_SAS_HOLD);
    double round = 0, lastS = dk(OC_DECK_SECTOR_S), iv = 0; const double p0 = get(OC_PROP);
    int phase = 0; double tOff = 0, tDown = 0, sink = 0, vtd = 0; double hmin = 1e9, hmax = 0, cmax = 0;
    for (int i = 0; i < 40000 && get(OC_CRASHED) == 0; ++i) {
        V3 t; const oc::Local L = oc::ringFloor(oc::g, oc::localOf(oc::g), &t);
        const double s = dk(OC_DECK_SECTOR_S), v = -dk(OC_DECK_ALONG), h = dk(OC_DECK_HEIGHT), hd = dk(OC_DECK_VERTICAL), c = dk(OC_DECK_C), cd = dk(OC_DECK_ACROSS);
        double d = s - lastS; if (d > R * oc::PI) d -= 2 * R * oc::PI; if (d < -R * oc::PI) d += 2 * R * oc::PI; round -= d; lastS = s;
        const double togo = 2 * oc::PI * R - round;   // to the start again
        double pitchWant = 0, thr = 0, brake = 0, roll = 0, pedal = 0; int gear = 1;
        // the centre line: a bank toward it; the nose is antispinward, so +axis is to its left or right: found by sign
        const double latWant = oc::clampd(-0.08 * c - 0.45 * cd, -1.2, 1.2);   // m/s2 toward +axis
        const double bankWant = std::atan2(latWant * -1.0, L.pull);   // nose antispinward: a right bank goes toward -axis?
        if (phase == 0) { thr = thr0; pitchWant = v > 78 ? 6 * oc::D2R : 0; pedal = oc::clampd(0.02 * c + 0.1 * cd, -1, 1); if (v > 40 && dk(OC_DECK_ON_DECK) == 0 && h > 5) { phase = 1; tOff = get(OC_T); } }
        if (phase == 1) {   // round, the height by pitch, the speed by the throttle
            gear = h < 6; const double hw = togo < 1500 ? 12 : 28, hdw = oc::clampd(0.2 * (hw - h), -2.0, 3);
            iv = oc::clampd(iv + (hdw - hd) * 0.00008, -0.05, 0.12);
            pitchWant = oc::clampd(0.05 + iv + 0.02 * (hdw - hd), -0.05, 0.13);
            const double vw = togo < 2500 ? 84 : cruise; thr = oc::clampd(0.025 + 0.02 * (vw - v), 0, 0.4); roll = 1; if (togo < 4000) gear = 1;
            if (togo < 150) phase = 2;
        }
        if (phase == 2) {   // down: the sink eased out near the floor, the nose held up
            const double hdw = -oc::clampd(0.3 + 0.25 * (h - 3.9), 0.3, 2.0);
            iv = oc::clampd(iv + (hdw - hd) * 0.00025, -0.05, 0.14);
            pitchWant = oc::clampd(0.05 + iv + 0.03 * (hdw - hd), -0.05, 0.125); thr = h > 6 ? oc::clampd(0.02 + 0.02 * (80 - v), 0, 0.2) : 0; roll = 1; gear = 1;
            if (dk(OC_DECK_ON_DECK) == 1) { phase = 3; tDown = get(OC_T); sink = dk(OC_DECK_TD_SINK); vtd = v; std::printf("  down at %.1f m/s, sink %.3f, drift %.3f, tilt %.2f, verdict %.0f, %.0f m past the start, pitch %.1f\n", v, sink, dk(OC_DECK_TD_DRIFT), dk(OC_DECK_TD_TILT_DEG), dk(OC_DECK_TD_VERDICT), -togo, L.pitch * oc::R2D); }
        }
        if (phase == 3) { pitchWant = 0; brake = L.pitch < 0.03 ? 1 : 0; pedal = oc::clampd(0.02 * c + 0.1 * cd, -1, 1); if (v < 0.05) { std::printf("  stopped after %.0f s, %.0f m on, %.2f m off the line; %.0f kg in all\n", get(OC_T) - tDown, -togo, c, p0 - get(OC_PROP)); break; } }
        const double now = get(OC_AIR_LAW) ? oc::g.thetaT : L.pitch;
        const double stick = oc::clampd((pitchWant - now) / (12 * oc::D2R * OC_DT) * 0.2, -1, 1);
        const double rollNow = get(OC_AIR_LAW) ? oc::g.phiT : 0;
        const double ail = roll ? oc::clampd((bankWant - rollNow) / (45 * oc::D2R * OC_DT) * 0.2, -1, 1) : 0;
        oc_controls(stick, ail, pedal, thr, 0, 0, 0, gear, brake);
        if (phase == 1 && get(OC_T) - tOff > 15 && togo > 1500) { hmin = std::fmin(hmin, h); hmax = std::fmax(hmax, h); cmax = std::fmax(cmax, std::fabs(c)); }
        if (talk && i % 250 == 0) std::printf("t %6.1f ph %d round %7.0f v %6.1f h %6.2f hd %5.2f c %6.2f cd %5.2f pitch %5.1f (%4.1f) bank %5.1f (%5.1f) thr %.2f law %.0f G %.2f app %.2f\n", get(OC_T), phase, round, v, h, hd, c, cd, L.pitch * oc::R2D, pitchWant * oc::R2D, L.roll * oc::R2D, bankWant * oc::R2D, get(OC_THROTTLE), get(OC_AIR_LAW), get(OC_G), dk(OC_DECK_APPARENT_G));
        oc_step(1);
    }
    std::printf("crashed %.0f hit %.0f part %.0f; in the cruise %.1f to %.1f m up, %.1f m off the line at most; %.0f m round\n", get(OC_CRASHED), oc_dock_out()[OC_DOCK_HIT], oc_dock_out()[OC_DOCK_HIT_PART], hmin, hmax, cmax, round);
}
