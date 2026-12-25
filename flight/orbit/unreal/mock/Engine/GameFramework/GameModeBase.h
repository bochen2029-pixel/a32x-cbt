// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "GameFramework/Actor.h"

class APawn;
class AHUD;
class APlayerController;

class AGameModeBase : public AActor
{
	MOCK_CLASS(AGameModeBase, AActor)
	virtual void InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage) { (void)MapName; (void)Options; (void)ErrorMessage; }
	virtual void StartPlay();   // begins play for everything in the world
	TSubclassOf<APawn> DefaultPawnClass;
	TSubclassOf<AHUD> HUDClass;
	TSubclassOf<APlayerController> PlayerControllerClass;
};
