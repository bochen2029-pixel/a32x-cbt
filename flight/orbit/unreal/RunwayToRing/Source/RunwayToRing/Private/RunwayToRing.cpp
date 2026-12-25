// RunwayToRing.cpp - the module, which has nothing to do when it is loaded.
//
// NOT YET COMPILED WITH UNREAL (see RtrConvert.h). "Unreal Engine Modules" has the macro:
// https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-engine-modules?application_version=5.8 . MIT.

#include "Modules/ModuleManager.h"

#include "RtrLog.h"

#include "Quiet.h"

DEFINE_LOG_CATEGORY(LogRunwayToRing);

IMPLEMENT_MODULE(FDefaultModuleImpl, RunwayToRing);
