// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "GameFramework/Actor.h"

class APawn : public AActor
{
	MOCK_CLASS(APawn, AActor)
	uint32 bUseControllerRotationPitch : 1;
	uint32 bUseControllerRotationYaw : 1;
	uint32 bUseControllerRotationRoll : 1;
	APawn() : bUseControllerRotationPitch(0), bUseControllerRotationYaw(0), bUseControllerRotationRoll(0) {}

protected:
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) { (void)PlayerInputComponent; }
};
