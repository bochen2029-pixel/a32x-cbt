// preview - what the plugin tells an engine to draw, drawn here without one: the desk's Picture, the shapes made by code
// (or the page's, exported), the lines and the marks, on a plain software canvas. For looking at: whether the craft is in
// the picture, the right way up and not in a mirror, the Ring where it should be, no face missing. The projection, the
// axes are Unreal's (Bridge/Frames.h), and a triangle's front is the side its normals are on (Bridge/Shapes.h);
// the light is a sum and the sky a colour, and neither is what Unreal's will look like. MIT.
//
//     rtr_preview <folder> [<a folder with craft.glb, ring.glb ...>]       writes a .ppm for each scene

#include "Bridge/Desk.h"
#include "Bridge/Shapes.h"

#include <algorithm>
#include <cstdio>
#include <fstream>
#include <iterator>

using namespace rtr;

namespace {

constexpr int W = 960, H = 540;

struct Canvas {
    std::vector<float> depth = std::vector<float>(W * H, 0.f);   // one over the way ahead, so nought is for ever
    std::vector<Vec3> colour = std::vector<Vec3>(W * H);
    Pose eye;
    Vec3 sun;
    double scale = W / 2.0;   // 90 degrees across

    Vec3 toEye(Vec3 p) const { return rotate(conj(eye.turn), p - eye.at); }
    void dot_(int x, int y, double inverse, Vec3 c, double bias = 1) {
        if (x < 0 || y < 0 || x >= W || y >= H) return;
        const size_t i = (size_t)(y * W + x);
        if (inverse * bias < (double)depth[i]) return;
        depth[i] = (float)inverse;
        colour[i] = c;
    }
    void triangle(const Vec3 v[3], Vec3 c) {
        double sx[3], sy[3], iz[3];
        for (int k = 0; k < 3; ++k) { iz[k] = 1 / v[k].x; sx[k] = W / 2.0 + scale * v[k].y * iz[k]; sy[k] = H / 2.0 - scale * v[k].z * iz[k]; }
        const double area = (sx[1] - sx[0]) * (sy[2] - sy[0]) - (sx[2] - sx[0]) * (sy[1] - sy[0]);
        if (area <= 0) return;   // its back: the corners go round the other way on the screen, whose y is down
        const int x0 = std::max(0, (int)std::floor(std::min({sx[0], sx[1], sx[2]}))), x1 = std::min(W - 1, (int)std::ceil(std::max({sx[0], sx[1], sx[2]})));
        const int y0 = std::max(0, (int)std::floor(std::min({sy[0], sy[1], sy[2]}))), y1 = std::min(H - 1, (int)std::ceil(std::max({sy[0], sy[1], sy[2]})));
        for (int y = y0; y <= y1; ++y) for (int x = x0; x <= x1; ++x) {
            const double px = x + 0.5, py = y + 0.5;
            const double a = ((sx[1] - px) * (sy[2] - py) - (sx[2] - px) * (sy[1] - py)) / area, b = ((sx[2] - px) * (sy[0] - py) - (sx[0] - px) * (sy[2] - py)) / area, g = 1 - a - b;
            if (a < 0 || b < 0 || g < 0) continue;
            dot_(x, y, a * iz[0] + b * iz[1] + g * iz[2], c);
        }
    }
    void draw(const std::vector<Shape>& shapes, Pose at, Vec3 stretch = {1, 1, 1}, bool glows = false) {
        for (const Shape& s : shapes) {
            if (s.alpha < 0.99) continue;
            std::vector<Vec3> p(s.at.size());
            for (size_t i = 0; i < p.size(); ++i) p[i] = toEye(at.at + rotate(at.turn, Vec3{s.at[i].x * stretch.x, s.at[i].y * stretch.y, s.at[i].z * stretch.z}));
            for (size_t t = 0; t + 2 < s.triangles.size(); t += 3) {
                const size_t k[3] = {(size_t)s.triangles[t], (size_t)s.triangles[t + 1], (size_t)s.triangles[t + 2]};
                const Vec3 n = rotate(at.turn, unit(s.normal[k[0]] + s.normal[k[1]] + s.normal[k[2]]));
                const Vec3 c = glows ? s.colour : s.colour * (0.12 + 0.95 * std::fmax(0, dot(n, sun))) + s.glow * 0.5;
                // cut at 20 cm ahead of the eye
                Vec3 in[4];
                int m = 0;
                for (int i = 0; i < 3; ++i) {
                    const Vec3 a = p[k[i]], b = p[k[(i + 1) % 3]];
                    if (a.x > 20) in[m++] = a;
                    if ((a.x > 20) != (b.x > 20)) in[m++] = mix(a, b, (20 - a.x) / (b.x - a.x));
                }
                for (int i = 2; i < m; ++i) { const Vec3 v[3] = {in[0], in[i - 1], in[i]}; triangle(v, c); }
            }
        }
    }
    void lines(const std::vector<Line>& ls, Pose at) {
        for (const Line& l : ls) {
            Vec3 a = toEye(at.at + rotate(at.turn, l.a)), b = toEye(at.at + rotate(at.turn, l.b));
            if (a.x <= 20 && b.x <= 20) continue;
            if (a.x <= 20) a = mix(a, b, (20 - a.x) / (b.x - a.x));
            if (b.x <= 20) b = mix(b, a, (20 - b.x) / (a.x - b.x));
            const double x0 = W / 2.0 + scale * a.y / a.x, y0 = H / 2.0 - scale * a.z / a.x, x1 = W / 2.0 + scale * b.y / b.x, y1 = H / 2.0 - scale * b.z / b.x;
            const double n = std::ceil(std::fmin(4000, std::fmax(std::fabs(x1 - x0), std::fabs(y1 - y0)))) + 1;
            const Vec3 c = Vec3{(double)(l.rgb >> 16 & 255), (double)(l.rgb >> 8 & 255), (double)(l.rgb & 255)} * (1 / 255.0);
            for (double i = 0; i <= n; ++i) dot_((int)(x0 + (x1 - x0) * i / n), (int)(y0 + (y1 - y0) * i / n), (1 / a.x) + (1 / b.x - 1 / a.x) * i / n, c, 1.02);
        }
    }
    void mark(const Mark& m, Vec3 c, int size) {
        if (!m.shown) return;
        const Vec3 p = toEye(m.at);
        if (p.x <= 0) return;
        const int x = (int)(W / 2.0 + scale * p.y / p.x), y = (int)(H / 2.0 - scale * p.z / p.x);
        for (int i = -size; i <= size; ++i) { const int j = size - std::abs(i); dot_(x + i, y + j, 1e30, c); dot_(x + i, y - j, 1e30, c); }
    }
    void save(const std::string& path) const {
        std::ofstream f(path, std::ios::binary);
        f << "P6\n" << W << " " << H << "\n255\n";
        for (Vec3 c : colour) for (double v : {c.x, c.y, c.z}) { v = clamp(v, 0, 1); f.put((char)(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * std::pow(v, 1 / 2.4) - 0.055))); }
    }
};

