// Quiet.h - the last include of each of this module's own sources: what Microsoft's compiler may say is hidden.
//
// Unreal's build makes an error of a local name that hides one further out. Those that matter are found here, by g++'s
// -Wshadow, as errors too (flight/orbit/unreal/CMakeLists.txt). Two kinds it cannot see, and neither is a mistake: a local
// with the name of one of its class's own functions, which no page settles whether Microsoft's compiler counts; and one
// with the name of some member of an engine's class that nobody here thought of. The first build is not to stop at
// those. It comes last, since the engine's headers set the same warnings their own way. MIT.
#pragma once

#if defined(_MSC_VER) && !defined(__clang__)
#pragma warning(disable : 4456 4457 4458 4459)   // hides a local, a parameter, a member, a global
#endif
