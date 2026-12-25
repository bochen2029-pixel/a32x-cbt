// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Components/LightComponent.h"

class UDirectionalLightComponent : public ULightComponent
{
	MOCK_CLASS(UDirectionalLightComponent, ULightComponent)
	void SetAtmosphereSunLight(bool bNewValue) { bAtmosphereSunLight = bNewValue; }
	uint32 bAtmosphereSunLight : 1;
	uint32 bPerPixelAtmosphereTransmittance : 1;
	UDirectionalLightComponent() : bAtmosphereSunLight(0), bPerPixelAtmosphereTransmittance(0) {}
};
