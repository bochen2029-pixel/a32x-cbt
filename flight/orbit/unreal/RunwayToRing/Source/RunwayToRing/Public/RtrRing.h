// RtrRing.h - the Ring: ten kilometres across, turning once in 141.7 seconds, and the mast on its axis, which does not.
//
// The actor is the turning part: its X toward spoke 0, its Z along the axis (Bridge/Frames.h, ringPose), so whatever is
// put on it turns with it, and a thing standing on the floor stands on it at 4,996.83 m from the origin. Built from a few
// large pieces, never one for each lamp: at the floor it goes by at 221 m/s, and everything that moves makes the engine's
// shadows and light again.
//
// NOT YET COMPILED WITH UNREAL (see RtrConvert.h). MIT.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"

#include "Bridge/Desk.h"
#include "Bridge/Shapes.h"

#include <vector>

#include "RtrRing.generated.h"

class UProceduralMeshComponent;
class USceneComponent;

UCLASS()
class RUNWAYTORING_API ARtrRing : public AActor
{
	GENERATED_BODY()

public:
	ARtrRing();

	virtual void BeginPlay() override;

	void Draw(const rtr::Picture& Picture);

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	bool bMadeByCode = true;

	// Turns with the Ring.
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<USceneComponent> Wheel;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<UProceduralMeshComponent> Band;

	// Does not: the mast, and the three pairs of solar arrays on it, which tilt about their spars to face the Sun.
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TObjectPtr<UProceduralMeshComponent> Mast;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Runway to Ring")
	TArray<TObjectPtr<UProceduralMeshComponent>> Arrays;

private:
	void Shape(bool bOpen);

	std::vector<rtr::Line> Lines;
	int32 Built = -1;   // which Ring the Band is: 0 roofed, 1 open, -1 none yet
};
