// Api.h - how the bridge's functions leave the plugin's DLL.
//
// Everything in Bridge/ is C++17 with no engine in it, so that it compiles and is tested on any machine
// (flight/orbit/unreal/CMakeLists.txt). This file alone knows whether it is Unreal's build tool that compiles it:
// the tool defines RUNWAYTORING_API for the module, in terms of two macros of the engine's that only this include
// brings in. Plain ASCII throughout, as every file of the plugin: a compiler that takes a source file for the
// machine's own code page must read the same thing. MIT.
#pragma once

#if defined(RUNWAYTORING_API)
#include "HAL/Platform.h"
#define RTR_API RUNWAYTORING_API
#else
#define RTR_API
#endif
