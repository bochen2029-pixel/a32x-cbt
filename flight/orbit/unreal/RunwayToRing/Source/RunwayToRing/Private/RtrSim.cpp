// RtrSim.cpp - see RtrSim.h. NOT YET COMPILED WITH UNREAL (see RtrConvert.h). MIT.

#include "RtrSim.h"

#include "Engine/World.h"
#include "HAL/FileManager.h"
#include "HAL/IConsoleManager.h"
#include "HAL/Runnable.h"
#include "HAL/RunnableThread.h"
#include "Misc/DateTime.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Stats/Stats.h"

#include "RtrConvert.h"
#include "RtrLog.h"

#include <utility>

#include "Quiet.h"

// ---- what can be changed at the console ----

// https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Core/TAutoConsoleVariable?application_version=5.8
static TAutoConsoleVariable<int32> CVarRtrThread(
	TEXT("rtr.Thread"), 1,
	TEXT("1: the flight core runs on a thread of its own. 0: on the game's, where a crew making its plan holds up a frame. Read when Play begins."),
	ECVF_Default);

static TAutoConsoleVariable<int32> CVarRtrStill(
	TEXT("rtr.Still"), 1,
	TEXT("What stands still in the engine's world. 1: what is near (the runway low down, the Ring within 200 km of it, else the craft), so that shadows and light kept from frame to frame stay good. 0: the runway, always."),
	ECVF_Default);

static TAutoConsoleVariable<int32> CVarRtrOpen(
	TEXT("rtr.Open"), 1,
	TEXT("1: the flight begins in the world where the Ring has no roof, and air on its floor. 0: in the roofed one, as the core by itself does. Read when Play begins; F7 changes it, clear of the Ring."),
	ECVF_Default);

// ---- the core's thread ----

// https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Core/FRunnableThread?application_version=5.8
class FRtrCoreThread : public FRunnable
{
public:
	explicit FRtrCoreThread(rtr::Link* InLink) : Link(InLink) {}

	// The deepest the core was seen to go, over every crew's flight, is 57 KB (g++ -O3): half a megabyte is plenty.
	bool Begin()
	{
		Thread = FRunnableThread::Create(this, TEXT("RunwayToRing core"), 512 * 1024, TPri_Normal, FGenericPlatformAffinity::GetNoAffinityMask(), EThreadCreateFlags::None);
		return Thread != nullptr;
	}

	// Asks it to end (Kill calls Stop, below) and waits until it has: what was posted is flown first, a few steps.
	void End()
	{
		if (Thread)
		{
			Thread->Kill(true);
			delete Thread;
			Thread = nullptr;
		}
	}

	virtual uint32 Run() override
	{
		Link->run();
		return 0;
	}

	virtual void Stop() override
	{
		Link->close();
	}

private:
	rtr::Link* Link;
	FRunnableThread* Thread = nullptr;
};

// ---- the subsystem ----

URtrSim* URtrSim::Of(const UObject* Someone)
{
	const UWorld* World = Someone ? Someone->GetWorld() : nullptr;
	return World ? World->GetSubsystem<URtrSim>() : nullptr;
}

bool URtrSim::DoesSupportWorldType(const EWorldType::Type WorldType) const
{
	return WorldType == EWorldType::Game || WorldType == EWorldType::PIE;
}

void URtrSim::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);   // without it, the page says, ticking is not set up

	const bool bWantThread = CVarRtrThread.GetValueOnGameThread() != 0;
	if (!Open(bWantThread) && bWantThread && WhyNot.IsEmpty())
	{
		UE_LOG(LogRunwayToRing, Warning, TEXT("No thread to be had for the core: it flies on the game's"));
		Open(false);
	}
	if (!Desk)
	{
		UE_LOG(LogRunwayToRing, Error, TEXT("There is no flight: %s"), *WhyNot);
		return;
	}
	UE_LOG(LogRunwayToRing, Log, TEXT("The core is ours, %s. The crew's first minute, flown by this build of it, ends with hash %08x"),
		Link->ownThread() ? TEXT("on a thread of its own") : TEXT("on the game's thread"), Link->build());
}

