#include "fly.h"
// the air's push on the craft, by the core's own airPush in the plateau's air, for motion through it at V with slip beta and a small angle of attack
int main() {
    double a[OC_AIR_FIELDS]; oc_ring_air(20, 0, a);
    const oc::Air air{a[OC_AIR_RHO], a[OC_AIR_PRESSURE], a[OC_AIR_TEMP], a[OC_AIR_SOUND]};
    const double weight = 34000 * WW * WW * (RR - 20);
    auto F = [&](V3 vb) { V3 f{0,0,0}, m{0,0,0}; oc::airPush(vb, air, V3{0,0,0}, 0, &f, &m); return f; };
    std::printf("40 m/s to the right through the plateau's air, wings level; weight %.0f kN\n", weight / 1000);
    for (V3 vb : {V3{0.1, 40, 0}, V3{0.1, 40, 0.1}, V3{0, 40, 0.1}, V3{-0.1, 40, 0.1}, V3{0, 40, -0.1}, V3{0, 40, 0}}) {
        const V3 f = F(vb);
        std::printf("  body velocity (%5.2f, %5.2f, %5.2f): force (%8.1f, %8.1f, %8.1f) kN, %.2f of its weight\n", vb.x, vb.y, vb.z, f.x / 1000, f.y / 1000, f.z / 1000, oc::norm(f) / weight);
    }
    // against slip, the angle between the wind and the wings' plane kept at 5 degrees: what a flat wing feels square to it should not grow past the straight-ahead value
    std::printf("the wind 5 deg under the wings' plane, 40 m/s, the slip swept: the force square to the wings\n");
    for (double b : {0.0, 30.0, 60.0, 75.0, 85.0, 89.0, 90.0}) {
        const double e = 5 * oc::D2R, bb = b * oc::D2R, V = 40;
        const V3 vb{V * std::cos(e) * std::cos(bb), V * std::cos(e) * std::sin(bb), V * std::sin(e)};
        const V3 f = F(vb);
        std::printf("  slip %4.0f: %8.1f kN up, %8.1f kN against the motion\n", b, -f.z / 1000, -oc::dot(f, oc::unit(vb)) / 1000);
    }
}
