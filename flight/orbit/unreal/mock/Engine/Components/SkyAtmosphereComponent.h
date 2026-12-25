// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Components/SceneComponent.h"

enum class ESkyAtmosphereTransformMode : uint8 { PlanetTopAtAbsoluteWorldOrigin, PlanetTopAtComponentTransform, PlanetCenterAtComponentTransform };

class USkyAtmosphereComponent : public USceneComponent
{
	MOCK_CLASS(USkyAtmosphereComponent, USceneComponent)
	ESkyAtmosphereTransformMode TransformMode = ESkyAtmosphereTransformMode::PlanetTopAtAbsoluteWorldOrigin;
	float BottomRadius = 6360, AtmosphereHeight = 100;   // km
	float RayleighScatteringScale = 0.0331f, RayleighExponentialDistribution = 8, MieScatteringScale = 0.004f, MieExponentialDistribution = 1.2f;   // the Earth's, about: the page gives the names, not the numbers
};