// False with no reason given (WhyNot empty) where only the thread was wanting.
bool URtrSim::Open(bool bOwnThread)
{
	std::string Why;
	std::unique_ptr<rtr::Flight> Flight = rtr::Flight::claim(&Why);
	if (!Flight)
	{
		WhyNot = rtr::ToText(Why);
		return false;
	}
	Link = std::make_unique<rtr::Link>(std::move(Flight), bOwnThread);
	if (bOwnThread)
	{
		Thread = new FRtrCoreThread(Link.get());
		if (!Thread->Begin())
		{
			Shut();
			return false;
		}
	}
	rtr::Options Options;
	Options.still = CVarRtrStill.GetValueOnGameThread() != 0 ? rtr::Still::Near : rtr::Still::Field;
	Options.start.world = CVarRtrOpen.GetValueOnGameThread() != 0 ? OC_WORLD_OPEN : OC_WORLD_ROOFED;
	Desk = std::make_unique<rtr::Desk>(Link.get(), Options);
	return true;
}

void URtrSim::Shut()
{
	Desk.reset();
	if (Link)
	{
		Link->close();
	}
	if (Thread)   // before the Link it runs on
	{
		Thread->End();
		delete Thread;
		Thread = nullptr;
	}
	Link.reset();
}

void URtrSim::Deinitialize()
{
	Shut();
	Super::Deinitialize();
}

TStatId URtrSim::GetStatId() const
{
	RETURN_QUICK_DECLARE_CYCLE_STAT(URtrSim, STATGROUP_Tickables);
}

void URtrSim::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);
	if (!bDriven)
	{
		Advance(DeltaTime, AtRest);
	}
	bDriven = false;
}

void URtrSim::Advance(float DeltaTime, const rtr::Sticks& Sticks)
{
	bDriven = true;
	if (!Desk)
	{
		return;
	}
	Desk->setStill(CVarRtrStill.GetValueOnGameThread() != 0 ? rtr::Still::Near : rtr::Still::Field);
	const rtr::Picture& Picture = Desk->frame(DeltaTime, Sticks);

	std::string Text;
	if (Desk->tape(&Text))   // asked for some frames ago, and written out by the core's thread since
	{
		KeepTape(Text);
	}
	if (Picture.ready)
	{
		PictureDrawn.Broadcast(Picture);
	}
}

const rtr::Picture* URtrSim::GetPicture() const
{
	return Desk && Desk->picture().ready ? &Desk->picture() : nullptr;
}

void URtrSim::Press(rtr::Press What)
{
	if (!Desk)
	{
		return;
	}
	if (What == rtr::Press::FlyTape)
	{
		FlyTape(FString());
		return;
	}
	Desk->press(What);
}

// ---- tapes ----

static FString TapesFolder()
{
	return FPaths::Combine(FPaths::ProjectSavedDir(), TEXT("Tapes"));
}

void URtrSim::KeepTape(const std::string& Text)
{
	const FString File = FPaths::Combine(TapesFolder(), FString::Printf(TEXT("flight-%s.tape"), *FDateTime::Now().ToString()));
	IFileManager::Get().MakeDirectory(*TapesFolder(), true);
	// plain ASCII: a tape is numbers and a few words
	if (!FFileHelper::SaveStringToFile(rtr::ToText(Text), *File, FFileHelper::EEncodingOptions::AutoDetect, &IFileManager::Get(), FILEWRITE_None))
	{
		UE_LOG(LogRunwayToRing, Error, TEXT("The tape could not be written to %s"), *File);
		Desk->say("The tape could not be written: the log says where");
		return;
	}
	LastTape = File;
	UE_LOG(LogRunwayToRing, Log, TEXT("The flight's tape: %s"), *FPaths::ConvertRelativePathToFull(File));
	Desk->say("The flight's tape is in Saved/Tapes. Shift-F6 flies it");
}

bool URtrSim::FlyTape(const FString& File)
{
	if (!Desk)
	{
		return false;
	}
	FString From = File.IsEmpty() ? LastTape : File;
	if (From.IsEmpty())
	{
		// the newest there: their names are the time they were written, so the last in order
		TArray<FString> Names;
		IFileManager::Get().FindFiles(Names, *FPaths::Combine(TapesFolder(), TEXT("*.tape")), true, false);
		Names.Sort();
		if (Names.Num() > 0)
		{
			From = FPaths::Combine(TapesFolder(), Names.Last());
		}
	}
	TArray<uint8> Bytes;
	if (From.IsEmpty() || !FFileHelper::LoadFileToArray(Bytes, *From, FILEREAD_None))
	{
		Desk->say("There is no tape to fly: F6 writes one");
		return false;
	}
	std::string Why;
	if (!Desk->fly(std::string(reinterpret_cast<const char*>(Bytes.GetData()), static_cast<size_t>(Bytes.Num())), &Why))
	{
		UE_LOG(LogRunwayToRing, Error, TEXT("%s is no tape: %s"), *From, *rtr::ToText(Why));
		Desk->say("That is no tape: " + Why);
		return false;
	}
	LastTape = From;
	return true;
}

