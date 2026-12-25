// Shapes.h - solid shapes made by code, and shapes read from a file: what an engine with no assets has to draw.
//
// Plain ones, from the core's own numbers (orbit_core.h's OC_RING_*, OC_HUB_* and OC_DECK_*, the gear's contacts), so
// that whatever else is missing the craft stands on its wheels, the floor is where the core's floor is, and the port is
// where the probe goes; the ground, as it is seen from over one of its points; the runway. And the page's own craft and
// Ring, exported to .glb files by flight/orbit/unreal/tools/export-shapes.mjs, read here without the engine's importer.
//
// Every Shape is in its actor's own axes, in centimetres, its triangles wound so that cross(b - a, c - a), worked out in
// components, points out of the face. The engine takes the other side for the front, so it is given each of them turned
// over (Private/RtrShapes.cpp). MIT.
#pragma once

#include "Api.h"
#include "Maths.h"
#include "Readouts.h"

#include <string>
#include <vector>

namespace rtr {

struct Vec2 {
    double x = 0, y = 0;
};

struct Shape {
    std::string name;
    std::string node;             // in a file: the node it hangs from, which for the page's craft is one of its bones (Rig.h)
    std::vector<Vec3> at;         // cm
    std::vector<Vec3> normal;     // unit
    std::vector<Vec2> uv;
    std::vector<int> triangles;   // three to a triangle
    Vec3 colour{0.5, 0.5, 0.5};   // linear
    double roughness = 0.6, metallic = 0;
    double alpha = 1;             // under 1, it is to be seen through: glass
    Vec3 glow;                    // light of its own, linear
};

// The Earth's sphere from over one of its points, which is the origin, Z up: fine near it and coarser as it goes round,
// so that one mesh serves from the runway to orbit. The sphere looks the same from everywhere, so it is moved and never
// remade.
RTR_API Shape groundShape(int around = 160);
// How far the ground's flat facets lie under the sphere at worst, m, out to `arc` m from the origin.
RTR_API double groundSag(double arc, int around = 160);

// KDFW 17C/35C on the sphere, and its paint: the origin the 17C end, axes the site's.
RTR_API std::vector<Shape> runwayShapes();
// The downtowns' towers, where the core has them solid: about the same origin as the runway.
RTR_API std::vector<Shape> towerShapes(const Snapshot& s);

RTR_API std::vector<Shape> plainCraft();
// The parts that turn with the Ring; `open`: with no roof, and a yoke at each spoke's end (orbit_ring_air.h).
RTR_API std::vector<Shape> plainRing(bool open);
// The solar mast and its arrays, which do not: the arrays apart (they tilt), about the origin, their spars along X.
RTR_API std::vector<Shape> plainMast();
RTR_API std::vector<Shape> plainWings();

// A cone along -X from its base at the origin, 1 m long and 1 m in radius at its mouth: a plume, stretched to its size.
RTR_API Shape coneShape(int around = 24);
RTR_API Shape ballShape(double radiusM, int around = 48);

// The parts of a binary glTF file's scene, each with its material's colours; places as toMesh has them (Frames.h). False,
// and why, for what is not one or holds what this does not read (it reads what the exporter writes: triangles, floats, no
// animation, no compression).
RTR_API bool readGlb(const unsigned char* bytes, size_t size, std::vector<Shape>* shapes, std::string* why);

// Turned inside out: every triangle the other way round, as the engine wants them.
RTR_API void turnOut(Shape* s);

// ---- the same as lines, for a debug drawing ----
struct Line {
    Vec3 a, b;            // cm, in its actor's axes
    unsigned rgb = 0xffffff;
};
RTR_API std::vector<Line> craftLines();
RTR_API std::vector<Line> ringLines(bool open);
RTR_API std::vector<Line> fieldLines();

}   // namespace rtr
