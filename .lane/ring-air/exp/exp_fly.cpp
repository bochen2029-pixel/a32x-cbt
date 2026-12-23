#include "../core/internal.h"
#include <cstdio>
#include <cmath>
#include <cstdlib>
using oc::V3;
double get(int i) { return oc_out()[i]; }
double dk(int i) { return oc_deck_out()[i]; }
const double R = OC_RING_FLOOR_M, W = OC_RING_SPIN;
void place(double a, double c, double h, double us, double heading, double pitch) {
    oc::State& g = oc::g;
    const double t = oc::timeOf(g);
    const V3 x = oc::ringRef(t), y = oc::ring.axis, z = oc::cross(x, y);
    const V3 out = x * std::sin(a) + z * std::cos(a), spin = x * std::cos(a) - z * std::sin(a);
    const V3 rel = out * (R - h) + y * c;
    g.r = oc::ringPos(t) + rel;
    g.v = oc::ringVel(t) + oc::cross(y * W, rel) + spin * us;
    V3 nose = spin * std::cos(heading) + y * std::sin(heading), down = out;
    const V3 right = oc::cross(down, nose);
    nose = oc::rotateAbout(nose, right, pitch); down = oc::cross(nose, right);
    g.q = oc::fromAxes(nose, right, down);
    g.w = oc::irot(g.q, y * (W + us / (R - h)));
    g.nozzle = g.nozzleCmd = 0;
    g.gear = 0; g.onGround = 0; g.deck.armed = 0; g.atmoLaw = 0;
}
int main(int argc, char** argv) {
    const double us = std::atof(argv[1]), pitch = std::atof(argv[2]), thr = std::atof(argv[3]), T = std::atof(argv[4]), h0 = argc > 5 ? std::atof(argv[5]) : 25;
    oc_reset(32.91569901, -97.02600098, 180.3);
    oc_world(1);
    while (get(OC_PHASE) != OC_PH_ORBIT) oc_step(1);
    oc_step(250);
    oc_auto(OC_AUTO_OFF); oc_sas(OC_SAS_HOLD);
    place(1.6, 0, h0, us, us < 0 ? oc::PI : 0, pitch * oc::D2R);
    oc::g.thr = thr;
    oc_controls(0, 0, 0, thr, 0, 0, 0, 0, 0);
    const double t0 = get(OC_T);
    for (int i = 0; i * OC_DT < T && get(OC_CRASHED) == 0; ++i) {
        if (i % (int)(T / 40 / OC_DT) == 0) {
            const oc::Local L = oc::localOf(oc::g);
            std::printf("t %5.2f h %7.2f along %7.2f vert %6.2f c %6.1f | tas %6.1f q %6.0f alpha %6.2f beta %5.2f law %.0f | thetaT %6.2f felt %.2f g app %.2f\n", get(OC_T) - t0, dk(OC_DECK_HEIGHT), dk(OC_DECK_ALONG), dk(OC_DECK_VERTICAL), dk(OC_DECK_C), get(OC_TAS), get(OC_QBAR), get(OC_ALPHA_DEG), get(OC_BETA_DEG),
                        get(OC_AIR_LAW), oc::g.thetaT * oc::R2D, get(OC_G), dk(OC_DECK_APPARENT_G));
        }
        oc_step(1);
    }
    std::printf("crashed %.0f\n", get(OC_CRASHED));
}
