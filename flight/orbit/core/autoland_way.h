// autoland_way.h — the way down through the Ring's air, solved: from where the craft is to its legs on the pad, wings, drive and the
// craft's own slowness in it (autoland_way.cpp, which says how). The autoland flies it (autoland.cpp); not for the page. MIT.
#pragma once

namespace oc {

// The craft on its way, in the floor's own coordinates: metres of arc from the pad (+ spinward), up, across; how those change; the
// nose's angle up from the floor and its rate, the bank (right wing down); and what the drive gives through the seats and forward.
enum { WX_S, WX_H, WX_C, WX_SD, WX_HD, WX_CD, WX_NOSE, WX_TURN, WX_BANK, WX_UP, WX_ON, WAY_X };
// What is done about it: the nose's rate changed, the bank turned, the drive's two pushes changed, and the small thrusters across.
enum { WU_TURN, WU_BANK, WU_UP, WU_ON, WU_SIDE, WAY_U };
const int WAY_MOST = 64;   // intervals

// A way is where it starts and what is then done, interval by interval; where it leads follows (wayAt). The intervals end at fixed
// times to go, close together near the touch; the first is what is left of its own.
struct WayDown {
    int n;                       // intervals still ahead; 0: there is no way
    double t0, end;              // s: when it starts; and the touch
    double from[WAY_X];
    double u[WAY_MOST][WAY_U];   // what is done in each, counted back from the touch
    double cost, stiff;          // what it costs, m/s of delta-v or as bad as that; how carefully the next go steps
};
struct WayAir { double mass, wind[2]; };   // kg; m/s ten metres up, ahead (against the spin) and across: taken to be so all the way, but for its growing with height
double windGrows(double h);   // how much stronger than ten metres up it is h m up: the logarithmic law, as over a low town
// The end: over the pad's middle, still, h up and sinking so; down: with the legs on it. brisk: 1 as passengers like it; more, and it is flown sooner and harder.
// least: m, no lower than this on the way to an end that is not down on the pad.
struct WayGoal { double h, sink; int down; double brisk = 1, least = 0; };
struct WayFelt { double wing, seat, floor, all; };   // m/s2: the wings' push through the seats; all through them; along the cabin's floor; and in all

void wayRates(const double* x, const double* u, const WayAir& air, double* rates, WayFelt* felt);
void wayAt(const WayDown& w, double t, const WayAir& air, double* x, double* u);   // where it is at t, and what it does
bool wayGuess(WayDown& w, double t, const double* from, const WayAir& air, const WayGoal& goal, double at[][WAY_X], int which = 0);   // a first one, by simple rules, any of WAY_GUESSES ways; false if it does not get there
// The way made better by one go, from where the craft is now: true if it was. `at`: a guess's own places, its first time; else null.
// Whether it was or not, w is a way from here. moved: the most it now differs, up or across, from what it was with
// as long to go, m.
const int WAY_GUESSES = 3;
bool wayImprove(WayDown& w, double t, const double* now, const WayAir& air, const WayGoal& goal, double* moved, const double at[][WAY_X] = nullptr);
// Whether it is one to be flown: it ends at its goal, and nowhere on it is the craft past what it can do or what it may: the wing's
// burst, the load, the drive pushing backward, the bells or the legs on the floor, the yoke that crosses the band short of the deck.
enum { WAY_FIT, WAY_BURST, WAY_HEAVY, WAY_PULLED, WAY_LOW, WAY_YOKE, WAY_MISSES };
int wayFault(const WayDown& w, const WayAir& air, const WayGoal& goal);
inline bool wayFit(const WayDown& w, const WayAir& air, const WayGoal& goal) { return wayFault(w, air, goal) == WAY_FIT; }
double wayGives(const WayDown& w, const WayAir& air);   // m/s: what the drive gives on it

}   // namespace oc
