// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Components/ActorComponent.h"
#include "Templates/SubclassOf.h"

class UInputComponent;
class USceneComponent;

struct FActorTickFunction
{
	uint8 bCanEverTick : 1;
	FActorTickFunction() : bCanEverTick(0) {}
};

class AActor : public UObject
{
	MOCK_CLASS(AActor, UObject)
	virtual void Tick(float DeltaSeconds) { (void)DeltaSeconds; }
	virtual UWorld* GetWorld() const override { return MockWorld; }
	USceneComponent* GetRootComponent() const { return MockRoot; }
	bool SetRootComponent(USceneComponent* NewRootComponent) { MockRoot = NewRootComponent; return true; }
	bool SetActorLocationAndRotation(FVector NewLocation, const FQuat& NewRotation, bool bSweep, FHitResult* OutSweepHitResult, ETeleportType Teleport);
	template <class T>
	T* FindComponentByClass() const
	{
		for (UObject* Each : MockParts) if (T* Found = Cast<T>(Each)) return Found;
		return nullptr;
	}
	void MockBeginPlay() { if (!bBegun) { bBegun = true; BeginPlay(); check(bToldBase); } }   // Super::BeginPlay is not to be left out

	FActorTickFunction PrimaryActorTick;
	TObjectPtr<UInputComponent> InputComponent;
	UWorld* MockWorld = nullptr;
	std::vector<UObject*> MockParts;
	std::vector<FName> MockNames;
	bool bBegun = false, bToldBase = false;

protected:
	virtual void BeginPlay() { bToldBase = true; }
	virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) { (void)EndPlayReason; }
	virtual void MockAdopt(UObject* Object, FName Name) override
	{
		check(std::find(MockNames.begin(), MockNames.end(), Name) == MockNames.end());   // two parts of one name are one part, in the engine
		MockNames.push_back(Name);
		MockParts.push_back(Object);
	}

private:
	USceneComponent* MockRoot = nullptr;
};
