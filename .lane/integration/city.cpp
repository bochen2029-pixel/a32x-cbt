// Flown at, between and about the towers of the downtowns with the guard on (or off): city <headon|street|child|slow> <from> <to> [off] [trace]
#include "orbit_core.h"
#include "orbit_guard.h"
#include "orbit_tv.h"
#include "orbit_skyline.h"
#include "internal.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
static const bool FREE = getenv("FREE") != nullptr;   // with free hands, which the page asks for
using oc::V3; using oc::State; using oc::D2R;
struct Dice { unsigned long long a; explicit Dice(unsigned long long n) : a(n * 0x9E3779B97F4A7C15ull + 1) {} double u() { a ^= a >> 12; a ^= a << 25; a ^= a >> 27; return (double)((a * 0x2545F4914F6CDD1Dull) >> 11) / 9007199254740992.0; } double operator()(double p, double q) { return p + (q - p) * u(); } double stop() { const double x = u(); return x < 0.33 ? -1 : x < 0.66 ? 0 : 1; } };
const V3 HULL[] = {{18, 0, 0}, {15.5, 0, 0.5}, {10.6, 0, -1.7}, {9, 0, 1.25}, {0, 0, 1.25}, {-12, 0, 1.25}, {-2, 0, -2.1}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05}, {-14, -9, 0.6}, {-14, 9, 0.6}, {-2.3, -4.5, 0.6}, {-2.3, 4.5, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}};
std::vector<double> T; int N;
// By itself, from the numbers oc_towers gives: the least distance of the hull from a wall or a roof, and the ground's
double walls(const State& s, double* ground) {
    const double th = oc::WE * oc::timeOf(s), c = std::cos(th), n = std::sin(th);
    const auto fixed = [&](V3 x) { return V3{c * x.x + n * x.y, -n * x.x + c * x.y, x.z}; };
    double best = 1e9; *ground = 1e9;
    for (const V3& h : HULL) {
        const V3 p = fixed(s.r + oc::rot(s.q, h)); const double x = oc::dot(p, oc::site.e), y = oc::dot(p, oc::site.n), z = oc::dot(p, oc::site.u) - oc::RE;
        *ground = std::fmin(*ground, oc::norm(p) - oc::RE);
        for (int i = 0; i < N; ++i) {
            const double* t = &T[i * OC_TOWER_FIELDS]; const double dx = x - t[0], dy = y - t[1], cc = std::cos(t[5]), ss = std::sin(t[5]);
            const double u = std::fabs(cc * dx + ss * dy) - t[2] / 2, v = std::fabs(-ss * dx + cc * dy) - t[3] / 2, w = z - (t[4] - (t[0] * t[0] + t[1] * t[1]) / (2 * oc::RE));
            const double a = std::fmax(u, 0.0), b = std::fmax(v, 0.0), d = std::fmax(w, 0.0), in = std::fmin(0.0, std::fmax(u, std::fmax(v, w)));
            best = std::fmin(best, std::sqrt(a * a + b * b + d * d) + in);
        }
    }
    return best;
}
State fresh() { static State s; static bool have = false; if (!have) { oc_reset(32.91569901, -97.02600098, 180.3); oc_fd(0); oc_auto(OC_AUTO_OFF); s = oc::g; have = true; } return s; }
void put(double x, double y, double h, double speed, double course, double path, double bank, double prop) {
    oc::g = fresh(); oc::hands = oc::Controls{}; State& s = oc::g; s.prop = prop; s.thr = 0.5; s.gear = 0; s.onGround = 0; s.w = {0, 0, 0};
    const V3 up = oc::unit(oc::site.u * oc::RE + oc::site.e * x + oc::site.n * y), e = oc::unit(oc::site.e - up * oc::dot(oc::site.e, up)), n = oc::cross(up, e);   // the start point's own east, for the streets run by it
    const V3 ahead = e * std::sin(course) + n * std::cos(course), way = ahead * std::cos(path) + up * std::sin(path);
    const V3 lift = oc::rotateAbout(up * std::cos(path) - ahead * std::sin(path), way, bank), right = oc::cross(way, lift);
    const double at = std::fmin(0.2, 9.81 * (oc::M_DRY + prop) / (0.6 * speed * speed * 150 * 2.4)), ca = std::cos(at), sa = std::sin(at);
    s.r = up * (oc::RE + h); s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + way * speed; s.q = oc::fromAxes(way * ca + lift * sa, right, way * sa - lift * ca);
}
// A range of hills made up for the purpose: ridges and valleys to 1,800 m, steep as mountains are, all round the start point
double hills(double lat, double lon, void*) {
    const double x = (lon + 97.026) * 93345, y = (lat - 32.9157) * 111195;
    const double a = std::sin(x / 900 + 1.3 * std::sin(y / 2300)), b = std::sin(y / 1300 + 0.8 * std::cos(x / 1700)), c = std::sin(x / 310) * std::sin(y / 270);
    return 900 + 600 * a * b + 300 * a + 60 * c > 0 ? 900 + 600 * a * b + 300 * a + 60 * c : 0;
}
int range(int from, int to, bool on) {
    const auto began = std::chrono::steady_clock::now(); const double budget = getenv("BUDGET") ? atof(getenv("BUDGET")) : 1e9; int flights = 0, crashed = 0, taken = 0; double least = 1e9, minutes = 0, flown = 0, longest = 0, cost = 0, dearest = 0; long long steps = 0;
    oc_ground_by(hills, nullptr, 1900);
    for (int k = from; k < to; ++k) {
        if (std::chrono::duration<double>(std::chrono::steady_clock::now() - began).count() > budget) break;
        Dice d(k); const double x = d(-60000, -5000), y = d(20000, 60000), speed = d(80, 400), lat = 32.9157 + y / 111195, lon = -97.026 + x / 93345;
        put(x, y, hills(lat, lon, nullptr) + d(150, 700), speed, d(0, 6.2832), 0, 0, d(3000, 30000)); oc_guard(on); if (FREE) oc_hands(OC_HANDS_FREE); State& s = oc::g; double next = 0, p = 0, r = 0, thr = 0.7, held = 0; const bool child = k % 2; if (k % 5 == 0) oc_tv(1);
        for (int i = 0; i < 50 * 60 && !s.crashed; ++i) {
            const double* o = oc_out(); const double t = i * OC_DT;
            if (!child) { p = 0; r = oc::clampd(-o[OC_ROLL_DEG] * 0.05, -1, 1); if (k % 4 == 0) p = -0.3; thr = 0.6; }
            else if (t >= next) { next = t + d(0.1, 2.5); p = d.u() < 0.35 ? -1 : d.stop(); r = d.u() < 0.5 ? 0 : d.stop(); thr = d.u() < 0.5 ? thr : d.u(); if (d.u() < 0.03) oc_tv(!s.tv.on); }
            oc_controls(p, r, 0, thr, 0, 0, 0, 0, 0); const auto a = std::chrono::steady_clock::now(); oc_step(1); const double ms = 1e3 * std::chrono::duration<double>(std::chrono::steady_clock::now() - a).count(); cost += ms; dearest = std::fmax(dearest, ms); ++steps;
            const double th = oc::WE * oc::timeOf(s), c = std::cos(th), n = std::sin(th);
            for (const V3& h : HULL) { const V3 q = s.r + oc::rot(s.q, h), f{c * q.x + n * q.y, -n * q.x + c * q.y, q.z}; const double R = oc::norm(f); least = std::fmin(least, R - oc::RE - hills(std::asin(f.z / R) / D2R, std::atan2(f.y, f.x) / D2R, nullptr)); }
            if (s.guard.flying) held += OC_DT;
        }
        ++flights; minutes += oc::timeOf(s) / 60; flown += held / 60; longest = std::fmax(longest, held); taken += s.guard.saves > 0;
        if (s.crashed && ++crashed <= 6) printf("CRASH hills #%d at %.1f s: tas %.0f, taken %d for %.1f s, hopeless %d, speed %.0f\n", k, oc::timeOf(s), oc_out()[OC_TAS], s.guard.saves, held, s.guard.hopeless, speed);
    }
    printf("hills%s: %d flights, %.0f min, %d crashed; least over the hills %.2f m; taken in %d, held %.0f %% of the time, %.1f s in one flight at the most; a step %.3f ms on the mean, %.1f at the most\n", on ? "" : " (guard off)", flights, minutes, crashed, least, taken, 100 * flown / minutes, longest, cost / steps, dearest);
    oc_ground_by(nullptr, nullptr, 0);
    return 0;
}
// How the look ahead does against the core: a recovery promised so much clearance from what stands, and flown by the core it had so much
int model(int from, int to) {
    std::vector<double> off, way; const auto began = std::chrono::steady_clock::now(); const double budget = getenv("BUDGET") ? atof(getenv("BUDGET")) : 1e9; int worse = 0; double worst = 0, worstRel = 0;
    for (int k = from; k < to; ++k) {
        if (std::chrono::duration<double>(std::chrono::steady_clock::now() - began).count() > budget) break;
        Dice d(k); const int town = k % 3; const int first[] = {0, 74, 110}, count[] = {74, 36, 26}; const double* t = &T[(first[town] + (int)(d.u() * count[town])) * OC_TOWER_FIELDS];
        const double course = d(0, 6.2832), away = d(60, 900), aside = d(-60, 60), speed = d(70, 330);
        put(t[0] - std::sin(course) * away + std::cos(course) * aside, t[1] - std::cos(course) * away - std::sin(course) * aside, d(40, 230), speed, course, d(-0.3, 0.3), d(-1.2, 1.2), d(3000, 30000));
        double g; if (walls(oc::g, &g) < 5) continue;
        oc_guard(1); if (FREE) oc_hands(OC_HANDS_FREE); State& s = oc::g; const double said = oc::guardLook(s); if (said < 0.5 || said > 60) continue;
        const V3 r0 = s.r; oc::guardTake(s, oc::localOf(s)); double low = 1e9; int n = 0; double along = 0;
        for (; n < 50 * 14 && s.guard.flying && !s.crashed; ++n) { oc_step(1); const double w = walls(s, &g); const double m = std::fmin(w, g); if (m < low) { low = m; along = n * OC_DT * speed; } }
        (void)r0; const double e = low - said; off.push_back(e); way.push_back(along); if (e < -1) ++worse; if (e < worst) worst = e; if (along > 50) worstRel = std::fmin(worstRel, e / along);
        if (getenv("SHOW")) printf("%d said %.1f had %.1f after %.0f m, speed %.0f\n", k, said, low, along, speed);
    }
    std::vector<double> o = off; std::sort(o.begin(), o.end()); const int n = (int)o.size();
    printf("model: %d recoveries; had less than promised by over a metre in %d; worst %.2f m; percentiles 1 %.2f, 5 %.2f, 50 %.2f, 95 %.2f; worst by the way there %.4f\n", n, worse, worst, n ? o[n / 100] : 0, n ? o[n / 20] : 0, n ? o[n / 2] : 0, n ? o[n * 19 / 20] : 0, worstRel);
    return 0;
}
// FREE=1 in the environment: with free hands, which the page asks for
int main(int argc, char** argv) {
    const std::string kind = argv[1]; const int from = atoi(argv[2]), to = atoi(argv[3]); bool on = true, trace = false;
    for (int i = 4; i < argc; ++i) { if (!strcmp(argv[i], "off")) on = false; if (!strcmp(argv[i], "trace")) trace = true; }
    fresh(); N = oc_towers(nullptr, 0); T.resize(N * OC_TOWER_FIELDS); oc_towers(T.data(), N);
    if (kind == "model") return model(from, to);
    if (kind == "hills") return range(from, to, on);
    const int first[] = {0, 74, 110}, count[] = {74, 36, 26}; const double wide[] = {900, 620, 780};
    const auto began = std::chrono::steady_clock::now(); const double budget = getenv("BUDGET") ? atof(getenv("BUDGET")) : 1e9;
    int flights = 0, crashed = 0, touched = 0, taken = 0, near_ = 0; double least = 1e9, leastG = 1e9, minutes = 0, flown = 0, longest = 0, room = 0; double dearest = 0, cost = 0; long long steps = 0;
    for (int k = from; k < to; ++k) {
        if (std::chrono::duration<double>(std::chrono::steady_clock::now() - began).count() > budget) break;
        Dice d(k); const bool street = kind == "street" || kind == "roll"; const int town = street ? 0 : k % 3; const double turn = T[first[town] * OC_TOWER_FIELDS + 5];
        double cx = 0, cy = 0; { // the town's middle: the mean of its towers is near enough
            for (int i = first[town]; i < first[town] + count[town]; ++i) { cx += T[i * OC_TOWER_FIELDS] / count[town]; cy += T[i * OC_TOWER_FIELDS + 1] / count[town]; } }
        double secs = 40, speed = 0, h = 0;
        if (kind == "headon") { const double course = d(0, 2 * oc::PI); speed = d(60, 460); h = d(12, 220); const int aim = first[town] + (int)(d.u() * count[town]); const double* t = &T[aim * OC_TOWER_FIELDS]; const double off = speed * 10 + 900;
            put(t[0] - std::sin(course) * off, t[1] - std::cos(course) * off, h, speed, course, 0, 0, d(3000, 30000)); secs = 10 + 1800 / speed + 6; }
        else if (street) { const double X = 21143, Y = -14922; (void)X; (void)Y; const int j = (int)std::floor(d(-6, 6)); const bool across = d.u() < 0.5; const double c = std::cos(turn), s = std::sin(turn), v = (j + 0.5) * 95 + d(-4, 4);
            // the grid's own middle: from the first tower's place, by whole blocks
            const double* t = &T[first[town] * OC_TOWER_FIELDS]; const double K = 111195, gx = (-96.7995 + 97.02600098) * K * std::cos(32.91569901 * D2R), gy = (32.7815 - 32.91569901) * K; (void)t;
            const double u = -2600; const double x = across ? gx - v * s * 1 + 0 : 0; (void)x; speed = d(90, 260); h = d(25, 160);
            // along its own east (across false) or its own north
            const double px = across ? gx + v * c - u * s : gx + u * c - v * s, py = across ? gy + v * s + u * c : gy + u * s + v * c, course = across ? std::atan2(-s, c) : std::atan2(c, s);
            put(px, py, h, speed, course, 0, 0, 12000); secs = 5200 / speed; }
        else if (kind == "slow") { const double r = wide[town] * std::sqrt(d.u()), a = d(0, 6.2832); speed = d(5, 70); h = d(260, 330); put(cx + r * std::cos(a), cy + r * std::sin(a), h, speed, d(0, 6.2832), 0, 0, d(2000, 30000)); oc_tv(1); secs = 60; }
        else { const double r = 2500 * std::sqrt(d.u()), a = d(0, 6.2832); speed = d(90, 330); h = d(270, 700); put(cx + r * std::cos(a), cy + r * std::sin(a), h, speed, d(0, 6.2832), 0, 0, d(2000, 30000)); if (d.u() < 0.3) oc_tv(1); secs = 60; }
        oc_guard(on); if (FREE) oc_hands(OC_HANDS_FREE); double hold = oc_out()[OC_ALT], next = 0, held = 0; bool met = false; double roomThen = 0, clearest = 1e9; State& s = oc::g; double p = 0, r = 0, y = 0, thr = 0.6;
        // roll: down a street, and once in it the stick held over for a roll or two, as somebody does who enjoys it
        const double rolls = kind == "roll" ? 1700 / speed + d(0, 1400) / speed : 1e9, forso = d(1.2, 3.5), over = d.u() < 0.5 ? -1 : 1;
        for (int i = 0; i < secs * 50 && !s.crashed; ++i) {
            const double* o = oc_out(); const double t = i * OC_DT;
            if (t >= rolls && t < rolls + forso) { p = 0; r = over; }
            else if (kind == "headon" || street) { const double want = oc::clampd(0.35 * (hold - o[OC_ALT]), -8, 8); const double nose = (std::asin(oc::clampd((want) / std::fmax(40.0, o[OC_TAS]), -0.9, 0.9)) / D2R + o[OC_ALPHA_DEG]); p = oc::clampd((nose - o[OC_PITCH_DEG]) * 0.25, -1, 1); r = oc::clampd(-o[OC_ROLL_DEG] * 0.05, -1, 1); thr = oc::clampd(0.4 + 0.02 * (speed - o[OC_TAS]), 0, 1); }
            else if (t >= next) { next = t + d(0.1, 2.5); p = d.u() < 0.35 ? -1 : d.stop(); r = d.u() < 0.5 ? 0 : d.stop(); y = d.u() < 0.8 ? 0 : d.stop(); thr = d.u() < 0.5 ? thr : d.u(); if (d.u() < 0.03) oc_tv(!s.tv.on); }
            // back to the town, for a child's flight strays: the nose held toward it by nobody, so it is only set down there again
            oc_controls(p, r, y, thr, 0, 0, 0, 0, 0);
            const auto a = std::chrono::steady_clock::now(); oc_step(1); const double ms = 1e3 * std::chrono::duration<double>(std::chrono::steady_clock::now() - a).count(); cost += ms; dearest = std::fmax(dearest, ms); ++steps;
            double g; const double w = walls(s, &g); clearest = std::fmin(clearest, w); least = std::fmin(least, w); leastG = std::fmin(leastG, g);
            if (s.guard.flying) { held += OC_DT; if (!met) { met = true; roomThen = w; } }
            if (trace && i % 10 == 0) printf("  t %5.2f alt %5.0f tas %4.0f path %6.1f roll %6.1f wall %7.1f ground %6.1f %s doing %d needs %.2f low %.1f\n", t, o[OC_ALT], o[OC_TAS], std::asin(oc::clampd(o[OC_VS] / std::fmax(1.0, o[OC_TAS]), -1, 1)) / D2R, o[OC_ROLL_DEG], w, g, s.guard.flying ? "GUARD" : "", s.guard.doing, 0.0, s.guard.low);
        }
        ++flights; minutes += oc::timeOf(s) / 60; flown += held / 60; longest = std::fmax(longest, held); taken += met; if (met) room += roomThen; touched += clearest < 0; near_ += clearest < 60;
        if (s.crashed) { ++crashed; if (crashed <= 6) printf("CRASH %s #%d town %d at %.1f s: tas %.0f alt %.0f, wall %.1f, taken %d for %.1f s, hopeless %d, speed %.0f h %.0f\n", kind.c_str(), k, town, oc::timeOf(s), oc_out()[OC_TAS], oc_out()[OC_ALT], clearest, met, held, s.guard.hopeless, speed, h); }
        else if (clearest < 0) printf("  through a wall by %.2f m without a crash: #%d\n", -clearest, k);
    }
    printf("%s%s: %d flights, %.0f min, %d crashed, %d in a wall; least from a wall %.2f m, from the ground %.2f m; %d came within 60 m; taken in %d, from %.0f m on the mean, held %.0f %% of the time, %.1f s at the longest; a step %.3f ms on the mean, %.1f at the most\n",
           kind.c_str(), on ? "" : " (guard off)", flights, minutes, crashed, touched, least, leastG, near_, taken, taken ? room / taken : 0, 100 * flown / minutes, longest, cost / steps, dearest);
}
