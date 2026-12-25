// Glb.cpp - reads the .glb files that flight/orbit/unreal/tools/export-shapes.mjs writes (Bridge/Shapes.h, readGlb).
//
// A binary glTF 2.0 file is a header, a piece of JSON that says where things are, and a piece of bytes that holds them
// (the Khronos Group's specification, glTF 2.0, section 4.4: read as a format, nothing copied). This reads as much of it
// as that tool writes, checks every index and length before it is used, and refuses the rest with a reason. MIT.

#include "Bridge/Shapes.h"

#include "Bridge/Frames.h"

#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <utility>

#include "../Quiet.h"

namespace rtr {

namespace {

// ---- as much of JSON as there is, into a tree ----

struct Json {
    enum Kind { Null, Bool, Number, Text, List, Object } kind = Null;
    double number = 0;
    std::string text;
    std::vector<Json> list;                             // a List's, or an Object's values
    std::vector<std::string> keys;                      // an Object's, in step with list

    const Json& operator[](const char* key) const {
        static const Json none;
        if (kind == Object) for (size_t i = 0; i < keys.size(); ++i) if (keys[i] == key) return list[i];
        return none;
    }
    const Json& at(size_t i) const {
        static const Json none;
        return kind == List && i < list.size() ? list[i] : none;
    }
    bool is() const { return kind != Null; }
    double num(double otherwise) const { return kind == Number ? number : otherwise; }
    int whole(int otherwise) const { return kind == Number && number >= -2147483648.0 && number <= 2147483647.0 ? (int)number : otherwise; }
};

class Reader {
public:
    Reader(const char* s, size_t n) : p_(s), end_(s + n) {}
    bool read(Json* j) { return value(j, 0) && (space(), p_ == end_); }

private:
    void space() { while (p_ < end_ && (*p_ == ' ' || *p_ == '\n' || *p_ == '\r' || *p_ == '\t' || *p_ == '\0')) ++p_; }
    bool take(char c) { space(); if (p_ >= end_ || *p_ != c) return false; ++p_; return true; }
    bool word(const char* w) {
        const size_t n = std::strlen(w);
        if ((size_t)(end_ - p_) < n || std::memcmp(p_, w, n) != 0) return false;
        p_ += n;
        return true;
    }
    bool string(std::string* s) {
        if (!take('"')) return false;
        while (p_ < end_ && *p_ != '"') {
            if (*p_ == '\\') {
                if (++p_ >= end_) return false;
                switch (*p_) {
                case 'n': s->push_back('\n'); break;
                case 't': s->push_back('\t'); break;
                case 'r': s->push_back('\r'); break;
                case 'b': case 'f': break;
                case 'u': if (end_ - p_ < 5) return false; p_ += 4; s->push_back('?'); break;   // a name's odd letter: shown as one
                default: s->push_back(*p_); break;
                }
                ++p_;
            } else s->push_back(*p_++);
        }
        return p_++ < end_;
    }
    bool value(Json* j, int depth) {
        if (depth > 32) return false;
        space();
        if (p_ >= end_) return false;
        if (*p_ == '{') {
            ++p_;
            j->kind = Json::Object;
            if (take('}')) return true;
            do {
                std::string key;
                Json v;
                if (!string(&key) || !take(':') || !value(&v, depth + 1)) return false;
                j->keys.push_back(std::move(key));
                j->list.push_back(std::move(v));
            } while (take(','));
            return take('}');
        }
        if (*p_ == '[') {
            ++p_;
            j->kind = Json::List;
            if (take(']')) return true;
            do {
                Json v;
                if (!value(&v, depth + 1)) return false;
                j->list.push_back(std::move(v));
            } while (take(','));
            return take(']');
        }
        if (*p_ == '"') { j->kind = Json::Text; return string(&j->text); }
        if (word("true")) { j->kind = Json::Bool; j->number = 1; return true; }
        if (word("false")) { j->kind = Json::Bool; return true; }
        if (word("null")) return true;
        std::string n;
        while (p_ < end_ && (std::strchr("+-.eE", *p_) || (*p_ >= '0' && *p_ <= '9')) && n.size() < 40) n.push_back(*p_++);
        if (n.empty()) return false;
        char* stop = nullptr;
        j->kind = Json::Number;
        j->number = std::strtod(n.c_str(), &stop);
        return *stop == '\0';
    }

    const char* p_;
    const char* end_;
};

std::uint32_t u32(const unsigned char* p) { return (std::uint32_t)p[0] | (std::uint32_t)p[1] << 8 | (std::uint32_t)p[2] << 16 | (std::uint32_t)p[3] << 24; }

// ---- numbers out of the file's bytes ----

struct File {
    Json json;
    const unsigned char* bytes = nullptr;
    size_t size = 0;
    std::string* why = nullptr;

    bool no(const std::string& reason) const {
        if (why) *why = reason;
        return false;
    }

