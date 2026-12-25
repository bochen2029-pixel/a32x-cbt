// autoland_state.h — autoland.cpp's state, kept in oc::State so a run replays. Owned by autoland.cpp. MIT.
#pragma once

namespace oc {

struct AutolandState {
    int phase;     // OC_AL_PH_*
    int refused;   // OC_AL_NO_* or the deck's OC_DECK_NO_*: why it was last not taken; 0 once it is
    int flown;     // 1 once it has been taken in this flight: from then on what is here is in the hash
    int pad;       // the pad it is for, as DeckState's
    int chosen;    // the pad asked for (oc_autoland_pad), plus one; 0: the crew's choice
    int manner;    // OC_AL_AIRLINER or OC_AL_CARRIER: how it is to be flown (oc_autoland_manner), kept as the pad is
    int waved;     // OC_AL_WO_*: why it last waved off
    int calm;      // steps the hover has been settled over the pad
    int wild;      // 1 while the craft, taken out of hand or thrown off its path, is being steadied: the reference goes along with it
    int out;       // 1 on the way out (oc_autoland_depart), 0 on the way in
    int leaving;   // 1 only while oc_autoland_depart asks for the craft: what the asking is for
    double from;   // rad about the Ring's axis: where the way out began
    double prop0;  // kg when it was asked for
    // The reference it flies: a clock on the schedule, the path that schedule is flown down, and where the reference is
    // against the path, which is eased to nothing (autoland.cpp). Along the deck, up, across it.
    double tau;    // s to go to the hover point, as the schedule has it; it stops at nought there
    double level;  // m over the pad: what the path comes down to, the hover's height or a wave-off's
    double off[3], offV[3], offA[3];   // m, m/s, m/s2
    double fb[3];  // m/s2: the feedback's part of the acceleration as last asked, whose changes are held to a rate
    V3 last;       // m/s2: all the craft was last asked to push with, in the Ring's frame: the next phase takes up from it
    // the cabin's turn: the attitude asked for, which follows the one wanted at a held rate, and how fast it is turning
    // besides (rad/s, among the stars)
    Q att;
    V3 turn;
    int turning;   // 1 once they are set
    // The capture: a plan to the fix (deck_plan.h, planRamped), flown, and made again on the way from where the craft is.
    Flown plan;
    double planEnd, planNext;   // s: when it ends; when to make it again
    double quiet;               // s the plan leaves the craft to turn in before its first push
    int side;                   // +1 or -1: the side of the Ring's plane it keeps among the spokes
    int coasted;                // 1 once its first push is over
    int planSolves, planFails, planStatus;   // plans made, and failed, since it was asked for; the last solve's
    // the golden section choosing its length, one plan a step (deck_state.h has the deck crew's): the plans still to make,
    // the bracket and its inner points with their costs, the best cost, and where every plan of it starts
    int search, tries;   // tries: the lengths beside the one chosen that have been tried, because its plan had not settled
    double gsA, gsB, gsC, gsD, gsJc, gsJd, gsBest, gsAt;
    double st0, sm0;
    V3 sr0, sv0;
};

}   // namespace oc
