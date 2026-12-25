// RtrGameMode.h - what a level needs to be flown in: nothing. Name this as the game mode and press Play in an empty one.
//
// It gives the player the craft, the keys and the words, and puts an Earth and a Ring in the world. Each class can be
// changed in a Blueprint of this one, or set to none and placed in the level by hand.
//
// NOT YET COMPILED WITH UNREAL (see RtrConvert.h). From, at 5.8:
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/game-mode-and-game-state-in-unreal-engine?application_version=5.8
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/AGameModeBase?application_version=5.8
// MIT.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "Templates/SubclassOf.h"

#include "RtrGameMode.generated.h"

class ARtrEarth;
class ARtrRing;

UCLASS()
class RUNWAYTORING_API ARtrGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	ARtrGameMode();

	virtual void StartPlay() override;

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Runway to Ring")
	TSubclassOf<ARtrEarth> EarthClass;

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Runway to Ring")
	TSubclassOf<ARtrRing> RingClass;
};
