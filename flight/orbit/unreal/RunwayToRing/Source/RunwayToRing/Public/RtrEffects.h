// RtrEffects.h - the plume's and the sound's numbers, handed each frame to a Niagara system and a sound that take them.
//
// The numbers are the bridge's (Bridge/Effects.h): thirty floats with names, worked out from the core's readouts. Give the
// craft's component a system and a sound, in a Blueprint of the craft or on the actor in the level, and give them inputs of
// those names: a Niagara system's User parameters (PlumeThrottle, PlumeLength, PlumeDiamonds, ...), a MetaSound source's
// inputs (SoundRoar, SoundRoarHz, ...). They are set by name, and one that is not there is passed over. An effect draws and
// plays what it is told; it works out nothing of the flight.
//
// NOT YET COMPILED WITH UNREAL (see RtrConvert.h). From, at 5.8:
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Plugins/Niagara/UNiagaraComponent?application_version=5.8
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/UAudioComponent?application_version=5.8
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/metasounds-the-next-generation-sound-sources-in-unreal-engine?application_version=5.8
// MIT.
#pragma once

#include "CoreMinimal.h"
#include "Components/SceneComponent.h"

#include "Bridge/Desk.h"

#include "RtrEffects.generated.h"

class UAudioComponent;
class UNiagaraComponent;
class UNiagaraSystem;
class USoundBase;

UCLASS(ClassGroup = (RunwayToRing), meta = (BlueprintSpawnableComponent))
class RUNWAYTORING_API URtrEffects : public USceneComponent
{
	GENERATED_BODY()

public:
	// The plume, made at the nozzle, X along the way it blows.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<UNiagaraSystem> PlumeSystem;

	// Everything there is to hear: a MetaSound source with the inputs named in Bridge/Effects.cpp.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<USoundBase> Voice;

	void Draw(const rtr::Picture& Picture);

private:
	UPROPERTY(Transient)
	TObjectPtr<UNiagaraComponent> Plume;

	UPROPERTY(Transient)
	TObjectPtr<UAudioComponent> Player;

	TArray<FName> Names;   // the thirty, made once
};
