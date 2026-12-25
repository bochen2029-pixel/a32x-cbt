// Engine.cpp - what the stand-in headers in mock/Engine need behind them, and no more: enough of a world, a player, a
// screen, files and threads for the plugin's engine side to be run a few hundred frames. This project's own; nothing in
// it is, or claims to be, how Unreal does any of it. MIT.

#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "CanvasItem.h"
#include "Components/InputComponent.h"
#include "DrawDebugHelpers.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/LocalPlayer.h"
#include "Engine/World.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "EnhancedPlayerInput.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/WorldSettings.h"
#include "HAL/FileManager.h"
#include "HAL/IConsoleManager.h"
#include "HAL/Runnable.h"
#include "HAL/RunnableThread.h"
#include "InputMappingContext.h"
#include "Interfaces/IPluginManager.h"
#include "Materials/Material.h"
#include "Misc/AutomationTest.h"
#include "Misc/DateTime.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "Mock.h"
#include "UObject/ConstructorHelpers.h"

#include <cstdarg>
#include <cstdio>
#include <cstdlib>
#include <filesystem>
#include <fstream>

namespace fs = std::filesystem;

void MockFail(const char* What, const char* File, int Line)
{
	std::printf("  the engine would have stopped here: %s, at %s:%d\n", What, File, Line);
	std::fflush(stdout);
	std::abort();
}

// ---- text ----

std::wstring MockFormat(const TCHAR* Format, ...)
{
	// %s is wide text to the engine; to this library's wide printf that is %ls
	std::wstring F;
	for (const TCHAR* P = Format; *P; ++P)
	{
		F.push_back(*P);
		if (*P != L'%') continue;
		++P;
		while (*P && std::wcschr(L"0123456789.+- #", *P)) F.push_back(*P++);
		if (*P == L's') F.push_back(L'l');
		if (!*P) break;
		F.push_back(*P);
	}
	std::vector<wchar_t> Out(1 << 16);
	va_list Args;
	va_start(Args, Format);
	const int Length = std::vswprintf(Out.data(), Out.size(), F.c_str(), Args);
	va_end(Args);
	check(Length >= 0);
	return std::wstring(Out.data(), static_cast<size_t>(Length));
}

FMockUTF8ToTCHAR::FMockUTF8ToTCHAR(const char* Text)
{
	for (const unsigned char* P = reinterpret_cast<const unsigned char*>(Text); *P;)
	{
		const int More = *P < 0x80 ? 0 : *P < 0xE0 ? 1 : *P < 0xF0 ? 2 : 3;
		uint32 C = More == 0 ? *P : *P & (0x3F >> More);
		++P;
		for (int I = 0; I < More; ++I, ++P) { check((*P & 0xC0) == 0x80); C = C << 6 | (*P & 0x3F); }
		S.push_back(static_cast<wchar_t>(C));
	}
}
FMockTCHARToUTF8::FMockTCHARToUTF8(const TCHAR* Text)
{
	for (const TCHAR* P = Text; *P; ++P)
	{
		const uint32 C = static_cast<uint32>(*P);
		if (C < 0x80) S.push_back(static_cast<char>(C));
		else if (C < 0x800) { S.push_back(static_cast<char>(0xC0 | C >> 6)); S.push_back(static_cast<char>(0x80 | (C & 0x3F))); }
		else if (C < 0x10000) { S.push_back(static_cast<char>(0xE0 | C >> 12)); S.push_back(static_cast<char>(0x80 | (C >> 6 & 0x3F))); S.push_back(static_cast<char>(0x80 | (C & 0x3F))); }
		else { S.push_back(static_cast<char>(0xF0 | C >> 18)); S.push_back(static_cast<char>(0x80 | (C >> 12 & 0x3F))); S.push_back(static_cast<char>(0x80 | (C >> 6 & 0x3F))); S.push_back(static_cast<char>(0x80 | (C & 0x3F))); }
	}
}

const FVector FVector::ForwardVector(1, 0, 0), FVector::RightVector(0, 1, 0), FVector::UpVector(0, 0, 1), FVector::ZeroVector(0, 0, 0);
const FQuat FQuat::Identity(0, 0, 0, 1);
const FTransform FTransform::Identity;

