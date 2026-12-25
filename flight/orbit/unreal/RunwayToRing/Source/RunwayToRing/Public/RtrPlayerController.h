// RtrPlayerController.h - the keys, the mouse and the gamepad, and the frame.
//
// Enhanced Input, with its actions and its mapping context made here from the bridge's one table (Bridge/Keys.h), so that
// there is no input asset to make before the first flight, and the help on the screen cannot say one key and the game mean
// another. Each frame, once the engine has read the devices, the sticks go to the flight and the flight's Picture comes
// back out to everything that draws, before the engine places its camera.
//
// NOT YET COMPILED WITH UNREAL (see RtrConvert.h). From, at 5.8:
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/enhanced-input-in-unreal-engine?application_version=5.8
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/APlayerController?application_version=5.8
// MIT.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"

#include "Bridge/Keys.h"

#include "RtrPlayerController.generated.h"

class UInputAction;
class UInputMappingContext;

UCLASS()
class RUNWAYTORING_API ARtrPlayerController : public APlayerController
{
	GENERATED_BODY()

public:
	virtual void BeginPlay() override;
	virtual void SetupInputComponent() override;
	virtual void PlayerTick(float DeltaTime) override;

	// The engine's key for a name in the bridge's table; EKeys::Invalid for a name that is none.
	static FKey KeyNamed(const char* Name);

private:
	void Pressed(int32 What);

	UPROPERTY(Transient)
	TObjectPtr<UInputMappingContext> Context;

	// By rtr::Press and by rtr::Axis.
	UPROPERTY(Transient)
	TArray<TObjectPtr<UInputAction>> Presses;

	UPROPERTY(Transient)
	TArray<TObjectPtr<UInputAction>> Axes;
};
