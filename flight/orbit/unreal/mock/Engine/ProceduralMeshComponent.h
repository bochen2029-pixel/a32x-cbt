// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Components/PrimitiveComponent.h"

struct FProcMeshTangent
{
	FVector TangentX;
	bool bFlipTangentY = false;
};

class UProceduralMeshComponent : public UPrimitiveComponent
{
	MOCK_CLASS(UProceduralMeshComponent, UPrimitiveComponent)

	struct FSection
	{
		TArray<FVector> Vertices, Normals;
		TArray<int32> Triangles;
		TArray<FLinearColor> Colours;
	};
	void CreateMeshSection_LinearColor(int32 SectionIndex, const TArray<FVector>& Vertices, const TArray<int32>& Triangles, const TArray<FVector>& Normals, const TArray<FVector2D>& UV0, const TArray<FLinearColor>& VertexColors, const TArray<FProcMeshTangent>& Tangents, bool bCreateCollision, bool bSRGBConversion)
	{
		(void)Tangents; (void)bCreateCollision; (void)bSRGBConversion;
		check(SectionIndex == static_cast<int32>(Sections.size()) && Vertices.Num() > 0 && Vertices.Num() == Normals.Num() && Vertices.Num() == UV0.Num() && Vertices.Num() == VertexColors.Num() && Triangles.Num() % 3 == 0);
		for (const int32 Corner : Triangles) check(Vertices.IsValidIndex(Corner));
		Sections.push_back(FSection{Vertices, Normals, Triangles, VertexColors});
	}
	void ClearAllMeshSections() { Sections.clear(); }

	std::vector<FSection> Sections;
};