// ---- the log ----

std::vector<Mock::FLine>& Mock::Log() { static std::vector<FLine> L; return L; }
void MockLog(const FLogCategoryBase& Category, ELogVerbosity::Type Verbosity, const std::wstring& Text)
{
	Mock::Log().push_back({static_cast<int>(Verbosity), FMockTCHARToUTF8(Text.c_str()).S});
	const char* const Names[] = {"", "Fatal", "Error", "Warning", "Display", "Log", "Verbose", "VeryVerbose"};
	std::printf("    %s: %s: %s\n", FMockTCHARToUTF8(Category.Name).S.c_str(), Names[Verbosity], Mock::Log().back().Text.c_str());
}

// ---- objects, actors, worlds ----

UObject* MockAsset(const TCHAR* Path)
{
	(void)Path;
	return Mock::bNoAssets ? nullptr : new UMaterial;
}
bool Mock::bNoAssets = false;

UEngine* GEngine = nullptr;

AActor* UActorComponent::GetOwner() const { return Cast<AActor>(GetOuter()); }
void UActorComponent::RegisterComponent()
{
	check(!bRegistered);
	bRegistered = true;
	if (AActor* Owner = GetOwner())
		if (std::find(Owner->MockParts.begin(), Owner->MockParts.end(), this) == Owner->MockParts.end()) Owner->MockParts.push_back(this);
}

bool AActor::SetActorLocationAndRotation(FVector NewLocation, const FQuat& NewRotation, bool bSweep, FHitResult* OutSweepHitResult, ETeleportType Teleport)
{
	check(MockRoot);
	MockRoot->SetWorldLocationAndRotation(NewLocation, NewRotation, bSweep, OutSweepHitResult, Teleport);
	return true;
}

AActor* UWorld::MockSpawn(UClass* Class, const FTransform& Transform)
{
	check(Class->Make);
	AActor* Actor = static_cast<AActor*>(Class->Make());
	Actor->MockWorld = this;
	Actor->Outer = this;
	for (UObject* Each : Actor->MockParts) if (UActorComponent* C = Cast<UActorComponent>(Each)) C->RegisterComponent();
	if (Actor->GetRootComponent()) Actor->SetActorLocationAndRotation(Transform.Translation, Transform.Rotation, false, nullptr, ETeleportType::None);
	Actors.push_back(Actor);
	if (bBegun) Actor->MockBeginPlay();
	return Actor;
}

void UWorld::MockBeginPlay()
{
	bBegun = true;
	for (UWorldSubsystem* Each : Subsystems) Each->OnWorldBeginPlay(*this);
	for (size_t I = 0; I < Actors.size(); ++I) Actors[I]->MockBeginPlay();
}

void AGameModeBase::StartPlay() { GetWorld()->MockBeginPlay(); }

void DrawDebugLine(const UWorld* InWorld, FVector const& LineStart, FVector const& LineEnd, FColor const& Color, bool bPersistentLines, float LifeTime, uint8 DepthPriority, float Thickness)
{
	(void)Color; (void)DepthPriority; (void)Thickness;
	check(InWorld && !LineStart.ContainsNaN() && !LineEnd.ContainsNaN() && !bPersistentLines && LifeTime < 0);
	++const_cast<UWorld*>(InWorld)->DebugLines;
}

// ---- the player ----

bool APlayerController::IsInputKeyDown(FKey Key) const { return PlayerInput && PlayerInput->MockValue(Key) != 0; }
void APlayerController::PlayerTick(float DeltaTime)
{
	(void)DeltaTime;
	if (PlayerInput) PlayerInput->MockProcess(InputComponent);
}

void UEnhancedInputLocalPlayerSubsystem::AddMappingContext(const UInputMappingContext* MappingContext, int32 Priority, const FModifyContextOptions& Options)
{
	(void)Priority; (void)Options;
	check(MappingContext && Input);
	Input->Contexts.push_back(MappingContext);
}

FInputActionValue UEnhancedPlayerInput::GetActionValue(TObjectPtr<const UInputAction> ForAction) const
{
	const auto It = Values.find(ForAction.Get());
	return FInputActionValue(It == Values.end() ? 0.0f : It->second);
}

