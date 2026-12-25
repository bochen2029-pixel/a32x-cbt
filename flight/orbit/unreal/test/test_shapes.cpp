// The shapes: where the core has the things they stand for, facing outward, and read from a file without trusting it. MIT.
//
// TEST: every_face_looks_out
// TEST: the_wheels_stand_on_the_ground
// TEST: the_rings_shape_is_the_cores
// TEST: the_ground_is_the_sphere
// TEST: the_towers_stand_where_they_are_solid
// TEST: a_file_reads_as_it_was_written
// TEST: a_spoilt_file_is_refused

#include "Bridge/Frames.h"
#include "Bridge/Shapes.h"
#include "check.h"

#include <cstdint>
#include <functional>

using namespace rtr;

namespace {

double least(const std::vector<Shape>& shapes, const std::function<double(Vec3)>& of) { double v = 1e300; for (const Shape& s : shapes) for (Vec3 p : s.at) v = std::fmin(v, of(p)); return v; }
double most(const std::vector<Shape>& shapes, const std::function<double(Vec3)>& of) { return -least(shapes, [&](Vec3 p) { return -of(p); }); }

std::vector<Shape> everything() {
    std::vector<Shape> all = {groundShape(), coneShape(), ballShape(10)};
    oc_reset(32.91569901, -97.02600098, 180.3);
    Snapshot s;
    read(&s);
    const std::vector<Shape> towers = towerShapes(s);
    all.insert(all.end(), towers.begin(), towers.end());
    for (const std::vector<Shape>& v : {runwayShapes(), plainCraft(), plainRing(false), plainRing(true), plainMast(), plainWings()}) all.insert(all.end(), v.begin(), v.end());
    return all;
}

// Every triangle is wound for Unreal: cross(b - a, c - a), in components, points the way its corners' normals do. An
// engine that culls backs then draws the outside of each, and lights it from the side it is seen from.
void everyFaceLooksOut() {
    size_t triangles = 0, points = 0;
    for (const Shape& s : everything()) {
        CHECK(!s.at.empty() && s.at.size() == s.normal.size() && s.at.size() == s.uv.size() && s.triangles.size() % 3 == 0 && !s.triangles.empty(), "%s: %zu points, %zu normals, %zu corners", s.name.c_str(), s.at.size(), s.normal.size(), s.triangles.size());
        size_t wrong = 0;
        for (size_t i = 0; i + 2 < s.triangles.size(); i += 3) {
            const int *t = &s.triangles[i];
            for (int k = 0; k < 3; ++k) CHECK(t[k] >= 0 && t[k] < (int)s.at.size(), "%s: a corner that is not there", s.name.c_str());
            const Vec3 a = s.at[(size_t)t[0]], n = cross(s.at[(size_t)t[1]] - a, s.at[(size_t)t[2]] - a), out = s.normal[(size_t)t[0]] + s.normal[(size_t)t[1]] + s.normal[(size_t)t[2]];
            if (dot(n, out) <= 0) ++wrong;   // one of no area is wrong too: work for nothing to see
        }
        for (Vec3 n : s.normal) CHECK(std::fabs(length(n) - 1) < 1e-9, "%s: a normal %.3f long", s.name.c_str(), length(n));
        CHECK(wrong == 0, "%s: %zu of %zu triangles face in", s.name.c_str(), wrong, s.triangles.size() / 3);
        triangles += s.triangles.size() / 3;
        points += s.at.size();
    }
    std::printf("  %zu triangles over %zu points\n", triangles, points);
    Shape s = plainCraft()[0];
    const Vec3 a = s.at[(size_t)s.triangles[0]], n = cross(s.at[(size_t)s.triangles[1]] - a, s.at[(size_t)s.triangles[2]] - a);
    turnOut(&s);
    CHECK(dot(n, cross(s.at[(size_t)s.triangles[1]] - a, s.at[(size_t)s.triangles[2]] - a)) < 0, "turned out, a face looks as it did");
}

// Parked, the drawn wheels touch the drawn ground: the craft's lowest point 3 m under its centre of mass, which the core
// holds 2.9 m up and a little less on its legs' springs (FIRST_SLICE.md section 4: within 2 cm of the core's contacts).
void theWheelsStandOnTheGround() {
    const std::vector<Shape> craft = plainCraft();
    const double low = least(craft, [](Vec3 p) { return p.z; }), ahead = most(craft, [](Vec3 p) { return p.x; }), wide = most(craft, [](Vec3 p) { return p.y; });
    std::printf("  the craft reaches %.2f m down, %.2f ahead, %.2f to a side, %.2f aft\n", -low / CM, ahead / CM, wide / CM, -least(craft, [](Vec3 p) { return p.x; }) / CM);
    CHECK(std::fabs(low + 300) < 0.01, "the wheels reach %.3f m down", -low / CM);
    CHECK(std::fabs(ahead - OC_DOCK_PROBE_M * CM) < 0.01, "the probe's head is %.3f m ahead", ahead / CM);
    CHECK(std::fabs(wide - 900) < 0.01, "the span is not 18 m");
    // the three places the core has weight on
    const Vec3 legs[] = {{10, 0, 3}, {-3, -3.5, 3}, {-3, 3.5, 3}};
    for (Vec3 l : legs) {
        const Vec3 p = bodyToMesh(l);
        double best = 1e9;
        for (const Shape& s : craft) if (s.name == "tyres") for (Vec3 q : s.at) best = std::fmin(best, std::hypot(q.x - p.x, q.z - p.z) + std::fmax(0, std::fabs(q.y - p.y) - 45));
        CHECK(best < 2, "no tyre within 2 cm of the core's contact at (%.0f, %.1f)", l.x, l.y);
    }
    oc_reset(32.91569901, -97.02600098, 180.3);
    oc_step(500);
    const double up = oc_out()[OC_ALT];
    std::printf("  parked, the core has it %.3f m up: the tyres %.1f cm into the ground\n", up, (3 - up) * 100);
    CHECK(3 - up > 0 && 3 - up < 0.15, "the drawn wheels are not on the ground");
    // and the runway goes from under it along its nose
    const std::vector<Shape> field = runwayShapes();
    const double south = most(field, [](Vec3 p) { return p.y; });
    CHECK(south > 13400 * 0.3048 * CM && south < (13400 * 0.3048 + 700) * CM, "the runway does not run south: %.0f m", south / CM);
}

// The Ring as drawn is the Ring as struck: the same numbers, the pads where the core lands, the port where it docks.
void theRingsShapeIsTheCores() {
    for (bool open : {false, true}) {
        const std::vector<Shape> ring = plainRing(open);
        const auto far = [](Vec3 p) { return std::hypot(p.x, p.y) / CM; };
        CHECK(std::fabs(most(ring, far) - OC_RING_HULL_M) < 1e-6 && std::fabs(most(ring, [](Vec3 p) { return p.z; }) / CM - OC_RING_WIDTH_M / 2) < 1e-6, "the band is not the header's");
        for (const Shape& s : ring) {
            if (s.name == "land" || s.name == "deck") for (Vec3 p : s.at) CHECK(std::fabs(far(p) - OC_RING_FLOOR_M) < 1e-6, "%s %.3f m from the axis", s.name.c_str(), far(p));
            if (s.name == "roof") CHECK(!open, "an open Ring with a roof");
        }
        CHECK(std::fabs(least(ring, [](Vec3 p) { return std::hypot(p.x, p.y) < 100 ? p.z : 0; }) / CM + OC_HUB_PORT_M) < 0.5, "the port is not 350 m out along -axis");
    }
    // the core docks and lands; in the Ring's actor its probe is at the port and its wheels are on a pad
    oc_reset(32.91569901, -97.02600098, 180.3);
    oc_step(38000);
    oc_auto(OC_AUTO_DOCK);
    for (int i = 0; i < 1000 && oc_dock_out()[OC_DOCK_PHASE] != OC_DOCK_PH_DOCKED; ++i) oc_step(100);
    Snapshot s;
    read(&s);
    const auto inRing = [&](Vec3 body) { const Pose r = ringPose(ringFrame(s)); return rotate(conj(r.turn), toWorld(s.craft() + rotate(s.turn(), body)) - r.at) * (1 / CM); };
    const Vec3 probe = inRing({OC_DOCK_PROBE_M, 0, 0}), roof = inRing({0, 0, -5}) - inRing({0, 0, 0});
    std::printf("  docked, the probe's head is at (%.3f, %.3f, %.3f) m in the Ring's actor, the roof toward (%.2f, %.2f)\n", probe.x, probe.y, probe.z, roof.x / 5, roof.y / 5);
    CHECK(length(probe - Vec3{0, 0, -OC_HUB_PORT_M}) < 0.01, "docked, the probe is not in the port");
    CHECK(roof.x / 5 > 0.999, "docked, the roof is not toward the key, which is at the actor's +X");
    oc_undock();
    oc_auto(OC_AUTO_DECK);
    for (int i = 0; i < 1000 && oc_deck_out()[OC_DECK_ON_DECK] < 0.5; ++i) oc_step(100);
    oc_step(500);
    read(&s);
    const Vec3 at = inRing({0, 0, 0});
    double pad = 1e9;
    const std::vector<Shape> plain = plainRing(false);
    for (const Shape& p : plain) if (p.name == "pads") for (Vec3 q : p.at) pad = std::fmin(pad, length(q * (1 / CM) - at));
    std::printf("  landed, the craft is %.2f m from the axis and %.2f m from the nearest of a pad's paint\n", std::hypot(at.x, at.y), pad);
    CHECK(pad < 6, "landed, there is no pad under it: %.1f m", pad);
}

void theGroundIsTheSphere() {
    const Shape g = groundShape();
    double off = 0, closest = 1e300;
    for (Vec3 p : g.at) off = std::fmax(off, std::fabs(length(p * (1 / CM) - Vec3{0, 0, -EARTH_M}) - EARTH_M));
    for (size_t i = 1; i < g.at.size(); ++i) closest = std::fmin(closest, length(g.at[i]));
    std::printf("  %zu points within %.1e m of the sphere; flat facets under it by %.4f m within 1 km, %.3f m within 5, %.0f m at the horizon from 500 km\n", g.at.size(), off, groundSag(1000), groundSag(5000), groundSag(0.384 * EARTH_M));
    CHECK(off < 2e-7, "a point of the ground is %.3g m off the sphere", off);
    // the runway's paint is laid 5 cm and more over the sphere: the ground's facets must not come up through it, and may not
    // lie so far under it that a wheel would stand on air
    CHECK(groundSag(1000) < 0.002 && groundSag(5000) < 0.02, "the ground sags");
    CHECK(groundSag(0.384 * EARTH_M) < 3000, "the horizon from orbit is %.0f m low", groundSag(0.384 * EARTH_M));
    CHECK(g.at.size() < 30000, "%zu points", g.at.size());
}

// ---- a file ----

void word(std::string* s, std::uint32_t v) { for (int i = 0; i < 4; ++i) s->push_back((char)(v >> (8 * i))); }
void number(std::string* s, float f) { std::uint32_t b; std::memcpy(&b, &f, 4); word(s, b); }

std::string glb(std::string json, std::string bin) {
    while (json.size() % 4) json.push_back(' ');
    while (bin.size() % 4) bin.push_back('\0');
    std::string s = "glTF";
    word(&s, 2);
    word(&s, (std::uint32_t)(12 + 8 + json.size() + 8 + bin.size()));
    word(&s, (std::uint32_t)json.size());
    s += "JSON" + json;
    word(&s, (std::uint32_t)bin.size());
    s += std::string("BIN\0", 4) + bin;
    return s;
}

// One triangle, a metre and two and three along glTF's axes, its corners counter-clockwise from its front, as glTF has them;
// on a node moved 10 m along x and turned a quarter about y.
std::string one(const char* change = nullptr, const char* to = nullptr) {
    std::string bin;
    for (float f : {0.f, 0.f, 0.f, 0.f, 0.f, 1.f, 1.f, 0.f, 0.f}) number(&bin, f);     // (0,0,0), (0,0,1), (1,0,0): its front is +y
    for (float f : {0.f, 1.f, 0.f, 0.f, 1.f, 0.f, 0.f, 1.f, 0.f}) number(&bin, f);
    bin += std::string("\0\0\1\0\2\0", 6);
    std::string json = "{\"asset\":{\"version\":\"2.0\"},\"scene\":0,\"scenes\":[{\"nodes\":[0]}],\"nodes\":[{\"children\":[1],\"translation\":[10,0,0]},{\"mesh\":0,\"rotation\":[0,0.70710678118654757,0,0.70710678118654757]}],"
        "\"meshes\":[{\"name\":\"m\",\"primitives\":[{\"attributes\":{\"POSITION\":0,\"NORMAL\":1},\"indices\":2,\"material\":0}]}],"
        "\"materials\":[{\"name\":\"paint \\u00e9\",\"pbrMetallicRoughness\":{\"baseColorFactor\":[0.1,0.2,0.3,1],\"roughnessFactor\":0.4,\"metallicFactor\":0},\"emissiveFactor\":[1,0,0]}],"
        "\"accessors\":[{\"bufferView\":0,\"componentType\":5126,\"count\":3,\"type\":\"VEC3\"},{\"bufferView\":0,\"byteOffset\":36,\"componentType\":5126,\"count\":3,\"type\":\"VEC3\"},{\"bufferView\":1,\"componentType\":5123,\"count\":3,\"type\":\"SCALAR\"}],"
        "\"bufferViews\":[{\"buffer\":0,\"byteOffset\":0,\"byteLength\":72},{\"buffer\":0,\"byteOffset\":72,\"byteLength\":6}],\"buffers\":[{\"byteLength\":78}]}";
    if (change) {
        const size_t at = json.find(change);
        CHECK(at != std::string::npos, "there is no %s in the file to spoil", change);
        if (at != std::string::npos) json.replace(at, std::strlen(change), to);
    }
    return glb(json, bin);
}

bool readIt(const std::string& s, std::vector<Shape>* out, std::string* why) { return readGlb((const unsigned char*)s.data(), s.size(), out, why); }

void aFileReadsAsItWasWritten() {
    std::vector<Shape> v;
    std::string why;
    CHECK(readIt(one(), &v, &why) && v.size() == 1, "%s", why.c_str());
    if (v.size() != 1) return;
    const Shape& s = v[0];
    // turned a quarter about y (x to -z, z to x) and moved, then y and z changed over, and to centimetres
    CHECK(s.at.size() == 3 && length(s.at[0] - Vec3{1000, 0, 0}) < 1e-4 && length(s.at[1] - Vec3{1100, 0, 0}) < 1e-4 && length(s.at[2] - Vec3{1000, -100, 0}) < 1e-4, "corners at (%.1f, %.1f, %.1f), (%.1f, %.1f, %.1f), (%.1f, %.1f, %.1f)",
          s.at[0].x, s.at[0].y, s.at[0].z, s.at[1].x, s.at[1].y, s.at[1].z, s.at[2].x, s.at[2].y, s.at[2].z);
    const Vec3 a = s.at[(size_t)s.triangles[0]], n = cross(s.at[(size_t)s.triangles[1]] - a, s.at[(size_t)s.triangles[2]] - a);
    CHECK(s.normal[0].z > 0.999 && n.z > 0, "glTF's up is not Unreal's, or the front has become the back");
    CHECK(s.colour.y == 0.2 && s.roughness == 0.4 && s.metallic == 0 && s.glow.x == 1 && s.name == "paint ?", "the material: \"%s\"", s.name.c_str());
}

void aSpoiltFileIsRefused() {
    std::vector<Shape> v;
    std::string why;
    const auto refused = [&](const std::string& s, const char* what) {
        why.clear();
        const bool taken = readIt(s, &v, &why);
        std::printf("  %-28s %s\n", what, why.c_str());
        CHECK(!taken && !why.empty() && v.empty(), "%s: taken, or refused without a word", what);
    };
    refused("", "nothing");
    refused("glTF and then a letter home, long enough", "another file");
    refused(one().substr(0, 400), "cut short");
    refused(one("\"count\":3,\"type\":\"VEC3\"", "\"count\":9,\"type\":\"VEC3\""), "more points than there are");
    refused(one("\"byteOffset\":36", "\"byteOffset\":-9"), "bytes before the first");
    refused(one("\"indices\":2", "\"indices\":7"), "an accessor there is not");
    refused(one("\"children\":[1]", "\"children\":[0]"), "a node its own child");
    refused(one("\"scene\":0", "\"scene\":4"), "a scene there is not");
    refused(one("\"asset\"", "\"extensionsRequired\":[\"KHR_draco_mesh_compression\"],\"asset\""), "compressed");
    refused(one("{\"asset\"", "{\"asset"), "JSON that is not");
    refused(one("\"bufferView\":1,\"componentType\":5123", "\"bufferView\":0,\"byteOffset\":20,\"componentType\":5125"), "corners past the last point");   // a length's bytes taken for a corner's number
}

// The core has the downtowns solid: a tower that was drawn elsewhere, or not at all, would be a wall nobody sees.
void theTowersStandWhereTheyAreSolid() {
    oc_reset(32.91569901, -97.02600098, 180.3);
    Snapshot s;
    read(&s);
    const std::vector<Shape> drawn = towerShapes(s);
    CHECK(s.towers == oc_towers(nullptr, 0) && s.towers > 100, "%d towers of the core's %d", s.towers, oc_towers(nullptr, 0));
    CHECK(drawn.size() == 1 && drawn[0].at.size() == (size_t)s.towers * 24, "not a box for each");
    double worst = 0, tallest = 0;
    for (int i = 0; i < s.towers; ++i) {
        const double* t = s.tower[i], c = std::cos(t[OC_TOWER_TURN]), n = std::sin(t[OC_TOWER_TURN]);
        const double ground = std::sqrt(EARTH_M * EARTH_M - t[OC_TOWER_EAST] * t[OC_TOWER_EAST] - t[OC_TOWER_NORTH] * t[OC_TOWER_NORTH]) - EARTH_M;   // the sphere's, under it
        double top = -1e9, foot = 1e9;
        for (int k = 0; k < 24; ++k) {
            const Vec3 p = drawn[0].at[(size_t)(i * 24 + k)], q{p.x / CM - t[OC_TOWER_EAST], -p.y / CM - t[OC_TOWER_NORTH], p.z / CM};
            worst = std::fmax(worst, std::fabs(std::fabs(q.x * c + q.y * n) - t[OC_TOWER_WIDE] / 2));
            worst = std::fmax(worst, std::fabs(std::fabs(q.y * c - q.x * n) - t[OC_TOWER_DEEP] / 2));
            top = std::fmax(top, q.z);
            foot = std::fmin(foot, q.z);
        }
        worst = std::fmax(worst, std::fabs(top - ground - t[OC_TOWER_TALL]));
        CHECK(foot < ground - 1, "tower %d hangs %.1f m over the ground", i, foot - ground);
        tallest = std::fmax(tallest, t[OC_TOWER_TALL]);
    }
    std::printf("  %d towers, the tallest %.0f m, drawn within %.3f m of the core's\n", s.towers, tallest, worst);
    CHECK(worst < 0.01, "a wall %.2f m from where it is solid", worst);
}

}   // namespace

int main(int argc, char** argv) {
    static const check::Test TESTS[] = {
        {"every_face_looks_out", everyFaceLooksOut},
        {"the_wheels_stand_on_the_ground", theWheelsStandOnTheGround},
        {"the_rings_shape_is_the_cores", theRingsShapeIsTheCores},
        {"the_ground_is_the_sphere", theGroundIsTheSphere},
        {"the_towers_stand_where_they_are_solid", theTowersStandWhereTheyAreSolid},
        {"a_file_reads_as_it_was_written", aFileReadsAsItWasWritten},
        {"a_spoilt_file_is_refused", aSpoiltFileIsRefused},
    };
    return check::main(TESTS, argc, argv);
}
