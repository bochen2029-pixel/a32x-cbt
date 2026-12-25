// RtrConvert.h - the bridge's vectors, quaternions and text as the engine's. Nothing is worked out here: the bridge's
// numbers are in the engine's units and axes already (Bridge/Frames.h), in doubles, as FVector and FQuat are.
//
// NOT YET COMPILED WITH UNREAL: written from Epic's 5.8 documentation and checked only against this project's own
// stand-ins for the engine's headers (flight/orbit/unreal/mock). MIT.
#pragma once

#include "CoreMinimal.h"

#include "Bridge/Maths.h"

#include <string>

namespace rtr
{
	inline FVector ToUnreal(Vec3 V)
	{
		return FVector(V.x, V.y, V.z);
	}

	// FQuat takes its w last: https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Core/TQuat/__ctor?application_version=5.8
	inline FQuat ToUnreal(Quat Q)
	{
		return FQuat(Q.x, Q.y, Q.z, Q.w);
	}

	inline FLinearColor ToColour(Vec3 C, float Alpha = 1.0f)
	{
		return FLinearColor(static_cast<float>(C.x), static_cast<float>(C.y), static_cast<float>(C.z), Alpha);
	}

	inline FString ToText(const std::string& S)
	{
		return FString(UTF8_TO_TCHAR(S.c_str()));
	}
}
