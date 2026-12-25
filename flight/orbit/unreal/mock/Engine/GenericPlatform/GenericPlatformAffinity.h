// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

enum EThreadPriority { TPri_Normal, TPri_AboveNormal, TPri_BelowNormal };
enum class EThreadCreateFlags : int8 { None = 0, SMTExclusive = 1 };
class FGenericPlatformAffinity
{
public:
	static uint64 GetNoAffinityMask() { return 0xFFFFFFFFFFFFFFFFull; }
};
