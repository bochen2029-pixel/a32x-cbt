// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "GameFramework/Actor.h"

class AWorldSettings : public AActor
{
	MOCK_CLASS(AWorldSettings, AActor)
	uint8 bEnableWorldBoundsChecks : 1;
	float KillZ = -1048575.0f;
	AWorldSettings() : bEnableWorldBoundsChecks(1) {}
};
