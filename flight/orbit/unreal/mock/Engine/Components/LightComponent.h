// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Components/SceneComponent.h"

class ULightComponent : public USceneComponent
{
	MOCK_CLASS(ULightComponent, USceneComponent)
	void SetIntensity(float NewIntensity) { Intensity = NewIntensity; }
	float Intensity = 0;
};
