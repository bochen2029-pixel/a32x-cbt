// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "GameFramework/Actor.h"

class APawn;

class AController : public AActor
{
	MOCK_CLASS(AController, AActor)
	APawn* GetPawn() const { return Pawn; }
	APawn* Pawn = nullptr;
};