// ---- for a Blueprint ----

bool URtrSim::PressByName(FName What)
{
	for (int32 Index = 0; Index < static_cast<int32>(rtr::Press::Count); ++Index)
	{
		const rtr::Press Each = static_cast<rtr::Press>(Index);
		if (What == FName(UTF8_TO_TCHAR(rtr::nameOf(Each))))
		{
			Press(Each);
			return true;
		}
	}
	return false;
}

void URtrSim::StartAt(int32 Scene)
{
	if (Desk)
	{
		Desk->scene(Scene);
	}
}

void URtrSim::SetTimeScale(float Times)
{
	if (Desk)
	{
		Desk->setWarp(Times);
	}
}

float URtrSim::GetEffect(FName What) const
{
	const rtr::Picture* Picture = GetPicture();
	for (int32 Index = 0; Picture && Index < rtr::EFFECTS; ++Index)
	{
		if (What == FName(UTF8_TO_TCHAR(rtr::effectNames()[Index])))
		{
			return Picture->effects[Index];
		}
	}
	return 0.0f;
}

TArray<FString> URtrSim::GetReadouts() const
{
	TArray<FString> Lines;
	if (const rtr::Picture* Picture = GetPicture())
	{
		for (const std::string& Line : Picture->lines)
		{
			Lines.Add(rtr::ToText(Line));
		}
	}
	return Lines;
}

FString URtrSim::GetStatusLine() const
{
	const rtr::Picture* Picture = GetPicture();
	return Picture ? rtr::ToText(Picture->status.line) : WhyNot;
}

// ---- commands ----

// https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Core/FAutoConsoleCommandWithWorldAndA-?application_version=5.8
static void RtrScene(const TArray<FString>& Args, UWorld* World)
{
	if (URtrSim* Sim = URtrSim::Of(World))
	{
		Sim->StartAt(Args.Num() > 0 ? FCString::Atoi(*Args[0]) : 0);
	}
}
static FAutoConsoleCommandWithWorldAndArgs GRtrScene(
	TEXT("rtr.Scene"), TEXT("rtr.Scene N: start at one of the ten places, 0 the runway, 1 over Dallas, 2 long final, 3 the edge of space, 4 orbit, 5 the hub, 7 hovering, 8 on the deck, 9 the entry"),
	FConsoleCommandWithWorldAndArgsDelegate::CreateStatic(&RtrScene), ECVF_Default);

static void RtrTime(const TArray<FString>& Args, UWorld* World)
{
	if (URtrSim* Sim = URtrSim::Of(World))
	{
		Sim->SetTimeScale(Args.Num() > 0 ? FCString::Atof(*Args[0]) : 1.0f);
	}
}
static FAutoConsoleCommandWithWorldAndArgs GRtrTime(
	TEXT("rtr.Time"), TEXT("rtr.Time X: the flight's clock at X times"),
	FConsoleCommandWithWorldAndArgsDelegate::CreateStatic(&RtrTime), ECVF_Default);

static void RtrPress(const TArray<FString>& Args, UWorld* World)
{
	URtrSim* Sim = URtrSim::Of(World);
	if (Sim && (Args.Num() == 0 || !Sim->PressByName(FName(*Args[0]))))
	{
		UE_LOG(LogRunwayToRing, Warning, TEXT("rtr.Press wants a name from Bridge/Keys.h: Crew, Orbit, Dock, Deck, Return, NextView, World, Lines, Help"));
	}
}
static FAutoConsoleCommandWithWorldAndArgs GRtrPress(
	TEXT("rtr.Press"), TEXT("rtr.Press Name: what a key asks for, by its name: rtr.Press Orbit"),
	FConsoleCommandWithWorldAndArgsDelegate::CreateStatic(&RtrPress), ECVF_Default);

static void RtrTape(const TArray<FString>& Args, UWorld* World)
{
	if (URtrSim* Sim = URtrSim::Of(World))
	{
		Sim->FlyTape(Args.Num() > 0 ? Args[0] : FString());
	}
}
static FAutoConsoleCommandWithWorldAndArgs GRtrTape(
	TEXT("rtr.Tape"), TEXT("rtr.Tape File: fly a tape again. Without a file, the last one"),
	FConsoleCommandWithWorldAndArgsDelegate::CreateStatic(&RtrTape), ECVF_Default);
