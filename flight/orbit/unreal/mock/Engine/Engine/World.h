// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Engine/EngineTypes.h"
#include "GameFramework/Actor.h"
#include "Subsystems/WorldSubsystem.h"

class AWorldSettings;

struct FActorSpawnParameters
{
	AActor* Owner = nullptr;
	ESpawnActorCollisionHandlingMethod SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::Undefined;
};

class UWorld : public UObject
{
	MOCK_CLASS(UWorld, UObject)
	virtual UWorld* GetWorld() const override { return const_cast<UWorld*>(this); }
	EWorldType::Type WorldType = EWorldType::None;
	AWorldSettings* GetWorldSettings(bool bCheckStreamingPersistent, bool bChecked) const { (void)bCheckStreamingPersistent; (void)bChecked; return Settings; }
	template <class T>
	T* GetSubsystem() const
	{
		for (UWorldSubsystem* Each : Subsystems) if (T* Found = Cast<T>(Each)) return Found;
		return nullptr;
	}
	template <class T>
	T* SpawnActor(UClass* Class, FTransform const& Transform, const FActorSpawnParameters& SpawnParameters)
	{
		(void)SpawnParameters;
		check(Class && Class->IsChildOf(T::StaticClass()));
		return static_cast<T*>(MockSpawn(Class, Transform));
	}
	AActor* MockSpawn(UClass* Class, const FTransform& Transform);
	void MockBeginPlay();

	AWorldSettings* Settings = nullptr;
	std::vector<UWorldSubsystem*> Subsystems;
	std::vector<AActor*> Actors;
	bool bBegun = false;
	int DebugLines = 0;   // drawn since the count was last put to nought
	FVector DebugLow, DebugHigh;
};
