// Mock.h - a play session in the stand-in engine, for test/test_engine.cpp to drive. This project's own. MIT.
#pragma once

#include "Engine/World.h"
#include "InputCoreTypes.h"

#include <string>
#include <vector>

class AGameModeBase;
class AHUD;
class APawn;
class APlayerController;
class UCanvas;

struct Mock
{
	struct FLine
	{
		int Verbosity;
		std::string Text;
	};
	static std::vector<FLine>& Log();
	static bool bNoAssets;         // the engine's own materials are not where the plugin looks
	static std::string Saved;      // the project's Saved folder
	static std::string PluginDir;
};

// What pressing Play does, as far as the plugin can tell: a world, its subsystem, the game mode, a player with a pawn, keys
// and a screen.
struct FMockPlay
{
	FMockPlay(UClass* ModeClass, UClass* SimClass, EWorldType::Type Type = EWorldType::PIE);
	void Frame(float DeltaTime);
	void Tap(const FKey& Key, float DeltaTime);
	void End();
	bool Says(const char* Part) const;   // on the screen now

	bool bSubsystemsFirst = false;   // the subsystem is ticked before the actors
	bool bControllerTicks = true;    // a player's controller of another kind does not drive the flight
	UWorld* World = nullptr;
	UTickableWorldSubsystem* Ticked = nullptr;
	AGameModeBase* Mode = nullptr;
	APlayerController* Player = nullptr;
	APawn* Pawn = nullptr;
	AHUD* Hud = nullptr;
	UCanvas* Canvas = nullptr;
};
