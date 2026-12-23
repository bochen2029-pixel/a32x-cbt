#include "fly.h"
#include <chrono>
// the crew's take-off from random places on the open floor, most of them within 2 km of a spoke, with the deck pools' disturbances
bool brushes(double room) {
    const double t = oc::timeOf(oc::g);
    const V3 d = oc::g.r - oc::ringPos(t), x = oc::ringRef(t), y = oc::ring.axis, z = oc::cross(x, y);
    const int what = oc::dockTouches(oc::g, V3{oc::dot(d, x), oc::dot(d, y), oc::dot(d, z)}, 22 + room);
    return what == OC_DOCK_HIT_YOKE || what == OC_DOCK_HIT_SPOKE || what == OC_DOCK_HIT_RIM;
}
int main(int argc, char** argv) {
    const int from = std::atoi(argv[1]), to = std::atoi(argv[2]); const bool disturb = std::atoi(argv[3]); const double secs = argc > 4 ? std::atof(argv[4]) : 110; const double propLo = argc > 5 ? std::atof(argv[5]) : 4000, propHi = argc > 6 ? std::atof(argv[6]) : 4000;
    const auto t00 = std::chrono::steady_clock::now();
    int n = 0, good = 0, crash = 0, refused = 0, noplan = 0, brushed = 0; double sum = 0, most = 0;
    for (int k = from; k <= to; ++k) {
        if (std::chrono::duration<double>(std::chrono::steady_clock::now() - t00).count() > secs) break;
        Rng u{0x51ed270b7ULL * (k + 1)};
        const int spoke = (int)u(0, 6);
        const double deg = u(0, 1) < 0.8 ? spoke * 60 + u(-6, 23) : u(0, 360), c = u(-445, 445), hd = u(-3.14, 3.14), prop = u(propLo, propHi);
        start(prop); placeOver(deg, c, 2.95, 0, 0, 0, hd); oc::g.thr = 0;
        if (disturb) {
            auto normal = [&]() { const double u1 = 1 - u(0, 1), u2 = u(0, 1); return std::fmax(-3.0, std::fmin(3.0, std::sqrt(-2 * std::log(u1)) * std::cos(2 * oc::PI * u2))); };
            const double a = 0.02 * normal(), b = 0.02 * normal(), l = u(0, 0.3);
            oc_deck_disturb(a, b, l, 0.3, 0.05, k); oc_ring_air_disturb(u(-0.25, 0.25));
        }
        oc_sas(OC_SAS_DECK); oc_step(100);
        if (dk(OC_DECK_ON_DECK) != 1) { std::printf("  %d: not on the floor (%.1f, %.0f)\n", k, deg, c); continue; }
        const double p0 = get(OC_PROP), t0 = get(OC_T);
        oc_auto(OC_AUTO_TAKEOFF);
        ++n;
        if (get(OC_AUTO) != OC_AUTO_TAKEOFF) { ++refused; continue; }
        int br = 0;
        while (get(OC_T) - t0 < 600 && !get(OC_CRASHED) && get(OC_AUTO) == OC_AUTO_TAKEOFF) { oc_step(1); br += brushes(0); }
        const double used = p0 - get(OC_PROP);
        const bool ok = !get(OC_CRASHED) && get(OC_AUTO) == OC_AUTO_APPROACH && get(OC_PORT_RANGE) < 60;
        good += ok; crash += get(OC_CRASHED) > 0; noplan += !get(OC_CRASHED) && get(OC_AUTO) != OC_AUTO_APPROACH; brushed += br > 0;
        sum += used; most = std::fmax(most, used);
        if (!ok || br) std::printf("  %d: %.2f deg, c %.0f, heading %.0f, prop %.0f: %s%s with %s, h %.0f, %.0f s after asking; auto %.0f refused %.0f; brushed %d steps; %.0f m from hold\n", k, deg, c, hd * oc::R2D, prop, get(OC_CRASHED) ? "STRUCK " : "", hitName((int)dc(OC_DOCK_HIT)), partName((int)dc(OC_DOCK_HIT_PART)), dk(OC_DECK_HEIGHT), get(OC_T) - t0, get(OC_AUTO), dk(OC_DECK_REFUSED), br, get(OC_PORT_RANGE));
        std::fflush(stdout);
    }
    std::printf("%d flown (disturbed %d): %d at the hold point, %d wrecked, %d refused at the asking, %d given back without a plan, %d brushed; %.0f kg on the mean, %.0f at most\n", n, (int)disturb, good, crash, refused, noplan, brushed, sum / n, most);
}
