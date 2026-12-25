// RtrRing.cpp - see RtrRing.h. NOT YET COMPILED WITH UNREAL (see RtrConvert.h). MIT.

#include "RtrRing.h"

#include "Components/SceneComponent.h"
#include "Engine/World.h"
#include "ProceduralMeshComponent.h"

#include "Bridge/Shapes.h"
#include "RtrConvert.h"
#include "RtrShapes.h"
#include "RtrSim.h"

#include "Quiet.h"

ARtrRing::ARtrRing()
{
	PrimaryActorTick.bCanEverTick = false;

	Wheel = CreateDefaultSubobject<USceneComponent>(TEXT("Wheel"));
	SetRootComponent(Wheel);
	Band = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Band"));
	Band->SetupAttachment(Wheel);
	Mast = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Mast"));
	Mast->SetupAttachment(Wheel);
	Mast->SetUsingAbsoluteLocation(true);
	Mast->SetUsingAbsoluteRotation(true);
	for (int32 Pair = 0; Pair < OC_ARRAYS; ++Pair)
	{
		UProceduralMeshComponent* Each = CreateDefaultSubobject<UProceduralMeshComponent>(FName(*FString::Printf(TEXT("Arrays%d"), Pair)));
		Each->SetupAttachment(Mast);
		Arrays.Add(Each);
	}
}

void ARtrRing::BeginPlay()
{
	Super::BeginPlay();

	if (bMadeByCode)
	{
		std::vector<rtr::Shape> Shapes;
		rtr::Build(Mast, rtr::Load(TEXT("mast.glb"), &Shapes) ? Shapes : rtr::plainMast());
		if (!rtr::Load(TEXT("arrays.glb"), &Shapes))
		{
			Shapes = rtr::plainWings();
		}
		for (UProceduralMeshComponent* Each : Arrays)
		{
			rtr::Build(Each, Shapes);
		}
	}
	if (URtrSim* Sim = URtrSim::Of(this))
	{
		Sim->OnPicture().AddUObject(this, &ARtrRing::Draw);
	}
}

void ARtrRing::Shape(bool bOpen)
{
	Built = bOpen ? 1 : 0;
	Lines = rtr::ringLines(bOpen);
	if (bMadeByCode)
	{
		std::vector<rtr::Shape> Shapes;
		const std::vector<rtr::Shape> Plain = rtr::plainRing(bOpen);
		if (rtr::Load(bOpen ? TEXT("ring-open.glb") : TEXT("ring.glb"), &Shapes))
		{
			// the page paints its pads and the port's key in other modules than the Ring's own, so they are not in the file
			for (const rtr::Shape& Each : Plain)
			{
				if (Each.name == "pads" || Each.name == "key")
				{
					Shapes.push_back(Each);
				}
			}
		}
		else
		{
			Shapes = Plain;
		}
		rtr::Build(Band, Shapes);
	}
}

void ARtrRing::Draw(const rtr::Picture& Picture)
{
	if (Built != (Picture.open ? 1 : 0))   // the roof has come off, or the flight has just begun
	{
		Shape(Picture.open);
	}
	SetActorLocationAndRotation(rtr::ToUnreal(Picture.ring.at), rtr::ToUnreal(Picture.ring.turn), false, nullptr, ETeleportType::None);
	Mast->SetWorldLocationAndRotation(rtr::ToUnreal(Picture.mast.at), rtr::ToUnreal(Picture.mast.turn), false, nullptr, ETeleportType::None);
	for (int32 Pair = 0; Pair < Arrays.Num() && Pair < OC_ARRAYS; ++Pair)
	{
		Arrays[Pair]->SetRelativeLocationAndRotation(rtr::ToUnreal(Picture.arrays[Pair].at), rtr::ToUnreal(Picture.arrays[Pair].turn), false, nullptr, ETeleportType::None);
	}

	Band->SetVisibility(bMadeByCode, false);
	Mast->SetVisibility(bMadeByCode, true);

	if (Picture.sketch)
	{
		rtr::Sketch(GetWorld(), Lines, rtr::ToUnreal(Picture.ring.at), rtr::ToUnreal(Picture.ring.turn));
	}
}
