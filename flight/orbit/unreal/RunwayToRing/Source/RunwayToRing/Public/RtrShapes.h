// RtrShapes.h - the bridge's shapes (Bridge/Shapes.h) as meshes of the engine's: what is drawn before there are assets.
//
// A UProceduralMeshComponent takes arrays of points at run time, which is all that shapes made by code need. Epic's page
// calls the class experimental, and it gets neither Nanite nor Lumen's cards: it is for the first day. A mesh of your own
// goes on the same actor beside it, and its Made By Code off takes this one away.
//
// NOT YET COMPILED WITH UNREAL (see RtrConvert.h). From, at 5.8:
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Plugins/ProceduralMeshComponent/UProceduralMeshComponent?application_version=5.8
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/UMaterialInstanceDynamic?application_version=5.8
// MIT.
#pragma once

#include "CoreMinimal.h"
#include "UObject/Object.h"

#include "Bridge/Shapes.h"

#include <vector>

#include "RtrShapes.generated.h"

class UMaterialInterface;
class UProceduralMeshComponent;
class UWorld;

// The one engine material the shapes are painted with. A class only so that the material is found in a constructor, which
// is the place the page on referencing assets gives for it, and is held by its default object, so that a cooked game has it.
UCLASS()
class URtrPaint : public UObject
{
	GENERATED_BODY()

public:
	URtrPaint();

	UPROPERTY()
	TObjectPtr<UMaterialInterface> Plain;
};

namespace rtr
{
	// Put these shapes into Mesh, a section and a material of its own colour for each, in place of what it held.
	RUNWAYTORING_API void Build(UProceduralMeshComponent* Mesh, const std::vector<Shape>& Shapes);

	// Make them shine by themselves, in this colour: the plume. The engine's vertex-colour material, which its page says
	// shows the colours as light.
	RUNWAYTORING_API void BuildGlowing(UProceduralMeshComponent* Mesh, const Shape& Shape, Vec3 Colour);

	// The shapes of a .glb file in the plugin's Shapes folder (flight/orbit/unreal/tools/export-shapes.mjs), if it is there.
	RUNWAYTORING_API bool Load(const TCHAR* Name, std::vector<Shape>* Shapes);

	// Lines for one frame, given in the axes of something at At, turned by Turn.
	RUNWAYTORING_API void Sketch(UWorld* World, const std::vector<Line>& Lines, const FVector& At, const FQuat& Turn);
}