    // An accessor's elements, `want` numbers to each, as doubles.
    bool numbers(int accessor, int want, std::vector<double>* out) const {
        const Json& a = json["accessors"].at((size_t)(accessor < 0 ? 1 << 30 : accessor));
        const std::string name = "accessor " + std::to_string(accessor);
        if (!a.is()) return no(name + " is not there");
        if (a["sparse"].is()) return no(name + " is sparse, which this does not read");
        const std::string& type = a["type"].text;
        const int has = type == "SCALAR" ? 1 : type == "VEC2" ? 2 : type == "VEC3" ? 3 : type == "VEC4" ? 4 : 0;
        if (has < want) return no(name + " is " + type);
        const int component = a["componentType"].whole(0), count = a["count"].whole(-1);
        const int width = component == 5126 || component == 5125 ? 4 : component == 5123 ? 2 : component == 5121 ? 1 : 0;
        if (!width || count < 0) return no(name + " holds numbers this does not read");
        const Json& v = json["bufferViews"].at((size_t)a["bufferView"].whole(1 << 30));
        if (!v.is() || v["buffer"].whole(0) != 0) return no(name + " has no bytes in the file");
        const double begin = v["byteOffset"].num(0) + a["byteOffset"].num(0), stride = v["byteStride"].num(has * width);
        if (begin < 0 || stride < has * width || begin + stride * (count - 1) + has * width > (double)size || (count > 0 && begin + has * width > (double)size)) return no(name + " runs past the end of the file");
        out->clear();
        out->reserve((size_t)count * (size_t)want);
        for (int i = 0; i < count; ++i) for (int k = 0; k < want; ++k) {
            const unsigned char* p = bytes + (size_t)begin + (size_t)stride * (size_t)i + (size_t)(k * width);
            if (component == 5126) {
                const std::uint32_t bits = u32(p);
                float f;
                std::memcpy(&f, &bits, 4);
                if (!std::isfinite(f)) return no(name + " holds something that is no number");
                out->push_back((double)f);
            } else out->push_back(width == 4 ? (double)u32(p) : width == 2 ? (double)(p[0] | p[1] << 8) : (double)p[0]);
        }
        return true;
    }
};

struct Place {   // a node's, and all its parents', as three columns and a shift: right-handed, y up, metres
    Vec3 x{1, 0, 0}, y{0, 1, 0}, z{0, 0, 1}, at;
    Vec3 turn(Vec3 v) const { return x * v.x + y * v.y + z * v.z; }
};

bool placeOf(const Json& n, const Place& parent, Place* out) {
    Place own;
    const Json& m = n["matrix"];
    if (m.is()) {
        double v[16];
        for (size_t i = 0; i < 16; ++i) v[i] = m.at(i).num(NAN);
        own = {{v[0], v[1], v[2]}, {v[4], v[5], v[6]}, {v[8], v[9], v[10]}, {v[12], v[13], v[14]}};
    } else {
        const Json &t = n["translation"], &r = n["rotation"], &s = n["scale"];
        const Quat q = r.is() ? unit(Quat{r.at(3).num(1), r.at(0).num(0), r.at(1).num(0), r.at(2).num(0)}) : Quat{};
        own.x = rotate(q, {1, 0, 0}) * (s.is() ? s.at(0).num(1) : 1);
        own.y = rotate(q, {0, 1, 0}) * (s.is() ? s.at(1).num(1) : 1);
        own.z = rotate(q, {0, 0, 1}) * (s.is() ? s.at(2).num(1) : 1);
        if (t.is()) own.at = {t.at(0).num(0), t.at(1).num(0), t.at(2).num(0)};
    }
    *out = {parent.turn(own.x), parent.turn(own.y), parent.turn(own.z), parent.at + parent.turn(own.at)};
    return std::isfinite(length(out->x) + length(out->y) + length(out->z) + length(out->at));
}

bool part(const File& f, const std::string& node, const Json& mesh, const Json& p, const Place& place, std::vector<Shape>* shapes) {
    if (p["mode"].whole(4) != 4) return f.no("a part that is not triangles");
    if (p["extensions"].is()) return f.no("a compressed part");
    std::vector<double> at, normal, uv, index;
    const Json& a = p["attributes"];
    if (!f.numbers(a["POSITION"].whole(-1), 3, &at)) return false;
    if (a["NORMAL"].is() && !f.numbers(a["NORMAL"].whole(-1), 3, &normal)) return false;
    if (a["TEXCOORD_0"].is() && !f.numbers(a["TEXCOORD_0"].whole(-1), 2, &uv)) return false;
    const size_t n = at.size() / 3;
    if (!normal.empty() && normal.size() != at.size()) return f.no("normals for some of a part's points");
    if (!uv.empty() && uv.size() != n * 2) return f.no("texture places for some of a part's points");
    if (p["indices"].is()) { if (!f.numbers(p["indices"].whole(-1), 1, &index)) return false; }
    else for (size_t i = 0; i < n; ++i) index.push_back((double)i);
    if (index.size() % 3) return f.no("a triangle with too few corners");

    Shape s;
    const Json& m = f.json["materials"].at((size_t)p["material"].whole(1 << 30));
    s.node = node;
    s.name = m["name"].kind == Json::Text ? m["name"].text : mesh["name"].text;
    const Json &pbr = m["pbrMetallicRoughness"], &colour = pbr["baseColorFactor"], &glow = m["emissiveFactor"];
    s.colour = colour.is() ? Vec3{colour.at(0).num(1), colour.at(1).num(1), colour.at(2).num(1)} : Vec3{0.8, 0.8, 0.8};
    if (m["alphaMode"].text == "BLEND") s.alpha = colour.at(3).num(1);
    s.roughness = pbr["roughnessFactor"].num(1);
    s.metallic = pbr["metallicFactor"].num(m.is() ? 1 : 0);
    if (glow.is()) s.glow = Vec3{glow.at(0).num(0), glow.at(1).num(0), glow.at(2).num(0)} * m["extensions"]["KHR_materials_emissive_strength"]["emissiveStrength"].num(1);

    s.at.reserve(n);
    for (size_t i = 0; i < n; ++i) {
        s.at.push_back(toMesh(place.at + place.turn({at[i * 3], at[i * 3 + 1], at[i * 3 + 2]})));
        // a normal goes by the turn alone; the exporter's nodes are not stretched one way more than another
        s.normal.push_back(normal.empty() ? Vec3{} : unit(dirToMesh(place.turn({normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]}))));
        s.uv.push_back(uv.empty() ? Vec2{} : Vec2{uv[i * 2], uv[i * 2 + 1]});
    }
    // the way to Unreal's axes is a mirror, which turns every triangle over: so they are taken the other way round, but
    // for a node that is a mirror itself
    const bool mirror = dot(cross(place.x, place.y), place.z) < 0;
    s.triangles.reserve(index.size());
    for (size_t i = 0; i < index.size(); i += 3) {
        int v[3];
        for (size_t k = 0; k < 3; ++k) {
            if (!(index[i + k] < (double)n)) return f.no("a triangle with a corner that is not there");
            v[k] = (int)index[i + k];
        }
        if (!mirror) std::swap(v[1], v[2]);
        s.triangles.insert(s.triangles.end(), {v[0], v[1], v[2]});
        if (normal.empty()) {   // flat: each corner takes its triangles' own
            const Vec3 face = cross(s.at[(size_t)v[1]] - s.at[(size_t)v[0]], s.at[(size_t)v[2]] - s.at[(size_t)v[0]]);
            for (int k : v) s.normal[(size_t)k] = s.normal[(size_t)k] + face;
        }
    }
    if (normal.empty()) for (Vec3& v : s.normal) v = unit(v);
    shapes->push_back(std::move(s));
    return true;
}

bool walk(const File& f, int node, const Place& parent, int depth, std::vector<Shape>* shapes) {
    const Json& n = f.json["nodes"].at((size_t)(node < 0 ? 1 << 30 : node));
    if (!n.is() || depth > 32) return f.no("a node that is not there, or is its own parent");
    Place place;
    if (!placeOf(n, parent, &place)) return f.no("a node nowhere");
    if (n["mesh"].is()) {
        const Json& mesh = f.json["meshes"].at((size_t)n["mesh"].whole(1 << 30));
        if (mesh["primitives"].kind != Json::List) return f.no("a mesh with nothing in it");
        for (const Json& p : mesh["primitives"].list) if (!part(f, n["name"].text, mesh, p, place, shapes)) return false;
    }
    for (const Json& c : n["children"].list) if (!walk(f, c.whole(-1), place, depth + 1, shapes)) return false;
    return true;
}

}   // namespace

