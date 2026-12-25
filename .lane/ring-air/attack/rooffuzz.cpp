// The roofed world against febed09: random starts round, over, beside and inside the Ring and in the Earth's air, random modes, sticks and disturbances; prints a hash and digests of every readout
#include "core/internal.h"
#include <cstdio>
#include <cmath>
#include <cstdlib>
#include <cstring>
using oc::V3;
const double RR = OC_RING_FLOOR_M, WW = OC_RING_SPIN;
struct Rng { unsigned long long s; double operator()(double lo, double hi) { unsigned long long z = (s += 0x9e3779b97f4a7c15ULL); z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL; z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL; return lo + (hi - lo) * ((z ^ (z >> 31)) >> 11) / 9007199254740992.0; } };
unsigned dig(const double* v, int n) { unsigned h = 2166136261u; const unsigned char* b = (const unsigned char*)v; for (unsigned long i = 0; i < 8ul * n; ++i) { h ^= b[i]; h *= 16777619u; } return h; }
void place(double deg, double y, double h, double along, double up, double across, double heading, double pitch, double roll, double nozzle, double thr) {
    oc::State& s = oc::g;
    const double t = oc::timeOf(s), a = deg * oc::D2R;
    const V3 ax = oc::ring.axis, x = oc::ringRef(t), z = oc::cross(x, ax);
    const V3 out = x * std::sin(a) + z * std::cos(a), spin = x * std::cos(a) - z * std::sin(a);
    const V3 d = out * (RR - h) + ax * y;
    V3 nose = spin * std::cos(heading) + ax * std::sin(heading), down = out, right = oc::cross(down, nose);
    nose = oc::rotateAbout(nose, right, pitch); down = oc::cross(nose, right); right = oc::rotateAbout(right, nose, roll); down = oc::cross(nose, right);
    s.r = oc::ringPos(t) + d; s.v = oc::ringVel(t) + oc::cross(ax * WW, d) + spin * along - out * up + ax * across;
    s.q = oc::fromAxes(nose, right, down); s.w = oc::irot(s.q, ax * WW);
    s.nozzle = s.nozzleCmd = nozzle; s.thr = thr; s.onGround = 0; s.deck.armed = 0;
    oc::writeOut();
}
int main(int argc, char** argv) {
    const int n = argc > 1 ? std::atoi(argv[1]) : 200;
    oc_reset(32.91569901, -97.02600098, 180.3);
    const oc::State fresh = oc::g; const oc::Controls h0 = oc::hands;
    long crashed = 0, onDeck = 0;
    for (int k = 0; k < n; ++k) {
        Rng u{0x1234567ULL * (k + 1)};
        oc::g = fresh; oc::hands = h0;
        oc::g.n = (long long)(u(0, 6000) / OC_DT);
        const int where = (int)u(0, 6);
        oc_auto(OC_AUTO_OFF);
        oc::g.prop = u(0, 1) < 0.1 ? u(0, 300) : u(500, 12000);
        oc::g.gear = u(0, 1) < 0.7;
        const bool slow = u(0, 1) < 0.7;
        const double v = slow ? 8 : 150;
        const double deg = where < 3 ? 30 + u(-9.5, 9.5) : u(0, 360);
        const double y = where == 4 ? u(-900, 900) : u(-505, 505), h = where == 0 ? u(2.9, 6) : where == 5 ? u(-100, 4990) : u(2, 420);
        place(deg, y, h, u(-v, v), u(-v, v) * (slow ? 0.4 : 1), u(-v, v), u(-3.2, 3.2), u(-0.4, 0.4), u(-0.4, 0.4), u(0, 1) < 0.7 ? oc::NOZZLE_MAX : u(0, 1.57), u(0.2, 0.9));
        if (u(0, 1) < 0.3) oc_deck_disturb(u(-0.05, 0.05), u(-0.05, 0.05), u(0, 0.3), u(0, 0.5), u(0, 0.1), k);
        for (int j = 0; j < 12; ++j) {
            if (u(0, 1) < 0.5) oc_controls(u(-1.3, 1.3), u(-1.3, 1.3), u(-1.2, 1.2), u(0, 1) < 0.4 ? 0.5 : u(0, 1), u(-1, 1), u(-1, 1), u(-1, 1), u(0, 1) < 0.8, u(0, 1) < 0.5);
            if (u(0, 1) < 0.35) oc_sas(u(0, 1) < 0.6 ? 5 : (int)u(0, 6));
            if (u(0, 1) < 0.35) { const int modes[] = {0, 2, 3, 4, 5, 6, 6, 5, 1}; oc_auto(modes[(int)u(0, 9)]); }
            oc_step(1 + (int)u(0, 300));
            double r[3], vv[3]; oc_eci(r, vv);
            std::printf("%d.%d t=%.2f h=%08x f=%08x o=%08x r=%08x d=%08x k=%08x e=%08x%08x auto %.0f deck %.0f crash %.0f\n", k, j, oc_out()[OC_T], oc_hash(), oc_flight_hash(), dig(oc_out(), oc_out_len()), dig(oc_return_out(), oc_return_out_len()),
                        dig(oc_dock_out(), oc_dock_out_len()), dig(oc_deck_out(), oc_deck_out_len()), dig(r, 3), dig(vv, 3), oc_out()[OC_AUTO], oc_deck_out()[OC_DECK_ON_DECK], oc_out()[OC_CRASHED]);
        }
        crashed += oc::g.crashed; onDeck += oc::g.deck.onDeck;
    }
    std::fprintf(stderr, "%d starts, %ld end crashed, %ld on the deck\n", n, crashed, onDeck);
}
