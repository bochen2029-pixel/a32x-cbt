// Keys.h - what the player can ask for, and with which key: one table, for the engine's input, the help and the guide.
//
// The keys are the page's (web/src/input.js), so that nobody has to learn them twice, but for the two that the engine
// keeps for itself. A key is named as Unreal's EKeys has its member (InputCoreTypes.h), which is only text here. MIT.
#pragma once

#include "Api.h"

namespace rtr {

// Things pressed once.
enum class Press : int {
    Crew, Approach, Orbit, Dock, Deck, Takeoff, Return, Autoland, Show,
    Gear, Brake, Guard, NextView, Numbers, Slower, Faster,
    Hold0, Hold1, Hold2, Hold3, Hold4, Hold5, NextHold,
    Full, Cut, Restart, Director, Vectoring, World, NextScene, Tour,
    Walk, Ball,
    Help, Lines, SaveTape, FlyTape,
    Count
};

// Things held, or moved: each the sum of what its keys and sticks say.
enum class Axis : int { Pitch, Roll, Yaw, Throttle, ThrustX, ThrustY, ThrustZ, LookX, LookY, Zoom, Run, Count };

struct PressKey {
    Press what;
    const char* key;
    bool shift;         // with Shift held
};
struct AxisKey {
    Axis what;
    const char* key;
    double scale;       // what the key held, or the stick at its stop, adds
    double dead;        // the part of a stick's travel, from its middle, that says nothing
};
struct HelpRow {
    const char* keys;
    const char* does;
};

RTR_API const PressKey* pressKeys(int* count);
RTR_API const AxisKey* axisKeys(int* count);
RTR_API const HelpRow* helpRows(int* count);
// What p becomes with Shift held: the row of the table with p's key and Shift, if there is one, else p. An engine then
// needs one action to a key, and asks about Shift when it is pressed.
RTR_API Press withShift(Press p);
RTR_API const char* nameOf(Press p);
RTR_API const char* nameOf(Axis a);

}   // namespace rtr
