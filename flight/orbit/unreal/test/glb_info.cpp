// glb_info - what the plugin's own reader (Bridge/Shapes.h, readGlb) makes of a .glb file: a line for each shape and one
// for the whole, for test/export.test.mjs to hold to the core's numbers. Metres, in the actor's axes. MIT.
//
//     rtr_glb_info <file.glb> ...

#include "Bridge/Shapes.h"

#include "Bridge/Readouts.h"

#include <cstdio>
#include <fstream>
#include <iterator>

int main(int argc, char** argv) {
    int bad = 0;
    for (int i = 1; i < argc; ++i) {
        std::ifstream in(argv[i], std::ios::binary);
        const std::string bytes((std::istreambuf_iterator<char>(in)), std::istreambuf_iterator<char>());
        std::vector<rtr::Shape> shapes;
        std::string why;
        if (!rtr::readGlb((const unsigned char*)bytes.data(), bytes.size(), &shapes, &why)) { std::printf("{\"file\": \"%s\", \"why\": \"%s\"}\n", argv[i], why.c_str()); ++bad; continue; }
        rtr::Vec3 low{1e300, 1e300, 1e300}, high{-1e300, -1e300, -1e300};
        double rim = 0;
        size_t points = 0, triangles = 0, inward = 0;
        for (const rtr::Shape& s : shapes) {
            for (rtr::Vec3 p : s.at) {
                low = {std::fmin(low.x, p.x), std::fmin(low.y, p.y), std::fmin(low.z, p.z)};
                high = {std::fmax(high.x, p.x), std::fmax(high.y, p.y), std::fmax(high.z, p.z)};
                rim = std::fmax(rim, std::hypot(p.x, p.y));
            }
            size_t in_ = 0;
            for (size_t t = 0; t + 2 < s.triangles.size(); t += 3) {
                const size_t a = (size_t)s.triangles[t], b = (size_t)s.triangles[t + 1], c = (size_t)s.triangles[t + 2];
                if (dot(cross(s.at[b] - s.at[a], s.at[c] - s.at[a]), s.normal[a] + s.normal[b] + s.normal[c]) < 0) ++in_;
            }
            std::printf("{\"shape\": \"%s\", \"points\": %zu, \"triangles\": %zu, \"inward\": %zu, \"colour\": [%.4f, %.4f, %.4f], \"roughness\": %.3f, \"metallic\": %.3f, \"alpha\": %.2f}\n", s.name.c_str(), s.at.size(), s.triangles.size() / 3, in_, s.colour.x, s.colour.y, s.colour.z, s.roughness, s.metallic, s.alpha);
            points += s.at.size();
            triangles += s.triangles.size() / 3;
            inward += in_;
        }
        std::printf("{\"file\": \"%s\", \"shapes\": %zu, \"points\": %zu, \"triangles\": %zu, \"inward\": %zu, \"low\": [%.4f, %.4f, %.4f], \"high\": [%.4f, %.4f, %.4f], \"rim\": %.4f}\n", argv[i], shapes.size(), points, triangles, inward,
                    low.x / 100, low.y / 100, low.z / 100, high.x / 100, high.y / 100, high.z / 100, rim / 100);
    }
    return bad ? 1 : 0;
}
