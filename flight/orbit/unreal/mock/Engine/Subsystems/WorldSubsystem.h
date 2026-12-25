// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "UObject/Object.h"

struct TStatId;
namespace EWorldType { enum Type : int; }

class FSubsystemCollectionBase {};

class USubsystem : public UObject
{
	MOCK_CLASS(USubsystem, UObject)
	virtual bool ShouldCreateSubsystem(UObject* Creator) const { (void)Creator; return true; }
	virtual void Initialize(FSubsystemCollectionBase& Collection) { (void)Collection; }
	virtual void Deinitialize() {}
};

class UWorldSubsystem : public USubsystem
{
	MOCK_CLASS(UWorldSubsystem, USubsystem)
	virtual void PostInitialize() {}
	virtual void OnWorldBeginPlay(UWorld& InWorld) { (void)InWorld; }
	bool MockSupports(int WorldType) const { return DoesSupportWorldType(static_cast<EWorldType::Type>(WorldType)); }

protected:
	virtual bool DoesSupportWorldType(const EWorldType::Type WorldType) const { (void)WorldType; return true; }
};

// Ticked by the world once it has been initialised; its Initialize and Deinitialize must be called for that, which is
// checked (UTickableWorldSubsystem's page says so).
class UTickableWorldSubsystem : public UWorldSubsystem
{
public:
	using Super = UWorldSubsystem;
	static UClass* StaticClass() { static UClass C(L"UTickableWorldSubsystem", UWorldSubsystem::StaticClass(), nullptr); return &C; }
	virtual void Initialize(FSubsystemCollectionBase& Collection) override { Super::Initialize(Collection); bInitialized = true; }
	virtual void Deinitialize() override { Super::Deinitialize(); bInitialized = false; }
	virtual void Tick(float DeltaTime) { (void)DeltaTime; check(bInitialized); }
	virtual TStatId GetStatId() const = 0;
	bool bInitialized = false;
};