void UEnhancedPlayerInput::MockProcess(UObject* Component)
{
	std::map<const UInputAction*, float> Now;
	for (const UInputMappingContext* Context : Contexts) for (const FEnhancedActionKeyMapping& M : Context->GetMappings())
	{
		float V = MockValue(M.Key);
		for (const TObjectPtr<UInputModifier>& Each : M.Modifiers) V = Each->MockModify(V);
		float& Sum = Now[M.Action.Get()];
		if (M.Action->ValueType == EInputActionValueType::Boolean) V = V != 0 ? 1.0f : 0.0f;
		if (M.Action->AccumulationBehavior == EInputActionAccumulationBehavior::Cumulative) Sum += V;
		else if (std::fabs(V) > std::fabs(Sum)) Sum = V;
	}
	const std::map<const UInputAction*, float> Before = Values;
	Values = Now;
	UEnhancedInputComponent* Bound = Cast<UEnhancedInputComponent>(Component);
	check(Bound);
	for (const auto& [Action, Value] : Now)
	{
		const auto Was = Before.find(Action);
		const bool bWas = Was != Before.end() && Was->second != 0, bIs = Value != 0;
		for (const FEnhancedInputActionEventBinding& B : Bound->Bindings) if (B.Action == Action)
		{
			if ((B.Event == ETriggerEvent::Started && bIs && !bWas) || (B.Event == ETriggerEvent::Triggered && bIs) || (B.Event == ETriggerEvent::Completed && bWas && !bIs)) B.Call();
		}
	}
}

// ---- the screen ----

void UCanvas::DrawItem(FCanvasItem& Item) { Item.MockDraw(this); }
void FCanvasTextItem::MockDraw(UCanvas* Canvas) { Canvas->Said.push_back({*Text.ToString(), Position.X, Position.Y, Font.Size}); }

void AHUD::DrawLine(float StartScreenX, float StartScreenY, float EndScreenX, float EndScreenY, FLinearColor LineColor, float LineThickness)
{
	(void)LineColor; (void)LineThickness;
	check(Canvas && std::isfinite(StartScreenX + StartScreenY + EndScreenX + EndScreenY));
	++Canvas->Lines;
}

FVector AHUD::Project(FVector Location, bool bClampToZeroPlane) const
{
	check(Canvas && PlayerOwner && PlayerOwner->GetPawn());
	const UCameraComponent* Camera = PlayerOwner->GetPawn()->FindComponentByClass<UCameraComponent>();
	const FTransform Eye = Camera->GetComponentTransform();
	const FVector V = Eye.Rotation.Inverse().RotateVector(Location - Eye.Translation);
	const double Half = 0.5 * Canvas->ClipX, Scale = Half / std::tan(Camera->FieldOfView * 0.5 * 3.14159265358979 / 180);
	const double Depth = std::fabs(V.X) < 1 ? 1 : V.X;
	return FVector(Half + Scale * V.Y / Depth, 0.5 * Canvas->ClipY - Scale * V.Z / Depth, V.X > 0 ? V.X : bClampToZeroPlane ? 0 : V.X);
}

// ---- console, files, threads ----

std::map<std::wstring, std::function<void(double)>>& MockConsole() { static std::map<std::wstring, std::function<void(double)>> M; return M; }
std::map<std::wstring, FConsoleCommandWithWorldAndArgsDelegate::FFunction>& MockCommands() { static std::map<std::wstring, FConsoleCommandWithWorldAndArgsDelegate::FFunction> M; return M; }

static std::string Narrow(const TCHAR* Text) { return FMockTCHARToUTF8(Text).S; }

