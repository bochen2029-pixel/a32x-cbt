// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Components/SceneComponent.h"

class USkyLightComponent : public USceneComponent
{
	MOCK_CLASS(USkyLightComponent, USceneComponent)
	bool bRealTimeCapture = false, bLowerHemisphereIsBlack = true;
};
