// show.cpp — see orbit_show.h. The display's crew: a programme of figures, each flown on thrust vectoring's own stick by what
// the crew sees of the nose, the ground and the way the craft goes, as a person flies them; between them the craft brought
// to where the next one starts, along one line over the field and back; and at the end, the crew that flies home. Every
// number is chosen, by flying them. MIT.

#include "tv_internal.h"

#include <cmath>
#include <cstring>

namespace oc {

namespace {

double out[OC_SHOW_COUNT];

const int SETTLING = -1, BACK_OVER = -2, BACK_UNDER = -3;
const double OUT_M = 1500;       // m past the middle and still going away: the craft turns back before the next figure
const double ASIDE_M = 800;      // m off the line: further than this it leans back toward it
const double AWAY_M = 3000;      // m from the middle: from further than this it comes back to it before it flies anything
const double LONGEST = 40;       // s: a part that has not come to its end by then is over

// Where each figure starts: from a height, m, and up to so much more; and the speed, m/s. None for those that go on from
// the one before.
struct Start { double height, more, speed; };
Start startOf(int figure) {
    switch (figure) {
    case OC_SHOW_COBRA: return {520, 300, 118};
    case OC_SHOW_SOMERSAULT: return {520, 320, 125};
    case OC_SHOW_OVER: return {460, 400, 118};
    case OC_SHOW_ROUND: return {420, 320, 108};
    case OC_SHOW_ROLLS: return {300, 280, 145};
    case OC_SHOW_SLIDE: return {320, 600, 120};
    case OC_SHOW_SPIN: return {1250, 700, 100};
    default: return {0, 0, 0};
    }
}

// What the crew sees: how high the nose points, degrees over the horizon; how far it points along the line it is flying,
// from 1 to -1; the attack; and how far past the display's middle it is, going the way it goes, and to the right of the
// line, m.
struct Eye { double up, ahead, attack, past, aside; V3 dir; };
Eye look(const State& s, const Local& L) {
    const ShowState& k = s.show;
    Eye e;
    const double h = k.line;
    e.dir = (L.north * std::cos(h) + L.east * std::sin(h)) * (double)k.way;
    const V3 nose = rot(s.q, {1, 0, 0});
    e.up = std::asin(clampd(dot(nose, L.up), -1, 1)) * R2D;
    e.ahead = dot(nose, e.dir);
    e.attack = L.tas > 1 ? std::atan2(std::hypot(L.vAirBody.y, L.vAirBody.z), L.vAirBody.x) * R2D : 0;
    const V3 p = sitePos(s.r, timeOf(s)) - k.centre;
    e.past = (p.x * std::sin(h) + p.y * std::cos(h)) * k.way;
    e.aside = (p.x * std::cos(h) - p.y * std::sin(h)) * k.way;
    return e;
}

double secsIn(const State& s) { return (s.n - s.show.since) * OC_DT; }

void part(State& s, int p) {
    s.show.part = p;
    s.show.since = s.n;
    s.show.turned = 0;
    s.show.mark = 0;
}

void figure(State& s, int f) {
    s.show.figure = f;
    ++s.show.number;
    part(s, 0);
}

bool away(const Eye& e) { return std::hypot(e.past, e.aside) > AWAY_M; }

// Brought to where the figure starts, along the line, wings level, on the bells; from away, straight for the middle, and
// faster. True once it is there and steady.
bool bring(State& s, const Local& L, const Eye& e, Start want, double* throttle) {
    const double g0 = MU / dot(s.r, s.r), least = want.height + s.show.floor, most = least + want.more;
    const V3 ground = s.v - cross(V3{0, 0, WE}, s.r), over = ground - L.up * dot(ground, L.up);   // by its way over the ground, which the wind has a part in, not by its nose
    const double course = norm(over) > 30 ? std::atan2(dot(over, L.east), dot(over, L.north)) : L.heading;
    const double along = wrap(std::atan2(dot(e.dir, L.east), dot(e.dir, L.north)) - course);
    const double lean = away(e) ? std::atan2(e.aside, -e.past) : std::copysign(clampd((std::fabs(e.aside) - ASIDE_M) / 1500, 0, 0.6), e.aside);   // rad, across to the line
    if (away(e)) want.speed = 165;
    const double off = wrap(along - lean);
    const double climb = clampd(0.25 * (clampd(L.alt, least + 30, most - 60) - L.alt), -40, 25);
    const double path = std::asin(clampd(climb / std::fmax(40.0, L.tas), -0.35, 0.3));
    double lo = 0, hi = 16 * D2R;
    const double need = g0 * std::cos(path) / std::fmax(0.6, std::cos(L.roll));
    for (int i = 0; i < 20; ++i) { const double mid = 0.5 * (lo + hi); (tv::wingsGive(s, L, mid) < need ? lo : hi) = mid; }
    s.thetaT = path + lo;
    s.phiT = clampd(1.4 * off, -50 * D2R, 50 * D2R);
    *throttle = clampd(0.22 + 0.03 * (want.speed - L.tas) + (climb > 0 ? climb * 0.02 : 0), 0.05, 1);
    tv::steer(s, L, airLaw(s, L, 0), 5);
    const double near = (4 + clampd(1.5 * (secsIn(s) - 6), 0, 28)) * D2R;   // along the line to four degrees; or, working back to it against a wind, as near as it has come after a while
    return !away(e) && std::fabs(along) < near && std::fabs(L.roll) < std::fmin(10 * D2R, near + 1 * D2R) && L.alt > least - 30 && L.alt < most + 30 && std::fabs(want.speed - L.tas) < 18 && std::fabs(L.vs) < 25 && secsIn(s) > 1;
}

// Turned back the way it came, for want of field: over the top where there is height to gain, and underneath, rolled on
// its back and pulled through, where there is height to lose. True when it is on its way.
bool turnBack(State& s, const Local& L, const Eye& e, Controls* h, double* lever) {
    ShowState& k = s.show;
    const bool over = k.part == BACK_OVER;
    *lever = over ? 1 : 0.4;
    if (k.mark == 0) {   // over: up and on to its back. Under: on to its back, and
        if (over) { h->pitch = 1; if (e.ahead < 0 && e.up < 34) k.mark = 1; }
        else { h->roll = 1; if (std::fabs(L.roll) > 152 * D2R) k.mark = 1; }
    } else if (k.mark == 1) {   // over: rolled upright. Under: pulled down and round to the other horizon
        if (over) { h->roll = 1; if (std::fabs(L.roll) < 34 * D2R) k.mark = 2; }
        else { h->pitch = 1; if (e.ahead < 0 && e.up > -26) k.mark = 2; }
        if (k.mark == 2) k.way = -k.way;
    } else { *lever = 1; return dot(rot(s.q, L.vAirBody), e.dir) > 60 || L.tas > 140; }   // the way has turned: e.dir is the new one
    return secsIn(s) > LONGEST;
}

// A step of the figure: the stick and the lever for it. True when it is over. A turn is measured about the axis its part
// turns about, and a stick let go some way before the mark, for the craft runs on (orbit_tv.h).
bool fly(State& s, const Local& L, const Eye& e, Controls* h, double* lever) {
    ShowState& k = s.show;
    const double hover = tv::hover(s), t = secsIn(s), turned = std::fabs(k.turned) * R2D;
    *lever = 1;
    switch (k.figure) {
    case OC_SHOW_UP:   // as soon as the wheels are clear: the nose to the zenith, and the throttle back to the weight
        if (k.part == 1) { h->pitch = 1; if (e.up > 70 || e.ahead < 0) part(s, 2); break; }
        *lever = hover;
        return L.vs < 45;
    case OC_SHOW_STAND:
        *lever = hover;
        if (k.part == 1) { if (s.tv.hang && L.tas < 4) part(s, 2); }
        else if (k.part == 2) { if (t > 1.5) part(s, 3); }
        else if (k.part == 3) { h->pitch = -1; if (e.up < 50 && e.ahead > 0) part(s, 4); }          // the nose let down to look about
        else if (k.part == 4) { if (t > 1.2) part(s, 5); }
        else if (k.part == 5) { h->yaw = 1; k.turned += dot(rot(s.q, s.w), L.up) * OC_DT; if (turned > 349) part(s, 6); }
        else if (k.part == 6) { if (t > 1.5) part(s, 7); }
        else { *lever = 1; h->pitch = e.up > 24 ? -1 : 0; return L.tas > 60; }                      // and away
        break;
    case OC_SHOW_COBRA:
        *lever = std::fmin(1.0, hover + 0.25);
        if (k.part == 1) { h->pitch = 1; if (e.attack > 84) part(s, 2); }
        else if (k.part == 2) { if (t > 1.4) part(s, 3); }
        else if (k.part == 3) { h->pitch = -1; if (e.up < 26 && e.ahead > 0) part(s, 4); }
        else { *lever = 1; return t > 1.2; }
        break;
    case OC_SHOW_SOMERSAULT:
        if (k.part == 1) { h->pitch = 1; k.turned += s.w.y * OC_DT; if (turned > 338) part(s, 2); }
        else return t > 1;
        break;
    case OC_SHOW_OVER: {
        const int was = k.part;
        k.part = BACK_OVER;
        const bool done = turnBack(s, L, e, h, lever);
        k.part = was;
        return done;
    }
    case OC_SHOW_ROUND:
        if (k.part == 1) { h->yaw = 1; k.turned += dot(rot(s.q, s.w), L.up) * OC_DT; if (turned > 345) part(s, 2); }
        else return t > 1;
        break;
    case OC_SHOW_ROLLS:
        *lever = 0.6;
        if (k.part == 1) { if (t > 0.1) h->pitch = 0.5; if (e.up > 13) part(s, 2); }                // the nose a little up, for the height it costs
        else if (k.part == 2) { h->roll = 1; k.turned += s.w.x * OC_DT; if (turned > 694) part(s, 3); }
        else return t > 0.8;
        break;
    case OC_SHOW_SLIDE:
        if (k.part == 1) { h->pitch = 1; if (e.up > 70 || e.ahead < 0) part(s, 2); }
        else if (k.part == 2) { *lever = hover; if (s.tv.hang && L.tas < 3) part(s, 3); }           // to a stand first, or it would slide off sideways
        else if (k.part == 3) { *lever = 0.27; if (L.vs < -15) part(s, 4); }                        // closed on it: back down the way it came, on its tail
        else { *lever = 1; h->pitch = -1; return e.up < 30 && e.ahead > 0; }                        // and the nose falls through, forward
        break;
    case OC_SHOW_SPIN:
        *lever = std::fmax(0.27, 0.5 * hover);                                                      // too little to carry it
        if (k.part == 1) { h->pitch = 1; if (e.attack > 72) part(s, 2); }
        else if (k.part == 2) { if (t > 1.6) part(s, 3); }
        else if (k.part == 3) { h->pitch = -1; if (e.up < 20 && e.ahead > 0) part(s, 4); }
        else if (k.part == 4) { h->yaw = 1; k.turned += dot(rot(s.q, s.w), L.up) * OC_DT; if (turned > 526 || L.alt < 520 + k.floor) part(s, 5); }
        else { *lever = 1; return t > 1; }
        break;
    default: return true;
    }
    return t > LONGEST;
}

const int PROGRAMME[] = {OC_SHOW_UP, OC_SHOW_STAND, OC_SHOW_COBRA, OC_SHOW_SOMERSAULT, OC_SHOW_OVER, OC_SHOW_ROUND, OC_SHOW_ROLLS, OC_SHOW_SLIDE, OC_SHOW_SPIN, OC_SHOW_HOME};
const int FIGURES = sizeof PROGRAMME / sizeof PROGRAMME[0] - 1;   // the landing is not one

int after(int f) {
    for (int i = 0; i < FIGURES; ++i) if (PROGRAMME[i] == f) return PROGRAMME[i + 1];
    return PROGRAMME[0];   // the take-off
}

// The take-off: full thrust, straight, and the stick back at 95 m/s, as the crew to orbit does it, until the wheels are clear.
void takeOff(State& s, const Local& L, double* throttle) {
    *throttle = 1;
    s.brake = 0;
    const double off = wrap(s.show.line - L.heading);
    s.steer = clampd(2.0 * off - 0.5 * s.w.z, -0.3, 0.3);
    s.phiT = 0;
    s.thetaT = L.tas < 92 && s.onGround ? L.pitch : std::fmin(s.thetaT + 4 * D2R * OC_DT, 12 * D2R);
    rateLoop(s, L, airLaw(s, L, clampd(1.0 * off, -0.1, 0.1)));
    if (!s.onGround && L.alt > 14) { s.gear = 0; figure(s, OC_SHOW_UP); part(s, 1); s.show.number = 1; }
}

int refusal(const State& s, const Local& L) {
    if (s.crashed || s.dock.held || s.deck.onDeck) return OC_SHOW_NO_CRAFT;
    if (L.alt > OC_SHOW_CEILING_M || L.mach > 0.9) return OC_SHOW_NO_HIGH;
    const double ground = norm(s.v - cross(V3{0, 0, WE}, s.r));
    if (s.onGround) {
        const V3 p = sitePos(s.r, timeOf(s));
        const double along = p.x * std::sin(site.hdg) + p.y * std::cos(site.hdg), aside = p.x * std::cos(site.hdg) - p.y * std::sin(site.hdg);
        if (std::fabs(wrap(site.hdg - L.heading)) > 10 * D2R || std::fabs(aside) > 20 || along < -200 || along > 1200) return OC_SHOW_NO_PLACE;
    }
    if (s.prop < 7000 && !(s.onGround && ground < 1)) return OC_SHOW_NO_PROP;
    return OC_SHOW_NO_NONE;
}

}   // namespace

void showReset(State& s) { s.show = ShowState{}; }

void showEngage(State& s, int was) {
    ShowState& k = s.show;
    const Local L = localOf(s);
    const int no = refusal(s, L);
    if (no) { k.refused = no; s.autoMode = was; return; }
    k = ShowState{};
    k.tvWas = s.tv.on;
    k.began = k.since = s.n;
    k.way = 1;
    const V3 p = sitePos(s.r, timeOf(s));
    if (std::hypot(p.x, p.y) < 15000) {   // over the field: along the runway, its middle the display's
        k.line = site.hdg;
        k.centre = V3{std::sin(site.hdg), std::cos(site.hdg), 0} * 1900.0;
        if (std::cos(L.heading - k.line) < 0) k.way = -1;
    } else {
        k.line = L.heading;
        k.centre = p + V3{std::sin(L.heading), std::cos(L.heading), 0} * 2500.0;
    }
    s.tv.on = 1;   // whoever takes the controls in the middle of a figure has the same law under their hands
    if (s.onGround) {
        if (norm(s.v - cross(V3{0, 0, WE}, s.r)) < 1) s.prop = std::fmin(s.prop, OC_SHOW_PROP_KG);   // at rest: loaded light for it
        k.figure = OC_SHOW_ROLL;
        s.thetaT = L.pitch;
        s.phiT = 0;
    } else {
        k.floor = clampd(L.alt - 900, 0, OC_SHOW_CEILING_M);
        k.number = 2;       // no take-off to go straight up from, nor a stand to come to from it
        k.figure = OC_SHOW_COBRA;
        ++k.number;
        k.part = SETTLING;   // as it is found, whatever it is doing
    }
}

void showCrew(State& s, const Local& L, double* throttle) {
    ShowState& k = s.show;
    s.brake = 0;
    s.steer = 0;
    if (k.figure == OC_SHOW_ROLL) {
        if (s.tv.flying) tvYield(s, OC_TV_NO_CREW);
        takeOff(s, L, throttle);
        return;
    }
    s.gear = 0;
    Eye e = look(s, L);
    if (k.part == SETTLING) {   // from wherever the figure left it, to flying
        *throttle = 1;
        if (tv::bringBack(s, L, throttle)) return;
        part(s, 0);
    }
    if (k.part == BACK_OVER || k.part == BACK_UNDER) {
        Controls h{};
        const bool done = turnBack(s, L, e, &h, throttle);
        tv::fly(s, L, h, throttle);
        if (done) part(s, SETTLING);
        return;
    }
    if (k.part == 0) {
        const Start want = startOf(k.figure);
        if (k.figure == OC_SHOW_HOME) {   // the programme is flown: home
            const int tvWas = k.tvWas;
            tvYield(s, OC_TV_NO_CREW);
            s.tv.on = tvWas;
            k = ShowState{};
            s.autoMode = OC_AUTO_RETURN;
            s.atmoLaw = s.holdValid = 0;
            returnEngage(s);
            fdHanded(s, OC_AUTO_SHOW);
            returnCrew(s, L, throttle);
            return;
        }
        if (want.speed == 0) part(s, 1);   // it goes on from the last
        else if (away(e)) {
            if (e.past > 0) { k.way = -k.way; e = look(s, L); }   // the way along the line that leads to the middle
            k.since = s.n;
            bring(s, L, e, want, throttle);
            return;
        }
        else if (e.past > OUT_M && e.ahead > 0.9 && L.tas > 80) part(s, L.alt > want.height + want.more + k.floor && L.alt > 900 + k.floor ? BACK_UNDER : BACK_OVER);
        else if (bring(s, L, e, want, throttle) || secsIn(s) > LONGEST) part(s, 1);
        else return;
    }
    if (k.part > 0) {
        Controls h{};
        const bool done = fly(s, L, e, &h, throttle);
        tv::fly(s, L, h, throttle);
        if (done) {
            const int next = after(k.figure);
            figure(s, next);
            if (next != OC_SHOW_STAND) part(s, SETTLING);
        }
    } else {
        tv::fly(s, L, Controls{}, throttle);
    }
}

void showWriteOut(const State& s) {
    const ShowState& k = s.show;
    std::memset(out, 0, sizeof out);
    out[OC_SHOW_WHY] = k.refused;
    out[OC_SHOW_OF] = FIGURES;
    if (s.autoMode != OC_AUTO_SHOW) return;
    out[OC_SHOW_FIGURE] = k.figure;
    out[OC_SHOW_SETTING] = k.part <= 0 && k.figure != OC_SHOW_ROLL;
    out[OC_SHOW_NUMBER] = k.number;
    out[OC_SHOW_TURNED_DEG] = std::fabs(k.turned) * R2D;
    out[OC_SHOW_SECS] = (s.n - k.began) * OC_DT;
    out[OC_SHOW_CENTRE_E] = k.centre.x;
    out[OC_SHOW_CENTRE_N] = k.centre.y;
    out[OC_SHOW_LINE_DEG] = std::fmod(k.line * R2D + 360, 360);
}

void showHash(const State& s, unsigned& h) {
    if (s.autoMode != OC_AUTO_SHOW) return;
    const ShowState& k = s.show;
    const double v[] = {(double)k.figure, (double)k.part, (double)k.number, (double)k.way, (double)k.refused, (double)k.tvWas, (double)k.began, (double)k.since,
                        k.turned, k.line, k.floor, k.mark, k.centre.x, k.centre.y, k.centre.z};
    hashDoubles(h, v, sizeof v / sizeof v[0]);
}

}   // namespace oc

extern "C" {

const double* oc_show_out(void) { return oc::out; }
int oc_show_out_len(void) { return OC_SHOW_COUNT; }

}   // extern "C"