IFileManager& IFileManager::Get() { static IFileManager M; return M; }
bool IFileManager::MakeDirectory(const TCHAR* Path, bool Tree) { std::error_code E; return Tree ? fs::create_directories(Narrow(Path), E) : fs::create_directory(Narrow(Path), E); }
void IFileManager::FindFiles(TArray<FString>& FileNames, const TCHAR* Filename, bool Files, bool Directories)
{
	const fs::path Wild = Narrow(Filename);
	std::error_code E;
	for (const fs::directory_entry& Each : fs::directory_iterator(Wild.parent_path(), E))
		if ((Each.is_directory() ? Directories : Files) && Each.path().extension() == Wild.extension()) FileNames.Add(FString(FMockUTF8ToTCHAR(Each.path().filename().string().c_str()).S));
}
bool FFileHelper::LoadFileToArray(TArray<uint8>& Result, const TCHAR* Filename, uint32 Flags)
{
	(void)Flags;
	std::ifstream In(Narrow(Filename), std::ios::binary);
	if (!In) return false;
	const std::string All((std::istreambuf_iterator<char>(In)), std::istreambuf_iterator<char>());
	Result.SetNumUninitialized(static_cast<int32>(All.size()));
	std::copy(All.begin(), All.end(), reinterpret_cast<char*>(Result.GetData()));
	return true;
}
bool FFileHelper::SaveStringToFile(const FString& String, const TCHAR* Filename, EEncodingOptions EncodingOptions, IFileManager* FileManager, uint32 WriteFlags)
{
	(void)EncodingOptions; (void)WriteFlags;
	check(FileManager);
	std::ofstream Out(Narrow(Filename), std::ios::binary);
	Out << Narrow(*String);
	return Out.good();
}
std::string Mock::Saved = ".";
std::string Mock::PluginDir = ".";
const FString& FPaths::ProjectSavedDir() { static FString S; S = FString(FMockUTF8ToTCHAR(Mock::Saved.c_str()).S); return S; }
bool FPaths::FileExists(const FString& InPath) { return fs::exists(Narrow(*InPath)); }
FString FDateTime::ToString() const { static int N = 0; return FString::Printf(TEXT("2026.01.01-00.00.%02d"), ++N); }

static bool After(const TCHAR* Stream, const TCHAR* Match, std::wstring* Rest)
{
	const std::wstring S = Stream;
	const size_t At = S.find(Match);
	if (At == std::wstring::npos) return false;
	*Rest = S.substr(At + std::wcslen(Match));
	return true;
}
bool FParse::Value(const TCHAR* Stream, const TCHAR* Match, FString& Value)
{
	std::wstring Rest;
	if (!After(Stream, Match, &Rest)) return false;
	Value = FString(Rest.substr(0, Rest.find(L' ')));
	return true;
}
bool FParse::Param(const TCHAR* Stream, const TCHAR* Param) { std::wstring Rest; return After(Stream, (std::wstring(L"-") + Param).c_str(), &Rest); }

bool FRunnableThread::bMockNone = false;
FRunnableThread* FRunnableThread::Create(FRunnable* InRunnable, const TCHAR* ThreadName, uint32 InStackSize, EThreadPriority InThreadPri, uint64 InThreadAffinityMask, EThreadCreateFlags InCreateFlags)
{
	(void)ThreadName; (void)InStackSize; (void)InThreadPri; (void)InThreadAffinityMask; (void)InCreateFlags;
	if (bMockNone) return nullptr;
	FRunnableThread* T = new FRunnableThread;
	T->Runnable = InRunnable;
	T->Thread = std::thread([InRunnable] { if (InRunnable->Init()) { InRunnable->Run(); InRunnable->Exit(); } });
	return T;
}
bool FRunnableThread::Kill(bool bShouldWait)
{
	Runnable->Stop();
	if (bShouldWait && Thread.joinable()) Thread.join();
	return true;
}
FRunnableThread::~FRunnableThread() { check(!Thread.joinable()); }

FString IPlugin::GetBaseDir() const { return FString(FMockUTF8ToTCHAR(Mock::PluginDir.c_str()).S); }
IPluginManager& IPluginManager::Get() { static IPluginManager M; return M; }
TSharedPtr<IPlugin> IPluginManager::FindPlugin(const TCHAR* Name) { return std::wcscmp(Name, L"RunwayToRing") == 0 ? TSharedPtr<IPlugin>(std::make_shared<IPlugin>()) : TSharedPtr<IPlugin>(); }

