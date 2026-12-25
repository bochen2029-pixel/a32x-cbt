// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "GameFramework/Actor.h"

class APlayerCameraManager : public AActor
{
	MOCK_CLASS(APlayerCameraManager, AActor)
	void SetGameCameraCutThisFrame() { ++Cuts; }
	int Cuts = 0;
};
