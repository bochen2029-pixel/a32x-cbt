// Words.cpp - see Bridge/Words.h. The letters past ASCII are written as their UTF-8 bytes. MIT.

#include "Bridge/Words.h"

#include "Bridge/Frames.h"

#include <cstdio>
#include <cstring>

#include "../Quiet.h"

#define T_DOT " \xC2\xB7 "          /* a middle dot between spaces */
#define T_DEG "\xC2\xB0"            /* degrees */
#define T_TIMES "\xC3\x97"          /* the multiplication sign */
#define T_ALPHA "\xCE\xB1"
#define T_BETA "\xCE\xB2"
#define T_OMEGA "\xCF\x89"
#define T_SQ "\xC2\xB2"             /* squared */
#define T_MINUS "\xE2\x88\x92"      /* the minus sign, not a hyphen */
#define T_DASH "\xE2\x80\x94"
#define T_MORE "\xE2\x80\xA6"       /* three dots */

namespace rtr {

namespace {

std::string say(std::initializer_list<std::string> parts) {
    std::string s;
    for (const std::string& p : parts) s += p;
    return s;
}

std::string padStart(std::string s, size_t n) { return s.size() < n ? std::string(n - s.size(), ' ') + s : s; }
std::string padEnd(std::string s, size_t n) { return s.size() < n ? s + std::string(n - s.size(), ' ') : s; }
std::string zeros(int v, size_t n) {
    std::string s = std::to_string(v);
    return s.size() < n ? std::string(n - s.size(), '0') + s : s;
}

// a word from a list, or nothing for a number that is past its end
template <int N>
const char* pick(const char* const (&list)[N], int i, const char* otherwise = "") { return i >= 0 && i < N ? list[i] : otherwise; }

constexpr double PROP_FULL = 30000;   // kg at the start (internal.h, M_PROP0)

std::string coach(const Snapshot& s, const Hands& hands);

// ---- docking ----

std::string portDistance(double m) {
    const double a = std::fabs(m);
    return a < 10 ? num(m, 2) + " m" : a < 100 ? num(m, 1) + " m" : distance(m);
}
std::string offset(double m) { const double a = std::fabs(m); return withSign(m, a < 10 ? 2 : a < 100 ? 1 : 0); }
std::string way(double closing) { return say({closing >= 0 ? "closing " : "opening ", num(std::fabs(closing), 2), " m/s"}); }

std::string dockVerdict(const double* d) {
    switch (whole(d[OC_DOCK_VERDICT])) {
    case OC_DOCK_V_CAPTURED: return say({"captured at ", num(d[OC_DOCK_C_SPEED], 2), " m/s"});
    case OC_DOCK_V_FAST: return say({"too fast: ", num(d[OC_DOCK_C_SPEED], 2), " m/s, the latches take ", num(OC_DOCK_V_MAX, 2), " at most"});
    case OC_DOCK_V_SLOW: return say({"too slow: ", num(d[OC_DOCK_C_SPEED], 3), " m/s, the latches need ", num(OC_DOCK_V_MIN, 2)});
    case OC_DOCK_V_OFFSET: return say({"off the centre: ", num(d[OC_DOCK_C_OFFSET], 2), " m, the drogue takes ", num(OC_DOCK_TOL_OFFSET_M, 2)});
    case OC_DOCK_V_SLIDING: return say({"sliding: ", num(d[OC_DOCK_C_SLIDE], 2), " m/s across the face, ", num(OC_DOCK_TOL_SLIDE, 2), " at most"});
    case OC_DOCK_V_ANGLE: return say({"the nose ", num(d[OC_DOCK_C_ANGLE_DEG], 1), T_DEG " off the axis, ", num(OC_DOCK_TOL_ANGLE_DEG, 0), T_DEG " at most"});
    case OC_DOCK_V_ROLL: return say({"the key ", num(std::fabs(d[OC_DOCK_C_ROLL_DEG]), 1), T_DEG " out of phase, ", num(OC_DOCK_TOL_ROLL_DEG, 0), T_DEG " at most"});
    case OC_DOCK_V_ROLL_RATE:
        return say({"the spin ", num(std::fabs(d[OC_DOCK_C_ROLL_RATE_DPS]), 2), T_DEG "/s off the port's, ", num(OC_DOCK_TOL_ROLL_RATE_DPS, 1), T_DEG "/s at most"});
    default: return "";
    }
}

std::string hitText(const double* d) {
    static const char* const HITS[] = {"nothing", "the hull", "the roof", "a rim wall", "a spoke", "the hub", "the port", "the deck", "a bulkhead", "a radiator", "the solar mast"};
    static const char* const PARTS[] = {"nothing", "the probe", "the nose", "the body", "the left wing", "the right wing", "the tail", "the gear"};
    if (whole(d[OC_DOCK_HIT]) == OC_DOCK_HIT_PORT) return say({"the probe struck the port at ", num(d[OC_DOCK_C_SPEED], 1), " m/s, past its stroke"});
    return say({pick(PARTS, whole(d[OC_DOCK_HIT_PART]), "the craft"), " hit ", pick(HITS, whole(d[OC_DOCK_HIT]), "the Ring")});
}

// The deck's business: the port's numbers are not what is being flown.
bool deckBusiness(const Snapshot& s) {
    const int flier = whole(s.out[OC_AUTO]);
    return flier == OC_AUTO_DECK || flier == OC_AUTO_AUTOLAND || (flier == OC_AUTO_OFF && whole(s.out[OC_SAS]) == OC_SAS_DECK);
}

// What the craft does by itself when the stick is let go: in the air by its law, out of it by its hold (hud.js).
std::string letsGo(const Snapshot& s) {
    static const char* const W[] = {"it holds still", "it points the way it goes", "it points back the way it came", "it points at the Ring", "it stays on the port", "it hovers"};
    return s.out[OC_AIR_LAW] > 0.5 ? "it holds the pitch and bank you leave" : pick(W, whole(s.out[OC_SAS]));
}

bool dockStatus(const Snapshot& s, Status* o) {
    const double* d = s.dock;
    const int phase = whole(d[OC_DOCK_PHASE]), flier = whole(s.out[OC_AUTO]);
    const char* take = "Space: take the controls" T_DOT ".: faster";   // the crew's docking takes minutes
    if (s.out[OC_CRASHED] > 0) {
        if (!(d[OC_DOCK_HIT] > 0)) return false;
        *o = {"CRASHED" T_DOT + hitText(d), "Backspace to start again"};
        return true;
    }
    if (phase == OC_DOCK_PH_DOCKED) { *o = {"DOCKED AT THE HUB" T_DOT "turning with the Ring", "Enter: go aboard" T_DOT "P: let go" T_DOT "R: the crew flies home"}; return true; }
    if (phase == OC_DOCK_PH_CAPTURED) { *o = {"CAPTURED" T_DOT "the latches draw the craft in", ""}; return true; }
    if (flier == OC_AUTO_DOCK) {
        if (phase == OC_DOCK_PH_TRANSFER) *o = {say({"DOCKING" T_DOT, distance(s.out[OC_PORT_RANGE]), " to the hold point"}), take};
        else if (phase == OC_DOCK_PH_ALIGN)
            *o = {say({"DOCKING" T_DOT "LINING UP" T_DOT "key ", withSign(d[OC_DOCK_ROLL_DEG], 1), T_DEG ", spin ", withSign(d[OC_DOCK_ROLL_RATE_DPS], 2), T_DEG "/s"}), take};
        else *o = {say({"DOCKING" T_DOT "CLOSING" T_DOT, portDistance(d[OC_DOCK_GAP]), ", ", way(d[OC_DOCK_CLOSING])}), take};
        return true;
    }
    if (flier == OC_AUTO_OFF && whole(s.out[OC_SAS]) == OC_SAS_PORT && d[OC_DOCK_RANGE] < 5000) {
        *o = {say({"HAND" T_DOT "ON THE PORT" T_DOT, portDistance(d[OC_DOCK_GAP]), ", ", way(d[OC_DOCK_CLOSING])}), "I K in, out" T_DOT "J L left, right" T_DOT "U M up, down"};
        return true;
    }
    return false;
}

void dockLines(const Snapshot& s, std::vector<std::string>* out) {
    static const char* const LABELS[] = {"", "TO HOLD POINT", "LINING UP", "CLOSING", "CAPTURED", "DOCKED"};
    const double* d = s.dock;
    const int phase = whole(d[OC_DOCK_PHASE]);
    if (s.out[OC_CRASHED] > 0 || !(d[OC_DOCK_RANGE] < 3000 || phase != OC_DOCK_PH_NONE || d[OC_DOCK_DOCKED] > 0.5) || deckBusiness(s)) return;
    const std::string last = d[OC_DOCK_C_T] > 0 ? dockVerdict(d) : "";
    if (phase == OC_DOCK_PH_DOCKED) { out->push_back("DOCK DOCKED at the hub" + (last.empty() ? "" : ", " + last)); return; }
    out->push_back(say({"DOCK ", padEnd(pick(LABELS, phase), 15), "port ", portDistance(d[OC_DOCK_RANGE]), "   ", way(d[OC_DOCK_CLOSING])}));
    if (phase == OC_DOCK_PH_TRANSFER && d[OC_DOCK_RANGE] >= 3000) return;
    out->push_back(say({"     off right ", offset(d[OC_DOCK_OFF_Y]), "  down ", offset(d[OC_DOCK_OFF_Z]), " m   moving ", withSign(d[OC_DOCK_RATE_Y], 2), " ", withSign(d[OC_DOCK_RATE_Z], 2), " m/s"}));
    out->push_back(say({"     nose ", num(d[OC_DOCK_ANGLE_DEG], 1), T_DEG " off the axis   key ", withSign(d[OC_DOCK_ROLL_DEG], 1), T_DEG "   spin ", withSign(d[OC_DOCK_ROLL_RATE_DPS], 2), T_DEG "/s"}));
    if (!last.empty()) out->push_back("     last contact: " + last);
}

// ---- the flight home ----

std::string side(double m) {
    if (std::fabs(m) < 50) return "dead ahead";
    return distance(std::fabs(m)) + (m > 0 ? " left" : " right");
}
std::string kw(double w) { return num(w / 1000, 0) + " kW/m" T_SQ; }

bool homeStatus(const Snapshot& s, const Seat& seat, Status* o) {
    const double* r = s.ret;
    const int flier = whole(s.out[OC_AUTO]);
    const std::string take = "Space: take the controls", faster = T_DOT ".: faster";
    if (flier == OC_AUTO_OFF && seat.homeward) {
        if (s.out[OC_CRASHED] > 0) { *o = {"CRASHED", "Backspace to start again"}; return true; }
        *o = {"HAND" T_DOT "let go, and " + letsGo(s), "Space: the crew flies home from here"};
        const std::string next = coach(s, seat.hands);
        if (!next.empty()) o->hint = next;
        return true;
    }
    if (flier != OC_AUTO_RETURN) return false;
    const std::string togo = distance(r[OC_RET_TOGO]), burn = wait(r[OC_RET_T_EVENT]);
    const std::string skip = r[OC_RET_T_EVENT] >= SKIP_UNTIL_S ? "R again: skip ahead to the burn" T_DOT : "";
    const int event = whole(r[OC_RET_EVENT]);
    switch (whole(r[OC_RET_PHASE])) {
    case OC_RET_PH_DEPART: {
        const double opening = s.out[OC_RING_RATE];
        *o = {say({"HOME" T_DOT "LEAVING THE RING" T_DOT, distance(s.out[OC_RING_RANGE]), " out", opening > 0.5 ? ", " + num(opening, 0) + " m/s" : ""}),
              seat.skipping ? "skipping ahead" T_MORE : "R again: skip ahead to the burn" T_DOT + take};
        return true;
    }
    case OC_RET_PH_WAIT:
        if (event == OC_RET_EV_LOWER) {
            *o = seat.skipping ? Status{"HOME" T_DOT "SKIPPING" T_DOT "round off in " + burn, "R again: stop skipping"} : Status{"HOME" T_DOT "ROUNDING OFF FIRST" T_DOT "in " + burn, skip + take};
            return true;
        }
        if (event != OC_RET_EV_BURN) { *o = {"HOME" T_DOT "NO PASS WITHIN REACH YET", "the crew looks again every 10 min" T_DOT + take}; return true; }
        *o = seat.skipping ? Status{"HOME" T_DOT "SKIPPING" T_DOT "the burn in " + burn, "R again: stop skipping"} : Status{"HOME" T_DOT "WAITING" T_DOT "the burn in " + burn, skip + take};
        return true;
    case OC_RET_PH_BURN: *o = {say({"HOME" T_DOT "DE-ORBIT BURN" T_DOT, num(r[OC_RET_DV], 0), " m/s"}), take}; return true;
    case OC_RET_PH_COAST: *o = {"HOME" T_DOT "FALLING TO THE AIR" T_DOT "entry in " + burn, take + faster}; return true;
    case OC_RET_PH_ENTRY: *o = {say({"HOME" T_DOT "ENTRY" T_DOT "Mach ", num(s.out[OC_MACH], 0), T_DOT, togo, " to go"}), take + faster}; return true;
    case OC_RET_PH_TERMINAL: *o = {say({"HOME" T_DOT "TERMINAL AREA" T_DOT, togo, " to go"}), take + faster}; return true;
    case OC_RET_PH_APPROACH: *o = {"HOME" T_DOT "APPROACH" T_DOT "17C in " + togo, take}; return true;
    case OC_RET_PH_FLARE: *o = {"HOME" T_DOT "FLARE", ""}; return true;
    case OC_RET_PH_ROLLOUT: *o = {say({"HOME" T_DOT "ROLLOUT" T_DOT, num(s.out[OC_TAS], 0), " m/s"}), ""}; return true;
    case OC_RET_PH_STOPPED: *o = {say({"HOME" T_DOT "STOPPED ON 17C" T_DOT, distance(r[OC_RET_STOP_ALONG]), " down"}), "\\: start somewhere else" T_DOT "Backspace: start again"}; return true;
    default: return false;
    }
}

void homeLines(const Snapshot& s, std::vector<std::string>* out) {
    const double* r = s.ret;
    const int ph = whole(r[OC_RET_PHASE]), event = whole(r[OC_RET_EVENT]);
    const bool flying = ph > OC_RET_PH_NONE;
    if (!flying && !(r[OC_RET_TOUCHED] > 0)) return;
    if (flying && ph < OC_RET_PH_ROLLOUT) {
        const std::string where = ph <= OC_RET_PH_COAST ? say({"runway ", side(r[OC_RET_CROSS]), " of the pass"})
                                  : ph >= OC_RET_PH_APPROACH ? num(std::fabs(r[OC_RET_CROSS]), 1) + " m off the line" : "runway " + side(r[OC_RET_CROSS]);
        out->push_back(say({"HOME ", padStart(distance(r[OC_RET_RANGE]), 9), " to KDFW 17C   ", where, "   path to go ", distance(r[OC_RET_TOGO])}));
    }
    if (r[OC_RET_HEAT_PEAK] > 1000 || r[OC_RET_LOAD_PEAK] > 0.05) {
        out->push_back(say({"HEAT ", kw(r[OC_RET_HEAT]), r[OC_RET_HEAT] > OC_RET_HEAT_LIMIT * 0.85 ? " !" : "", " (peak ", kw(r[OC_RET_HEAT_PEAK]), ")   ", num(r[OC_RET_HEAT_LOAD] / 1e6, 0),
                            " MJ/m" T_SQ "   skin ", num(r[OC_RET_TEMP], 0), " K   LOAD ", num(r[OC_RET_LOAD], 2), " g (peak ", num(r[OC_RET_LOAD_PEAK], 2), ")"}));
    }
    if (ph == OC_RET_PH_COAST || ph == OC_RET_PH_ENTRY) {
        const double miss = r[OC_RET_MISS], bank = r[OC_RET_BANK_CMD_DEG];
        out->push_back(say({"GUIDE bank ", bank >= 0 ? "R " : "L ", num(std::fabs(bank), 0), T_DEG "   " T_ALPHA " ", num(r[OC_RET_ALPHA_CMD_DEG], 0), T_DEG "   ", std::to_string(whole(r[OC_RET_REVERSALS])),
                            " reversals   gate ", miss >= 0 ? "+" + distance(miss) : T_MINUS + distance(-miss)}));
    }
    if (ph == OC_RET_PH_WAIT && event == OC_RET_EV_LOWER)
        out->push_back(say({"PLAN first round the orbit off: ", num(r[OC_RET_DV], 0), " m/s at its lowest point in ", wait(r[OC_RET_T_EVENT]), ", then a pass"}));
    if ((ph == OC_RET_PH_WAIT || ph == OC_RET_PH_DEPART) && event == OC_RET_EV_BURN) {
        const std::string margin = r[OC_RET_SKIPPED] > 0 ? say({" (", std::to_string(whole(r[OC_RET_SKIPPED])), " short of margin)"}) : "";
        out->push_back(say({"PLAN de-orbit ", num(r[OC_RET_DV], 0), " m/s in ", wait(r[OC_RET_T_EVENT]), "   ", std::to_string(whole(r[OC_RET_PASSES])), " passes let go", margin, "   reach ", distance(r[OC_RET_REACH])}));
    }
    if (ph == OC_RET_PH_APPROACH || ph == OC_RET_PH_FLARE)
        out->push_back(say({"GLIDE ", num(std::fabs(r[OC_RET_GLIDE_DEV]), 0), " m ", r[OC_RET_GLIDE_DEV] >= 0 ? "above" : "below", " the 3" T_DEG " path"}));
    const double wind = std::hypot(r[OC_RET_WIND_E], r[OC_RET_WIND_N]);
    if (ph >= OC_RET_PH_TERMINAL && ph <= OC_RET_PH_FLARE && wind > 0.5) {
        const int from = (int)std::floor(std::fmod(std::atan2(-r[OC_RET_WIND_E], -r[OC_RET_WIND_N]) / RAD + 360, 360) + 0.5);
        out->push_back(say({"WIND ", zeros(from, 3), T_DEG " ", num(wind, 0), " m/s, as the crew reckons it from air data"}));
    }
    if (r[OC_RET_TOUCHED] > 0) {
        out->push_back(say({"DOWN ", num(r[OC_RET_TD_ALONG], 0), " m past the threshold, ", num(std::fabs(r[OC_RET_TD_OFF]), 1), " m ", r[OC_RET_TD_OFF] >= 0 ? "right" : "left", " of the line, sinking ",
                            num(r[OC_RET_TD_SINK], 2), " m/s", r[OC_RET_STOPPED] > 0 ? "   stopped at " + distance(r[OC_RET_STOP_ALONG]) : ""}));
    }
}

// ---- the flight deck ----

std::string deckVerdict(const double* d) {
    const std::string pad = padName(d[OC_DECK_TD_PAD]);
    switch (whole(d[OC_DECK_TD_VERDICT])) {
    case OC_DECK_V_LANDED: return say({"landed on ", pad, " at ", num(d[OC_DECK_TD_SINK], 2), " m/s, ", num(d[OC_DECK_TD_OFF], 1), " m from its centre"});
    case OC_DECK_V_CRASHED:
        if (d[OC_DECK_TD_SINK] > OC_DECK_CRASH_SINK) return say({"down at ", num(d[OC_DECK_TD_SINK], 1), " m/s: the legs take ", num(OC_DECK_CRASH_SINK, 0)});
        if (d[OC_DECK_TD_DRIFT] > OC_DECK_CRASH_DRIFT) return say({num(d[OC_DECK_TD_DRIFT], 1), " m/s across the deck at the touch: the gear takes ", num(OC_DECK_CRASH_DRIFT, 0)});
        if (d[OC_DECK_TD_TILT_DEG] > OC_DECK_CRASH_TILT_DEG) return num(d[OC_DECK_TD_TILT_DEG], 0) + T_DEG " off level at the touch: a wingtip met the deck";
        return "struck the deck";
    case OC_DECK_V_FIRM: return say({"a firm touchdown on ", pad, ": ", num(d[OC_DECK_TD_SINK], 2), " m/s, ", num(OC_DECK_TOL_SINK, 1), " is good"});
    case OC_DECK_V_DRIFTING: return say({"down drifting ", num(d[OC_DECK_TD_DRIFT], 2), " m/s across, ", num(OC_DECK_TOL_DRIFT, 1), " is good"});
    case OC_DECK_V_TILTED: return say({"down ", num(d[OC_DECK_TD_TILT_DEG], 1), T_DEG " off level, ", num(OC_DECK_TOL_TILT_DEG, 0), T_DEG " is good"});
    case OC_DECK_V_OFF_PAD: return say({"down ", num(d[OC_DECK_TD_OFF], 0), " m from ", pad, "'s centre, ", num(OC_DECK_TOL_OFF_M, 0), " is good"});
    default: return "";
    }
}

const char* const DECK_LABELS[] = {"", "TO HOLD POINT", "OUT", "COAST", "FINAL", "HOVER", "DESCEND", "ON DECK", "LIFT", "CLIMB", "COAST IN", "ARRIVE"};

bool deckStatus(const Snapshot& s, Status* o) {
    const double* d = s.deck;
    const char* take = "Space: take the controls";
    const int phase = whole(d[OC_DECK_PHASE]), flier = whole(s.out[OC_AUTO]);
    if (s.out[OC_CRASHED] > 0) return false;
    const std::string pad = padName(d[OC_DECK_PAD]), left = d[OC_DECK_PLAN_TIME] >= 0 ? T_DOT + num(d[OC_DECK_PLAN_TIME], 0) + " s" : "";
    const std::string swivel = "swivel " + num(d[OC_DECK_NOZZLE_DEG], 0) + T_DEG, hold = distance(s.out[OC_PORT_RANGE]) + " to the hold point";
    if (flier == OC_AUTO_DECK) {
        switch (phase) {
        case OC_DECK_PH_TRANSFER: *o = {"DECK" T_DOT + hold, take}; break;
        case OC_DECK_PH_DEPART: *o = {say({"DECK" T_DOT "OUT INTO THE RING" T_DOT, pad, left}), take}; break;
        case OC_DECK_PH_WAIT: *o = {say({"DECK" T_DOT "COAST" T_DOT, pad, left, T_DOT "the deck by at ", num(std::fabs(d[OC_DECK_ALONG]), 0), " m/s"}), take}; break;
        case OC_DECK_PH_GLIDE:
            *o = {say({"DECK" T_DOT "FINAL" T_DOT, pad, " ", distance(d[OC_DECK_S]), T_DOT, num(std::fabs(d[OC_DECK_ALONG]), 0), " m/s against the deck" T_DOT, swivel, left}), take};
            break;
        case OC_DECK_PH_HOVER: *o = {say({"DECK" T_DOT "HOVER over ", pad, T_DOT, num(d[OC_DECK_HEIGHT], 1), " m"}), take}; break;
        case OC_DECK_PH_DESCEND:
            *o = {say({"DECK" T_DOT "DESCENDING onto ", pad, T_DOT, num(d[OC_DECK_HEIGHT] - 3, 1), " m" T_DOT, num(std::fabs(d[OC_DECK_VERTICAL]), 2), " m/s"}), take};
            break;
        default: *o = {std::string("DECK" T_DOT) + pick(DECK_LABELS, phase), take}; break;
        }
        return true;
    }
    if (flier == OC_AUTO_TAKEOFF) {
        switch (phase) {
        case OC_DECK_PH_LIFT: *o = {say({"TAKE-OFF" T_DOT "LIFT" T_DOT, num(d[OC_DECK_HEIGHT], 1), " m over ", pad}), take}; break;
        case OC_DECK_PH_CLIMB: *o = {say({"TAKE-OFF" T_DOT "CLIMB" T_DOT, distance(d[OC_DECK_HEIGHT]), " over the floor" T_DOT, swivel, left}), take}; break;
        case OC_DECK_PH_COAST: *o = {say({"TAKE-OFF" T_DOT "COAST" T_DOT, hold, left}), take}; break;
        case OC_DECK_PH_ARRIVE: *o = {say({"TAKE-OFF" T_DOT "ARRIVE" T_DOT, hold, left}), take}; break;
        default: *o = {std::string("TAKE-OFF" T_DOT) + pick(DECK_LABELS, phase), take}; break;
        }
        return true;
    }
    if (phase == OC_DECK_PH_LANDED || d[OC_DECK_ON_DECK] > 0.5) {
        *o = {"ON THE DECK" + (whole(d[OC_DECK_TD_VERDICT]) != OC_DECK_V_NONE ? T_DOT + deckVerdict(d) : ""), std::string(s.ringAir[OC_RA_OPEN] > 0.5 ? "Enter: down the ladder, on foot" T_DOT : "") + "=: lift off" T_DOT "7: the crew takes off"};
        return true;
    }
    if (flier == OC_AUTO_OFF && whole(s.out[OC_SAS]) == OC_SAS_DECK && overDeck(s)) {
        *o = {say({"HAND" T_DOT "DECK HOLD" T_DOT, num(d[OC_DECK_HEIGHT], 1), " m over the floor" T_DOT, num(std::hypot(d[OC_DECK_ALONG], d[OC_DECK_ACROSS]), 1), " m/s" T_DOT, withSign(d[OC_DECK_VERTICAL], 1), " m/s"}),
              "W S A D fly, let go to hold" T_DOT "= " T_MINUS " climb, sink" T_DOT "Q E turn"};
        return true;
    }
    return false;
}

void deckLines(const Snapshot& s, const Seat& seat, std::vector<std::string>* out) {
    const double* d = s.deck;
    const int phase = whole(d[OC_DECK_PHASE]), flier = whole(s.out[OC_AUTO]);
    const bool crew = flier == OC_AUTO_DECK || flier == OC_AUTO_TAKEOFF, down = d[OC_DECK_ON_DECK] > 0.5;
    const bool active = crew || down || phase == OC_DECK_PH_LANDED || (whole(s.out[OC_SAS]) == OC_SAS_DECK && overDeck(s));
    if (s.out[OC_CRASHED] > 0 || !active) return;
    const char* job = (crew ? flier : seat.lastDeckCrew) == OC_AUTO_TAKEOFF ? "take-off" : "landing";
    const char* label = crew ? pick(DECK_LABELS, phase) : down ? "ON DECK" : "HOLD";
    out->push_back(say({"DECK ", padEnd(label, 15), padName(d[OC_DECK_PAD]), "  ", distance(d[OC_DECK_S]), " along the deck   ", num(d[OC_DECK_HEIGHT], 0), " m over the floor"}));
    if (phase == OC_DECK_PH_TRANSFER) return;
    out->push_back(say({"     against the deck ", withSign(d[OC_DECK_ALONG], 1), " along  ", withSign(d[OC_DECK_ACROSS], 1), " across  ", withSign(d[OC_DECK_VERTICAL], 1), " up  m/s   ", num(d[OC_DECK_APPARENT_G], 2),
                        " g   swivel ", num(d[OC_DECK_NOZZLE_DEG], 0), T_DEG}));
    out->push_back(say({"     ILS localizer ", withSign(d[OC_DECK_LOC_M], 1), " m  glide path ", withSign(d[OC_DECK_GS_M], 1), " m   FD ", withSign(d[OC_DECK_FD_ALONG], 1), " ", withSign(d[OC_DECK_FD_ACROSS], 1), " ",
                        withSign(d[OC_DECK_FD_VERTICAL], 1), " m/s"}));
    if (crew && d[OC_DECK_PLAN_TIME] >= 0)
        out->push_back(say({"     the plan: ", num(d[OC_DECK_PLAN_TIME], 0), " s left, ", num(d[OC_DECK_PLAN_DV], 0), " m/s, ", num(d[OC_DECK_PLAN_PROP], 0), " kg   ", std::to_string(whole(d[OC_DECK_PLAN_SOLVES])), " made"}));
    if (whole(d[OC_DECK_TD_VERDICT]) != OC_DECK_V_NONE) out->push_back("     last touchdown: " + deckVerdict(d));
    if (d[OC_DECK_PROP_USED] > 0) out->push_back(say({"     propellant for the ", job, " ", num(d[OC_DECK_PROP_USED], 0), " kg"}));
}

// ---- the autoland (autoland-hud.js) ----

const char* const AUTOLAND_LABELS[] = {"", "TO THE HOLD POINT", "OUT", "CAPTURE", "FINAL", "CONVERT", "HOVER", "DOWN", "LANDED", "WAVE-OFF"};

std::string kg(double v) {   // 1,234 kg
    std::string s = num(std::floor(v + 0.5), 0);
    const size_t first = s[0] == '-' ? 4 : 3;
    for (size_t i = s.size(); i > first;) s.insert(i -= 3, ",");
    return s + " kg";
}
std::string minutes(double t) {   // 3:07
    if (!(t >= 0) || !std::isfinite(t)) return "";
    const long long s = (long long)std::floor(t + 0.5);
    return say({std::to_string(s / 60), ":", zeros((int)(s % 60), 2)});
}

bool autolandStatus(const Snapshot& s, Status* o) {
    const double* a = s.autoland;
    if (s.out[OC_CRASHED] > 0) return false;
    const std::string take = "Space: take the controls", pad = padName(a[OC_AL_PAD]), togo = distance(a[OC_AL_TO_GO]), left = a[OC_AL_TIME] > 0 ? T_DOT + minutes(a[OC_AL_TIME]) : "";
    if (aboutTheDeck(s)) return false;
    if (approachByHand(s)) {
        *o = {say({"HAND" T_DOT "ON THE APPROACH" T_DOT, pad, " ", distance(std::fabs(a[OC_AL_TO_GO]))}), "W faster, let go slows" T_DOT "A D across" T_DOT "= " T_MINUS " the sink" T_DOT "Space: the autoland"};
        return true;
    }
    if (whole(s.out[OC_AUTO]) != OC_AUTO_AUTOLAND) return false;
    const int phase = whole(a[OC_AL_PHASE]);
    switch (phase) {
    case OC_AL_PH_TRANSFER: *o = {"AUTOLAND" T_DOT + distance(s.out[OC_PORT_RANGE]) + " to the hold point", take + T_DOT ".: faster"}; break;
    case OC_AL_PH_DEPART: *o = {"AUTOLAND" T_DOT "OUT INTO THE WHEEL" T_DOT + pad, take + T_DOT "Shift-C: another pad"}; break;
    case OC_AL_PH_CAPTURE: *o = {say({"AUTOLAND" T_DOT "CAPTURE" T_DOT, pad, T_DOT "the floor passing at ", num(std::fabs(s.deck[OC_DECK_ALONG]), 0), " m/s"}), take + T_DOT "Shift-C: another pad"}; break;
    case OC_AL_PH_FINAL: *o = {say({"AUTOLAND" T_DOT "FINAL" T_DOT, pad, " ", togo, left}), take + T_DOT "Shift-C: wave off"}; break;
    case OC_AL_PH_CONVERT: *o = {say({"AUTOLAND" T_DOT "CONVERT" T_DOT, pad, " ", togo, left}), take + T_DOT "Shift-C: wave off"}; break;
    case OC_AL_PH_HOVER: *o = {say({"AUTOLAND" T_DOT "HOVER over ", pad, T_DOT, num(std::fmax(0, a[OC_AL_HEIGHT] - 3), 1), " m"}), take}; break;
    case OC_AL_PH_DESCEND: *o = {say({"AUTOLAND" T_DOT "DOWN" T_DOT, pad, T_DOT, num(std::fmax(0, a[OC_AL_HEIGHT] - 3), 1), " m" T_DOT, num(std::fabs(a[OC_AL_SINK]), 1), " m/s"}), take}; break;
    case OC_AL_PH_WAVEOFF: {
        const std::string why = autolandWaved(whole(a[OC_AL_WAVED]));
        *o = {"AUTOLAND" T_DOT "WAVE-OFF" T_DOT + (why.empty() ? "off the approach" : why), "it goes to the pad from a hover over the air" T_DOT + take};
        break;
    }
    default: *o = {std::string("AUTOLAND") + (pick(AUTOLAND_LABELS, phase)[0] ? T_DOT : "") + pick(AUTOLAND_LABELS, phase), take}; break;
    }
    return true;
}

std::string dots(double m, double dot, const char* over, const char* under) {
    const double n = std::fabs(m) / dot;
    return say({num(std::fabs(m), 1), " m ", m >= 0 ? over : under, " (", num(n, 1), n >= 2 ? " dots, full scale)" : " dots)"});
}

// The page's one line, and then in words what the page has an instrument for (RING_AIR_SPEC.md, 5.1).
void autolandLines(const Snapshot& s, std::vector<std::string>* out) {
    const double* a = s.autoland;
    const bool hand = approachByHand(s);
    if (s.out[OC_CRASHED] > 0 || !(whole(s.out[OC_AUTO]) == OC_AUTO_AUTOLAND || hand)) return;
    const int phase = whole(a[OC_AL_PHASE]);
    const std::string what = hand ? "BY HAND" : pick(AUTOLAND_LABELS, phase);
    if (phase == OC_AL_PH_TRANSFER) { out->push_back(say({"ALND ", padEnd(what, 18), distance(s.out[OC_PORT_RANGE])})); return; }
    out->push_back(say({"ALND ", padEnd(what, 10), padName(a[OC_AL_PAD]), "  ", distance(std::fabs(a[OC_AL_TO_GO])), " to go   propellant used ", kg(a[OC_AL_PROP_USED])}));
    if (hand || (phase >= OC_AL_PH_CAPTURE && phase <= OC_AL_PH_CONVERT)) {
        out->push_back(say({"     path ", dots(a[OC_AL_GS_M], 5, "above", "below"), "   ", dots(a[OC_AL_LOC_M], 10, "toward +axis", "toward " T_MINUS "axis")}));
        out->push_back(say({"     speed ", num(a[OC_AL_SPEED], 1), " of ", num(a[OC_AL_SPEED_REF], 1), " m/s   sink ", num(a[OC_AL_SINK], 1), " m/s   pull ", num(a[OC_AL_PULL], 2), " g"}));
    }
}

// ---- the open Ring's air and the director: the bridge's own words ----

void airLines(const Snapshot& s, std::vector<std::string>* out) {
    const double* a = s.ringAir;
    if (!(a[OC_RA_OPEN] > 0.5) || !(s.out[OC_RING_RANGE] < 9000) || !(a[OC_RA_HEIGHT] < 400)) return;
    out->push_back(say({"AIR  ", num(100 * a[OC_RA_SIGMA], 0), " % at the craft, ", num(a[OC_RA_PRESSURE] / 1000, 1), " kPa   ", num(100 * a[OC_RA_NOZZLE_SIGMA], 0), " % at the nozzle, ", num(a[OC_RA_NOZZLE_HEIGHT], 0),
                        " m up", a[OC_RA_SUCK] > 0 ? "   suck-down " + num(a[OC_RA_SUCK] / 1000, 1) + " kN" : ""}));
}

void directorLine(const Snapshot& s, std::vector<std::string>* out) {
    const double* o = s.out;
    if (!(o[OC_FD_VALID] > 0.5) || whole(o[OC_AUTO]) != OC_AUTO_OFF) return;
    out->push_back(say({"FD   ", directorLabel(whole(o[OC_FD_PHASE])), "   pitch ", fixed(o[OC_FD_PITCH_DEG], 1), T_DEG "  bank ", fixed(o[OC_FD_BANK_DEG], 1), T_DEG "  hdg ", zeros(whole(o[OC_FD_HDG_DEG]) % 360, 3), T_DEG "  thrust ",
                        num(100 * o[OC_FD_THROTTLE], 0), " %"}));
}

// ---- thrust vectoring (tv-hud.js); its key here is N ----

constexpr double STILL_MS = 15, CATCH = 0.12;   // m/s: standing, and slower than this, an attack means nothing; how near the hover the throttle is for the hang to take it

// Seconds to the ground at the rate it is falling, when they are few enough to matter: or 0.
int groundIn(const Snapshot& s) {
    const double secs = s.out[OC_VS] < -12 && s.out[OC_ON_GROUND] < 0.5 ? s.out[OC_ALT] / -s.out[OC_VS] : 0;
    return secs > 0 && secs < 7 ? (int)std::fmax(1, std::ceil(secs)) : 0;
}

bool vectoringStatus(const Snapshot& s, Status* o) {
    const double* t = s.tv;
    const Vectoring state = vectoring(s);
    const int flier = whole(s.out[OC_AUTO]);
    if (state == Vectoring::Off || s.out[OC_CRASHED] > 0 || flier == OC_AUTO_SHOW || (flier != OC_AUTO_OFF && state != Vectoring::Returns)) return false;
    const std::string stand = num(t[OC_TV_HOVER] * 100, 0) + "%", open = num(OC_TV_THROTTLE_IN * 100, 0) + "%";
    const int soon = state == Vectoring::Waits ? 0 : groundIn(s);
    const std::string in = T_DOT "GROUND IN " + std::to_string(soon) + " S";
    if (soon && state != Vectoring::Returns) { *o = {"TV" + in, "throttle open, nose up" T_DOT "N brings it back to level flight, if there is the height"}; return true; }
    if (state == Vectoring::Returns) {
        const bool crew = flier != OC_AUTO_OFF, on = t[OC_TV_ON] > 0.5;
        const std::string again = crew ? "then the crew has it" : on ? "throttle over " + open + ": yours at once" : "N: yours at once";
        *o = {"TV" T_DOT "BRINGING IT BACK" + (soon ? in : std::string(" TO LEVEL FLIGHT")), (on && !crew ? std::string(vectoringWhy(whole(t[OC_TV_WHY]))) + T_DOT : "") + again};
        return true;
    }
    if (state == Vectoring::Waits) {
        const int why = whole(t[OC_TV_WHY]);
        if (why == OC_TV_NO_DECK) return false;   // the deck hold's own line says more: its height and its speed
        const std::string how = why == OC_TV_NO_GROUND ? "it takes up ten metres off the runway" : why == OC_TV_NO_THRUST ? "it takes up over " + open + " throttle" : why == OC_TV_NO_PROP ? "the drive is out" : "";
        *o = {std::string("HAND" T_DOT "TV WAITS: ") + vectoringWhy(why), (how.empty() ? "" : how + T_DOT) + "N: off"};
        return true;
    }
    if (state == Vectoring::Stands) {
        *o = {s.out[OC_TAS] > STILL_MS ? "TV" T_DOT "COMING TO A STAND ON THE THRUST" : "TV" T_DOT "STANDING ON THE THRUST", "Q E: turn on the spot" T_DOT "W S: lean the nose" T_DOT "=: climb away" T_DOT "N: off"};
        return true;
    }
    const bool slow = s.out[OC_TAS] < 75 && s.out[OC_ALT] < 60000 && std::fabs(s.out[OC_THROTTLE] - t[OC_TV_HOVER]) > CATCH;
    *o = {"TV" T_DOT "THE STICK TURNS THE CRAFT", slow ? "nose high and the throttle at " + stand + ": it stands on its thrust" T_DOT "N: off" : "S: pull, past the stall" T_DOT "Q E: swing the nose" T_DOT "A D: roll" T_DOT "N: off"};
    return true;
}

void vectoringLines(const Snapshot& s, std::vector<std::string>* out) {
    const double* t = s.tv;
    if (vectoring(s) == Vectoring::Off) return;
    const auto turn = [](double v) { return (v >= 0.5 ? "+" : "") + fixed(v, 0); };
    out->push_back(say({"TV   attack ", fixed(t[OC_TV_ATTACK_DEG], 0), T_DEG "   wing ", fixed(t[OC_TV_LOAD], 1), " g   surfaces ", num(t[OC_TV_GRIP] * 100, 0), "%   hover ", num(t[OC_TV_HOVER] * 100, 0), "%"}));
    out->push_back(say({"     bells ", turn(t[OC_TV_GIMBAL_PITCH_DEG]), T_DEG " ", turn(t[OC_TV_GIMBAL_YAW_DEG]), T_DEG "   swivel ", fixed(t[OC_TV_SWIVEL_DEG], 0), T_DEG "   turning ", turn(t[OC_TV_ROLL_RATE_DEG]), " ",
                        turn(t[OC_TV_PITCH_RATE_DEG]), " ", turn(t[OC_TV_YAW_RATE_DEG]), " " T_DEG "/s"}));
}

// ---- the guard (guard-hud.js) ----

bool guardNearRing(const Snapshot& s) { return s.out[OC_ALT] > 45000 && whole(s.guard[OC_GUARD_DOING]) > 0; }
bool guardHas(const Snapshot& s) { return s.guard[OC_GUARD_FLYING] > 0.5 && !(s.out[OC_CRASHED] > 0); }
bool byHand(const Snapshot& s) { return whole(s.out[OC_AUTO]) == OC_AUTO_OFF && !(s.out[OC_CRASHED] > 0); }
std::string loud(std::string t) {   // in capitals: the page's toUpperCase, for the letters there are
    for (char& c : t) if (c >= 'a' && c <= 'z') c = (char)(c - 'a' + 'A');
    return t;
}

bool guardStatus(const Snapshot& s, Status* o) {
    const double* g = s.guard;
    if (!guardHas(s)) return false;
    const std::string doing = "GUARD" T_DOT + loud(guardDoing(whole(g[OC_GUARD_DOING]))), kept = guardOff(whole(g[OC_GUARD_OFF]));
    const bool hopeless = g[OC_GUARD_HOPELESS] > 0.5;
    if (guardNearRing(s) && !hopeless) *o = {doing + (kept.empty() ? "" : T_DOT "OFF " + loud(kept)), "yours again as soon as it is clear" T_DOT "Shift-G: off"};
    else if (!byHand(s) && !hopeless) *o = {doing, "the crew has it as soon as it is clear of the ground"};
    else if (hopeless) *o = {guardNearRing(s) ? "GUARD" T_DOT "TOO NEAR TO BE SURE" : "GUARD" T_DOT "TOO LOW TO BE SURE", "it flies the best there is from here"};
    else if (s.out[OC_PROP] <= 0) *o = {"GUARD" T_DOT "NO PROPELLANT" T_DOT + loud(guardDoing(whole(g[OC_GUARD_DOING]))), "the softest arrival there is from here: without thrust it cannot save everything"};
    else *o = {doing, "yours again as soon as it is clear of the ground" T_DOT "Shift-G: off"};
    return true;
}

void guardLines(const Snapshot& s, std::vector<std::string>* out) {
    const double* g = s.guard;
    if (!byHand(s) && !guardHas(s)) return;
    const int no = whole(g[OC_GUARD_SILENT]);
    if (!(g[OC_GUARD_ON] > 0.5)) {
        if (s.out[OC_RING_RANGE] < 8000) out->push_back("GUARD off: the Ring is real");
        else if (s.out[OC_ALT] < 45000) out->push_back("GUARD off: the ground is real");
        return;
    }
    if (no == OC_GUARD_NO_HIGH || no == OC_GUARD_NO_WRECK) return;
    if (g[OC_GUARD_FLYING] > 0.5) { out->push_back(say({"GUARD FLIES: ", guardDoing(whole(g[OC_GUARD_DOING])), "  ", fixed(g[OC_GUARD_LOAD], 1), " g"})); return; }
    out->push_back("GUARD on" + (no == OC_GUARD_NO_NONE && g[OC_GUARD_LOW_M] < 1000 ? "   pulled out from here, clear by " + distance(std::fmax(0, g[OC_GUARD_LOW_M])) : ""));
}

// ---- the display (tv-figures.js) ----

bool showStatus(const Snapshot& s, Status* o) {
    const double* w = s.show;
    if (whole(s.out[OC_AUTO]) != OC_AUTO_SHOW || s.out[OC_CRASHED] > 0) return false;
    const int f = whole(w[OC_SHOW_FIGURE]);
    const std::string name = loud(figureName(f));
    const std::string count = f != OC_SHOW_HOME && f != OC_SHOW_ROLL && w[OC_SHOW_NUMBER] > 0.5 ? T_DOT + num(std::fmin(w[OC_SHOW_NUMBER], w[OC_SHOW_OF]), 0) + " of " + num(w[OC_SHOW_OF], 0) : "";
    *o = {say({"DISPLAY" T_DOT, w[OC_SHOW_SETTING] > 0.5 ? "next, " : "", name, count}), "a hand on the stick, or Space: yours, in the middle of anything" T_DOT "V: the view"};
    return true;
}

// ---- the walk ----

std::string spokeName(double k) { return std::to_string(whole(k) % OC_RING_SPOKES + 1); }   // 1 to 6, for people
bool carMoves(const double* w) { const int l = whole(w[OC_WALK_LIFT]); return whole(w[OC_WALK_WHERE]) == OC_WALK_IN_LIFT && (l == OC_LIFT_DOWN || l == OC_LIFT_UP); }

// the page's walk writes a true minus where its flight writes a hyphen
std::string walkSign(double v, int decimals) { return (v >= 0 ? "+" : T_MINUS) + num(std::fabs(v), decimals); }

// What the walker could do with E (walk-math.js, useHint).
std::string useHint(const double* w) {
    switch (whole(w[OC_WALK_USE])) {
    case OC_USE_BOARD: return "E: up the ladder, back aboard";
    case OC_USE_CLIMB: return "E: climb the mast";
    case OC_USE_OFF: return "E: step off the ladder";
    case OC_USE_SCREEN: return "E: look at the screen";
    case OC_USE_HATCH: return "E: go back aboard the craft";
    case OC_USE_CALL: return "E: call the lift";
    case OC_USE_RIDE: return whole(w[OC_WALK_LIFT]) == OC_LIFT_AT_HUB ? "E: ride down to the floor" : "E: ride up to the hub";
    default: return "";
    }
}

// ---- and out in the open (openStatus, openLines) ----

bool outside(const double* w) { return w[OC_WALK_OPEN] > 0.5 && whole(w[OC_WALK_WHERE]) == OC_WALK_ON_FLOOR; }

double wrapPi(double a) { const double b = std::fmod(a + PI_D, 2 * PI_D); return (b < 0 ? b + 2 * PI_D : b) - PI_D; }
double fromDeck(double s) { return wrapPi(s / OC_RING_FLOOR_M - OC_DECK_ANGLE_DEG * RAD) * OC_RING_FLOOR_M; }

// 0 spinward, a quarter turn toward +c: in eight words, and short
const char* bearing(double b) {
    static const char* const W[] = {"spinward", "spinward and +c", "+c", "antispinward and +c", "antispinward", "antispinward and " T_MINUS "c", T_MINUS "c", "spinward and " T_MINUS "c"};
    return W[(((long long)std::floor(b / (PI_D / 4) + 0.5) % 8) + 8) % 8];
}

struct Place { const char* brief; std::string long_; };
Place openPlace(const double* w) {
    const double s = w[OC_WALK_S], c = w[OC_WALK_C], h = w[OC_WALK_H];
    if (w[OC_WALK_CLIMBING] > 0.5) return {"THE MAST", "on the mast's ladder, " + num(h, 1) + " m up"};
    if (std::hypot(s - OC_WALK_MAST_S_M, c - OC_WALK_MAST_C_M) < OC_WALK_GRATE_M + 0.1 && h > OC_WALK_MAST_LOW_M - 0.5) return {"THE MAST", "on the mast's grating, " + num(h, 0) + " m up"};
    if (!(std::fabs(fromDeck(s)) <= OC_DECK_ARC_M / 2)) return {"THE LAND", "on the land, c " + walkSign(c, 0) + " m"};   // what lies there is the page's plan's to say, and it is not here
    if (s > OC_WALK_HANGAR_S0_M && s < OC_WALK_HANGAR_S1_M && c > OC_WALK_HANGAR_C0_M && c < OC_WALK_HANGAR_C1_M) return {"THE HANGAR", "in the hangar"};
    if (w[OC_WALK_CRAFT] > 0.5) {
        const double d = std::hypot(wrapPi((s - w[OC_WALK_CRAFT_S]) / OC_RING_FLOOR_M) * OC_RING_FLOOR_M, c - w[OC_WALK_CRAFT_C]);
        if (d < 14) return {"THE DECK", "by the craft, " + num(d, 0) + " m from its middle"};
    }
    int k = 0;
    double pad = 1e9;
    for (int i = 0; i < OC_DECK_PADS; ++i) {
        const double d = std::hypot(s - (OC_DECK_ANGLE_DEG * RAD * OC_RING_FLOOR_M + (i - (OC_DECK_PADS - 1) / 2.0) * OC_DECK_PAD_SPACING_M), c);
        if (d < pad) { pad = d; k = i; }
    }
    if (OC_DECK_ARC_M / 2 - std::fabs(fromDeck(s)) < 25) return {"THE DECK", say({"on the flight deck, at its ", fromDeck(s) < 0 ? "antispinward" : "spinward", " end"})};
    return {"THE DECK", pad < OC_DECK_PAD_RADIUS_M ? "on pad " + std::to_string(k + 1) : say({"on the flight deck, ", num(pad, 0), " m from pad ", std::to_string(k + 1)})};
}

constexpr double GOOD_AIR = 0.97 * 101325;   // Pa: under it, the air is worth a word

// What the air is like for whoever stands in it: nothing to say of good air, and what to do about thin.
const char* airWords(const double* w) {
    if (w[OC_WALK_BREATH] <= 0.02) return "No breath left: your hands are bringing you down";
    if (w[OC_WALK_BREATH] < OC_WALK_BREATH_HANDS) return "Your hands will not take you higher: go down and breathe";
    if (w[OC_WALK_PRESSURE] < OC_WALK_BREATH_PA) return "Thin air: your breath is going. Look round, and go down";
    if (w[OC_WALK_PRESSURE] < GOOD_AIR) return "The top of the air: it thins fast from here";
    return "";
}

Status openStatus(const double* w) {
    const Place at = openPlace(w);
    const bool climbing = w[OC_WALK_CLIMBING] > 0.5;
    const std::string line = say({"WALK" T_DOT, at.brief, w[OC_WALK_H] > 1.5 && climbing ? T_DOT + num(w[OC_WALK_H], 0) + " m up" : "", T_DOT, w[OC_WALK_GROUND] > 0.5 ? num(w[OC_WALK_G], 2) + " g" : "in the air",
                                  w[OC_WALK_PRESSURE] < GOOD_AIR ? T_DOT "AIR " + num(w[OC_WALK_PRESSURE] / 1000, 0) + " kPa" : ""});
    const std::string thin = airWords(w), use = useHint(w);
    if (!thin.empty()) return {line, thin};
    if (climbing) return {line, use.empty() ? "W S: up and down" : use};
    if (!use.empty()) return {line, use};
    return {line, "W A S D: walk" T_DOT "the mouse: look" T_DOT "Shift: run" T_DOT "Space: jump" T_DOT "G: throw"};
}

std::string coriolisLine(const double* w) {
    const double cs = w[OC_WALK_COR_S], ch = w[OC_WALK_COR_H], cor = std::sqrt(cs * cs + w[OC_WALK_COR_C] * w[OC_WALK_COR_C] + ch * ch);
    if (!(cor > 1e-4)) return "CORIOLIS none: at rest in the ring";
    std::string how;
    if (std::fabs(ch) >= std::fabs(cs)) {
        how = ch < 0 ? "down" : "up";
        if (w[OC_WALK_GROUND] > 0.5 && w[OC_WALK_CENTRIFUGAL] > 0) how += say({": ", ch < 0 ? "heavier" : "lighter", " by ", num(100 * std::fabs(ch) / w[OC_WALK_CENTRIFUGAL], 1), " %"});
    } else how = cs > 0 ? "spinward" : "antispinward";
    return say({"CORIOLIS ", num(cor, 3), " m/s" T_SQ " ", how});
}

// what a jump and a dropped ball came to
void walkResults(const double* w, std::vector<std::string>* out) {
    const auto fell = [](double ds) { return say({num(std::fabs(ds) * 1000, 0), " mm ", ds >= 0 ? "spinward" : "antispinward"}); };
    if (w[OC_WALK_JUMPS] > 0) out->push_back(say({"JUMP   ", num(w[OC_WALK_JUMP_RISE], 2), " m up, ", num(w[OC_WALK_JUMP_T], 2), " s, came down ", fell(w[OC_WALK_JUMP_DS])}));
    if (w[OC_WALK_BALL_FALLS] > 0) out->push_back(say({"BALL   fell ", num(w[OC_WALK_BALL_T], 2), " s, came down ", fell(w[OC_WALK_BALL_DS]), " of straight below"}));
    else if (whole(w[OC_WALK_BALL]) == OC_BALL_FLYING) out->push_back("BALL   falling");
}

std::string walkTime(const double* w, double warp) { return say({"WALK   T+", clockTime(w[OC_WALK_T]), "   TIME ", num(warp, 0), T_TIMES "   the ring turns once in ", num(2 * PI_D / OC_RING_SPIN, 0), " s"}); }
std::string walkSpeed(const double* w) {
    return say({"SPEED  ", num(w[OC_WALK_SPEED], 2), " m/s   spinward ", walkSign(w[OC_WALK_VS], 2), "   along the axis ", walkSign(w[OC_WALK_VC], 2), std::fabs(w[OC_WALK_VH]) > 0.05 ? "   up " + walkSign(w[OC_WALK_VH], 2) : ""});
}

std::vector<std::string> openLines(const double* w, double warp) {
    const double kPa = w[OC_WALK_PRESSURE] / 1000;
    std::vector<std::string> out = {
        walkTime(w, warp),
        "PLACE  " + openPlace(w).long_,
        say({"WEIGHT ", w[OC_WALK_GROUND] > 0.5 ? num(w[OC_WALK_G], 3) + " g" : "in the air", "   " T_OMEGA T_SQ "r ", num(w[OC_WALK_CENTRIFUGAL], 3), " m/s" T_SQ, w[OC_WALK_WADING] > 0.05 ? "   wading, " + num(w[OC_WALK_WADING], 1) + " m" : ""}),
        say({"AIR    ", num(kPa, kPa < 10 ? 2 : 1), " kPa, ", num(100 * w[OC_WALK_SIGMA], 0), "% of the floor's",
             w[OC_WALK_BREATH] < 0.995 ? "   breath " + num(100 * w[OC_WALK_BREATH], 0) + "%" : say({"   breeze ", num(std::hypot(w[OC_WALK_WIND_S], w[OC_WALK_WIND_C]), 1), " m/s ", bearing(std::atan2(w[OC_WALK_WIND_C], w[OC_WALK_WIND_S]))})}),
        walkSpeed(w),
        coriolisLine(w),
    };
    if (w[OC_WALK_CRAFT] > 0.5) {
        const double ds = wrapPi((w[OC_WALK_CRAFT_S] - w[OC_WALK_S]) / OC_RING_FLOOR_M) * OC_RING_FLOOR_M, dc = w[OC_WALK_CRAFT_C] - w[OC_WALK_C], d = std::hypot(ds, dc);
        out.push_back(say({"CRAFT  ", distance(d), " ", d < 3 ? "away" : bearing(std::atan2(dc, ds))}));
    }
    walkResults(w, &out);
    return out;
}

// Up against the side of the lift's housing that has no door, the one that is seen from the hatch (walk-math.js, atLiftsBack).
bool atLiftsBack(const double* w) {
    const double round = 2 * PI_D * OC_WALK_LOBBY_M, s = w[OC_WALK_S] - std::floor(w[OC_WALK_S] / round + 0.5) * round, half = OC_WALK_CAR_M / 2 + OC_WALK_SHAFT_WALL_M;
    return std::fabs(s) < half + 1.5 && w[OC_WALK_C] > OC_WALK_LIFT_C_M - half - 16 && w[OC_WALK_C] < OC_WALK_LIFT_C_M;
}

Status walkStatus(const Snapshot& s, double warp) {
    const double* w = s.walk;
    if (outside(w) && !(w[OC_WALK_ABOARD] > 0.5)) return openStatus(w);
    const std::string g = num(w[OC_WALK_G], w[OC_WALK_G] < 0.1 ? 3 : 2) + " g", use = useHint(w);
    const int where = whole(w[OC_WALK_WHERE]), lift = whole(w[OC_WALK_LIFT]);
    Status o;
    if (w[OC_WALK_ABOARD] > 0.5) o.line = "WALK" T_DOT "BACK ABOARD";
    else if (where == OC_WALK_IN_HUB) o.line = "WALK" T_DOT "THE HUB" T_DOT + g;
    else if (where == OC_WALK_ON_FLOOR) o.line = "WALK" T_DOT "THE FLOOR" T_DOT + g;
    else if (carMoves(w)) o.line = say({"WALK" T_DOT "LIFT ", spokeName(w[OC_WALK_SPOKE]), T_DOT, lift == OC_LIFT_DOWN ? "DOWN" : "UP", T_DOT, distance(w[OC_WALK_LIFT_R]), " from the axis" T_DOT, g});
    else o.line = say({"WALK" T_DOT "LIFT ", spokeName(w[OC_WALK_SPOKE]), T_DOT "AT THE ", lift == OC_LIFT_AT_HUB ? "HUB" : "FLOOR", T_DOT, g});
    if (carMoves(w)) o.hint = std::string("holding the rail") + (warp < 10 ? T_DOT ".: time faster" : "");
    else if (!use.empty()) o.hint = use;
    else if (where == OC_WALK_IN_HUB && atLiftsBack(w)) o.hint = "the lift's door is on the far side: follow the yellow line round";
    else o.hint = "W A S D: walk" T_DOT "the mouse: look" T_DOT "Shift: run" T_DOT "Space: jump";
    return o;
}

std::vector<std::string> walkLines(const Snapshot& s, double warp) {
    const double* w = s.walk;
    if (outside(w)) return openLines(w, warp);
    const int where = whole(w[OC_WALK_WHERE]), lift = whole(w[OC_WALK_LIFT]);
    std::string place;
    if (where == OC_WALK_IN_HUB) place = say({"the hub's lobby, ", num(w[OC_WALK_R], 0), " m from the axis"});
    else if (where == OC_WALK_IN_LIFT) place = say({"lift ", spokeName(w[OC_WALK_SPOKE]), "'s car, ", distance(w[OC_WALK_LIFT_R]), " from the axis"});
    else {
        const double sector = 2 * PI_D * OC_RING_FLOOR_M / OC_RING_SPOKES, k = std::floor(w[OC_WALK_S] / sector + 0.5), ds = w[OC_WALK_S] - k * sector;
        const std::string spoke = "spoke " + spokeName(k);
        place = say({"the floor, ", std::fabs(ds) < OC_WALK_PLAZA_M ? "at " + spoke + "'s plaza" : say({distance(std::fabs(ds)), ds > 0 ? " spinward of " : " antispinward of ", spoke}), ", c ", walkSign(w[OC_WALK_C], 0), " m"});
    }
    const double felt = std::sqrt(w[OC_WALK_FELT_S] * w[OC_WALK_FELT_S] + w[OC_WALK_FELT_C] * w[OC_WALK_FELT_C] + w[OC_WALK_FELT_H] * w[OC_WALK_FELT_H]);
    const double tilt = felt > 1e-6 ? std::acos(clamp(-w[OC_WALK_FELT_H] / felt, -1, 1)) / RAD : 0;
    const std::string pull = say({T_OMEGA T_SQ "r ", num(w[OC_WALK_CENTRIFUGAL], 3), " m/s" T_SQ});
    const bool ground = w[OC_WALK_GROUND] > 0.5;
    std::vector<std::string> out = {
        walkTime(w, warp),
        "PLACE  " + place,
        "WEIGHT " + (ground ? say({num(w[OC_WALK_G], 3), " g   ", pull, "   ", num(tilt, 0), T_DEG " off the floor's up"}) : "in the air   " + pull),
        walkSpeed(w),
    };
    out.push_back(coriolisLine(w));
    if (where == OC_WALK_IN_LIFT || lift == OC_LIFT_DOWN || lift == OC_LIFT_UP) {
        static const char* const STATES[] = {"at the hub", "going down", "at the floor", "going up"};
        out.push_back(say({"LIFT   ", spokeName(w[OC_WALK_SPOKE]), ": ", pick(STATES, lift), ", ", distance(w[OC_WALK_LIFT_R]), " from the axis, ", num(std::fabs(w[OC_WALK_LIFT_V]), 1), " m/s"}));
    }
    walkResults(w, &out);
    return out;
}

// ---- the flight ----

// What a pilot on the runway or near it does next, one thing at a time (hud.js, coach): the brakes, the power, the nose up at
// the speed the crew lifts it at, the gear; and on the way in the gear and the brakes. Empty where nothing is due.
std::string coach(const Snapshot& s, const Hands& hands) {
    constexpr double LIFT_MS = 95, ROLL_POWER = 0.6;
    const double *o = s.out, power = hands.throttle;
    if (o[OC_ON_GROUND] > 0.5) {
        if (hands.brake > 0 && (o[OC_TAS] < 5 || power > 0.1)) return "B: let the brakes go";   // held, the throttle alone does not move the craft
        if (power <= 0.1 && o[OC_TAS] >= 5) return hands.brake > 0 ? "" : "B: brakes, to slow down";
        if (power < ROLL_POWER) return "hold the = key for power";
        if (o[OC_TAS] >= LIFT_MS) return "hold S: lift the nose";
        return "Q E: keep to the centre line" T_DOT "at " + num(LIFT_MS, 0) + " m/s, S lifts the nose";
    }
    if (!(o[OC_ALT] < 3000)) return "";
    if (o[OC_GEAR] > 0.5 && o[OC_VS] > 1) return "G: gear up";
    if (o[OC_GEAR] < 0.5 && o[OC_VS] < -1 && o[OC_ALT] < 700 && o[OC_TAS] < 160) return "G: gear down";
    if (o[OC_GEAR] < 0.5 && o[OC_VS] > 1) return "fly it, or Space: the crew goes on from here";
    return "";
}

Status flightStatus(const Snapshot& s, const Seat& seat) {
    static const char* const PHASES[] = {"HOLD", "TAKE-OFF ROLL", "ROTATE", "CLIMB", "ASCENT", "INSERTION", "ORBIT"};
    const double* o = s.out;
    const int flier = whole(o[OC_AUTO]), phase = whole(o[OC_PHASE]);
    const std::string take = "Space: take the controls", faster = T_DOT ".: faster";
    if (o[OC_CRASHED] > 0) return {"CRASHED", "Backspace to start again"};
    if (flier == OC_AUTO_CREW) {
        if (phase == OC_PH_HOLD) return {say({"CREW" T_DOT "HOLD" T_DOT "brakes off in ", num(std::fmax(0, o[OC_WINDOW]), 0), " s"}), take + T_DOT "O: skip ahead to orbit" T_DOT "H: the keys"};
        if (phase == OC_PH_ORBIT) {
            if (inReach(s)) return {say({"CREW" T_DOT "IN ORBIT" T_DOT "the Ring ", distance(o[OC_RING_RANGE]), " ahead"}), take + T_DOT "T: the crew flies the approach"};
            return {say({"CREW" T_DOT "IN ORBIT" T_DOT "the Ring ", distance(o[OC_RING_RANGE]), " away, passing at ", num(passing(s), 0), " m/s"}),
                    "out of the approach's reach (50 km, 50 m/s)" T_DOT "R: the crew flies home"};
        }
        return {std::string("CREW" T_DOT) + pick(PHASES, phase), seat.warp > 1 || seat.skipping ? "" : take + T_DOT ".: faster"};
    }
    if (flier == OC_AUTO_APPROACH) {
        const bool there = o[OC_PORT_RANGE] < 5;
        if (there) return {say({"APPROACH" T_DOT "HOLDING ", num(OC_STANDOFF_M, 0), " m OFF THE HUB PORT"}), "P: the crew docks" T_DOT + take};
        return {say({"APPROACH" T_DOT, distance(o[OC_PORT_RANGE]), " to the hold point"}), take};
    }
    return {"HAND" T_DOT "let go, and " + letsGo(s), flier == OC_AUTO_OFF ? coach(s, seat.hands) : ""};
}

}   // namespace

// ---- numbers ----

std::string num(double v, int decimals) {
    if (!std::isfinite(v)) return std::isnan(v) ? "NaN" : v > 0 ? "Infinity" : "-Infinity";   // as the page would print it: seen, not hidden
    // every digit the double has, and the rounding done on them: printf's own rounds a tie to even, the page's away from nought
    char all[500];
    std::snprintf(all, sizeof all, "%.80f", std::fabs(std::fabs(v) < 1e21 ? v : 1e21));
    std::string s(all);
    const size_t point = s.find_first_of(".,");
    size_t last = point + (size_t)decimals;   // the last digit kept
    const bool up = s[last + 1] >= '5';
    s.resize(decimals > 0 ? last + 1 : point);
    if (up) {
        size_t i = s.size();
        while (i > 0) {
            --i;
            if (s[i] == '.' || s[i] == ',') continue;
            if (s[i] != '9') { ++s[i]; break; }
            s[i] = '0';
            if (i == 0) s.insert(s.begin(), '1');
        }
    }
    for (char& c : s) if (c == ',') c = '.';   // whatever the machine's own habit
    return v < 0 ? "-" + s : s;
}

std::string fixed(double v, int decimals) {
    std::string s = num(v, decimals);
    return s[0] == '-' && s.find_first_of("123456789") == std::string::npos && std::isfinite(v) ? s.substr(1) : s;
}

std::string withSign(double v, int decimals) {
    const std::string s = fixed(v, decimals);
    return s[0] == '-' ? s : "+" + s;
}

std::string distance(double m) {
    const double a = std::fabs(m);
    if (a >= 1e6) return num(m / 1000, 0) + " km";
    if (a >= 1e4) return num(m / 1000, 1) + " km";
    if (a >= 1000) return num(m / 1000, 2) + " km";
    return num(m, 0) + " m";
}

std::string clockTime(double seconds) {
    const long long s = seconds > 0 ? (long long)std::floor(seconds) : 0, m = s / 60, h = m / 60;
    if (h > 0) return say({std::to_string(h), ":", zeros((int)(m % 60), 2), ":", zeros((int)(s % 60), 2)});
    return say({zeros((int)m, 2), ":", zeros((int)(s % 60), 2)});
}

std::string wait(double seconds) {
    if (!(seconds >= 0)) return T_DASH;
    const long long t = (long long)std::floor(seconds + 0.5), h = t / 3600, m = t % 3600 / 60;
    if (h > 0) return say({std::to_string(h), " h ", zeros((int)m, 2), " min"});
    if (m > 0) return say({std::to_string(m), ":", zeros((int)(t % 60), 2)});
    return std::to_string(t % 60) + " s";
}

std::vector<std::string> inLines(const std::string& text, size_t most) {
    std::vector<std::string> out;
    size_t from = 0;
    while (from < text.size()) {
        // letters, not bytes: those of a letter past ASCII after its first are not counted
        size_t to = from, letters = 0, space = std::string::npos;
        for (; to < text.size(); ++to) {
            if (((unsigned char)text[to] & 0xC0) == 0x80) continue;
            if (letters++ == most) break;
            if (text[to] == ' ') space = to;
        }
        if (to < text.size() && space != std::string::npos) to = space;
        out.push_back(text.substr(from, to - from));
        from = to < text.size() && text[to] == ' ' ? to + 1 : to;
    }
    return out;
}

// ---- where the craft is, as the page's rules ask it ----

double passing(const Snapshot& s) { return length(s.relative()); }
bool inReach(const Snapshot& s) { return s.out[OC_RING_RANGE] < OC_DOCK_ENGAGE_M && passing(s) < OC_DOCK_ENGAGE_SPEED; }
bool overDeck(const Snapshot& s) { return s.out[OC_RING_RANGE] < std::hypot(OC_RING_FLOOR_M + 500, OC_RING_WIDTH_M / 2 + 1500); }
bool ridingDeck(const Snapshot& s) {
    if (s.deck[OC_DECK_ON_DECK] > 0.5) return true;
    return deckBusiness(s) && s.out[OC_RING_RANGE] < OC_RET_NEAR_RING_M && passing(s) > OC_DOCK_ENGAGE_SPEED;
}

// ---- names and verdicts ----

std::string padName(double pad) { return pad >= 0 ? "pad " + std::to_string(whole(pad) + 1) : "no pad"; }

std::string contactText(const Snapshot& s) {
    if (whole(s.dock[OC_DOCK_VERDICT]) == OC_DOCK_V_CAPTURED) return say({"Captured at ", num(s.dock[OC_DOCK_C_SPEED], 2), " m/s: the latches draw the craft in"});
    return "No capture: " + dockVerdict(s.dock);
}
std::string crashText(const Snapshot& s) { return s.dock[OC_DOCK_HIT] > 0 ? "Crashed: " + hitText(s.dock) : "Crashed"; }
std::string touchdownText(const Snapshot& s) { return "Touchdown: " + deckVerdict(s.deck); }

const char* dockRefusal(int why) {
    static const char* const W[] = {"", "docked already", "crashed", "not in orbit", "more than 50 km from the Ring", "passing the Ring faster than 50 m/s"};
    return pick(W, why, "the core gave no reason");
}
const char* deckRefusal(int why) {
    static const char* const W[] = {"", "docked at the hub", "crashed", "not in orbit", "more than 50 km from the Ring", "passing the Ring faster than 50 m/s", "on the deck already", "too little propellant for it",
        "turning with the Ring but not over the deck: fly over it first", "moving along the deck too fast to stop before its end", "not on the deck, nor hovering low over it", "no plan from here"};
    return pick(W, why, "the core gave no reason");
}
std::string autolandRefusal(int why, const Snapshot& s) {
    switch (why) {
    case OC_DECK_NO_NONE: return "";
    case OC_DECK_NO_DOCKED: return "The autoland cannot start docked at the hub: let go of the port first (P)";
    case OC_DECK_NO_CRASHED: return "The craft has crashed: Backspace starts again";
    case OC_DECK_NO_LOW: return "The autoland starts in orbit: the bottom of this path is in the air";
    case OC_DECK_NO_FAR: return "The autoland starts within 50 km of the Ring: it is further off than that";
    case OC_DECK_NO_FAST: return "The autoland starts from under 50 m/s past the Ring: the craft is passing it faster";
    case OC_DECK_NO_LANDED: return "On the deck already. The approach is flown from outside: take off first (7)";
    case OC_DECK_NO_PROP: return "Too little propellant for a landing on the Ring";
    case OC_DECK_NO_RIDING: return "The craft turns with the Ring but is not over the deck: fly over it first, or out to the hold point";
    case OC_DECK_NO_STOP: return "The craft is too far over, or going too fast, to be steadied over the deck from here: level it and slow it first";
    case OC_DECK_NO_NOT_DOWN: return "That is for a craft on the deck, or hovering low over it";
    case OC_DECK_NO_PLAN: return "No way onto the glide path was found from here: from the hold point there is one";
    case OC_AL_NO_ROOFED: return "The autoland needs the open Ring: this one has a roof over the way in";
    case OC_AL_NO_RESERVE: {
        const double need = s.autoland[OC_AL_PROP_NEED];
        return say({"Too little propellant: the autoland would land with under ", kg(OC_AL_RESERVE_KG), ", what it takes to lift off and fly home.",
                    need > 0 ? say({" It has ", kg(s.out[OC_PROP]), " and would use ", kg(need), "."}) : ""});
    }
    case OC_AL_NO_BUILT: return "The autoland is not built yet";
    default: return "The autoland cannot start here";
    }
}
std::string autolandWaved(int why) {
    static const char* const W[] = {"", "too far off the glide path, up or down", "too far to one side of the pad's line", "too fast, or too slow, for the place", "called off"};
    return pick(W, why);
}
const char* autolandDoing(int phase) {
    static const char* const W[] = {"", "on its way to the hold point", "on its way out into the wheel", "coasting to the path, weightless", "on the final approach", "slowing to the hover",
        "hovering over the pad", "descending", "down", "waved off, and going round to the pad from the hover"};
    return pick(W, phase);
}
std::string autolandEngaged(const Snapshot& s, bool opened) {
    const double* a = s.autoland;
    const std::string pad = a[OC_AL_PAD] >= 0 ? padName(a[OC_AL_PAD]) : "the deck", open = opened ? "The Ring is open. " : "";
    switch (whole(a[OC_AL_PHASE])) {
    case OC_AL_PH_TRANSFER: return say({open, "Autoland to ", pad, ": first to the hold point, ", distance(s.out[OC_PORT_RANGE]), " away"});
    case OC_AL_PH_FINAL: case OC_AL_PH_CONVERT: return say({open, "Autoland to ", pad, ": on the path from here"});
    case OC_AL_PH_HOVER: case OC_AL_PH_DESCEND: return say({open, "Autoland to ", pad, ": from the hover"});
    default: return say({open, "Autoland to ", pad, ": out into the wheel, onto the glide path, and down it to a hover"});
    }
}
bool aboutTheDeck(const Snapshot& s) {
    const double* a = s.autoland;
    return approachByHand(s) && !(a[OC_AL_TO_GO] > 60 && a[OC_AL_SPEED] > 12) && a[OC_AL_HEIGHT] < 60;
}
bool downThePath(const Snapshot& s) { return approachByHand(s) && !aboutTheDeck(s); }
bool approachByHand(const Snapshot& s) { return whole(s.out[OC_AUTO]) == OC_AUTO_OFF && whole(s.out[OC_SAS]) == OC_SAS_DECK && s.autoland[OC_AL_FD_VALID] > 0.5; }

const char* vectoringWhy(int why) {
    static const char* const W[] = {"", "the crew is flying", "on the ground", "too little throttle", "no propellant", "the deck hold is flying"};
    return pick(W, why);
}
Vectoring vectoring(const Snapshot& s) {
    const double* t = s.tv;
    if (t[OC_TV_FLYING] > 0.5) return t[OC_TV_BACK] > 0.5 ? Vectoring::Returns : t[OC_TV_HANG] > 0.5 ? Vectoring::Stands : Vectoring::Flies;
    return t[OC_TV_ON] > 0.5 ? Vectoring::Waits : Vectoring::Off;
}
std::string vectoringSays(Vectoring was, Vectoring is, const Snapshot& s) {
    if (was == is) return "";
    if (is == Vectoring::Stands) return "The throttle is on the weight: it stands on its thrust and keeps its height";
    if (is == Vectoring::Returns)
        return s.tv[OC_TV_ON] > 0.5 ? say({"TV let go: ", vectoringWhy(whole(s.tv[OC_TV_WHY])), ". Bringing the craft back to level flight"}) : "Thrust vectoring off: bringing the craft back to level flight first";
    if (was == Vectoring::Returns && is == Vectoring::Off) return "Level: the craft is yours";
    if (was == Vectoring::Waits && is == Vectoring::Flies) return "Thrust vectoring: the stick turns the craft";
    return "";
}

const char* guardDoing(int doing) {
    static const char* const W[] = {"", "turning it upright", "pulling out", "standing it on the thrust", "letting it down softly", "clear: easing out of it", "gliding it down", "stopping it short", "going round", "stopping it to a hover"};
    return pick(W, doing);
}
const char* guardOff(int what) {
    static const char* const W[] = {"", "the Ring's hull", "the Ring's roof", "a rim wall", "a spoke", "the hub", "the port", "the Ring's floor", "a bulkhead", "a radiator", "the solar mast", "a yoke"};
    return pick(W, what);
}
std::string guardSays(const Snapshot& was, const Snapshot& s) {
    if (!byHand(s) || !(s.guard[OC_GUARD_ON] > 0.5)) return "";
    if (s.out[OC_PROP] <= 0 && was.out[OC_PROP] > 0 && !(s.out[OC_ON_GROUND] > 0.5)) return "No propellant: the guard can glide it down, but without thrust it cannot save everything";
    if (s.guard[OC_GUARD_FLYING] > 0.5 && !(was.guard[OC_GUARD_FLYING] > 0.5) && whole(s.guard[OC_GUARD_SAVES]) == 1) return "The guard has the craft: it pulls out, and gives it straight back";
    return "";
}

const char* figureName(int figure) {
    static const char* const W[] = {"", "The take-off", "Straight up", "The stand", "The cobra", "The somersault", "Over the top", "Right round", "Two rolls", "The tail slide", "The flat spin", "Home"};
    return pick(W, figure);
}
bool figureFromField(int figure) {
    switch (figure) {
    case OC_SHOW_ROLL: case OC_SHOW_UP: case OC_SHOW_SOMERSAULT: case OC_SHOW_ROLLS: case OC_SHOW_HOME: return true;
    default: return false;
    }
}
Caption showCaption(const Snapshot& s) {
    const double *o = s.out, *t = s.tv, *w = s.show;
    const int f = whole(w[OC_SHOW_FIGURE]);
    if (whole(o[OC_AUTO]) != OC_AUTO_SHOW || o[OC_CRASHED] > 0 || figureName(f)[0] == '\0') return {};
    if (w[OC_SHOW_SETTING] > 0.5) return {"Next", f == OC_SHOW_HOME ? "Home: the crew lands it on 17C" : figureName(f)};
    const std::string turned = num(w[OC_SHOW_TURNED_DEG], 0) + T_DEG;
    std::string text;
    switch (f) {
    case OC_SHOW_ROLL: text = o[OC_TAS] < 1 ? "Loaded light for the display: 44 tonnes, on a drive that could stand it on its tail" : say({"Loaded light, on full thrust: ", num(o[OC_TAS], 0), " m/s"}); break;
    case OC_SHOW_UP: text = say({"Off the runway, the nose to the zenith, and the throttle back to the weight: ", num(o[OC_ALT], 0), " m"}); break;
    case OC_SHOW_STAND:
        text = w[OC_SHOW_TURNED_DEG] > 1 ? say({"Once round on the spot, on nothing but thrust: ", turned})
               : o[OC_TAS] < 6           ? "No airspeed at all. The drive carries the craft and its bells keep it upright"
                                         : say({"Slowing to nothing: ", num(o[OC_TAS], 0), " m/s"});
        break;
    case OC_SHOW_COBRA: text = say({"The nose past square to the wind and back, the craft flying on belly first: ", num(t[OC_TV_ATTACK_DEG], 0), T_DEG " of attack"}); break;
    case OC_SHOW_SOMERSAULT: text = say({"Right over its own tail, and on the way it was going: ", turned}); break;
    case OC_SHOW_OVER: text = "The nose to the other horizon, rolled upright, and the drive takes it back the way it came"; break;
    case OC_SHOW_ROUND: text = say({"The nose once round the horizon, the wings level, the craft flying on: ", turned}); break;
    case OC_SHOW_ROLLS: text = say({"About its own nose, at ", num(std::fabs(t[OC_TV_ROLL_RATE_DEG]), 0), T_DEG " a second: ", turned}); break;
    case OC_SHOW_SLIDE: text = o[OC_VS] < -3 ? say({"Back down the way it came, on its tail: ", num(-o[OC_VS], 0), " m/s"}) : "Stood on its thrust, and then the throttle closed on it"; break;
    case OC_SHOW_SPIN: text = say({"Falling flat, and turning: ", turned, ". The stick let go and the throttle opened, it ends"}); break;
    default: text = "That is the display. The crew lands it on 17C"; break;
    }
    return {figureName(f), text};
}
std::string showRefusal(int why) {
    const std::string again = ". F4 again starts it from the runway";
    switch (why) {
    case OC_SHOW_NO_HIGH: return "The display is flown low over the field" + again;
    case OC_SHOW_NO_PLACE: return "The display starts from 17C, with room ahead" + again;
    case OC_SHOW_NO_PROP: return "Too little propellant for the display and the landing" + again;
    case OC_SHOW_NO_CRAFT: return "Not with the craft where it is" + again;
    default: return "The core did not take the display, and gave no reason";
    }
}

std::string worldText(bool open, bool done, const Snapshot& s) {
    if (done) return open ? "The open Ring: no roof over the band, and 50 m of air on its floor" : "The roofed Ring: glass over the town, the deck in vacuum between bulkheads";
    const std::string only = open ? "The Ring opens only while " : "The Ring closes only while ";
    if (s.dock[OC_DOCK_DOCKED] > 0.5) return only + "nothing is docked at it: its walls do not move with a craft held to them";
    if (s.deck[OC_DECK_ON_DECK] > 0.5) return only + "nothing is on its deck: its walls do not move with a craft among them";
    return say({only, "the craft is clear of it, ", num(OC_WORLD_CLEAR_M / 1000, 0), " km from its centre or more: it is ", distance(s.out[OC_RING_RANGE]), " from it now"});
}
const char* deckPhaseWords(int phase) {
    static const char* const W[] = {"", "to the hold point", "out into the Ring", "coasting while the pad comes round", "on the final burn", "hovering over the pad", "descending", "on the deck", "lifting off",
        "climbing out of the Ring", "coasting in to the hold point", "stopping at the hold point"};
    return pick(W, phase, "on its way");
}
const char* dockPhaseWords(int phase) {
    static const char* const W[] = {"", "to the hold point", "lining up", "closing", "captured", "docked"};
    return pick(W, phase, "on its way");
}
const char* directorLabel(int phase) {
    static const char* const W[] = {"", "HOLD", "TAKE-OFF ROLL", "ROTATE", "CLIMB", "ASCENT", "INSERTION", "ORBIT", "LEAVING THE RING", "WAITING FOR THE PASS", "DE-ORBIT BURN", "FALLING TO THE AIR", "ENTRY", "TERMINAL AREA",
        "APPROACH", "FLARE", "ROLLOUT", "STOPPED", "CAPTURE", "FINAL", "CONVERT", "DESCEND"};
    return pick(W, phase);
}
const char* sceneName(int scene) {
    static const char* const W[] = {"on 17C", "in the air over Dallas", "on long final to 17C", "at the edge of space", "in orbit, the Ring ahead", "at the hold point off the hub's port", "in the open Ring, at the autoland's fix",
        "hovering over the deck", "on a pad", "coming home, at the edge of the air", "in line with 17C, high, the tank dry",
        "in the mouth of the Range's valley, low over its river"};
    return pick(W, scene);
}

// ---- the screen ----

Status status(const Snapshot& s, const Seat& seat) {
    if (s.walking) return walkStatus(s, seat.warp);
    Status o;
    if (guardStatus(s, &o) || dockStatus(s, &o) || vectoringStatus(s, &o) || showStatus(s, &o) || homeStatus(s, seat, &o) || (!downThePath(s) && deckStatus(s, &o)) || autolandStatus(s, &o)) {}
    else o = flightStatus(s, seat);
    if (seat.warp == 0) o.hint = "paused" T_DOT ".: time runs again";
    return o;
}

// The few numbers a person flies by, in words (hud.js, few): how fast, how high and which way, the power and what is left, and
// near the Ring how far it is; and how a landing went, which no other display says.
std::vector<std::string> few(const Snapshot& s, const Seat& seat, const std::string& mission, const std::string& warp, bool brakes) {
    const double* o = s.out;
    const double vs = std::floor(o[OC_VS] + 0.5);
    std::vector<std::string> out = {say({mission, "   TIME ", warp, "   VIEW ", seat.view})};
    if (o[OC_RING_RANGE] < 2e5) {
        const std::string rate = fixed(std::fabs(o[OC_RING_RATE]), 1);
        out.push_back(say({"RING    ", distance(o[OC_RING_RANGE]), rate == "0.0" ? "" : say({"   ", o[OC_RING_RATE] < 0 ? "closing " : "opening ", rate, " m/s"}), "   ", num(o[OC_G], 1), " g"}));
    } else {
        const bool air = o[OC_ALT] < 1e5;
        out.push_back(air ? say({"SPEED   ", num(o[OC_TAS], 0), " m/s   Mach ", num(o[OC_MACH], 2), "   ", num(o[OC_G], 1), " g"}) : say({"SPEED   ", num(o[OC_VORB] / 1000, 2), " km/s   ", num(o[OC_G], 1), " g"}));
        out.push_back(say({"HEIGHT  ", distance(o[OC_ALT]), "   ", vs == 0 ? "level" : say({vs > 0 ? "climbing " : "sinking ", num(std::fabs(vs), 0), " m/s"})}));
        if (!air) out.push_back("ORBIT   " + (o[OC_APO] > 1e9 ? "none: it would leave the Earth" : o[OC_PERI] > 1e5 ? say({distance(o[OC_PERI]), " to ", distance(o[OC_APO]), " up"}) : o[OC_VS] < 0 ? "none: on the way down" : "not yet: it would top out at " + distance(o[OC_APO])));
    }
    out.push_back(say({"POWER   ", num(o[OC_THROTTLE] * 100, 0), "%   propellant ", num(o[OC_PROP] / PROP_FULL * 100, 0), "%", o[OC_GEAR] > 0.5 ? "   gear DOWN" : "", brakes ? "   BRAKES" : ""}));
    std::vector<std::string> kept;
    homeLines(s, &kept);
    if (!downThePath(s)) deckLines(s, seat, &kept);
    autolandLines(s, &kept);
    for (const std::string& l : kept) if (l.compare(0, 5, "DOWN ") == 0 || l.compare(0, 4, "THR ") == 0) out.push_back(l);
    return out;
}

std::vector<std::string> readouts(const Snapshot& s, const Seat& seat) {
    if (s.walking) return walkLines(s, seat.warp);
    const double* o = s.out;
    const std::string warp = seat.skipping ? "MAX" : seat.warp == 0 ? "0" T_TIMES " paused" : num(seat.warp, 0) + T_TIMES;
    const std::string mission = o[OC_T] < 20 ? "T" T_MINUS + clockTime(std::ceil(20 - o[OC_T])) : "T+" + clockTime(o[OC_T] - 20);
    const bool brakes = seat.hands.brake > 0 && o[OC_ON_GROUND] > 0.5 && whole(o[OC_AUTO]) == OC_AUTO_OFF;
    if (seat.few) return few(s, seat, mission, warp, brakes);
    std::vector<std::string> out = {
        say({mission, "   WARP ", warp, "   VIEW ", seat.view}),
        say({"ALT  ", padStart(distance(o[OC_ALT]), 9), "   VS ", withSign(o[OC_VS], 0), " m/s"}),
        say({"SPD  ", padStart(num(o[OC_TAS], 0), 5), " m/s air   M ", num(o[OC_MACH], 2), "   q ", num(o[OC_QBAR] / 1000, 1), " kPa"}),
        say({"ATT  pitch ", fixed(o[OC_PITCH_DEG], 1), T_DEG "  bank ", fixed(o[OC_ROLL_DEG], 1), T_DEG "  hdg ", [&] { std::string h = num(o[OC_HDG_DEG], 0); return h.size() < 3 ? std::string(3 - h.size(), '0') + h : h; }(), T_DEG}),
        say({"AERO " T_ALPHA " ", fixed(o[OC_ALPHA_DEG], 1), T_DEG "  " T_BETA " ", fixed(o[OC_BETA_DEG], 1), T_DEG "  ", num(o[OC_G], 2), " g"}),
        say({"ORB  ", num(o[OC_VORB], 0), " m/s   apo ", o[OC_APO] > 1e9 ? "escape" : distance(o[OC_APO]), "   peri ", o[OC_PERI] < -1e5 ? "below ground" : distance(o[OC_PERI]), "   inc ", num(o[OC_INC_DEG], 1), T_DEG}),
        say({"ENG  thrust ", num(o[OC_THROTTLE] * 100, 0), "%   propellant ", num(o[OC_PROP] / 1000, 2), " t (", num(o[OC_PROP] / PROP_FULL * 100, 0), "%)   gear ", o[OC_GEAR] > 0.5 ? "DOWN" : "up", brakes ? "   BRAKES" : ""}),
        say({"RING ", distance(o[OC_RING_RANGE]), "   ", o[OC_RING_RATE] <= 0 ? "closing " + num(-o[OC_RING_RATE], 1) : "opening " + num(o[OC_RING_RATE], 1), " m/s   rel ", num(passing(s), 1), " m/s"}),
    };
    guardLines(s, &out);
    dockLines(s, &out);
    vectoringLines(s, &out);
    homeLines(s, &out);
    if (!downThePath(s)) deckLines(s, seat, &out);
    autolandLines(s, &out);
    airLines(s, &out);
    directorLine(s, &out);
    return out;
}

}   // namespace rtr
