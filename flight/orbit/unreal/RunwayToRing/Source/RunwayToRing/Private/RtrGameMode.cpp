// RtrGameMode.cpp - see RtrGameMode.h. NOT YET COMPILED WITH UNREAL (see RtrConvert.h). MIT.

#include "RtrGameMode.h"

#include "Components/SkyAtmosphereComponent.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/WorldSettings.h"

#include "RtrCraft.h"
#include "RtrEarth.h"
#include "RtrHud.h"
#include "RtrLog.h"
#include "RtrPlayerController.h"
#include "RtrRing.h"
#include "RtrSim.h"

#include "Quiet.h"

ARtrGameMode::ARtrGameMode()
{
	DefaultPawnClass = ARtrCraft::StaticClass();
	PlayerControllerClass = ARtrPlayerController::StaticClass();
	HUDClass = ARtrHud::StaticClass();
	EarthClass = ARtrEarth::StaticClass();
	RingClass = ARtrRing::StaticClass();
}

void ARtrGameMode::StartPlay()
{
	UWorld* World = GetWorld();

	// The engine does away with what leaves the world's bounds or falls under its KillZ. The craft goes 7,000 km off and
	// the Earth's centre is 6,371 km down.
	if (AWorldSettings* Settings = World->GetWorldSettings(false, false))
	{
		Settings->bEnableWorldBoundsChecks = false;
	}

	// Only one atmosphere can be drawn, and a level made from the engine's templates has one, with a sun and a ground.
	for (TActorIterator<AActor> It(World); It; ++It)
	{
		if (!It->IsA(ARtrEarth::StaticClass()) && It->FindComponentByClass<USkyAtmosphereComponent>())
		{
			UE_LOG(LogRunwayToRing, Warning, TEXT("%s has a sky of its own, and this one will not show right beside it: fly in a level made with File, New Level, Empty Level"), *It->GetName());
			if (URtrSim* Sim = URtrSim::Of(this))
			{
				if (rtr::Desk* Desk = Sim->GetDesk())
				{
					Desk->say("This level has a sky of its own: fly in an Empty Level");
				}
			}
		}
	}

	FActorSpawnParameters How;
	How.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (EarthClass)
	{
		World->SpawnActor<ARtrEarth>(EarthClass, FTransform::Identity, How);
	}
	if (RingClass)
	{
		World->SpawnActor<ARtrRing>(RingClass, FTransform::Identity, How);
	}

	Super::StartPlay();   // the actors' BeginPlay
}
