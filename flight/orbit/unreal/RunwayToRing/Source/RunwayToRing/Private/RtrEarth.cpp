// RtrEarth.cpp - see RtrEarth.h. NOT YET COMPILED WITH UNREAL (see RtrConvert.h). MIT.

#include "RtrEarth.h"

#include "Components/DirectionalLightComponent.h"
#include "Components/SceneComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Engine/World.h"
#include "ProceduralMeshComponent.h"

#include "Bridge/Shapes.h"
#include "RtrConvert.h"
#include "RtrShapes.h"
#include "RtrSim.h"

#include <cmath>

#include "Quiet.h"

ARtrEarth::ARtrEarth()
{
	PrimaryActorTick.bCanEverTick = false;

	Centre = CreateDefaultSubobject<USceneComponent>(TEXT("Centre"));
	SetRootComponent(Centre);

	// "PlanetCenterAtComponentTransform" puts the atmosphere's planet where this component is, and its sizes are in
	// kilometres. The planet is a little smaller than the core's sphere: what lies under its surface gets no sunlight at all
	// ("everything that is hidden under the virtual planet ... will receive a black color", its author on Epic's forum:
	// https://forums.unrealengine.com/t/new-sky-atmosphere-model-in-4-24/133086?page=8), and the ground's flat facets sag
	// under the sphere, by more the further off they are. So it goes under every facet out to the horizon as orbit sees it,
	// and its air reaches as much further down.
	const double Down = (rtr::groundSag(3.0e6) + 200.0) / 1000.0;   // km
	Air = CreateDefaultSubobject<USkyAtmosphereComponent>(TEXT("Air"));
	Air->SetupAttachment(Centre);
	Air->TransformMode = ESkyAtmosphereTransformMode::PlanetCenterAtComponentTransform;
	Air->BottomRadius = static_cast<float>(rtr::EARTH_M / 1000.0 - Down);
	Air->AtmosphereHeight = static_cast<float>(100.0 + Down);
	// The air thins with height as the page has it (these two are where it is down to 40 %, so exp(-1), and close enough):
	// begun lower, it begins as much denser, and over the real ground is what it was.
	Air->RayleighScatteringScale *= static_cast<float>(std::exp(Down / Air->RayleighExponentialDistribution));
	Air->MieScatteringScale *= static_cast<float>(std::exp(Down / Air->MieExponentialDistribution));

	Sun = CreateDefaultSubobject<UDirectionalLightComponent>(TEXT("Sun"));
	Sun->SetupAttachment(Centre);
	Sun->SetMobility(EComponentMobility::Movable);
	Sun->SetUsingAbsoluteLocation(true);
	Sun->SetUsingAbsoluteRotation(true);
	Sun->SetIntensity(10.0f);
	Sun->SetAtmosphereSunLight(true);
	// Without this the light on things is worked out as if they were at the planet's top, the point under our origin's
	// zenith: at midnight there, a craft in the Sun on the far side would be dark. The guide asks for it in space.
	Sun->bPerPixelAtmosphereTransmittance = true;

	Sky = CreateDefaultSubobject<USkyLightComponent>(TEXT("Sky"));
	Sky->SetupAttachment(Centre);
	Sky->SetMobility(EComponentMobility::Movable);
	Sky->SetUsingAbsoluteLocation(true);
	Sky->bRealTimeCapture = true;             // the sky's own light on the craft, blue on the runway and next to none in orbit
	Sky->bLowerHemisphereIsBlack = false;     // "lower" is the engine's, along its Z: over another country that is no way down

	Ground = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Ground"));
	Field = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Field"));
	Towers = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Towers"));
	Moon = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Moon"));
	for (UProceduralMeshComponent* Each : {Ground.Get(), Field.Get(), Towers.Get(), Moon.Get()})
	{
		Each->SetupAttachment(Centre);
		Each->SetUsingAbsoluteLocation(true);
		Each->SetUsingAbsoluteRotation(true);
		Each->SetCastShadow(false);
	}
}

void ARtrEarth::BeginPlay()
{
	Super::BeginPlay();

	if (bMadeByCode)
	{
		rtr::Build(Ground, {rtr::groundShape()});
		rtr::Build(Field, rtr::runwayShapes());
		rtr::Build(Moon, {rtr::ballShape(rtr::MOON_M)});
	}
	Lines = rtr::fieldLines();

	if (URtrSim* Sim = URtrSim::Of(this))
	{
		Sim->OnPicture().AddUObject(this, &ARtrEarth::Draw);
	}
}

void ARtrEarth::Draw(const rtr::Picture& Picture)
{
	const auto Put = [](USceneComponent* What, const rtr::Pose& At)
	{
		What->SetWorldLocationAndRotation(rtr::ToUnreal(At.at), rtr::ToUnreal(At.turn), false, nullptr, ETeleportType::None);
	};
	URtrSim* Sim = URtrSim::Of(this);
	const rtr::Snapshot* Now = Sim && Sim->GetDesk() ? &Sim->GetDesk()->last().now : nullptr;
	if (bMadeByCode && Now && Now->towers != TowersDrawn)
	{
		TowersDrawn = Now->towers;
		rtr::Build(Towers, rtr::towerShapes(*Now));
	}
	SetActorLocationAndRotation(rtr::ToUnreal(Picture.earthCentre), FQuat(0.0, 0.0, 0.0, 1.0), false, nullptr, ETeleportType::None);
	Put(Ground, Picture.ground);
	Put(Field, rtr::Pose{Picture.field, rtr::Quat{}});
	Put(Towers, rtr::Pose{Picture.field, rtr::Quat{}});
	Put(Moon, Picture.moon);
	Put(Sun, rtr::Pose{Picture.field, Picture.sunlight});

	// The sky's light is what is seen of the sky from where the light stands: at the Earth's centre, where the rest of this
	// hangs, nothing. So it goes with the eye; and one that was only moved was found to keep what it had seen before, so it
	// is made again. Not in every frame: five kilometres change little of a sky.
	// https://forums.unrealengine.com/t/skyatmosphere-and-world-rebasing/134939?page=2
	const FVector Eye = rtr::ToUnreal(Picture.camera.at);
	if (!bSkyPlaced || (Eye - SkyAt).Size() > 5.0e5)
	{
		bSkyPlaced = true;
		SkyAt = Eye;
		Sky->SetWorldLocationAndRotation(Eye, FQuat(0.0, 0.0, 0.0, 1.0), false, nullptr, ETeleportType::None);
		Sky->MarkRenderStateDirty();
	}

	for (UProceduralMeshComponent* Each : {Ground.Get(), Field.Get(), Towers.Get(), Moon.Get()})
	{
		Each->SetVisibility(bMadeByCode, false);
	}
	if (Picture.sketch && Picture.height < 2.0e5)
	{
		rtr::Sketch(GetWorld(), Lines, rtr::ToUnreal(Picture.field), FQuat(0.0, 0.0, 0.0, 1.0));
	}
}
