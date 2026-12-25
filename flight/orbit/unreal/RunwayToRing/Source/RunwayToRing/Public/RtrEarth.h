// RtrEarth.h - the Earth, its sky, the Sun and the Moon: enough of each to fly by on the first day.
//
// The ground is a sphere of 6,371 km, the core's (internal.h, RE), and no terrain: one mesh of it, fine in the middle and
// coarse at its edge, is kept under the eye and turned to stand level there (Bridge/Shapes.h, groundShape), so it serves
// from the runway to orbit without ever being remade. The runway lies where the core has it. The atmosphere is the
// engine's own, set round the same centre.
//
// The Sun is 10 lux, not 100,000: the plume and the lines are drawn in colours that go no higher than 1, and would be
// black beside a real one. Real units come with real materials: the first-day guide says when.
//
// NOT YET COMPILED WITH UNREAL (see RtrConvert.h). From, at 5.8:
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/sky-atmosphere-component-in-unreal-engine?application_version=5.8
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/USkyAtmosphereComponent?application_version=5.8
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/UDirectionalLightComponent?application_version=5.8
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/sky-lights-in-unreal-engine?application_version=5.8
// MIT.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"

#include "Bridge/Desk.h"
#include "Bridge/Shapes.h"

#include <vector>

#include "RtrEarth.generated.h"

class UDirectionalLightComponent;
class UProceduralMeshComponent;
class USceneComponent;
class USkyAtmosphereComponent;
class USkyLightComponent;

UCLASS()
class RUNWAYTORING_API ARtrEarth : public AActor
{
	GENERATED_BODY()

public:
	ARtrEarth();

	virtual void BeginPlay() override;

	void Draw(const rtr::Picture& Picture);

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	bool bMadeByCode = true;

	// The Earth's centre. Everything here stands in the world by itself, not on it.
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<USceneComponent> Centre;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<USkyAtmosphereComponent> Air;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<UDirectionalLightComponent> Sun;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<USkyLightComponent> Sky;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<UProceduralMeshComponent> Ground;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<UProceduralMeshComponent> Field;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<UProceduralMeshComponent> Towers;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<UProceduralMeshComponent> Moon;

private:
	std::vector<rtr::Line> Lines;
	FVector SkyAt = FVector(0.0, 0.0, 0.0);   // where the sky was last looked at from
	bool bSkyPlaced = false;
	int32 TowersDrawn = 0;                    // the core has none until its first flight has begun
};
