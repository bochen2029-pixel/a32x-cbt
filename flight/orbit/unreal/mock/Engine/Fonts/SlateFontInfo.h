// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

struct FFontOutlineSettings
{
	FFontOutlineSettings() = default;
	FFontOutlineSettings(int32 InOutlineSize, FLinearColor InColor) : OutlineSize(InOutlineSize), OutlineColor(InColor) {}
	int32 OutlineSize = 0;
	FLinearColor OutlineColor;
};
struct FSlateFontInfo
{
	FName TypefaceFontName;
	float Size = 0;
};
