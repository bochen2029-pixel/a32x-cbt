// Rig.h - the craft's parts that move, and where each is: the elevons and the rudders, the drive's two swivelling ducts,
// the gear with its wheels and doors, the lift jet's and the roll posts' doors, the docking probe; and in the cockpit the stick and the throttle's lever.
//
// The page's craft is drawn on forty-three bones (web/src/craft-shape.js), and its exported file has a node for each, by name.
// This poses them from the core's readouts as the page does: Motion says where every actuator is (craft-motion.js: a leg
// takes seconds to swing, an elevon a tenth of one, a wheel spins on after it has left the ground), pose turns that into a
// place and a turn for each bone. All by the flight's own clock, so it is the same at any frame rate and stands when the
// flight does. unreal/test/rig.test.mjs holds both to the page's own functions. It only watches: nothing of it goes back
// to the core. MIT.
#pragma once

#include "Api.h"
#include "Frames.h"
#include "Readouts.h"

namespace rtr {

constexpr int BONES = 43;
// The bones' names, in the page's order (BONES); and which one has a name, -1 for none.
RTR_API const char* boneName(int bone);
RTR_API int boneNamed(const char* name);

// Where the actuators are. At rest as the craft is drawn: the gear down, all else faired.
struct Actuators {
    double gear = 1;                  // 0 up and shut, 1 down and locked
    double compress[3] = {};          // m, each leg pressed in: nose, left, right
    double spin[3] = {};              // rad, the wheels
    double steer = 0;                 // rad, the nose wheel, + left
    double elevon[4] = {};            // rad, + trailing edge down; from the left tip to the right
    double rudder[2] = {};            // rad, + trailing edge right
    double swivel = 0;                // rad, the ducts, 0 aft to a quarter turn down
    double gimbalPitch = 0, gimbalYaw = 0;   // rad, their last joints: the exhaust up, and right
    double gimbalRoll = 0;            // rad, and set apart: the right one's up and the left one's down
    double jet = 0;                   // 0 to 1, the lift jet's and the roll posts' doors
    double probe = 0;                 // 0 stowed to 1 out
    double stick[2] = {}, lever = 0;  // the stick back and to the right, and the throttle, by share. (The pilot sits still; where the eye is theirs, they are not drawn: an engine hides that part)
};

// Each bone's place and turn in the craft's actor, cm: what takes a point of it from where it was drawn to where it is.
RTR_API void pose(const Actuators& a, Pose out[BONES]);

// The mouth of a duct, left (-1) or right (1), in the craft's actor: its X against the way the exhaust goes, so that a
// cone along -X (coneShape) blows out of it.
RTR_API Pose ductMouth(int side, const Actuators& a);

// The floor under the craft, the Earth's or the Ring's, where there is one within 400 m.
struct Floor {
    bool there = false, deck = false;
    Vec3 up;                          // site axes
    double height = 0;                // m, the centre of mass over it
    double speed = 0;                 // m/s along it
};
RTR_API Floor floorUnder(const Snapshot& s);

class Motion {
public:
    // The flight has come to s: move what moves. A jump in its time, or another flight, sets everything where it belongs.
    RTR_API const Actuators& step(const Snapshot& s);
    const Actuators& now() const { return a_; }
    double brakeHeat(int side) const { return heat_[side]; }   // 0 to 1: left 0, right 1

private:
    Actuators a_;
    double rate_[3] = {};             // the wheels', rad/s
    double heat_[2] = {};
    double t_ = 0;
    unsigned flight_ = 0;             // 0: nothing seen yet
};

}   // namespace rtr
