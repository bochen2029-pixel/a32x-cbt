// One STAND, step by step.
#include "ringfly.h"
int main(int argc, char** argv) {
    const double bank = argc > 1 ? atof(argv[1]) : 10, turn = argc > 2 ? atof(argv[2]) : 0.35, along = argc > 3 ? atof(argv[3]) : 0, noz = argc > 4 ? atof(argv[4]) : 90, h = argc > 5 ? atof(argv[5]) : 250, up = argc > 6 ? atof(argv[6]) : 0, pitch = argc > 7 ? atof(argv[7]) : 0; const int kind = argc > 8 ? atoi(argv[8]) : 1;
    start(4000, 1); placeOver(50, 0, h, -along, up, 0, oc::PI, pitch, noz);
    oc::State s = oc::g; const double b = bank * oc::D2R; s.q = oc::qunit(oc::qmul(s.q, oc::Q{std::cos(b / 2), std::sin(b / 2), 0, 0}));
    for (int i = 0; i < 900; ++i) {
        if (i % 10 == 0 && i < 400) { V3 turnv; const oc::Local L = oc::ringFloor(s, oc::localOf(s), &turnv); const V3 q = s.r - oc::ringPos(oc::timeOf(s)); const V3 lat = q - oc::ring.axis * oc::dot(q, oc::ring.axis); const V3 upv = lat * (-1 / oc::norm(lat)); const V3 vf = s.v - oc::ringVel(oc::timeOf(s)) - oc::cross(oc::ring.axis * W, q);
            std::printf("%5.2f h %6.1f up %6.2f across %6.2f along %6.1f | pitch %6.1f roll %6.1f | w %6.2f %6.2f %6.2f | thr %.2f nozzle %3.0f cmd %3.0f | bells %5.1f %5.1f\n", i * 0.02, R - oc::norm(lat), oc::dot(vf, upv), oc::dot(vf, oc::ring.axis), oc::dot(vf, oc::cross(upv, oc::ring.axis)), L.pitch * oc::R2D, L.roll * oc::R2D, s.w.x, s.w.y, s.w.z, s.thr, s.nozzle * oc::R2D, s.nozzleCmd * oc::R2D, s.tv.up * oc::R2D, s.tv.twist * oc::R2D); }
        if (oc::ringGuardTry(s, kind, {0, 0, 0}, turn, 1, true) < 0) { std::printf("struck\n"); break; }
    }
}