bool readGlb(const unsigned char* bytes, size_t size, std::vector<Shape>* shapes, std::string* why) {
    shapes->clear();
    File f;
    f.why = why;
    if (size < 20 || std::memcmp(bytes, "glTF", 4) != 0) return f.no("not a binary glTF file");
    if (u32(bytes + 4) != 2) return f.no("glTF of a version other than 2");
    if (u32(bytes + 8) != size) return f.no("the file is " + std::to_string(size) + " bytes and says it is " + std::to_string(u32(bytes + 8)));
    size_t at = 12;
    std::string json;
    while (at + 8 <= size) {
        const size_t length = u32(bytes + at), kind = u32(bytes + at + 4);
        at += 8;
        if (length > size - at) return f.no("a piece of it runs past its end");
        if (kind == 0x4E4F534A) json.assign((const char*)bytes + at, length);          // JSON
        else if (kind == 0x004E4942 && !f.bytes) { f.bytes = bytes + at; f.size = length; }   // BIN
        at += length;
    }
    if (json.empty() || !Reader(json.data(), json.size()).read(&f.json)) return f.no("its JSON does not read");
    const std::vector<Json>& needs = f.json["extensionsRequired"].list;
    if (!needs.empty()) return f.no("it needs " + needs[0].text + ", which this does not read");
    const Json& scene = f.json["scenes"].at((size_t)f.json["scene"].whole(0));
    if (!scene.is()) return f.no("no scene in it");
    for (const Json& n : scene["nodes"].list) if (!walk(f, n.whole(-1), Place{}, 0, shapes)) { shapes->clear(); return false; }
    if (shapes->empty()) return f.no("no shapes in it");
    return true;
}

}   // namespace rtr
