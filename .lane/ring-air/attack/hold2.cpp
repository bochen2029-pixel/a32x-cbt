#include "fly.h"
// the deck's hold from a still hover 20 m up in the middle of the band, one stick position held (throttle centred: "the height held"), away from the walls:
// headings and stick directions; in the open world's air, and the same with the air taken away (the world roofed behind the core's back is not the band's shape, so: vacuum = placed the same at 60 m, over the skin)
struct R { double t, h, along, across, worst; int crashed, hit; double thrMax; };
R fly(double deg, double c0, double h0, double heading, double pitch, double roll, double secs) {
    start(); placeOver(deg, c0, h0, 0, 0, 0, heading * oc::D2R);
    oc_sas(OC_SAS_DECK); oc_controls(pitch, roll, 0, 0.5, 0, 0, 0, 1, 0);
    R r{}; const double t0 = get(OC_T);
    double al = 0, ac = 0;
    while (get(OC_T) - t0 < secs && get(OC_CRASHED) == 0) { al = dk(OC_DECK_ALONG); ac = dk(OC_DECK_ACROSS); oc_step(1); if (get(OC_CRASHED) == 0) { r.worst = std::fmax(r.worst, std::fabs(dk(OC_DECK_HEIGHT) - h0)); r.thrMax = std::fmax(r.thrMax, get(OC_THROTTLE)); } }
    r.t = get(OC_T) - t0; r.h = dk(OC_DECK_HEIGHT); r.along = al; r.across = ac; r.crashed = (int)get(OC_CRASHED); r.hit = (int)dc(OC_DOCK_HIT); return r;
}
int main() {
    for (double h0 : {20.0, 60.0}) {
        std::printf("from a hover %.0f m up (%s), one stick position held, throttle centred, at most 60 s:\n", h0, h0 < 50 ? "in the plateau" : "over the air, in vacuum");
        for (double heading : {0.0, 180.0, 90.0}) for (auto st : {std::pair<double,double>{-1, 0}, {-1, 1}, {-1, -1}, {0, 1}, {0, -1}, {1, 1}, {1, 0}}) {
            // start on the side that leaves the most room across
            const double ch = std::cos(heading * oc::D2R), sh = std::sin(heading * oc::D2R), across = -st.first * sh + st.second * ch;
            const double c0 = std::fabs(across) < 1e-9 ? 0 : across > 0 ? -470 : 470;
            const R r = fly(200, c0, h0, heading, st.first, st.second, 60);
            std::printf("  nose %3.0f, stick fwd %+.0f right %+.0f: %5.1f s, %6.1f m/s along %6.1f across, height off by %5.2f at worst, most throttle %.2f%s%s\n", heading, -st.first, st.second, r.t, r.along, r.across, r.worst, r.thrMax, r.crashed ? "  WRECKED on the " : "", r.crashed ? hitName(r.hit) : "");
        }
    }
}
