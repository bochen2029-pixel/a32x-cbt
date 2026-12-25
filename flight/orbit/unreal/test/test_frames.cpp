// The way from the core's frames to Unreal's: what an engine is told must be where and how the core has it, at 7,000 km
// from its origin as on the runway, and the way back must give what went in. MIT.
//
// TEST: axes_point_where_the_body_does
// TEST: places_come_back
// TEST: turns_come_back_to_the_bit
// TEST: the_ring_is_the_cores
// TEST: a_mesh_stands_where_its_shape_does
// TEST: the_floor_goes_spinward
// TEST: the_line_of_sight
// TEST: a_light_shines_along_its_own_x

#include "Bridge/Frames.h"
#include "check.h"

#include <cfloat>
#include <random>

using namespace rtr;

namespace {

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;

double apart(Vec3 a, Vec3 b) { return length(a - b); }

Snapshot take() { Snapshot s; read(&s); return s; }

// The craft at four places and attitudes of its own flight: parked, climbing in a bank, burning to orbit, holding at the hub.
std::vector<Snapshot> flight() {
    std::vector<Snapshot> v;
    oc_reset(LAT, LON, HDG);
    v.push_back(take());
    oc_step(4000);
    v.push_back(take());
    oc_step(20000);
    v.push_back(take());
    oc_step(14000);
    oc_auto(OC_AUTO_APPROACH);
    oc_step(40000);
    v.push_back(take());
    return v;
}

// An Unreal actor's axes are x forward, y right, z up. Turned by the actor's quaternion they must point, in the world,
// where the core's body axes (forward, right, and down turned over) point in the site frame, the world being the site's
// east, SOUTH and up. On 17C the nose is south: the world's +y.
void axesPointWhereTheBodyDoes() {
    double worst = 0;
    for (const Snapshot& s : flight()) {
        const Quat t = craftToWorld(s.turn());
        const BodyAxes b = bodyAxes(s.turn());
        worst = std::fmax(worst, apart(rotate(t, {1, 0, 0}), Vec3{b.fwd.x, -b.fwd.y, b.fwd.z}));
        worst = std::fmax(worst, apart(rotate(t, {0, 1, 0}), Vec3{b.right.x, -b.right.y, b.right.z}));
        worst = std::fmax(worst, apart(rotate(t, {0, 0, 1}), Vec3{-b.down.x, b.down.y, -b.down.z}));
    }
    std::printf("  the worst of twelve axes is %.1e from where it should point\n", worst);
    CHECK(worst < 1e-14, "an axis points %.3g away", worst);

    oc_reset(LAT, LON, HDG);
    const Snapshot s = take();
    const Vec3 nose = rotate(craftToWorld(s.turn()), {1, 0, 0}), top = rotate(craftToWorld(s.turn()), {0, 0, 1}), right = rotate(craftToWorld(s.turn()), {0, 1, 0});
    std::printf("  parked on 17C, heading 180.3: the nose along (%.4f, %.4f, %.4f), the roof (%.4f, %.4f, %.4f)\n", nose.x, nose.y, nose.z, top.x, top.y, top.z);
    CHECK(nose.y > 0.99998 && std::fabs(nose.x + std::sin(0.3 * RAD)) < 1e-6, "the nose is not south, a little west");
    CHECK(top.z > 0.9999, "the roof is not up");
    CHECK(right.x < -0.9999, "facing south the right wing is not west");
}

void placesComeBack() {
    std::mt19937_64 rng(7);
    std::uniform_real_distribution<double> u(-1, 1);
    double worst = 0, relative = 0;
    for (double reach : {1.0, 1e4, 6.9e6, 1.4e7, 4.1e8}) {   // a wheel, the field, the Ring, across the Earth, the Moon
        double here = 0;
        for (int i = 0; i < 100000; ++i) {
            const Vec3 p{u(rng) * reach, u(rng) * reach, u(rng) * reach};
            const double e = apart(toSite(toWorld(p)), p);
            here = std::fmax(here, e);
            relative = std::fmax(relative, e / reach);
        }
        std::printf("  within %.0e m of the field, a place comes back to %.2e m\n", reach, here);
        if (reach < 2e7) worst = std::fmax(worst, here);
    }
    // two roundings of a double, in and out, on each of three coordinates
    CHECK(relative < 2 * std::sqrt(3.0) * DBL_EPSILON, "a place comes back %.3g of its distance off", relative);
    CHECK(worst < 1e-8, "within the Ring's orbit a place comes back %.3g m off", worst);

    // and with the Ring's centre for the world's origin, what is near the Ring is told to the engine as finely
    const Vec3 zero{4.1e6, -2.2e6, -1.3e6};
    double near0 = 0;
    for (int i = 0; i < 100000; ++i) {
        const Vec3 p = zero + Vec3{u(rng), u(rng), u(rng)} * 5000;
        near0 = std::fmax(near0, apart(toSite(toWorld(p, zero), zero), p));
    }
    CHECK(near0 < 4e-9, "about another origin a place comes back %.3g m off", near0);
    const Vec3 e = toWorld({1, 2, 3});
    CHECK(e.x == 100 && e.y == -200 && e.z == 300, "a metre east, two north and three up is (%g, %g, %g)", e.x, e.y, e.z);
}

void turnsComeBackToTheBit() {
    std::mt19937_64 rng(11);
    std::normal_distribution<double> n;
    for (int i = 0; i < 100000; ++i) {
        const Quat q = unit(Quat{n(rng), n(rng), n(rng), n(rng)}), back = craftToSite(craftToWorld(q));
        const bool same = back.w == q.w && back.x == q.x && back.y == q.y && back.z == q.z;
        CHECK(same, "a turn came back changed");
        if (!same) return;
    }
}

// The bridge works the Ring's turning frame out from the centre, the axis and the ref that the core reads out; the core
// works the craft's place over the deck, and its height over the floor, in its own frame from its own state. The two
// must put the craft in the same place: over the deck, along it, across it.
void theRingIsTheCores() {
    oc_reset(LAT, LON, HDG);
    oc_step(38000);
    oc_auto(OC_AUTO_DECK);
    double along = 0, across = 0, height = 0;
    int marks = 0;
    for (int i = 0; i < 700 && oc_deck_out()[OC_DECK_ON_DECK] < 0.5; ++i) {
        oc_step(100);
        const Snapshot s = take();
        if (s.deck[OC_DECK_PHASE] < OC_DECK_PH_WAIT) continue;
        const FloorPlace p = floorPlace(ringFrame(s).in(s.craft()));
        const double mid = OC_DECK_ANGLE_DEG * RAD * OC_RING_FLOOR_M, round = 2 * PI_D * OC_RING_FLOOR_M;
        double ds = p.s - mid - s.deck[OC_DECK_SECTOR_S];
        ds -= round * std::floor(ds / round + 0.5);
        along = std::fmax(along, std::fabs(ds));
        across = std::fmax(across, std::fabs(p.c - s.deck[OC_DECK_C]));
        height = std::fmax(height, std::fabs(p.h - s.deck[OC_DECK_HEIGHT]));
        CHECK(std::fabs(p.h - s.ringAir[OC_RA_HEIGHT]) < 1e-6, "the Ring's air has the craft %.9f m up and the frame %.9f", s.ringAir[OC_RA_HEIGHT], p.h);
        ++marks;
    }
    std::printf("  over %d marks of a deck landing, off the core's own reckoning by %.1e m along, %.1e across, %.1e up\n", marks, along, across, height);
    CHECK(marks > 50 && oc_deck_out()[OC_DECK_ON_DECK] > 0.5, "the landing was not flown: %d marks", marks);
    // the frame is the readouts', whose site places are 7,000 km long: a few roundings of those
    CHECK(along < 1e-7 && across < 1e-7 && height < 1e-7, "the frame is not the core's");

    double worst = 0;
    std::mt19937_64 rng(3);
    std::uniform_real_distribution<double> u(-1, 1);
    const RingFrame f = ringFrame(take());
    for (int i = 0; i < 100000; ++i) {
        const Vec3 p{u(rng) * 5040, u(rng) * 910, u(rng) * 5040};
        worst = std::fmax(worst, apart(f.in(f.out(p)), p));
        const Vec3 q = fromFloor(floorPlace(p));
        worst = std::fmax(worst, apart(q, p));
    }
    std::printf("  a place in the Ring comes back from the site, and from the floor's own coordinates, to %.1e m\n", worst);
    CHECK(worst < 5e-9, "a place in the Ring comes back %.3g m off", worst);
}

// A shape is given right-handed with y up, as the page draws it and a glTF file holds it. In its actor, turned and placed
// by the bridge, each of its points must come to the world place of the point of the Ring, or of the craft, it stands for;
// and its triangles must still face outward, which a mirror turns round unless their order is turned too.
void aMeshStandsWhereItsShapeDoes() {
    std::mt19937_64 rng(5);
    std::uniform_real_distribution<double> u(-1, 1);
    double ring = 0, craft = 0;
    for (const Snapshot& s : flight()) {
        const RingFrame f = ringFrame(s);
        const Pose rp = ringPose(f), cp{toWorld(s.craft()), craftToWorld(s.turn())};
        const BodyAxes b = bodyAxes(s.turn());
        for (int i = 0; i < 1000; ++i) {
            const Vec3 p{u(rng) * 5040, u(rng) * 910, u(rng) * 5040};
            ring = std::fmax(ring, apart(rp.at + rotate(rp.turn, toMesh(p)), toWorld(f.out(p))));
            const Vec3 c{u(rng) * 18, u(rng) * 4, u(rng) * 9};   // x forward, y up, z to the right wing: the page's craft
            craft = std::fmax(craft, apart(cp.at + rotate(cp.turn, toMesh(c)), toWorld(s.craft() + b.fwd * c.x - b.down * c.y + b.right * c.z)));
            const Vec3 g{u(rng) * 18, u(rng) * 9, u(rng) * 4};   // and a body place of the core's own
            craft = std::fmax(craft, apart(cp.at + rotate(cp.turn, bodyToMesh(g)), toWorld(s.craft() + b.fwd * g.x + b.right * g.y + b.down * g.z)));
        }
    }
    std::printf("  a point of the Ring's shape is %.1e cm from its place in the world, one of the craft's %.1e\n", ring, craft);
    CHECK(ring < 2e-6, "the Ring's shape stands %.3g cm off", ring);
    CHECK(craft < 2e-6, "the craft's shape stands %.3g cm off", craft);

    // a triangle of a floor seen from over it, wound so that its normal by the right hand is up
    const Vec3 a{0, 0, 0}, b{0, 0, 1}, c{1, 0, 0}, up = cross(b - a, c - a);
    CHECK(up.y > 0, "the test's own triangle is upside down");
    const Vec3 same = cross(toMesh(b) - toMesh(a), toMesh(c) - toMesh(a)), turned = cross(toMesh(c) - toMesh(a), toMesh(b) - toMesh(a));
    CHECK(dot(same, dirToMesh(up)) < 0 && dot(turned, dirToMesh(up)) > 0, "the mirror does not turn a triangle round, and the exporter says it does");
}

void theFloorGoesSpinward() {
    oc_reset(LAT, LON, HDG);
    oc_step(1000);
    const Snapshot a = take();
    oc_step(1);
    const Snapshot b = take();
    // a point fixed in the Ring, seen from its centre, a step apart
    const Vec3 p = fromFloor({1234, 200, 0});
    const RingFrame fa = ringFrame(a), fb = ringFrame(b);
    const Vec3 v = (fb.dirOut(p) - fa.dirOut(p)) * (1 / OC_DT);
    const double along = dot(v, fa.dirOut(spinwardAt(p)));
    std::printf("  a point of the floor goes %.2f m/s, %.2f of it spinward; the way up there is %.4f toward the axis\n", length(v), along, dot(upAt(p), unit(Vec3{-p.x, 0, -p.z})));
    // the Ring turns among the stars and the site with the Earth: at 5 km from the axis that is up to 0.365 m/s between them
    const double earth = 7.2921159e-5 * OC_RING_FLOOR_M;
    CHECK(std::fabs(length(v) - OC_RING_SPIN * OC_RING_FLOOR_M) < earth && length(v) - along < 0.01, "the floor does not go spinward at 221.5 m/s");
}

void theLineOfSight() {
    CHECK(inSight({0, 0, 1000}, {2000, 0, 1000}), "across the field");
    CHECK(!inSight({0, 0, 1000}, {0, 0, -2 * EARTH_M - 1000}), "through the Earth");
    CHECK(inSight({0, 0, 500000}, {2e6, 0, 200000}), "from orbit over the limb");   // the line's lowest point is over the sphere
    CHECK(!inSight({0, 0, 10}, EARTH_CENTRE + unit(Vec3{1, 0, 2}) * (EARTH_M + 10), 0), "under the horizon, 2,950 km round");
    CHECK(inSight({0, 0, 10}, {5e6, 0, 10}, 0), "along the level, which the ground falls away from");
    CHECK(std::fabs(heightOf({0, 0, 1234}) - 1234) < 1e-6 && std::fabs(heightOf(groundUnder({3e6, 1e6, 4e6}))) < 1e-6, "the ground is not on the sphere");
}

void aLightShinesAlongItsOwnX() {
    std::mt19937 r(5);
    std::normal_distribution<double> g;
    for (int i = 0; i < 1000; ++i) {
        const Vec3 to = i == 0 ? Vec3{0, 0, 1} : i == 1 ? Vec3{0, 0, -1} : i == 2 ? Vec3{0, 1, 0} : unit(Vec3{g(r), g(r), g(r)});
        const Quat q = along(to * 3);
        CHECK(length(rotate(q, {1, 0, 0}) - to) < 1e-14 && std::fabs(dot(q, q) - 1) < 1e-14, "toward (%.3f, %.3f, %.3f) it goes elsewhere", to.x, to.y, to.z);
    }
}

}   // namespace

int main(int argc, char** argv) {
    static const check::Test TESTS[] = {
        {"axes_point_where_the_body_does", axesPointWhereTheBodyDoes},
        {"places_come_back", placesComeBack},
        {"turns_come_back_to_the_bit", turnsComeBackToTheBit},
        {"the_ring_is_the_cores", theRingIsTheCores},
        {"a_mesh_stands_where_its_shape_does", aMeshStandsWhereItsShapeDoes},
        {"the_floor_goes_spinward", theFloorGoesSpinward},
        {"the_line_of_sight", theLineOfSight},
        {"a_light_shines_along_its_own_x", aLightShinesAlongItsOwnX},
    };
    return check::main(TESTS, argc, argv);
}
