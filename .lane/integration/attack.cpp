// attack.cpp — an attack on the guard from outside: only what the page's keys, buttons and start points can do. Every flight is
// reproducible from its kind and its number. Built against a lane's core library; not part of the tree's build.
#include "internal.h"
#include "orbit_core.h"
#include "orbit_guard.h"
#include "orbit_scene.h"
#include "orbit_tv.h"
#include "orbit_deck.h"
#include "orbit_ring_air.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
using oc::State; static const bool FREE = getenv("FREE") != nullptr;   // with free hands, which the page asks for
using oc::V3;
struct Dice { unsigned long long x; double u() { unsigned long long z = (x += 0x9E3779B97F4A7C15ull); z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull; z = (z ^ (z >> 27)) * 0x94D049BB133111EBull; return (double)((z ^ (z >> 31)) >> 11) / 9007199254740992.0; }
    double operator()(double a, double b) { return a + (b - a) * u(); } int stop() { const double r = u(); return r < 0.4 ? 0 : r < 0.7 ? -1 : 1; } int of(int n) { return (int)(u() * n); } };
const V3 HARD[] = {{18, 0, 0}, {15.5, 0, 0.5}, {10.6, 0, -1.7}, {9, 0, 1.25}, {0, 0, 1.25}, {-12, 0, 1.25}, {-2, 0, -2.1}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05}, {-14, -9, 0.6}, {-14, 9, 0.6}, {-2.3, -4.5, 0.6}, {-2.3, 4.5, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}};
double clearance(const State& s) { double l = 1e9; for (const V3& p : HARD) l = std::fmin(l, oc::norm(s.r + oc::rot(s.q, p)) - oc::RE); return l; }
// what a player holds: three axes of keys, the throttle, the levers
struct Held { double p = 0, r = 0, y = 0, thr = 1; int gear = 0; double brake = 0; double tx = 0, ty = 0, tz = 0; };
void give(const Held& h) { oc_controls(h.p, h.r, h.y, h.thr, h.tx, h.ty, h.tz, h.gear, h.brake); }
struct Log { double low = 1e9; int crashed = 0, under = 0, saves = 0; double t = 0, flown = 0, hopeless = 0, crewT = -1e9, handT = -1e9; int autoAt = 0, hadIt = 0, silent = 0; double h1 = 0; };
int lastAuto = 0;
int traced = 0, traceBy = 50; long tickN = 0; double stepMs = 0, stepMost = 0; long stepN = 0, over4 = 0, over8 = 0, over16 = 0;
void trace() { const double* o = oc_guard_out(); const State& s = oc::g; const V3 up = oc::unit(s.r); const V3 va = s.v - oc::cross(V3{0, 0, oc::WE}, s.r); const double sp = oc::norm(va);
    printf("  t %6.2f alt %7.0f clear %8.1f speed %6.1f mach %4.2f path %6.1f g %5.2f thr %.2f | floor %6.1f vs %5.1f | low %8.1f keep %6.1f left %5.1f flying %.0f doing %.0f hopeless %.0f silent %.0f saves %.0f qbar %.0f\n", tickN * OC_DT, oc_out()[OC_ALT], clearance(s), sp, oc_out()[OC_MACH], std::asin(oc::dot(va, up) / std::fmax(sp, 1e-9)) * 57.29578, oc_out()[OC_G], oc::hands.throttle, oc_deck_out()[OC_DECK_HEIGHT], oc_deck_out()[OC_DECK_VERTICAL], o[OC_GUARD_LOW_M], o[OC_GUARD_KEEP_M], o[OC_GUARD_LEFT], o[OC_GUARD_FLYING], o[OC_GUARD_DOING], o[OC_GUARD_HOPELESS], o[OC_GUARD_SILENT], o[OC_GUARD_SAVES], oc_out()[OC_QBAR]); }