std::vector<FAutomationTestBase*>& FAutomationTestBase::All() { static std::vector<FAutomationTestBase*> A; return A; }
FAutomationTestBase::FAutomationTestBase(const char* InName, EAutomationTestFlags InFlags) : Name(InName), Flags(InFlags) { All().push_back(this); }

const FKey EKeys::Invalid;
#define MOCK_KEY(Name) const FKey EKeys::Name(L"" #Name);
MOCK_EVERY_KEY(MOCK_KEY)
#undef MOCK_KEY

// ---- a play session ----

FMockPlay::FMockPlay(UClass* ModeClass, UClass* SimClass, EWorldType::Type Type)
{
	if (!GEngine)
	{
		GEngine = new UEngine;
		GEngine->VertexColorMaterial = new UMaterial;
	}
	World = new UWorld;
	World->WorldType = Type;
	World->Settings = static_cast<AWorldSettings*>(World->MockSpawn(AWorldSettings::StaticClass(), FTransform::Identity));
	// a class's default object says which worlds it is for, before there is one of it
	if (Cast<UWorldSubsystem>(SimClass->GetDefaultObject())->MockSupports(Type))
	{
		UWorldSubsystem* Sim = static_cast<UWorldSubsystem*>(SimClass->Make());
		Sim->Outer = World;
		Ticked = Cast<UTickableWorldSubsystem>(Sim);
		World->Subsystems.push_back(Sim);
		FSubsystemCollectionBase Collection;
		Sim->Initialize(Collection);
		Sim->PostInitialize();
	}
	Mode = static_cast<AGameModeBase*>(World->MockSpawn(ModeClass, FTransform::Identity));
	FString Error;
	Mode->InitGame(TEXT("Empty"), TEXT(""), Error);

	Player = static_cast<APlayerController*>(World->MockSpawn(Mode->PlayerControllerClass, FTransform::Identity));
	Player->PlayerCameraManager = static_cast<APlayerCameraManager*>(World->MockSpawn(APlayerCameraManager::StaticClass(), FTransform::Identity));
	UEnhancedPlayerInput* Input = NewObject<UEnhancedPlayerInput>(Player);
	Player->PlayerInput = Input;
	Player->InputComponent = NewObject<UEnhancedInputComponent>(Player);
	Player->Player = new ULocalPlayer;
	UEnhancedInputLocalPlayerSubsystem* Keys = new UEnhancedInputLocalPlayerSubsystem;
	Keys->Input = Input;
	Player->Player->Input = Keys;
	Player->MockSetup();
	Pawn = static_cast<APawn*>(World->MockSpawn(Mode->DefaultPawnClass, FTransform::Identity));
	Player->Pawn = Pawn;
	Hud = static_cast<AHUD*>(World->MockSpawn(Mode->HUDClass, FTransform::Identity));
	Hud->PlayerOwner = Player;
	Mode->StartPlay();
	Canvas = new UCanvas;
}

// In the order the page on ticking gives: actors, then cameras (which only look at where the camera component stands),
// then the screen. A tickable subsystem's place among these it does not give, so here it is a test's to choose.
void FMockPlay::Frame(float DeltaTime)
{
	World->DebugLines = 0;
	Canvas->Said.clear();
	Canvas->Lines = 0;
	if (bSubsystemsFirst && Ticked) Ticked->Tick(DeltaTime);
	if (bControllerTicks) Player->PlayerTick(DeltaTime);
	for (AActor* Each : World->Actors) if (Each->PrimaryActorTick.bCanEverTick) Each->Tick(DeltaTime);
	if (!bSubsystemsFirst && Ticked) Ticked->Tick(DeltaTime);
	Hud->MockDrawOn(Canvas);
}

void FMockPlay::Tap(const FKey& Key, float DeltaTime)
{
	Player->PlayerInput->Held[Key] = 1;
	Frame(DeltaTime);
	Player->PlayerInput->Held[Key] = 0;
	Frame(DeltaTime);
}

void FMockPlay::End()
{
	if (Ticked) Ticked->Deinitialize();
	Ticked = nullptr;
}

bool FMockPlay::Says(const char* Part) const
{
	for (const UCanvas::FSaid& Each : Canvas->Said) if (Narrow(Each.Text.c_str()).find(Part) != std::string::npos) return true;
	return false;
}