std::vector<Shape> load(const std::string& folder, const char* name) {
    std::vector<Shape> s;
    if (folder.empty()) return s;
    std::ifstream in(folder + "/" + name, std::ios::binary);
    const std::string b((std::istreambuf_iterator<char>(in)), std::istreambuf_iterator<char>());
    std::string why;
    if (!readGlb((const unsigned char*)b.data(), b.size(), &s, &why)) std::printf("%s: %s\n", name, why.c_str());
    return s;
}

}   // namespace

int main(int argc, char** argv) {
    if (argc < 2) { std::printf("rtr_preview <folder to write to> [<folder of .glb files>]\n"); return 2; }
    const std::string out = argv[1], glb = argc > 2 ? argv[2] : "";
    std::string why;
    Link link(Flight::claim(&why), false);
    Options o;
    o.still = Still::Near;
    Desk desk(&link, o);

    std::vector<Shape> hull, gear, page = load(glb, "craft.glb"), band = load(glb, "ring.glb"), mast = load(glb, "mast.glb"), arrays = load(glb, "arrays.glb");
    std::vector<Shape> bones[BONES];   // the page's craft, by its moving parts
    for (const Shape& s : page) { const int k = boneNamed(s.node.c_str()); if (k >= 0) bones[k].push_back(s); }
    if (page.empty()) for (const Shape& s : plainCraft()) (s.name == "gear" || s.name == "tyres" ? gear : hull).push_back(s);
    if (band.empty()) band = plainRing(false);
    else for (const Shape& s : plainRing(false)) if (s.name == "pads" || s.name == "key") band.push_back(s);   // as RtrRing.cpp does
    if (mast.empty()) mast = plainMast();
    if (arrays.empty()) arrays = plainWings();
    const std::vector<Shape> open = plainRing(true), ground = {groundShape()}, field = runwayShapes(), moon = {ballShape(MOON_M)};
    Shape cone = coneShape();
    cone.colour = {0.55, 0.75, 1.0};
    const std::vector<Line> craftL = craftLines(), ringL = ringLines(false), fieldL = fieldLines();

    const auto shoot = [&](const char* name) {
        const Picture& p = desk.frame(1.0 / 60, {});
        Canvas c;
        c.eye = p.camera;
        c.sun = p.sun;
        const double air = std::exp(-p.height / 9000) * clamp(0.15 + p.sun.z * 2, 0.02, 1);
        for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) {   // a sky that thins with height, by the way each pixel looks
            const Vec3 d = unit(rotate(c.eye.turn, Vec3{c.scale, x + 0.5 - W / 2.0, H / 2.0 - y - 0.5}));
            c.colour[(size_t)(y * W + x)] = Vec3{0.12, 0.25, 0.6} * air * (1.2 - 0.8 * clamp(d.z, 0, 1));
        }
        c.draw(moon, p.moon);
        c.draw(ground, p.ground);
        c.draw(field, {p.field, {}});
        c.draw(p.open ? open : band, p.ring);
        c.draw(mast, p.mast);
        for (const Pose& a : p.arrays) c.draw(arrays, {p.mast.at + rotate(p.mast.turn, a.at), p.mast.turn * a.turn});
        if (p.craftShown) {
            c.draw(hull, p.craft);
            if (p.gearDown) c.draw(gear, p.craft);
            for (int k = 0; k < BONES; ++k) c.draw(bones[k], {p.craft.at + rotate(p.craft.turn, p.bones[k].at), p.craft.turn * p.bones[k].turn});
            if (p.plume.throttle > 0.01) for (const PlumePlace& a : p.plumes) c.draw({cone}, {p.craft.at + rotate(p.craft.turn, a.at.at), p.craft.turn * a.at.turn}, a.stretch, true);
            if (p.sketch) c.lines(craftL, p.craft);
        }
        if (p.sketch) { c.lines(ringL, p.ring); if (p.height < 2e5) c.lines(fieldL, {p.field, {}}); }
        c.mark(p.way, {0.3, 1, 0.5}, 9);
        c.mark(p.station, {0.55, 0.65, 0.75}, 8);
        c.mark(p.director, {1, 0.3, 0.9}, 13);
        c.mark(p.port, {1, 0.72, 0.25}, 6);
        c.mark(p.pad, {1, 0.72, 0.25}, 6);
        c.save(out + "/" + name + ".ppm");
        std::printf("%-12s %s | %s\n", name, p.status.line.c_str(), p.lines.size() > 1 ? p.lines[1].c_str() : "");
    };
    const auto until = [&](double t, double warp = 10) { desk.setWarp(warp); for (int i = 0; i < 400000 && desk.last().now.out[OC_T] < t; ++i) desk.frame(1.0 / 60, {}); desk.setWarp(1); desk.frame(1.0 / 60, {}); };
    const auto scene = [&](int which) { desk.scene(which); for (int i = 0; i < 90; ++i) desk.frame(1.0 / 60, {}); };

    until(5);
    shoot("runway");
    until(36);
    shoot("roll");
    until(52);
    shoot("climb");
    until(100);
    desk.press(Press::Lines);
    shoot("high");
    scene(OC_SCENE_ORBIT);
    shoot("orbit");
    scene(OC_SCENE_PORT);
    shoot("port");
    scene(OC_SCENE_HOVER);
    shoot("hover");
    scene(OC_SCENE_DECK);
    shoot("deck");
    scene(OC_SCENE_FINAL);
    shoot("final");
    scene(OC_SCENE_RUNWAY);
    desk.setView(View::Cockpit);
    until(5);
    shoot("cockpit");
    return 0;
}