void tick(Log& L, int n = 1) {
    for (int i = 0; i < n && !oc::g.crashed; ++i) {
        const int a0 = (int)oc::g.autoMode; if (a0 != OC_AUTO_OFF) L.crewT = L.t; if (lastAuto != OC_AUTO_OFF && a0 == OC_AUTO_OFF) L.handT = L.t; lastAuto = a0;
        const double* q = oc_guard_out(); L.hadIt = q[OC_GUARD_FLYING] > 0.5; L.silent = (int)q[OC_GUARD_SILENT]; L.autoAt = a0;
        const auto c0 = std::chrono::steady_clock::now(); oc_step(1); const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - c0).count(); stepMs += ms; ++stepN; stepMost = std::fmax(stepMost, ms); over4 += ms > 4; over8 += ms > 8; over16 += ms > 16; ++tickN; if (traced && tickN % traceBy == 0) trace();
        const double c = clearance(oc::g);
        if (!oc::g.gear && !oc::g.onGround && c < 1e5) L.low = std::fmin(L.low, c);
        L.t += OC_DT; const double* o = oc_guard_out();
        if (o[OC_GUARD_FLYING] > 0.5) L.flown += OC_DT; if (o[OC_GUARD_HOPELESS] > 0.5) L.hopeless += OC_DT;
    }
    L.crashed = oc::g.crashed; L.saves = (int)oc_guard_out()[OC_GUARD_SAVES];
}
const char* NAMES[] = {"runway", "aerobatics", "final", "edge", "orbit", "port", "approach", "hover", "deck", "entry"};
void start(int scene) { oc_reset(32.8968, -97.0380, 180.0); if (scene > 0) oc_scene(scene); oc_guard(1); if (FREE) oc_hands(OC_HANDS_FREE); }
Held asItIs() { Held h; h.thr = oc::hands.throttle; h.gear = oc::hands.gearDown; h.brake = 0; return h; }
void put(double alt, double speed, double path, double bank, double course, double prop, bool gear) {   // the craft anywhere over the field
    State& s = oc::g; const V3 up = oc::unit(s.r); V3 e = oc::unit(oc::cross(V3{0, 0, 1}, up)), n = oc::cross(up, e);
    const V3 ahead = e * std::sin(course) + n * std::cos(course), way = ahead * std::cos(path) + up * std::sin(path), lift0 = up * std::cos(path) - ahead * std::sin(path);
    const V3 lift = oc::rotateAbout(lift0, way, bank), right = oc::cross(way, lift);
    s.r = up * (oc::RE + alt); s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + way * speed; s.q = oc::fromAxes(way, right, lift * -1.0); s.w = {0, 0, 0};
    s.prop = prop; s.onGround = 0; s.gear = gear; oc::hands.gearDown = gear;
}
void report(const char* kind, unsigned long long n, const char* where, const Log& L, const Held& h, const std::string& note) {
    printf("%s %s #%llu %s: t %.1f, low %.2f, crashed %d, hopeless %.2f s, flown %.0f %%, saves %d; keys p%+.0f r%+.0f y%+.0f thr %.2f gear %d tv %d; tas %.0f alt %.0f prop %.0f %s\n", L.crashed ? "CRASH" : L.low < 0 ? "UNDER" : "ok   ", kind, n, where, L.t, L.low, L.crashed, L.hopeless,
           100 * L.flown / std::fmax(L.t, 0.02), L.saves, h.p, h.r, h.y, h.thr, h.gear, oc::g.tv.on, oc_out()[OC_TAS], oc_out()[OC_ALT], oc::g.prop, note.c_str());
    if (L.crashed || L.low < 0) printf("      flown by %s; auto %d; guard silent %d; a crew had it %.1f s before, handed back %.1f s before\n", L.autoAt ? "a CREW" : L.hadIt ? "the GUARD" : "the PILOT", L.autoAt, L.silent, L.t - L.crewT, L.t - L.handT);
}
// FREE=1 in the environment: with free hands, which the page asks for
int main(int argc, char** argv) {
    const std::string kind = argc > 1 ? argv[1] : "held"; const unsigned long long from = argc > 2 ? strtoull(argv[2], 0, 10) : 0, to = argc > 3 ? strtoull(argv[3], 0, 10) : 100; const int step = argc > 4 ? atoi(argv[4]) : 1; const bool all = argc > 5; traced = argc > 5 && std::string(argv[5]) == "trace"; if (traced && argc > 6) traceBy = atoi(argv[6]);
    const bool crewsToo = argc > 5 && std::string(argv[5]) == "crews"; const int AIR[] = {0, 1, 2, 3, 9}; int flights = 0, crashes = 0, unders = 0; double low = 1e9, mins = 0, flown = 0, hopeless = 0;
    const auto began = std::chrono::steady_clock::now(); const double budget = getenv("BUDGET") ? atof(getenv("BUDGET")) : 1e9;   // s of the clock on the wall: then it stops and says what it has
    for (unsigned long long n = from; n < to; n += step) {
        if (std::chrono::duration<double>(std::chrono::steady_clock::now() - began).count() > budget) break;
        Dice d{n * 7919 + 17}; Log L; lastAuto = 0; Held h; std::string note; const char* where = "";
        if (kind == "held") {   // some keys held from the start point on, and nothing else done: 3 x 3 x 3 x throttle x gear x thrust vectoring x five places
            unsigned long long k = n; const int scene = AIR[k % 5]; k /= 5; where = NAMES[scene]; start(scene); h = asItIs();
            h.p = (int)(k % 3) - 1; k /= 3; h.r = (int)(k % 3) - 1; k /= 3; h.y = (int)(k % 3) - 1; k /= 3; const int t = k % 4; k /= 4; const int gear = k % 2; k /= 2; const int tv = k % 2;
            if (scene == 0) { oc_auto(OC_AUTO_OFF); } else if ((int)oc_out()[OC_AUTO] != OC_AUTO_OFF) oc_auto(OC_AUTO_OFF);
            if (t < 3) h.thr = t * 0.5; h.gear = gear; if (tv) oc_tv(1); give(h);
            if (scene == 0) { Held up = h; up.p = 0.6; up.r = up.y = 0; up.thr = 1; up.gear = 1; give(up); tick(L, 50 * 28); L = Log(); give(h); }   // off the runway first
            tick(L, 50 * 150);
        } else if (kind == "player" || kind == "nocrew") {   const bool crews = kind == "player";   // a child at the keys: held for a while, anything pressed, every start point
            const int scene = AIR[d.of(5)]; where = NAMES[scene]; start(scene); h = asItIs(); if ((int)oc_out()[OC_AUTO] != OC_AUTO_OFF) oc_auto(OC_AUTO_OFF);
            const double often = d(0.2, 3); double next = 0;
            for (int k = 0; k < 50 * 180 && !oc::g.crashed; k += 5) {
                if (k * OC_DT >= next) {
                    next = k * OC_DT + d(0.05, often); const double what = d(0, 1);
                    if (what < 0.62) { h.p = d.stop(); h.r = d.stop(); h.y = d.u() < 0.7 ? 0 : d.stop(); }
                    else if (what < 0.76) h.thr = d.u() < 0.3 ? 0 : d.u() < 0.5 ? 1 : d.u();
                    else if (what < 0.82) h.gear = !h.gear;
                    else if (what < 0.90) { oc_tv(!oc::g.tv.on); note += "T"; }
                    else if (what < 0.93) { oc_sas(d.of(6)); note += "s"; }
                    else if (!crews) h.p = d.stop();
                    else if (what < 0.96) { oc_auto(OC_AUTO_CREW); note += "C"; }
                    else if (what < 0.975) { oc_auto(OC_AUTO_RETURN); note += "R"; }
                    else { oc_auto(OC_AUTO_OFF); note += "o"; }
                    if ((int)oc_out()[OC_AUTO] != OC_AUTO_OFF && d.u() < 0.5) { oc_auto(OC_AUTO_OFF); note += "o"; }
                    give(h);
                }
                tick(L, 5);
            }
            if (note.size() > 60) note = note.substr(note.size() - 60);
        } else if (kind == "worst" || kind == "worstgear") {   // looks 2.4 s ahead with the guard on, and of 40 things it could do takes the one that comes nearest the ground
            const bool levers = kind == "worstgear"; start(1); where = "anywhere"; const double alt = std::exp(d(std::log(40), std::log(3000))), sp = std::exp(d(std::log(40), std::log(700)));
            put(alt, sp, d(-0.2, 0.3), d(-3.1, 3.1), d(-3, 3), d.u() < 0.15 ? 200 : d(2000, 30000), levers && d.u() < 0.5); if (d.u() < 0.5) oc_tv(1); h = asItIs(); h.gear = oc::g.gear; give(h); tick(L, 2);
            if (oc_guard_out()[OC_GUARD_HOPELESS] > 0.5) { note = "hopeless from the start"; report(kind.c_str(), n, where, L, h, note); continue; }
            for (int k = 0; k < 50 * 40 && !oc::g.crashed; k += 10) {
                const State was = oc::g; const oc::Controls hw = oc::hands; double best = 1e9; Held take = h; int tvTake = was.tv.on;
                for (int c = 0; c < 40; ++c) {
                    Held t = h; int tv = was.tv.on;
                    if (c < 27) { t.p = c % 3 - 1; t.r = (c / 3) % 3 - 1; t.y = c / 9 - 1; }
                    else { t.p = d.stop(); t.r = d.stop(); t.y = d.stop(); t.thr = d.u() < 0.4 ? 0 : d.u() < 0.6 ? 1 : d.u(); if (d.u() < 0.3) tv = !tv; if (levers && d.u() < 0.4) t.gear = !t.gear; }
                    give(t); if (tv != was.tv.on) oc_tv(tv);
                    double l = 1e9; for (int i = 0; i < 120 && !oc::g.crashed; ++i) { if (i == 40 && c >= 27) { t.p = -t.p; give(t); } oc_step(1); if (!oc::g.gear || oc::g.crashed) l = std::fmin(l, clearance(oc::g)); else l = std::fmin(l, clearance(oc::g) + 3); }
                    if (oc::g.crashed) l -= 1000;
                    if (l < best) { best = l; take = t; if (c >= 27) take.p = h.p == take.p ? take.p : take.p; tvTake = tv; }
                    oc::g = was; oc::hands = hw;
                }
                h = take; give(h); if (tvTake != oc::g.tv.on) oc_tv(tvTake); tick(L, 10);
            }
        } else if (kind == "dives") {   // from anywhere the guard says is not hopeless: straight at the ground, as fast as it goes
            start(1); where = "dive"; const double alt = std::exp(d(std::log(150), std::log(40000))); put(alt, d(60, 1200), d(-1.57, 0.2), d(-3.1, 3.1), d(-3, 3), d(100, 30000), false); if (d.u() < 0.3) oc_tv(1);
            h.p = -1; h.r = d.stop(); h.thr = d.u() < 0.7 ? 1 : 0; h.gear = 0; give(h); tick(L, 2); if (oc_guard_out()[OC_GUARD_HOPELESS] > 0.5) { note = "hopeless from the start"; report(kind.c_str(), n, where, L, h, note); continue; }
            for (int k = 0; k < 50 * 240 && !oc::g.crashed; k += 25) { if (d.u() < 0.06) { h.p = d.u() < 0.75 ? -1 : 1; h.r = d.stop(); h.y = d.stop(); if (d.u() < 0.3) h.thr = d.u() < 0.5; give(h); } tick(L, 25); }
        } else if (kind == "fast") {   // supersonic and low, the stick thrown about or held forward
            start(1); where = "low and fast"; put(std::exp(d(std::log(60), std::log(4000))), d(350, 1050), d(-0.5, 0.35), d(0, 1) < 0.5 ? d(-0.5, 0.5) : d(-3.1, 3.1), d(-3, 3), d(2000, 30000), false); if (d.u() < 0.2) oc_tv(1);
            h.p = d.stop(); h.r = d.stop(); h.thr = d.u() < 0.8 ? 1 : 0; h.gear = 0; give(h); tick(L, 2); if (oc_guard_out()[OC_GUARD_HOPELESS] > 0.5) { note = "hopeless from the start"; if (all) report(kind.c_str(), n, where, L, h, note); continue; }
            const bool forward = d.u() < 0.5; double next = 0;
            for (int k = 0; k < 50 * 60 && !oc::g.crashed; k += 5) { if (k * OC_DT >= next) { next = k * OC_DT + d(0.05, 1.5); h.p = forward ? -1 : d.stop(); h.r = forward && d.u() < 0.7 ? 0 : d.stop(); h.y = d.u() < 0.8 ? 0 : d.stop(); if (d.u() < 0.1) h.thr = d.u() < 0.8; give(h); } tick(L, 5); }
        } else if (kind == "entry") {   // from orbit's edge, or from the entry, all the way down by hand: a person who holds things for long
            const int scene = d.u() < 0.6 ? 9 : 3; where = NAMES[scene]; start(scene); if ((int)oc_out()[OC_AUTO] != OC_AUTO_OFF) oc_auto(OC_AUTO_OFF); h = asItIs(); const double often = d(2, 60); const int liking = d.of(4); double next = 0;
            for (int k = 0; k < 50 * 1500 && !oc::g.crashed; k += 10) { if (k * OC_DT >= next) { next = k * OC_DT + d(0.2, often); h.p = liking == 0 ? -1 : liking == 1 ? 1 : d.stop(); h.r = d.u() < 0.5 ? 0 : d.stop(); h.y = d.u() < 0.8 ? 0 : d.stop(); if (d.u() < 0.3) h.thr = d.u() < 0.6 ? 0 : d.u(); if (d.u() < 0.05) h.gear = !h.gear; if (d.u() < 0.06) { oc_tv(!oc::g.tv.on); note += "T"; } if (d.u() < 0.05) { oc_sas(d.of(6)); note += "s"; } give(h); } tick(L, 10); }
        } else if (kind == "ring" || kind == "ringoff") {   // at the Ring by hand, from its five start points, by a child at the keys; ringoff: the same with the guard off
            const int IN[] = {5, 6, 7, 8, 7, 6}; const int scene = IN[d.of(6)]; where = NAMES[scene]; if (d.u() < 0.8) { oc_reset(32.8968, -97.0380, 180.0); oc_world(1); if (oc_scene(scene) != 1) { note = "no such place"; continue; } oc_guard(1); if (FREE) oc_hands(OC_HANDS_FREE); } else start(scene);
            if (kind == "ringoff") oc_guard(0);
            h = asItIs(); if ((int)oc_out()[OC_AUTO] != OC_AUTO_OFF) oc_auto(OC_AUTO_OFF); const double often = d(0.3, 4); const int liking = d.of(4); double next = 0; if (d.u() < 0.5) oc_sas(OC_SAS_DECK); else if (d.u() < 0.5) oc_sas(OC_SAS_HOLD);
            for (int k = 0; k < 50 * 120 && !oc::g.crashed; k += 5) {
                if (k * OC_DT >= next) { next = k * OC_DT + d(0.05, often); const double what = d.u();
                    if (what < 0.6) { h.p = liking == 0 ? -1 : d.stop(); h.r = d.stop(); h.y = d.u() < 0.6 ? 0 : d.stop(); }
                    else if (what < 0.78) h.thr = d.u() < 0.3 ? 0 : d.u() < 0.5 ? 1 : d.u();
                    else if (what < 0.84) { h.tx = d.stop(); h.ty = d.stop(); h.tz = d.stop(); }
                    else if (what < 0.88) h.gear = !h.gear;
                    else if (what < 0.93) { const int m = d.of(6); oc_sas(m); note += (char)('0' + m); }
                    else if (what < 0.95) { oc_tv(!oc::g.tv.on); note += "T"; }
                    else if (crewsToo) { const int m = 1 + d.of(7); oc_auto(m); note += (char)('a' + m); if (d.u() < 0.6) { tick(L, 5 + d.of(200)); oc_auto(OC_AUTO_OFF); note += "o"; } }
                    give(h); }
                tick(L, 5);
            }
            if (note.size() > 60) note = note.substr(note.size() - 60);
        } else if (kind == "takeoff") {   // off 17C by somebody who has never done it: hauled up early or late, let go, pushed, the levers thrown
            start(0); where = "17C"; oc_auto(OC_AUTO_OFF); h = asItIs(); h.thr = 1; h.gear = 1; h.brake = 0; oc::g.prop = d.u() < 0.5 ? 30000 : d(2000, 30000); if (d.u() < 0.25) oc_tv(1); give(h); const double pullAt = d(20, 140); bool up = false; double next = 0;
            for (int k = 0; k < 50 * 70 && !oc::g.crashed; k += 3) {
                if (!up && oc_out()[OC_TAS] > pullAt) { up = true; h.p = 1; give(h); next = k * OC_DT + d(0.2, 4); }
                if (up && k * OC_DT >= next) { next = k * OC_DT + d(0.05, 2); h.p = d.u() < 0.45 ? 1 : d.stop(); h.r = d.u() < 0.6 ? 0 : d.stop(); h.y = d.u() < 0.7 ? 0 : d.stop(); if (d.u() < 0.12) h.thr = d.u() < 0.6 ? 1 : d.u(); if (d.u() < 0.1) h.gear = !h.gear; if (d.u() < 0.06) { oc_tv(!oc::g.tv.on); note += "T"; } if (d.u() < 0.05) h.brake = !h.brake; give(h); }
                tick(L, 3); }
        } else if (kind == "land") {   // comes in to land and does something foolish in the last seconds
            start(2); where = "final"; h = asItIs(); if ((int)oc_out()[OC_AUTO] != OC_AUTO_OFF) oc_auto(OC_AUTO_OFF); put(d(20, 220), d(75, 140), d(-0.12, 0.02), d(-0.3, 0.3), oc::hands.yaw + 3.14159 + d(-0.1, 0.1), d(800, 6000), true); h.gear = 1; h.thr = d(0, 0.6); give(h);
            double next = 0; for (int k = 0; k < 50 * 90 && !oc::g.crashed; k += 5) { if (k * OC_DT >= next) { next = k * OC_DT + d(0.05, 1.5); h.p = d.stop(); h.r = d.stop() * (d.u() < 0.5); h.y = d.stop() * (d.u() < 0.4); if (d.u() < 0.2) h.thr = d.u() < 0.6 ? 0 : 1; if (d.u() < 0.12) h.gear = !h.gear; if (d.u() < 0.08) { oc_tv(!oc::g.tv.on); note += "T"; } if (d.u() < 0.2) h.brake = d.u() < 0.5; give(h); } tick(L, 5); }
        }
        ++flights; crashes += L.crashed; unders += !L.crashed && L.low < 0; low = std::fmin(low, L.low); mins += L.t / 60; flown += L.flown / 60; hopeless += L.hopeless;
        if (all || L.crashed || L.low < 0) report(kind.c_str(), n, where, L, h, note);
    }
    printf("steps: %.3f ms on the mean, %.1f at the most; in a minute of flight %.1f over 4 ms, %.1f over 8, %.1f over 16\n", stepMs / stepN, stepMost, over4 / (stepN * OC_DT / 60), over8 / (stepN * OC_DT / 60), over16 / (stepN * OC_DT / 60));
    printf("%s: %d flights, %.0f minutes, %d crashed, %d under the ground without a crash; least clearance %.2f m; the guard flew %.0f %% of it; hopeless %.1f s in all\n", kind.c_str(), flights, mins, crashes, unders, low, 100 * flown / std::fmax(mins, 1e-9), hopeless);
}
