// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Fonts/SlateFontInfo.h"

class FCoreStyle
{
public:
	static FSlateFontInfo GetDefaultFontStyle(const FName InTypefaceFontName, const float InSize, const FFontOutlineSettings& InOutlineSettings) { (void)InOutlineSettings; return FSlateFontInfo{InTypefaceFontName, InSize}; }
};
