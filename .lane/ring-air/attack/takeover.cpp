#include "fly.h"
#include <chrono>
// the deck's crew taken on over the deck, riding with it, at some speed along it and across: the same starts in either world
struct Out { int refused, crashed, landed, verdict, hit; double sink, t; };
Out go(int world, unsigned k, double vmax, double hlo, double hhi) {
    Rng u{0x9d5c0fbULL * (k + 1)};
    start(3700, world);
    const double s = u(-350, 350), c = u(-250, 250), h = u(hlo, hhi), al = u(-vmax, vmax), ac = u(-vmax / 3, vmax / 3), hd = u(0, 1) < 0.5 ? 0 : oc::PI;
    placeOver(30 + s / RR * oc::R2D, c, h, al, u(-3, 3), ac, hd);
    oc_sas(OC_SAS_DECK); oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0);
    oc_auto(OC_AUTO_DECK);
    Out o{}; o.refused = (int)dk(OC_DECK_REFUSED);
    if (get(OC_AUTO) != OC_AUTO_DECK) return o;
    o.refused = 0;
    const double t0 = get(OC_T);
    while (get(OC_T) - t0 < 240 && !get(OC_CRASHED) && !(dk(OC_DECK_PHASE) == OC_DECK_PH_LANDED && get(OC_AUTO) == OC_AUTO_OFF)) oc_step(1);
    o.crashed = (int)get(OC_CRASHED); o.landed = dk(OC_DECK_PHASE) == OC_DECK_PH_LANDED; o.verdict = (int)dk(OC_DECK_TD_VERDICT); o.hit = (int)dc(OC_DOCK_HIT); o.sink = dk(OC_DECK_TD_SINK); o.t = get(OC_T) - t0;
    return o;
}
int main(int argc, char** argv) {
    const int n = std::atoi(argv[1]); const double secs = std::atof(argv[2]);
    const auto t00 = std::chrono::steady_clock::now();
    for (auto band : {std::pair<double,double>{8, 48}, {60, 250}}) for (double vmax : {15.0, 40.0, 70.0}) {
        int good[2] = {0, 0}, crash[2] = {0, 0}, ref[2] = {0, 0}, firm[2] = {0, 0}, m = 0; double sink[2] = {0, 0};
        for (int k = 0; k < n; ++k) {
            if (std::chrono::duration<double>(std::chrono::steady_clock::now() - t00).count() > secs) break;
            ++m;
            for (int w = 0; w < 2; ++w) { const Out o = go(w, k, vmax, band.first, band.second); good[w] += o.verdict == OC_DECK_V_LANDED && o.landed; crash[w] += o.crashed; ref[w] += o.refused > 0; firm[w] += o.landed && o.verdict != OC_DECK_V_LANDED; sink[w] = std::fmax(sink[w], o.sink); }
        }
        std::printf("taken on %.0f to %.0f m up, up to %.0f m/s along: of %d starts, roofed: %d landed well, %d otherwise, %d wrecked, %d refused; open: %d landed well, %d otherwise, %d wrecked, %d refused; sink to %.2f / %.2f\n", band.first, band.second, vmax, m, good[0], firm[0], crash[0], ref[0], good[1], firm[1], crash[1], ref[1], sink[0], sink[1]);
        std::fflush(stdout);
    }
}
