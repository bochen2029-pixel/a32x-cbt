// RtrSim.h - the flight, as a world of the engine's owns it.
//
// A world subsystem: made with each game world and gone with it, so Play starts a flight and Stop ends it, and nothing
// has to be placed in a level. It claims the process's one core (Bridge/Flight.h), starts the thread the core is flown
// on, and once a frame hands the player's sticks to the desk (Bridge/Desk.h) and the desk's Picture to whoever draws.
// It works nothing out: every place, turn, word and level is in the Picture, in the engine's units.
//
//     URtrSim* Sim = URtrSim::Of(this);
//     Sim->OnPicture().AddUObject(this, &AMyRing::Draw);   // void Draw(const rtr::Picture& Picture), every frame
//
// Who drives it: the player's controller, in its own tick (RtrPlayerController.cpp), because the page that says when
// things happen in a frame promises only that cameras are updated after every actor has ticked. A game with another
// controller still flies: the subsystem's own tick stands in, with the sticks at rest or as SetSticks left them.
//
// NOT YET COMPILED WITH UNREAL (see RtrConvert.h). From, at 5.8:
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/programming-subsystems-in-unreal-engine?application_version=5.8
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/UTickableWorldSubsystem?application_version=5.8
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/actor-ticking-in-unreal-engine?application_version=5.8
// MIT.
#pragma once

#include "CoreMinimal.h"
#include "Subsystems/WorldSubsystem.h"

#include "Bridge/Desk.h"

#include <memory>
#include <string>

#include "RtrSim.generated.h"

class FRtrCoreThread;

DECLARE_MULTICAST_DELEGATE_OneParam(FRtrOnPicture, const rtr::Picture&);

UCLASS()
class RUNWAYTORING_API URtrSim : public UTickableWorldSubsystem
{
	GENERATED_BODY()

public:
	// The one of Someone's world; null where there is no game (an editor's world, a class's default object).
	static URtrSim* Of(const UObject* Someone);

	virtual void Initialize(FSubsystemCollectionBase& Collection) override;
	virtual void Deinitialize() override;
	virtual void Tick(float DeltaTime) override;
	virtual TStatId GetStatId() const override;

	// One frame: the seconds since the last, and the sticks. The Picture goes out to everyone before it is back.
	void Advance(float DeltaTime, const rtr::Sticks& Sticks);

	// Called each frame with what there is to draw, once there is anything.
	FRtrOnPicture& OnPicture() { return PictureDrawn; }

	// The last Picture; null before the first, or where the core could not be had (Trouble says why).
	const rtr::Picture* GetPicture() const;
	const FString& Trouble() const { return WhyNot; }

	// The desk, for whatever it can do that is not wrapped here: start points, views, the readouts themselves
	// (GetDesk()->last().now.out[OC_ALT]). On the game's thread only; null where there is no core.
	rtr::Desk* GetDesk() const { return Desk.get(); }

	void Press(rtr::Press What);
	void SetSticks(const rtr::Sticks& Sticks) { AtRest = Sticks; }

	// Write the flight so far as a tape, and fly one from a file. Null: in the project's Saved/Tapes, by the time of day;
	// and the last one written or read, else the newest there.
	bool FlyTape(const FString& File);

	// ---- the same for a Blueprint ----

	// Whatever a key asks for, by its name in Bridge/Keys.h: Crew, Orbit, Dock, Deck, Return, NextView, ... False for a
	// name there is not.
	UFUNCTION(BlueprintCallable, Category = "Runway to Ring")
	bool PressByName(FName What);

	// A start point by its number, 0 to 9 (core/orbit_scene.h).
	UFUNCTION(BlueprintCallable, Category = "Runway to Ring")
	void StartAt(int32 Scene);

	UFUNCTION(BlueprintCallable, Category = "Runway to Ring")
	void SetTimeScale(float Times);

	// One of the plume's or the sound's numbers, by its name in Bridge/Effects.cpp: PlumeThrottle, SoundRoar, ...
	UFUNCTION(BlueprintPure, Category = "Runway to Ring")
	float GetEffect(FName What) const;

	UFUNCTION(BlueprintPure, Category = "Runway to Ring")
	TArray<FString> GetReadouts() const;

	UFUNCTION(BlueprintPure, Category = "Runway to Ring")
	FString GetStatusLine() const;

protected:
	// A flight for a game, played in the editor or by itself; none for the level editor's own worlds.
	virtual bool DoesSupportWorldType(const EWorldType::Type WorldType) const override;

private:
	bool Open(bool bOwnThread);
	void Shut();
	void KeepTape(const std::string& Text);

	std::unique_ptr<rtr::Link> Link;
	std::unique_ptr<rtr::Desk> Desk;
	FRtrCoreThread* Thread = nullptr;

	FRtrOnPicture PictureDrawn;
	rtr::Sticks AtRest;
	bool bDriven = false;      // someone has called Advance since the last tick
	FString WhyNot;
	FString LastTape;
};
