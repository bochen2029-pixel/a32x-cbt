// RtrCraft.cpp - see RtrCraft.h. NOT YET COMPILED WITH UNREAL (see RtrConvert.h). MIT.

#include "RtrCraft.h"

#include "Camera/CameraComponent.h"
#include "Components/SceneComponent.h"
#include "Engine/World.h"
#include "ProceduralMeshComponent.h"

#include "Bridge/Shapes.h"
#include "RtrConvert.h"
#include "RtrEffects.h"
#include "RtrShapes.h"
#include "RtrSim.h"

#include <string>

#include "Quiet.h"

namespace
{
	constexpr float OwnLens = 90.0f;   // degrees across; the page's 60 upright, on a 16:9 screen, is 91.5
}

ARtrCraft::ARtrCraft()
{
	PrimaryActorTick.bCanEverTick = false;   // it is drawn when there is a Picture, not when it is ticked

	Body = CreateDefaultSubobject<USceneComponent>(TEXT("Body"));
	SetRootComponent(Body);
	Hull = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Hull"));
	Hull->SetupAttachment(Body);
	Gear = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Gear"));
	Gear->SetupAttachment(Body);
	for (int32 Bone = 0; Bone < rtr::BONES; ++Bone)
	{
		UProceduralMeshComponent* Part = CreateDefaultSubobject<UProceduralMeshComponent>(FName(*FString::Printf(TEXT("Part_%s"), *rtr::ToText(rtr::boneName(Bone)))));
		Part->SetupAttachment(Body);
		Parts.Add(Part);
	}
	LeftPlume = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("LeftPlume"));
	LeftPlume->SetupAttachment(Body);
	RightPlume = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("RightPlume"));
	RightPlume->SetupAttachment(Body);
	Effects = CreateDefaultSubobject<URtrEffects>(TEXT("Effects"));
	Effects->SetupAttachment(Body);

	Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	Camera->SetupAttachment(Body);
	Camera->SetUsingAbsoluteLocation(true);
	Camera->SetUsingAbsoluteRotation(true);
	Camera->bUsePawnControlRotation = false;   // the desk turns it
	Camera->SetFieldOfView(OwnLens);

	// The sun is set to 10 lux (RtrEarth.cpp), and the eye may open and close only as far as such a sun asks: left to
	// itself it would open for the black of space until the craft was white. In EV100, chosen: a white face in that sun
	// comes to about 4.
	Camera->PostProcessSettings.bOverride_AutoExposureMinBrightness = true;
	Camera->PostProcessSettings.AutoExposureMinBrightness = 1.0f;
	Camera->PostProcessSettings.bOverride_AutoExposureMaxBrightness = true;
	Camera->PostProcessSettings.AutoExposureMaxBrightness = 5.0f;
	// Off until the eye and the craft are seen to go together: what goes 7 km/s past the other smears.
	Camera->PostProcessSettings.bOverride_MotionBlurAmount = true;
	Camera->PostProcessSettings.MotionBlurAmount = 0.0f;

	bUseControllerRotationPitch = false;
	bUseControllerRotationYaw = false;
	bUseControllerRotationRoll = false;
}

void ARtrCraft::BeginPlay()
{
	Super::BeginPlay();

	if (bMadeByCode)
	{
		std::vector<rtr::Shape> Shapes;
		if (rtr::Load(TEXT("craft.glb"), &Shapes))
		{
			std::vector<std::vector<rtr::Shape>> ByBone(static_cast<size_t>(rtr::BONES));
			for (const rtr::Shape& Each : Shapes)
			{
				const int Bone = rtr::boneNamed(Each.node.c_str());
				ByBone[static_cast<size_t>(Bone >= 0 ? Bone : 0)].push_back(Each);   // what moves with nothing goes with the body
			}
			for (int32 Bone = 0; Bone < Parts.Num(); ++Bone)
			{
				rtr::Build(Parts[Bone], ByBone[static_cast<size_t>(Bone)]);
			}
		}
		else
		{
			std::vector<rtr::Shape> HullShapes, GearShapes;
			for (const rtr::Shape& Each : rtr::plainCraft())
			{
				(Each.name == "gear" || Each.name == "tyres" ? GearShapes : HullShapes).push_back(Each);
			}
			rtr::Build(Hull, HullShapes);
			rtr::Build(Gear, GearShapes);
		}
		rtr::BuildGlowing(LeftPlume, rtr::coneShape(), rtr::Vec3{0.55, 0.75, 1.0});
		rtr::BuildGlowing(RightPlume, rtr::coneShape(), rtr::Vec3{0.55, 0.75, 1.0});
	}
	Lines = rtr::craftLines();

	if (URtrSim* Sim = URtrSim::Of(this))
	{
		Sim->OnPicture().AddUObject(this, &ARtrCraft::Draw);
	}
}

void ARtrCraft::Draw(const rtr::Picture& Picture)
{
	SetActorLocationAndRotation(rtr::ToUnreal(Picture.craft.at), rtr::ToUnreal(Picture.craft.turn), false, nullptr, ETeleportType::None);
	Camera->SetWorldLocationAndRotation(rtr::ToUnreal(Picture.camera.at), rtr::ToUnreal(Picture.camera.turn), false, nullptr, ETeleportType::None);

	const float Lens = Picture.lens > 0.0 ? static_cast<float>(rtr::lensAcross(Picture.lens, 16.0 / 9.0)) : OwnLens;
	if (Lens != Camera->FieldOfView)
	{
		Camera->SetFieldOfView(Lens);
	}

	const bool bCode = bMadeByCode && Picture.craftShown;
	Hull->SetVisibility(bCode, false);
	Gear->SetVisibility(bCode && Picture.gearDown, false);
	for (int32 Bone = 0; Bone < Parts.Num() && Bone < rtr::BONES; ++Bone)
	{
		Parts[Bone]->SetVisibility(bCode, false);
		Parts[Bone]->SetRelativeLocationAndRotation(rtr::ToUnreal(Picture.bones[Bone].at), rtr::ToUnreal(Picture.bones[Bone].turn), false, nullptr, ETeleportType::None);
	}

	const bool bLit = bCode && Picture.plume.throttle > 0.01;
	for (int32 Side = 0; Side < 2; ++Side)
	{
		UProceduralMeshComponent* Plume = Side == 0 ? LeftPlume : RightPlume;
		const rtr::PlumePlace& Place = Picture.plumes[Side];
		Plume->SetVisibility(bLit, false);
		Plume->SetRelativeLocationAndRotation(rtr::ToUnreal(Place.at.at), rtr::ToUnreal(Place.at.turn), false, nullptr, ETeleportType::None);
		Plume->SetRelativeScale3D(rtr::ToUnreal(Place.stretch));
	}
	// the particles' plume starts midway between the ducts' mouths, and blows as they do
	const FVector Middle = (rtr::ToUnreal(Picture.plumes[0].at.at) + rtr::ToUnreal(Picture.plumes[1].at.at)) * 0.5;
	Effects->SetRelativeLocationAndRotation(Middle, rtr::ToUnreal(Picture.plumes[0].at.turn), false, nullptr, ETeleportType::None);
	Effects->Draw(Picture);

	if (Picture.sketch && Picture.craftShown)
	{
		rtr::Sketch(GetWorld(), Lines, rtr::ToUnreal(Picture.craft.at), rtr::ToUnreal(Picture.craft.turn));
	}
}
