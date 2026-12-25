// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

struct FPostProcessSettings
{
	uint8 bOverride_AutoExposureMinBrightness : 1;
	uint8 bOverride_AutoExposureMaxBrightness : 1;
	uint8 bOverride_MotionBlurAmount : 1;
	float AutoExposureMinBrightness = 0, AutoExposureMaxBrightness = 0, MotionBlurAmount = 0;
	FPostProcessSettings() : bOverride_AutoExposureMinBrightness(0), bOverride_AutoExposureMaxBrightness(0), bOverride_MotionBlurAmount(0) {}
};
