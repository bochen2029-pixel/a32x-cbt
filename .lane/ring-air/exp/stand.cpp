// The guard's STAND on its own: from many states over the open floor, how long until it stands, what height it loses, and how still it then is.
#include "ringfly.h"
#include <vector>
#include <algorithm>
struct Dice { unsigned long long x; double u() { x ^= x << 13; x ^= x >> 7; x ^= x << 17; return (x >> 11) * (1.0 / 9007199254740992.0); } double r(double a, double b) { return a + (b - a) * u(); } };
int main(int argc, char** argv) {
    const int N = argc > 1 ? atoi(argv[1]) : 200, talk = argc > 2 ? atoi(argv[2]) : 0;
    struct Kind { const char* name; double vLo, vHi, up, pitch, bank, nzLo, nzHi, w; } kinds[] = {
        {"hover, gently upset", 0, 10, 3, 10, 20, 75, 90, 0.1}, {"slow, upset", 0, 40, 10, 40, 60, 30, 90, 0.4}, {"on the wings, sinking", 80, 120, 12, 8, 30, 0, 0, 0.1},
        {"on the wings, thrown", 70, 130, 25, 25, 80, 0, 0, 0.6}, {"slow, any way up", 0, 60, 15, 80, 180, 0, 90, 0.6}};
    for (auto& K : kinds) for (int v = 0; v < 4; ++v) { const int kind = K.nzHi == 0 ? 5 : v < 2 ? 1 : 6; const double turn = v == 0 ? 0.35 : v == 1 ? 0.0 : v == 2 ? 1.0 : 0.35; if (kind == 5 && v > 0) continue;
        std::vector<double> t, lost, wob; int not_ = 0;
        for (int i = 0; i < N; ++i) {
            Dice d{0x9E3779B97F4A7C15ull * (i + 7)}; for (int k = 0; k < 8; ++k) d.u();
            start(4000, 1); oc::g.ringGuard.askew = 1; const double h = 250;   // high, where nothing is struck: what it loses is what it needs... in the layer's air below
            const double hh = K.nzHi == 0 ? 40 : h; (void)hh;
            placeOver(d.r(0, 360), d.r(-200, 200), K.nzHi == 0 ? 36 : 250, -d.r(K.vLo, K.vHi), d.r(-K.up, K.up * 0.2), d.r(-6, 6), oc::PI + d.r(-0.2, 0.2) + (K.nzHi == 0 ? 0 : d.r(-1, 1)), d.r(-K.pitch, K.pitch), d.r(K.nzLo, K.nzHi));
            oc::State s = oc::g; const V3 x = oc::rot(s.q, {1, 0, 0}); const double b = d.r(-K.bank, K.bank) * oc::D2R; (void)x;
            s.q = oc::qunit(oc::qmul(s.q, oc::Q{std::cos(b / 2), std::sin(b / 2), 0, 0}));
            s.w = s.w + V3{d.r(-K.w, K.w), d.r(-K.w, K.w), d.r(-K.w, K.w)}; s.thr = d.r(0, 0.6);
            // no floor for this: measured from its start, over a floor that is far below
            const double h0 = R - oc::norm((s.r - oc::ringPos(oc::timeOf(s))) - oc::ring.axis * oc::dot(s.r - oc::ringPos(oc::timeOf(s)), oc::ring.axis));
            double low = h0; int n = 0, got = -2;
            for (; n < 900; ++n) { got = oc::ringGuardTry(s, kind, {0, 0, 0}, turn, 1, false); const V3 q = s.r - oc::ringPos(oc::timeOf(s)); low = std::fmin(low, R - oc::norm(q - oc::ring.axis * oc::dot(q, oc::ring.axis))); if (got == 0 || got == -1) break; }
            if (got != 0) { ++not_; if (talk && K.nzHi > 0 && turn == 0.35) std::printf("   %s %d: %s\n", K.name, i, got == -1 ? "struck" : "not over"); continue; }
            t.push_back(n * 0.02); lost.push_back(h0 - low);
            double w = 0; for (int k = 0; k < 40; ++k) { oc::ringGuardTry(s, kind, {0, 0, 0}, turn, 10, true); if (k > 20) w = std::fmax(w, oc::norm(s.w)); } wob.push_back(w);
        }
        auto q = [](std::vector<double>& v, double p) { if (v.empty()) return -1.0; std::sort(v.begin(), v.end()); return v[(size_t)(p * (v.size() - 1))]; };
        std::printf("%-24s kind %d turn %.2f: over in %.1f s (median) %.1f (95 of 100) %.1f (most); height lost %.1f, %.1f, %.1f m; still turning at %.2f rad/s then (median), %.2f most; %d of %d not over\n", K.name, kind, turn, q(t, 0.5), q(t, 0.95), q(t, 1), q(lost, 0.5), q(lost, 0.95), q(lost, 1), q(wob, 0.5), q(wob, 1), not_, N);
    }
}
