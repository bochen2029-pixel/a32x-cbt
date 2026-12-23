#include "fly.h"
// O20: "Open, a flight that never comes into the band is the same flight but for the hash". Beside the band, outside a rim wall, in either world
void run(const char* what, double c, double h, double up, int sas, double thr, int gear, double secs, double across = 0) {
    std::vector<double> m[2]; double hEnd[2], cEnd[2]; double least = 1e9; int hit[2];
    for (int w = 0; w < 2; ++w) {
        start(4000, w); placeOver(200, c, h, 0, up, across);
        oc::g.gear = gear;
        oc_sas(sas); oc_controls(0, 0, 0, thr, 0, 0, 0, gear, 0);
        const double t0 = get(OC_T);
        while (get(OC_T) - t0 < secs) { oc_step(1); if (!get(OC_CRASHED)) least = std::fmin(least, std::fabs(dk(OC_DECK_C))); m[w].insert(m[w].end(), oc_out(), oc_out() + OC_COUNT); }
        hEnd[w] = dk(OC_DECK_HEIGHT); cEnd[w] = dk(OC_DECK_C); hit[w] = (int)dc(OC_DOCK_HIT);
    }
    size_t i = 0; while (i < m[0].size() && std::memcmp(&m[0][i], &m[1][i], 8) == 0) ++i;
    if (i < m[0].size()) std::printf("%s: the flights part at step %zu (readout %zu); at the end roofed h %.3f c %.3f (%s), open h %.3f c %.3f (%s); never nearer the band's plane than |c| %.1f m\n", what, i / OC_COUNT + 1, i % OC_COUNT, hEnd[0], cEnd[0], hitName(hit[0]), hEnd[1], cEnd[1], hitName(hit[1]), least);
    else std::printf("%s: the same, bit for bit (h %.3f)\n", what, hEnd[0]);
}
int main() {
    run("in the hold 200 m outside a wall, throttle back from 450 m up", 700, 450, 0, OC_SAS_DECK, 0, 1, 90);
    run("coasting 25 m outside a wall, gear down, from 60 m", 525, 60, -3, OC_SAS_HOLD, 0, 1, 4);
    run("coasting 25 m outside a wall, gear up", 525, 60, -3, OC_SAS_HOLD, 0, 0, 4);
    run("in the hold 1 km inside the rim, over a bare stretch, down to 600 m", 0, 1000, 0, OC_SAS_DECK, 0.2, 1, 40);
}
