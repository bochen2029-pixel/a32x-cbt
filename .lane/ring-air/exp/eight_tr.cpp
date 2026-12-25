#include "ringfly_tr.h"
// the deck's hold, every way of the stick, both ways round, in the air and over it
int main(int argc, char** argv) {
    const double h0 = argc > 1 ? std::atof(argv[1]) : 20, T = argc > 2 ? std::atof(argv[2]) : 60; const double wind = argc > 3 ? std::atof(argv[3]) : 0; const bool talk = argc > 4;
    const double sx[8] = {-1, -1, 0, 1, 1, 1, 0, -1}, sy[8] = {0, 1, 1, 1, 0, -1, -1, -1};   // pitch, roll: forward first
    const char* name[8] = {"W", "W+D", "D", "S+D", "S", "S+A", "A", "W+A"};
    for (double way : {0.0, oc::PI, 1.5}) for (int k = 0; k < 8; ++k) {
        if (talk && k != std::atoi(argv[4])) continue;
        start(); if (wind) oc_ring_wind(3, wind);
        { const double ac = -sx[k] * std::sin(way) + sy[k] * std::cos(way); placeOver(140, std::fabs(ac) < 0.1 ? 0 : ac > 0 ? -400 : 400, h0, 0, 0, 0, way); }
        oc_sas(OC_SAS_DECK); oc_controls(sx[k], sy[k], 0, 0.5, 0, 0, 0, 1, 0);
        double lo = 1e9, hi = 0, vm = 0, thr = 0, lean = 0; const double t0 = get(OC_T); double edge = 0;
        while (get(OC_T) - t0 < T && get(OC_CRASHED) == 0) {
            if (dk(OC_DECK_C) * dk(OC_DECK_ACROSS) > 0 && std::fabs(dk(OC_DECK_C)) > 400 - std::pow(dk(OC_DECK_ACROSS), 2) / 2.6 && !edge) { edge = get(OC_T) - t0; }
            if (edge) oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0);
            oc_step(1); lo = std::fmin(lo, dk(OC_DECK_HEIGHT)); hi = std::fmax(hi, dk(OC_DECK_HEIGHT)); vm = std::fmax(vm, std::hypot(dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS))); thr = std::fmax(thr, get(OC_THROTTLE));
            V3 t; const oc::Local L = oc::ringFloor(oc::g, oc::localOf(oc::g), &t); const double off = std::acos(std::cos(L.pitch) * std::cos(L.roll)) * oc::R2D; lean = std::fmax(lean, off);
            if (talk && (int)std::lround((get(OC_T) - t0) / OC_DT) % 25 == 0 && get(OC_T) - t0 > 34) std::printf("    t %5.1f along %6.1f across %6.1f h %6.2f hd %5.2f c %6.1f | thr %.2f nz %4.0f pitch %5.1f roll %5.1f alpha %6.1f beta %6.1f q %5.0f G %.2f app %.2f set %.1f %.1f\n", get(OC_T) - t0, dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS), dk(OC_DECK_HEIGHT), dk(OC_DECK_VERTICAL), dk(OC_DECK_C),
                get(OC_THROTTLE), dk(OC_DECK_NOZZLE_DEG), L.pitch * oc::R2D, L.roll * oc::R2D, get(OC_ALPHA_DEG), get(OC_BETA_DEG), get(OC_QBAR), get(OC_G), dk(OC_DECK_APPARENT_G), oc::g.deck.setS, oc::g.deck.setC);
        }
        std::printf("nose %3.0f, %-3s: %s after %4.1f s; h %6.2f to %6.2f, %5.1f m/s at most, throttle to %.2f, off level to %4.1f deg, across to %.0f m\n", way * oc::R2D, name[k], get(OC_CRASHED) ? "WRECKED" : "flying", get(OC_T) - t0, lo, hi, vm, thr, lean, dk(OC_DECK_C));
    }
}
