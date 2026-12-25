// RtrShapes.cpp - see RtrShapes.h. NOT YET COMPILED WITH UNREAL (see RtrConvert.h). MIT.

#include "RtrShapes.h"

#include "DrawDebugHelpers.h"
#include "Engine/Engine.h"
#include "Engine/World.h"
#include "HAL/FileManager.h"
#include "HAL/IConsoleManager.h"
#include "Interfaces/IPluginManager.h"
#include "Materials/Material.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "ProceduralMeshComponent.h"
#include "UObject/ConstructorHelpers.h"

#include "RtrConvert.h"
#include "RtrLog.h"

#include <string>

#include "Quiet.h"

// The bridge winds its triangles so that cross(b - a, c - a) points out of the face (Bridge/Shapes.h). The engine takes the
// other side for the front: "cross product of consecutive face vertices opposes the stored normal direction (DirectX / UE
// renderer convention)", says its page of
// https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Plugins/RigLogicModule/EFaceWindingOrder?application_version=5.8
// So every shape is turned over as it is handed to the engine. If the craft looks hollow all the same, its far side seen
// through its near one: rtr.Flip 1, and Play again.
static TAutoConsoleVariable<int32> CVarRtrFlip(
	TEXT("rtr.Flip"), 0,
	TEXT("1: the shapes made by code are handed over the other way round. For an engine found to draw their backs. Read when Play begins."),
	ECVF_Default);

URtrPaint::URtrPaint()
{
	// https://dev.epicgames.com/documentation/en-us/unreal-engine/referencing-assets-in-unreal-engine?application_version=5.8
	// The material the engine's own basic shapes wear; that it has a colour called "Color" is from a post on Epic's forum,
	// not from a page. Without it the shapes are drawn in the default material: grey, and there.
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> Found(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	if (Found.Succeeded())
	{
		Plain = Found.Object;
	}
}

namespace
{
	// One section of a mesh. Every argument is given: the page does not say what is left out means.
	void Section(UProceduralMeshComponent* Mesh, int32 Index, const rtr::Shape& Given, const FLinearColor& Colour)
	{
		rtr::Shape Shape = Given;
		if (CVarRtrFlip.GetValueOnGameThread() == 0)
		{
			rtr::turnOut(&Shape);
		}
		const int32 Count = static_cast<int32>(Shape.at.size());
		TArray<FVector> Vertices, Normals;
		TArray<FVector2D> UVs;
		TArray<FLinearColor> Colours;
		TArray<FProcMeshTangent> Tangents;   // none: nothing here has a normal map
		TArray<int32> Triangles;
		Vertices.Reserve(Count);
		Normals.Reserve(Count);
		UVs.Reserve(Count);
		Colours.Reserve(Count);
		for (int32 Vertex = 0; Vertex < Count; ++Vertex)
		{
			Vertices.Add(rtr::ToUnreal(Shape.at[Vertex]));
			Normals.Add(rtr::ToUnreal(Shape.normal[Vertex]));
			UVs.Add(FVector2D(Shape.uv[Vertex].x, Shape.uv[Vertex].y));
			Colours.Add(Colour);
		}
		Triangles.Reserve(static_cast<int32>(Shape.triangles.size()));
		for (const int Corner : Shape.triangles)
		{
			Triangles.Add(Corner);
		}
		const bool bCollision = false, bSRGB = false;
		Mesh->CreateMeshSection_LinearColor(Index, Vertices, Triangles, Normals, UVs, Colours, Tangents, bCollision, bSRGB);
	}
}

void rtr::Build(UProceduralMeshComponent* Mesh, const std::vector<Shape>& Shapes)
{
	if (!Mesh)
	{
		return;
	}
	Mesh->ClearAllMeshSections();
	UMaterialInterface* Paint = GetDefault<URtrPaint>()->Plain;
	int32 Index = 0;
	for (const Shape& Each : Shapes)
	{
		if (Each.alpha < 0.99)
		{
			// this material cannot be seen through, and what is behind is worth more
			UE_LOG(LogRunwayToRing, Log, TEXT("%s: %s is glass, and is left out"), *Mesh->GetName(), *ToText(Each.name));
			continue;
		}
		// a shape with light of its own is shown in that colour: this material has nothing to shine with
		const Vec3 Colour = length(Each.glow) > length(Each.colour) ? Each.glow : Each.colour;
		Section(Mesh, Index, Each, ToColour(Colour));
		if (Paint)
		{
			UMaterialInstanceDynamic* Coat = UMaterialInstanceDynamic::Create(Paint, Mesh);
			Coat->SetVectorParameterValue(TEXT("Color"), ToColour(Colour));
			Mesh->SetMaterial(Index, Coat);
		}
		++Index;
	}
}

void rtr::BuildGlowing(UProceduralMeshComponent* Mesh, const Shape& Shape, Vec3 Colour)
{
	if (!Mesh)
	{
		return;
	}
	Mesh->ClearAllMeshSections();
	Section(Mesh, 0, Shape, ToColour(Colour));
	if (GEngine && GEngine->VertexColorMaterial)
	{
		Mesh->SetMaterial(0, GEngine->VertexColorMaterial);
	}
	Mesh->SetCastShadow(false);
}

bool rtr::Load(const TCHAR* Name, std::vector<Shape>* Shapes)
{
	const TSharedPtr<IPlugin> Plugin = IPluginManager::Get().FindPlugin(TEXT("RunwayToRing"));
	if (!Plugin.IsValid())
	{
		return false;
	}
	const FString File = FPaths::Combine(Plugin->GetBaseDir(), TEXT("Shapes"), Name);
	if (!FPaths::FileExists(File))
	{
		return false;   // the shapes made by code will do
	}
	TArray<uint8> Bytes;
	std::string Why;
	if (!FFileHelper::LoadFileToArray(Bytes, *File, FILEREAD_None) || !readGlb(Bytes.GetData(), static_cast<size_t>(Bytes.Num()), Shapes, &Why))
	{
		UE_LOG(LogRunwayToRing, Error, TEXT("%s was not read: %s"), *File, *ToText(Why));
		return false;
	}
	UE_LOG(LogRunwayToRing, Log, TEXT("%s: %d shapes"), *File, static_cast<int32>(Shapes->size()));
	return true;
}

void rtr::Sketch(UWorld* World, const std::vector<Line>& Lines, const FVector& At, const FQuat& Turn)
{
	// https://dev.epicgames.com/documentation/en-us/unreal-engine/visual-studio-tips-and-tricks-in-unreal-engine?application_version=5.8
	// has the call. Not kept, no time to live: gone after this frame. No thickness: a pixel wide at any distance.
	for (const Line& Each : Lines)
	{
		const FColor Colour(static_cast<uint8>(Each.rgb >> 16), static_cast<uint8>(Each.rgb >> 8), static_cast<uint8>(Each.rgb), 255);
		DrawDebugLine(World, At + Turn.RotateVector(ToUnreal(Each.a)), At + Turn.RotateVector(ToUnreal(Each.b)), Colour, false, -1.0f, 0, 0.0f);
	}
}
