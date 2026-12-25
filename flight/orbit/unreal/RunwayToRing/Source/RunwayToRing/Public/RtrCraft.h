// RtrCraft.h - the craft, and the eye: the pawn the player has.
//
// Its place, its turn and its camera's come from the Picture every frame, in one go. It has no movement component, no
// physics and no collision: the flight is the core's, and nothing the engine does to this actor could change it.
//
// The camera stands in the world, not on the craft (SetUsingAbsoluteLocation), so that each is placed from doubles by
// itself and neither inherits the other's rounding: the bridge has worked out where it is, 7,000 km from the origin or by
// the runway, and which way is up (Bridge/Cameras.h).
//
// To give it a real model: make a Blueprint of this class, add a mesh to Body at the origin (X forward, Z up, the centre
// of mass at zero, the wheels 3 m under it), untick Made By Code, and name the Blueprint in the game mode.
//
// NOT YET COMPILED WITH UNREAL (see RtrConvert.h). From, at 5.8:
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/APawn?application_version=5.8
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/UCameraComponent?application_version=5.8
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/USceneComponent/SetWorldLocationAndRotation?application_version=5.8
// MIT.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"

#include "Bridge/Desk.h"
#include "Bridge/Shapes.h"

#include <vector>

#include "RtrCraft.generated.h"

class UCameraComponent;
class UProceduralMeshComponent;
class URtrEffects;
class USceneComponent;

UCLASS()
class RUNWAYTORING_API ARtrCraft : public APawn
{
	GENERATED_BODY()

public:
	ARtrCraft();

	virtual void BeginPlay() override;

	void Draw(const rtr::Picture& Picture);

	// Draw the shapes made by code (or read from the plugin's Shapes folder).
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	bool bMadeByCode = true;

	// The centre of mass: X out of the nose, Y the right wing, Z the roof.
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<USceneComponent> Body;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<UProceduralMeshComponent> Hull;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<UProceduralMeshComponent> Gear;

	// The page's craft, where it has been exported: a component for each of its forty moving parts (Bridge/Rig.h, by the
	// bones' names), in place of Hull and Gear. A mesh of your own can hang from one, and moves with it.
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TArray<TObjectPtr<UProceduralMeshComponent>> Parts;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<UProceduralMeshComponent> LeftPlume;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<UProceduralMeshComponent> RightPlume;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<URtrEffects> Effects;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<UCameraComponent> Camera;

private:
	std::vector<rtr::Line> Lines;
};
