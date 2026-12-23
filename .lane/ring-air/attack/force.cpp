#include "fly.h"
// the core's force against one written apart from the specification: random places in and round the layer, any attitude, any swivel, disturbed drive, near the walls and the skin's top, a little under the floor
namespace oc { struct Deriv { V3 rd, vd; Q qd; V3 wd; double propd; }; Deriv deriv(const State& s, double t, V3 r, V3 v, Q q, V3 w, double prop); }
int main() {
    start(); Rng u{4242};
    double worstA = 0, worstM = 0, worstPush = 0, worstSuck = 0, worstG = 0; long n = 0, inAir = 0, sucked = 0;
    for (int k = 0; k < 400000; ++k) {
        oc::State& s = oc::g; const double t = oc::timeOf(s);
        const V3 ax = oc::ring.axis, x = oc::ringRef(t), z = oc::cross(x, ax);
        const double a = u(0, 6.2832), h = k % 5 == 0 ? u(49.5, 50.5) : k % 5 == 1 ? u(-5, 1) : u(-1, 60), y = k % 7 == 0 ? std::copysign(500 + u(-1, 1), u(-1, 1)) : u(-520, 520);
        const V3 out = x * std::sin(a) + z * std::cos(a), spin = x * std::cos(a) - z * std::sin(a), d = out * (RR - h) + ax * y;
        s.r = oc::ringPos(t) + d;
        const double top = k % 3 == 0 ? 0.5 : 230;
        const V3 vr = spin * u(-top, top) + out * u(-top, top) * 0.2 + ax * u(-top, top) * 0.5;
        s.v = oc::ringVel(t) + oc::cross(ax * WW, d) + vr;
        s.q = oc::qunit(oc::Q{u(-1, 1), u(-1, 1), u(-1, 1), u(-1, 1)});
        s.w = {u(-1, 1), u(-1, 1), u(-1, 1)};
        s.prop = k % 11 == 0 ? 0 : u(1, 9000); s.thr = u(0, 1); s.nozzle = k % 4 == 0 ? 0 : u(0, 1.5708); s.gear = 0; s.deck.near = 0; s.torque = s.rcs = V3{0, 0, 0};
        s.deck.dThrust = u(-0.1, 0.1); s.ringAir.suckOff = u(-1, 1);
        const oc::Deriv D = oc::deriv(s, t, s.r, s.v, s.q, s.w, s.prop);
        // mine
        const double mass = 30000 + s.prop, rm = oc::norm(s.r);
        auto sig = [](double hh, double yy) { if (std::fabs(yy) > 500 || hh >= 50 || hh < -40) return 0.0; hh = std::fmax(hh, 0.0); const double H = 287.05287 * 288.15 / (0.0443 * 0.0443 * 5000); auto pl = [&](double q) { return std::exp(-(q / H) * (1 - q / 10000)); }; if (hh <= 30) return pl(hh); const double e = std::exp(-400.0 / 98), X = hh - 30; return pl(30) * (std::exp(-X * X / 98) - e) / (1 - e); };
        V3 acc = s.r * (-oc::MU / (rm * rm * rm));
        const double thrust = s.prop > 0 ? s.thr * 1.2 * 60000 * 9.80665 * (1 + s.deck.dThrust) : 0;
        const V3 T = oc::rot(s.q, V3{std::cos(s.nozzle), 0, -std::sin(s.nozzle)}) * thrust;
        V3 F = T, M{0, 0, 0};
        const V3 rel = s.r - oc::ringPos(t); const double yy = oc::dot(rel, ax); const V3 lat = rel - ax * yy; const double hh = 5000 - oc::norm(lat);
        const double sg = sig(hh, yy);
        if (sg > 0) {
            ++inAir;
            const V3 vb = oc::irot(s.q, s.v - oc::ringVel(t) - oc::cross(ax * WW, rel)); const double V = oc::norm(vb), q = 0.5 * 1.225 * sg * V * V;
            if (q > 1e-6) {
                const double al = std::atan2(vb.z, vb.x), be = std::asin(oc::clampd(vb.y / V, -1, 1)); double cl, cd; oc::liftDrag(al, V / std::sqrt(1.4 * 287.05287 * 288.15), &cl, &cd);
                const V3 vh = vb * (1 / V); const V3 L = oc::unit(V3{vh.z, 0, -vh.x});
                const V3 f = (vh * -cd + L * cl + V3{0, -0.6 * be, 0}) * (q * 150);
                F = F + oc::rot(s.q, f);
                const V3 w = s.w - oc::irot(s.q, ax * WW); const double kk = 1 / (2 * V);
                M = {q * 150 * 18 * (-0.08 * be - 0.35 * w.x * 18 * kk), q * 150 * 12 * (-0.30 * std::sin(al) - 2.0 * w.y * 12 * kk), q * 150 * 18 * (0.12 * be - 0.25 * w.z * 18 * kk)};
            }
        }
        const V3 noz = rel + oc::rot(s.q, V3{-17.8 * std::cos(s.nozzle), 0, std::sin(s.nozzle)}); const double ny = oc::dot(noz, ax); const V3 nl = noz - ax * ny; const double nh = 5000 - oc::norm(nl); const V3 up = oc::unit(nl * -1.0);
        double suck = 0;
        if (thrust > 0 && nh <= 30) { suck = std::fmin(0.05, 0.04 * sig(nh, ny) * (4 / std::pow(std::fmax(nh, 0.1), 2) - 4.0 / 900)) * std::fmax(0.0, oc::dot(T, up)) * (1 + s.ringAir.suckOff); F = F - up * suck; if (suck > 0) ++sucked; }
        if (sg <= 0) { ++n; }   // out of the layer the Earth's trace is there too: compared to 1e-6 all the same
        acc = acc + F * (1 / mass);
        worstA = std::fmax(worstA, oc::norm(acc - D.vd));
        const V3 wd{(M.x - (oc::IZZ - oc::IYY) * s.w.y * s.w.z) / oc::IXX, (M.y - (oc::IXX - oc::IZZ) * s.w.z * s.w.x) / oc::IYY, (M.z - (oc::IYY - oc::IXX) * s.w.x * s.w.y) / oc::IZZ};
        worstM = std::fmax(worstM, oc::norm(wd - D.wd));
        // the readouts
        if (k % 20 == 0) { oc::writeOut(); worstSuck = std::fmax(worstSuck, std::fabs(ra(OC_RA_SUCK) - suck)); const V3 felt = D.vd - s.r * (-oc::MU / (rm * rm * rm)); worstG = std::fmax(worstG, std::fabs(get(OC_G) * oc::G0 - oc::norm(felt))); }
        // ringPush: the crew's reckoning, with the nominal suck-down, no disturbance of the drive
        const V3 P = oc::ringPush(s, t, s.r, s.v, s.q, thrust), want = (F - T + up * suck * (1 - (std::fabs(1 + s.ringAir.suckOff) > 1e-12 ? 1 / (1 + s.ringAir.suckOff) : 1))) * (1 / mass);
        if (std::fabs(1 + s.ringAir.suckOff) > 0.01) worstPush = std::fmax(worstPush, oc::norm(P - want));
    }
    std::printf("400000 places, %ld in the air, %ld sucked down: the acceleration parts by %.2e m/s2 at most, the turning by %.2e rad/s2, the crew's reckoning by %.2e, OC_RA_SUCK by %.2e N, OC_G by %.2e m/s2\n", inAir, sucked, worstA, worstM, worstPush, worstSuck, worstG);
}
