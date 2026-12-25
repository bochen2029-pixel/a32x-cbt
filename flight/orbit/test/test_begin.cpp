// A flight begun anywhere (orbit_scene.h, oc_begin): for a host with an Earth of its own. What is held: the craft is where it
// was asked for and stays up there with nobody's hands on it; it stands on a host's hill and takes off from it; what cannot be
// is refused and nothing has changed; nothing of this Earth's own is left in the way, and all of it is back with the next
// flight from the runway. Run one by name or all; ctest runs each line below that reads "// TEST: <name>". MIT.
//
// TEST: holds_itself_up_anywhere
// TEST: stands_on_a_hosts_hill_and_leaves_it
// TEST: refuses_what_cannot_be
// TEST: nothing_of_this_earths_in_the_way
// TEST: thrown_over_the_air
// TEST: the_same_every_time

#include "../core/internal.h"
#include "../core/orbit_core.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_range.h"
#include "../core/orbit_scene.h"
#include "../core/orbit_sea.h"
#include "../core/orbit_skyline.h"
#include "../core/orbit_tv.h"

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <initializer_list>
#include <limits>

namespace {

int failures = 0;

#define CHECK(cond, ...)                                                   \
    do {                                                                   \
        if (!(cond)) {                                                     \
            std::printf("  FAIL %s:%d: %s — ", __FILE__, __LINE__, #cond); \
            std::printf(__VA_ARGS__);                                      \
            std::printf("\n");                                             \
            ++failures;                                                    \
        }                                                                  \
    } while (0)

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C, docs/provenance.md 1f
double get(int i) { return oc_out()[i]; }

struct Dice {   // SplitMix64: the same places on every machine
    std::uint64_t s;
    explicit Dice(std::uint64_t seed) : s(seed * 0x9E3779B97F4A7C15ull + 1) {}
    double operator()(double lo, double hi) {
        std::uint64_t z = (s += 0x9E3779B97F4A7C15ull);
        z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull;
        z = (z ^ (z >> 27)) * 0x94D049BB133111EBull;
        return lo + (hi - lo) * (double)((z ^ (z >> 31)) >> 11) / 9007199254740992.0;
    }
};

double apart(double a, double b) { return std::fabs(std::remainder(a - b, 360)); }

// Everywhere, the poles and the date line with it, heavy and light, slow and fast: what is taken flies on as it was put.
void holdsItselfUpAnywhere() {
    Dice d(7);
    int flown = 0, refused = 0, weak = 0;
    double sank = 0, slowed = 0, turned = 0, off = 0;
    for (int i = 0; i < 160; ++i) {
        const double lat = i == 0 ? 90 : i == 1 ? -90 : std::asin(d(-1, 1)) / oc::D2R, lon = i == 2 ? 180 : i == 3 ? -180 : d(-180, 180), hdg = d(0, 360);
        const double h = i % 2 ? d(100, 3000) : d(3000, 18000), v = d(60, 600), prop = d(0, 30000);
        if (!oc_begin(lat, lon, hdg, h, v, prop)) { ++refused; continue; }
        ++flown;
        const auto place = [&] { const oc::V3 r = oc::g.r; const double up = oc::norm(r), t = oc::timeOf(oc::g);
            return oc::V3{std::asin(r.z / up) / oc::D2R, (std::atan2(r.y, r.x) - oc::WE * t) / oc::D2R, up - oc::RE}; };
        const oc::V3 p = place();
        off = std::fmax(off, std::fmax(std::fabs(p.x - lat), (90 - std::fabs(lat)) > 1e-6 ? apart(p.y, lon) : 0));
        CHECK(std::fabs(p.z - h) < 1e-3 && std::fabs(get(OC_TAS) - v) < 0.05 && get(OC_GEAR) < 0.5 && get(OC_T) == 0 && get(OC_AUTO) == OC_AUTO_OFF, "start %d: %.3f m for %.3f, %.2f m/s for %.2f", i, p.z, h, get(OC_TAS), v);
        if (std::fabs(lat) < 89) CHECK(apart(get(OC_HDG_DEG), hdg) < 0.1, "start %d: heading %.2f for %.2f", i, get(OC_HDG_DEG), hdg);
        const bool keeps = get(OC_THROTTLE) < 0.99;   // the drive can hold that speed there
        const double hdg0 = get(OC_HDG_DEG);
        oc_step(50 * 10);
        sank = std::fmax(sank, std::fabs(place().z - h));
        if (keeps) slowed = std::fmax(slowed, std::fabs(get(OC_TAS) / v - 1)); else ++weak;
        if (std::fabs(lat) < 85) turned = std::fmax(turned, apart(get(OC_HDG_DEG), hdg0));
        CHECK(!(get(OC_CRASHED) > 0), "start %d crashed: %.0f m, %.0f m/s, %.0f kg", i, h, v, prop);
    }
    std::printf("  %d starts flown for ten seconds with no hands, %d refused: at the most %.1f m off their height, %.2f %% off their speed (%d too fast there for the drive), %.2f degrees off their heading; %.1e degrees off their place\n", flown, refused, sank, slowed * 100, weak, turned, off);
    CHECK(flown > 100 && refused > 5, "%d flown and %d refused ask nothing", flown, refused);
    CHECK(sank < 25 && slowed < 0.03 && turned < 1 && off < 1e-9, "not as it was put");
}

double tableLand(double lat, double, void* who) { ++*static_cast<int*>(who); return lat > 39 ? 1609 : 0; }

void standsOnAHostsHillAndLeavesIt() {
    int asked = 0;
    oc_ground_by(tableLand, &asked, 1609);
    for (double lat : {39.8, -33.9}) {
        const double hill = lat > 39 ? 1609 : 0;
        CHECK(oc_begin(lat, 12.5, 77, 500, 0, 15000) == 1, "refused to stand");
        oc_step(250);
        const double stands = get(OC_ALT) - hill;
        CHECK(get(OC_ON_GROUND) > 0.5 && !(get(OC_CRASHED) > 0) && std::fabs(stands - 2.95) < 0.1, "%.0f m up, the craft %.2f m over it, crashed %g", hill, stands, get(OC_CRASHED));
        double left = -1;
        for (int i = 0; i < 3000 && get(OC_ALT) - hill < 200; ++i) {   // a minute: the drive wide open, and the nose raised once it has some speed
            oc_controls(get(OC_TAS) > 90 && get(OC_PITCH_DEG) < 14 ? 0.5 : 0, 0, 0, 1, 0, 0, 0, 1, 0);
            oc_step(1);
            if (left < 0 && get(OC_ON_GROUND) < 0.5) left = get(OC_T);
        }
        std::printf("  on ground %.0f m up it stands %.2f m high on its wheels, and by hand it is off after %.1f s\n", hill, stands, left - 5);
        CHECK(get(OC_ALT) - hill >= 200 && !(get(OC_CRASHED) > 0), "it did not get away: %.0f m", get(OC_ALT) - hill);
    }
    CHECK(asked > 1000, "the host was asked %d times", asked);
    oc_ground_by(nullptr, nullptr, 0);
}

void refusesWhatCannotBe() {
    const double nan = std::numeric_limits<double>::quiet_NaN(), inf = std::numeric_limits<double>::infinity();
    const double ASKED[][6] = {
        {nan, 0, 0, 1000, 200, 9000}, {0, inf, 0, 1000, 200, 9000}, {0, 0, nan, 1000, 200, 9000}, {0, 0, 0, inf, 200, 9000}, {0, 0, 0, 1000, nan, 9000}, {0, 0, 0, 1000, 200, nan},
        {91, 0, 0, 1000, 200, 9000}, {0, 0, 0, 1000, -5, 9000}, {0, 0, 0, 1000, 200, -1}, {0, 0, 0, 1000, 200, 30001},
        {0, 0, 0, 10, 200, 9000}, {0, 0, 0, -400, 200, 9000},                     // in the ground, or as good as
        {0, 0, 0, 1000, 30, 9000}, {0, 0, 0, 1000, 55, 30000}, {0, 0, 0, 40000, 300, 30000},   // too slow to be held up, there
    };
    const auto on = [] { oc_step(500); return oc_hash(); };
    oc_reset(LAT, LON, HDG);
    oc_step(4000);
    const unsigned before = oc_hash(), after = on();
    oc_reset(LAT, LON, HDG);
    oc_step(4000);
    for (const auto& a : ASKED) CHECK(oc_begin(a[0], a[1], a[2], a[3], a[4], a[5]) == 0, "taken: %g %g %g, %g m, %g m/s, %g kg", a[0], a[1], a[2], a[3], a[4], a[5]);
    CHECK(oc_hash() == before && oc_towers(nullptr, 0) > 100, "a refusal changed the flight");
    CHECK(on() == after, "the flight went on otherwise than it would have");
    std::printf("  %d refused, and the flight goes on to %08x as if none had been asked\n", (int)(sizeof ASKED / sizeof ASKED[0]), after);
    // and a flight on a host's Earth goes on there: low over where the Range stands on this one
    const auto low = [] { CHECK(oc_begin(OC_RANGE_LAT, OC_RANGE_LON, 90, 60, 130, 5000) == 1, "refused"); };
    low();
    const unsigned there = on();
    low();
    for (const auto& a : ASKED) CHECK(oc_begin(a[0], a[1], a[2], a[3], a[4], a[5]) == 0, "taken on a host's Earth");
    CHECK(on() == there && !(get(OC_CRASHED) > 0) && oc_towers(nullptr, 0) == 0, "refused on a host's Earth, and this one's towers and mountains are back: crashed %g", get(OC_CRASHED));
}

// The towers of the downtown, the trees round the field, the mountains and the sea that moves lie on this Earth, not on a host's; nor has a host this Ring.
void nothingOfThisEarthsInTheWay() {
    oc_reset(LAT, LON, HDG);
    const int stood = oc_towers(nullptr, 0);
    int through = 0;
    double box[200 * OC_TOWER_FIELDS];
    oc_towers(box, 200);
    for (int i = 0; i < stood; ++i) {   // straight through where each of the towers over 60 m is: east, at 40 m
        const double* t = box + i * OC_TOWER_FIELDS;
        if (t[OC_TOWER_TALL] < 60) continue;
        const double lat = LAT + t[OC_TOWER_NORTH] / 111195, lon = LON + (t[OC_TOWER_EAST] - 300) / (111195 * std::cos(LAT * oc::D2R));
        CHECK(oc_begin(lat, lon, 90, 40, 130, 5000) == 1, "refused");
        oc_guard(1);
        double flew = 0;
        for (int k = 0; k < 250; ++k) { oc_step(1); flew += oc_guard_out()[OC_GUARD_FLYING] > 0.5; }
        CHECK(!(get(OC_CRASHED) > 0) && flew == 0, "tower %d is still there: crashed %g, the guard had it for %.1f s", i, get(OC_CRASHED), flew * 0.02);
        ++through;
    }
    CHECK(oc_towers(nullptr, 0) == 0 && oc_scene(OC_SCENE_PORT) == 0, "something of this Earth's is left");
    // where the Range's mountains stand, and where the Gulf's waves go, a host that has told of no hills has its own level, dry or wet
    double lay = 0;
    for (const auto& at : {oc::V3{OC_RANGE_LAT, OC_RANGE_LON, 0}, oc::V3{OC_RANGE_LAT + 0.1, OC_RANGE_LON - 0.12, 0}, oc::V3{OC_RANGE_LAT - 0.15, OC_RANGE_LON + 0.1, 0}, oc::V3{OC_GULF_LAT, OC_GULF_LON, 0}}) {
        lay = std::fmax(lay, oc_range_height(at.x, at.y));
        CHECK(oc_begin(at.x, at.y, 90, 0, 0, 5000) == 1, "refused");
        oc_step(100);
        CHECK(std::fabs(get(OC_ALT) - 2.95) < 0.1, "at %.2f %.2f it stands %.1f m up", at.x, at.y, get(OC_ALT));
        CHECK(oc_begin(at.x, at.y, 90, 60, 130, 5000) == 1, "refused");
        oc_guard(1);
        double flew = 0;
        for (int k = 0; k < 500; ++k) { oc_step(1); flew += oc_guard_out()[OC_GUARD_FLYING] > 0.5; }
        CHECK(!(get(OC_CRASHED) > 0) && flew == 0 && std::fabs(get(OC_ALT) - 60) < 20, "at %.2f %.2f: crashed %g, the guard had it for %.1f s, %.0f m up", at.x, at.y, get(OC_CRASHED), flew * 0.02, get(OC_ALT));
    }
    CHECK(lay > 2000, "no mountain stood there on this Earth, the highest was %.0f m: this asks nothing", lay);
    // in the core's own axes the Ring goes round where it did: the craft put where it is meets nothing
    oc_reset(LAT, LON, HDG);
    CHECK(oc_towers(nullptr, 0) == stood && oc_scene(OC_SCENE_PORT) == 1, "the runway's Earth has not come back");
    std::printf("  flown through where %d of the %d towers stand, with the guard on; and with the next flight from the runway they are back\n", through, stood);
    CHECK(through > 50, "only %d", through);
}

// Over the air it goes as it is thrown: round, at the speed that takes it round.
void thrownOverTheAir() {
    const double h = 400000, r = oc::RE + h, round = std::sqrt(oc::MU / r) - oc::WE * r;   // eastward over the equator, against an Earth that turns
    CHECK(oc_begin(0, -30, 90, h, round, 20000) == 1, "refused");
    double low = 1e9, high = 0;
    for (int i = 0; i < 1400; ++i) { oc_step(50 * 4); low = std::fmin(low, get(OC_ALT)); high = std::fmax(high, get(OC_ALT)); }
    std::printf("  thrown at %.0f m/s, 400 km up: between %.1f and %.1f km for %.0f s, once round and more\n", round, low / 1000, high / 1000, get(OC_T));
    CHECK(low > h - 3000 && high < h + 3000 && !(get(OC_CRASHED) > 0), "not a round orbit");
    CHECK(oc_begin(0, -30, 90, 100000, 100, 20000) == 1, "refused, over the air");
    oc_guard(1);
    oc_step(50 * 60);
    CHECK(get(OC_ALT) < 90000 && std::isfinite(get(OC_ALT)), "it does not fall");
}

void theSameEveryTime() {
    const auto fly = [] {
        CHECK(oc_begin(-12.04, -77.11, 210, 2500, 180, 12000) == 1, "refused");
        oc_guard(1);
        oc_tv(1);
        for (int i = 0; i < 3000; ++i) { oc_controls(std::sin(i * 0.01), std::cos(i * 0.017), 0.3 * std::sin(i * 0.003), 0.5 + 0.5 * std::sin(i * 0.002), 0, 0, 0, i > 2000, 0); oc_step(1); }
        return oc_hash();
    };
    const unsigned first = fly();
    oc_reset(LAT, LON, HDG);
    oc_step(12000);
    const unsigned again = fly();
    oc_begin(60, 60, 0, 0, 0, 100);
    oc_step(77);
    const unsigned third = fly();
    std::printf("  %08x, whatever was flown before it\n", first);
    CHECK(first == again && first == third, "%08x, %08x and %08x", first, again, third);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"holds_itself_up_anywhere", holdsItselfUpAnywhere},
    {"stands_on_a_hosts_hill_and_leaves_it", standsOnAHostsHillAndLeavesIt},
    {"refuses_what_cannot_be", refusesWhatCannotBe},
    {"nothing_of_this_earths_in_the_way", nothingOfThisEarthsInTheWay},
    {"thrown_over_the_air", thrownOverTheAir},
    {"the_same_every_time", theSameEveryTime},
};

}   // namespace

int main(int argc, char** argv) {
    int ran = 0;
    for (const Test& t : tests) {
        if (argc > 1 && std::strcmp(argv[1], t.name) != 0) continue;
        const int before = failures;
        std::printf("%s\n", t.name);
        t.fn();
        std::printf("  %s\n", failures == before ? "ok" : "FAILED");
        ++ran;
    }
    if (ran == 0) { std::printf("no test named %s\n", argc > 1 ? argv[1] : "?"); return 2; }
    return failures ? 1 : 0;
}
