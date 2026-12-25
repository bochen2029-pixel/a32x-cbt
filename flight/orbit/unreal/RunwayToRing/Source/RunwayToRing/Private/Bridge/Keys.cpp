// Keys.cpp - see Bridge/Keys.h. MIT.

#include "Bridge/Keys.h"

#include <cstddef>
#include <cstring>

#include "../Quiet.h"

namespace rtr {

namespace {

const PressKey PRESSES[] = {
    {Press::Crew, "SpaceBar", false},        {Press::Crew, "Gamepad_FaceButton_Bottom", false},
    {Press::Approach, "T", false},
    {Press::Orbit, "O", false},              {Press::Orbit, "Gamepad_Special_Right", false},
    {Press::Dock, "P", false},
    {Press::Deck, "C", false},
    {Press::Autoland, "C", true},
    {Press::Show, "F4", false},
    {Press::Takeoff, "Seven", false},
    {Press::Return, "R", false},
    {Press::Gear, "G", false},               {Press::Gear, "Gamepad_FaceButton_Top", false},
    {Press::Guard, "G", true},
    {Press::Brake, "B", false},              {Press::Brake, "Gamepad_Special_Left", false},
    {Press::NextView, "V", false},           {Press::NextView, "Gamepad_FaceButton_Right", false},
    {Press::Numbers, "Apostrophe", false},
    {Press::Slower, "Comma", false},         {Press::Slower, "Gamepad_LeftShoulder", false},
    {Press::Faster, "Period", false},        {Press::Faster, "Gamepad_RightShoulder", false},
    {Press::Hold0, "One", false},            {Press::Hold1, "Two", false},
    {Press::Hold2, "Three", false},          {Press::Hold3, "Four", false},
    {Press::Hold4, "Five", false},           {Press::Hold5, "Six", false},
    {Press::NextHold, "Gamepad_FaceButton_Left", false},
    {Press::Full, "Z", false},               {Press::Cut, "X", false},
    {Press::Restart, "BackSpace", false},
    {Press::Director, "Eight", false},
    {Press::Vectoring, "N", false},          // the nozzle. The page's is ~, which opens the engine's console
    {Press::NextScene, "Backslash", false},
    {Press::Tour, "Zero", false},
    {Press::Walk, "Enter", false},
    {Press::Ball, "F", false},
    {Press::Help, "H", false},
    {Press::Lines, "Nine", false},
    {Press::SaveTape, "F6", false},
    {Press::World, "F7", false},
    {Press::FlyTape, "F6", true},
};

// The signs are the core's: pitch up, roll and yaw right, thrust along body x, y and z (down). A stick's Y is up in
// Unreal, and pulled back is nose up. The triggers and the keys move the throttle at the page's rates, a second for 0.8
// and 0.6 of its travel. A stick's dead middle is the page's.
const AxisKey AXES[] = {
    {Axis::Pitch, "S", 1, 0},       {Axis::Pitch, "Down", 1, 0},    {Axis::Pitch, "W", -1, 0},  {Axis::Pitch, "Up", -1, 0},   {Axis::Pitch, "Gamepad_LeftY", -1, 0.12},
    {Axis::Roll, "D", 1, 0},        {Axis::Roll, "Right", 1, 0},    {Axis::Roll, "A", -1, 0},   {Axis::Roll, "Left", -1, 0},  {Axis::Roll, "Gamepad_LeftX", 1, 0.12},
    {Axis::Yaw, "E", 1, 0},         {Axis::Yaw, "Q", -1, 0},        {Axis::Yaw, "Gamepad_RightX", 1, 0.12},
    {Axis::Throttle, "Equals", 0.6, 0}, {Axis::Throttle, "Add", 0.6, 0}, {Axis::Throttle, "Hyphen", -0.6, 0}, {Axis::Throttle, "Subtract", -0.6, 0},
    {Axis::Throttle, "Gamepad_RightTriggerAxis", 0.8, 0}, {Axis::Throttle, "Gamepad_LeftTriggerAxis", -0.8, 0},
    {Axis::ThrustX, "I", 1, 0},     {Axis::ThrustX, "K", -1, 0},    {Axis::ThrustX, "Gamepad_DPad_Up", 1, 0},    {Axis::ThrustX, "Gamepad_DPad_Down", -1, 0},
    {Axis::ThrustY, "L", 1, 0},     {Axis::ThrustY, "J", -1, 0},    {Axis::ThrustY, "Gamepad_DPad_Right", 1, 0}, {Axis::ThrustY, "Gamepad_DPad_Left", -1, 0},
    {Axis::ThrustZ, "M", 1, 0},     {Axis::ThrustZ, "U", -1, 0},
    {Axis::LookX, "MouseX", 1, 0},  {Axis::LookY, "MouseY", 1, 0},  {Axis::Zoom, "MouseWheelAxis", 1, 0},
    {Axis::Run, "LeftShift", 1, 0},
};

const HelpRow HELP[] = {
    {"0", "the tour: the whole loop flown by the crew, with words; any key takes over"},
    {"Space", "crew on / take the controls"},
    {"W S / up, down", "pitch down / up"},
    {"A D / left, right", "bank left / right"},
    {"Q E", "yaw (nose wheel on the ground)"},
    {"= -", "throttle up / down, held;  Z full, X cut"},
    {"I K  J L  U M", "small thrusters: fore/aft, left/right, up/down"},
    {"1 2 3 4 5 6", "attitude hold, prograde, retrograde, the Ring, the hub's port, the deck (hover)"},
    {"G  B", "gear;  brakes"},
    {"Shift-G", "the guard on / off: it does not let you fly into the ground"},
    {"T", "in orbit: the crew flies the approach"},
    {"P", "the crew docks at the hub; docked: let go"},
    {"Enter", "docked, go aboard the Ring and walk; on a pad of the open Ring, down the ladder (E: use, F: a ball)"},
    {"C", "the crew lands on the Ring's flight deck"},
    {"Shift-C", "the autoland: down a glide path into the open Ring; again: another pad, or a wave-off"},
    {"7", "on the deck: the crew takes off, out of the Ring to the hold point"},
    {"R", "the crew flies home to KDFW; again: skip the wait"},
    {"O", "skip ahead to orbit (crew)"},
    {"F4", "the display: thrust vectoring's figures over the field, and a landing; a hand on the stick takes over"},
    {", .", "time slower / faster"},
    {"V", "view: chase, cockpit, from the Ring"},
    {"'", "the numbers: every one, or the few you fly by"},
    {"mouse, wheel", "look round the craft, zoom"},
    {"8", "the flight director on / off"},
    {"N", "thrust vectoring on / off: the stick turns the craft on its own thrust"},
    {"\\", "start at: eleven places, from the runway to the Ring and home, in turn"},
    {"F7", "the Ring roofed / open, while clear of it"},
    {"F6, Shift-F6", "write this flight's tape;  fly the last one again"},
    {"9", "the shapes as lines"},
    {"Backspace", "start again, at the start point last chosen"},
    {"H", "this help"},
};

}   // namespace

const PressKey* pressKeys(int* count) { *count = sizeof PRESSES / sizeof PRESSES[0]; return PRESSES; }
const AxisKey* axisKeys(int* count) { *count = sizeof AXES / sizeof AXES[0]; return AXES; }
const HelpRow* helpRows(int* count) { *count = sizeof HELP / sizeof HELP[0]; return HELP; }

Press withShift(Press p) {
    for (const PressKey& plain : PRESSES) if (plain.what == p && !plain.shift)
        for (const PressKey& other : PRESSES) if (other.shift && std::strcmp(other.key, plain.key) == 0) return other.what;
    return p;
}

const char* nameOf(Press p) {
    static const char* const N[] = {"Crew", "Approach", "Orbit", "Dock", "Deck", "Takeoff", "Return", "Autoland", "Show", "Gear", "Brake", "Guard", "NextView", "Numbers", "Slower", "Faster", "Hold0", "Hold1", "Hold2", "Hold3", "Hold4", "Hold5",
        "NextHold", "Full", "Cut", "Restart", "Director", "Vectoring", "World", "NextScene", "Tour", "Walk", "Ball", "Help", "Lines", "SaveTape", "FlyTape"};
    static_assert(sizeof N / sizeof N[0] == (size_t)Press::Count, "a name for every Press");
    return (int)p >= 0 && p < Press::Count ? N[(int)p] : "";
}
const char* nameOf(Axis a) {
    static const char* const N[] = {"Pitch", "Roll", "Yaw", "Throttle", "ThrustX", "ThrustY", "ThrustZ", "LookX", "LookY", "Zoom", "Run"};
    static_assert(sizeof N / sizeof N[0] == (size_t)Axis::Count, "a name for every Axis");
    return (int)a >= 0 && a < Axis::Count ? N[(int)a] : "";
}

}   // namespace rtr
