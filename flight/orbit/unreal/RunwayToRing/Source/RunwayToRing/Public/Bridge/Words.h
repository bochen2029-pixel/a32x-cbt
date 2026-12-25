// Words.h - what the screen says: the status line, its hint and the readouts, from a Snapshot.
//
// The page's words (web/src/hud.js, dock-hud.js, deck-hud.js, return-view.js, walk-math.js), so that whoever has flown
// the page can read the game; flight/orbit/unreal/test/words.test.mjs runs both over the same flights and holds them
// equal, letter for letter. The autoland's, the Ring's air's and the director's are the bridge's own, to
// handoff/RING_AIR_SPEC.md, 5.1. Text is UTF-8 in a std::string. MIT.
#pragma once

#include "Api.h"
#include "Flight.h"
#include "Readouts.h"

#include <string>
#include <vector>

namespace rtr {

// A number to so many decimals, as the page's toFixed writes it: to the nearest, a tie away from nought.
RTR_API std::string num(double v, int decimals);
// The same, and a number that rounds to nought reads as nought, not as minus nought.
RTR_API std::string fixed(double v, int decimals);
RTR_API std::string withSign(double v, int decimals);   // +0.02, -1.50, +0.00
RTR_API std::string distance(double m);                 // 812 m, 4.52 km, 25.0 km, 1204 km
RTR_API std::string clockTime(double seconds);          // 12:33, 1:04:09
// A sentence broken between words into lines no longer than `most` letters.
RTR_API std::vector<std::string> inLines(const std::string& text, size_t most);
RTR_API std::string wait(double seconds);               // 45 s, 3:20, 2 h 05 min

struct Status {
    std::string line, hint;
};

// What the screen's words need of the player's own state.
struct Seat {
    double warp = 1;
    bool skipping = false;     // running ahead as fast as the machine can
    const char* view = "";     // which view
    bool few = false;          // the few numbers a person flies by, not every one
    Hands hands;               // the pilot's, for the brakes held on the ground
    bool homeward = false;     // the pilot has taken the controls on the way home: CREW gives them back to that crew
    int lastDeckCrew = OC_AUTO_DECK;   // the deck crew's job last asked: names the propellant it used
};

RTR_API Status status(const Snapshot& s, const Seat& seat);
RTR_API std::vector<std::string> readouts(const Snapshot& s, const Seat& seat);

// What a contact, a touchdown or a crash came to, with the number that decided it against its limit.
RTR_API std::string contactText(const Snapshot& s);
RTR_API std::string crashText(const Snapshot& s);
RTR_API std::string touchdownText(const Snapshot& s);
RTR_API std::string padName(double pad);

// Why a crew refused, by its own number.
RTR_API const char* dockRefusal(int why);
RTR_API const char* deckRefusal(int why);
RTR_API std::string autolandRefusal(int why, const Snapshot& s);   // OC_AL_NO_*, or the deck's: a sentence, with the numbers
RTR_API const char* deckPhaseWords(int phase);
RTR_API const char* dockPhaseWords(int phase);
RTR_API const char* directorLabel(int phase);           // OC_FD_PH_*
RTR_API const char* sceneName(int scene);               // OC_SCENE_*

// The autoland: what it does from here once it is asked for (opened: the Ring was opened for it just now), what it is
// doing, why it waved off; and whether a person is flying its path, on its cues.
RTR_API std::string autolandEngaged(const Snapshot& s, bool opened);
RTR_API const char* autolandDoing(int phase);
RTR_API std::string autolandWaved(int why);
RTR_API bool approachByHand(const Snapshot& s);
RTR_API bool aboutTheDeck(const Snapshot& s);   // so flown, but over the deck and not down the path to it: the hover's keys and words
RTR_API bool downThePath(const Snapshot& s);    // the one and not the other

// Thrust vectoring: off; on, and another law flies; flying; standing on its thrust; bringing the craft back to level flight.
enum class Vectoring : int { Off, Waits, Flies, Stands, Returns };
RTR_API Vectoring vectoring(const Snapshot& s);
RTR_API const char* vectoringWhy(int why);
RTR_API std::string vectoringSays(Vectoring was, Vectoring is, const Snapshot& s);

// The guard (orbit_guard.h): what it is doing with the craft, what it keeps it off near the Ring, and what is said as it
// takes the craft for the first time in a flight, and as the tank runs dry.
RTR_API const char* guardDoing(int doing);
RTR_API const char* guardOff(int what);
RTR_API std::string guardSays(const Snapshot& was, const Snapshot& s);

// The display: each figure's name, whether it is best seen from the field, and what is said of it as it goes.
struct Caption {
    std::string title, text;     // nothing, both empty
};
RTR_API const char* figureName(int figure);
RTR_API bool figureFromField(int figure);
RTR_API Caption showCaption(const Snapshot& s);
RTR_API std::string showRefusal(int why);

// What is said when the Ring is asked to open or close: which it is now, or why it will not.
RTR_API std::string worldText(bool open, bool done, const Snapshot& s);

// How near the Ring the approach and docking begin (orbit_dock.h), and riding with its deck.
RTR_API bool inReach(const Snapshot& s);
RTR_API double passing(const Snapshot& s);              // m/s against the Ring, in the frame turning with its orbit
RTR_API bool ridingDeck(const Snapshot& s);
RTR_API bool overDeck(const Snapshot& s);               // within the wheel, where the deck's hold makes sense

}   // namespace rtr
