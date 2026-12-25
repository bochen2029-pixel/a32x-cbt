// RtrPlayerController.cpp - see RtrPlayerController.h. NOT YET COMPILED WITH UNREAL (see RtrConvert.h). MIT.

#include "RtrPlayerController.h"

#include "Camera/PlayerCameraManager.h"
#include "Engine/LocalPlayer.h"
#include "EnhancedActionKeyMapping.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "EnhancedPlayerInput.h"
#include "HAL/IConsoleManager.h"
#include "InputAction.h"
#include "InputActionValue.h"
#include "InputCoreTypes.h"
#include "InputMappingContext.h"
#include "InputModifiers.h"
#include "InputTriggers.h"

#include "RtrLog.h"
#include "RtrSim.h"

#include <cstring>

#include "Quiet.h"

static TAutoConsoleVariable<float> CVarRtrMouse(
	TEXT("rtr.Mouse"), 0.05f,
	TEXT("How far the mouse turns the view: radians for one unit of the engine's mouse axis."),
	ECVF_Default);

// The bridge names a key as EKeys names its member, which every page lists; the text an FKey is made from is on none. So
// each is written out here once, and a name in the table that is not here is an error in the log when Play begins.
// https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/InputCore/EKeys?application_version=5.8
FKey ARtrPlayerController::KeyNamed(const char* Name)
{
	struct FNamed
	{
		const char* Name;
		const FKey* Key;
	};
#define RTR_KEY(Member) { #Member, &EKeys::Member }
	static const FNamed Known[] = {
		RTR_KEY(SpaceBar), RTR_KEY(Gamepad_FaceButton_Bottom), RTR_KEY(T), RTR_KEY(O), RTR_KEY(Gamepad_Special_Right),
		RTR_KEY(P), RTR_KEY(C), RTR_KEY(Seven), RTR_KEY(R), RTR_KEY(G), RTR_KEY(Gamepad_FaceButton_Top), RTR_KEY(B),
		RTR_KEY(Gamepad_Special_Left), RTR_KEY(V), RTR_KEY(Gamepad_FaceButton_Right), RTR_KEY(Comma),
		RTR_KEY(Gamepad_LeftShoulder), RTR_KEY(Period), RTR_KEY(Gamepad_RightShoulder), RTR_KEY(One), RTR_KEY(Two),
		RTR_KEY(Three), RTR_KEY(Four), RTR_KEY(Five), RTR_KEY(Six), RTR_KEY(Gamepad_FaceButton_Left), RTR_KEY(Z),
		RTR_KEY(X), RTR_KEY(BackSpace), RTR_KEY(Eight), RTR_KEY(N), RTR_KEY(Apostrophe), RTR_KEY(Backslash), RTR_KEY(Zero), RTR_KEY(Enter),
		RTR_KEY(F), RTR_KEY(H), RTR_KEY(Nine), RTR_KEY(F4), RTR_KEY(F6), RTR_KEY(F7), RTR_KEY(S), RTR_KEY(Down), RTR_KEY(W), RTR_KEY(Up),
		RTR_KEY(Gamepad_LeftY), RTR_KEY(D), RTR_KEY(Right), RTR_KEY(A), RTR_KEY(Left), RTR_KEY(Gamepad_LeftX), RTR_KEY(E),
		RTR_KEY(Q), RTR_KEY(Gamepad_RightX), RTR_KEY(Equals), RTR_KEY(Add), RTR_KEY(Hyphen), RTR_KEY(Subtract),
		RTR_KEY(Gamepad_RightTriggerAxis), RTR_KEY(Gamepad_LeftTriggerAxis), RTR_KEY(I), RTR_KEY(K),
		RTR_KEY(Gamepad_DPad_Up), RTR_KEY(Gamepad_DPad_Down), RTR_KEY(L), RTR_KEY(J), RTR_KEY(Gamepad_DPad_Right),
		RTR_KEY(Gamepad_DPad_Left), RTR_KEY(M), RTR_KEY(U), RTR_KEY(MouseX), RTR_KEY(MouseY), RTR_KEY(MouseWheelAxis),
		RTR_KEY(LeftShift),
	};
#undef RTR_KEY
	for (const FNamed& Each : Known)
	{
		if (std::strcmp(Each.Name, Name) == 0)
		{
			return *Each.Key;
		}
	}
	return EKeys::Invalid;
}

void ARtrPlayerController::BeginPlay()
{
	Super::BeginPlay();
	SetInputMode(FInputModeGameOnly());   // the mouse is the view's: Shift-F1 gives it back to the editor
}

void ARtrPlayerController::SetupInputComponent()
{
	Super::SetupInputComponent();

	UEnhancedInputComponent* Input = Cast<UEnhancedInputComponent>(InputComponent);
	UEnhancedInputLocalPlayerSubsystem* Subsystem = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(GetLocalPlayer());
	if (!Input || !Subsystem)
	{
		UE_LOG(LogRunwayToRing, Error, TEXT("No keys: this project's input classes are not Enhanced Input's. DefaultInput.ini wants DefaultPlayerInputClass and DefaultInputComponentClass, as the plugin's guide has them"));
		return;
	}

	Context = NewObject<UInputMappingContext>(this);
	Presses.Reset();
	Axes.Reset();

	// what is pressed once: an action for each thing it asks for, whichever key it is on
	int Count = 0;
	const rtr::PressKey* PressRows = rtr::pressKeys(&Count);
	for (int32 What = 0; What < static_cast<int32>(rtr::Press::Count); ++What)
	{
		UInputAction* Action = NewObject<UInputAction>(this);
		Action->ValueType = EInputActionValueType::Boolean;
		Presses.Add(Action);
		Input->BindAction(Action, ETriggerEvent::Started, this, &ARtrPlayerController::Pressed, What);
	}
	for (int Row = 0; Row < Count; ++Row)
	{
		const FKey Key = KeyNamed(PressRows[Row].key);
		if (!Key.IsValid())
		{
			UE_LOG(LogRunwayToRing, Error, TEXT("No key is called %s"), UTF8_TO_TCHAR(PressRows[Row].key));
		}
		else if (!PressRows[Row].shift)   // a row with Shift is on the same key as one without: Pressed asks which was meant
		{
			Context->MapKey(Presses[static_cast<int32>(PressRows[Row].what)], Key);
		}
	}

	// what is held: the sum of its keys and sticks, each with its share
	for (int32 What = 0; What < static_cast<int32>(rtr::Axis::Count); ++What)
	{
		UInputAction* Action = NewObject<UInputAction>(this);
		Action->ValueType = EInputActionValueType::Axis1D;
		Action->AccumulationBehavior = EInputActionAccumulationBehavior::Cumulative;   // W and S held together are neither
		Axes.Add(Action);
	}
	const rtr::AxisKey* AxisRows = rtr::axisKeys(&Count);
	for (int Row = 0; Row < Count; ++Row)
	{
		const FKey Key = KeyNamed(AxisRows[Row].key);
		if (!Key.IsValid())
		{
			UE_LOG(LogRunwayToRing, Error, TEXT("No key is called %s"), UTF8_TO_TCHAR(AxisRows[Row].key));
			continue;
		}
		FEnhancedActionKeyMapping& Mapping = Context->MapKey(Axes[static_cast<int32>(AxisRows[Row].what)], Key);
		if (AxisRows[Row].dead > 0)
		{
			UInputModifierDeadZone* Dead = NewObject<UInputModifierDeadZone>(Context);
			Dead->LowerThreshold = static_cast<float>(AxisRows[Row].dead);
			Dead->UpperThreshold = 1.0f;
			Dead->Type = EDeadZoneType::Axial;
			Mapping.Modifiers.Add(Dead);
		}
		if (AxisRows[Row].scale != 1.0)
		{
			UInputModifierScalar* Share = NewObject<UInputModifierScalar>(Context);
			Share->Scalar = FVector(AxisRows[Row].scale, AxisRows[Row].scale, AxisRows[Row].scale);
			Mapping.Modifiers.Add(Share);
		}
	}

	Subsystem->AddMappingContext(Context, 0);
}

void ARtrPlayerController::Pressed(int32 What)
{
	rtr::Press Meant = static_cast<rtr::Press>(What);
	if (IsInputKeyDown(EKeys::LeftShift) || IsInputKeyDown(EKeys::RightShift))
	{
		Meant = rtr::withShift(Meant);
	}
	if (URtrSim* Sim = URtrSim::Of(this))
	{
		Sim->Press(Meant);
	}
}

void ARtrPlayerController::PlayerTick(float DeltaTime)
{
	Super::PlayerTick(DeltaTime);   // reads the devices: what was pressed has been told to the flight, what is held can be asked

	URtrSim* Sim = URtrSim::Of(this);
	if (!Sim)
	{
		return;
	}
	rtr::Sticks Sticks;
	if (const UEnhancedPlayerInput* Held = Cast<UEnhancedPlayerInput>(PlayerInput))
	{
		for (int32 What = 0; What < Axes.Num(); ++What)
		{
			Sticks.v[What] = Held->GetActionValue(Axes[What]).Get<float>();
		}
	}
	const double Turn = CVarRtrMouse.GetValueOnGameThread();
	Sticks[rtr::Axis::LookX] *= Turn;
	Sticks[rtr::Axis::LookY] *= Turn;

	Sim->Advance(DeltaTime, Sticks);

	// A jump of the view is a cut: what the engine blends over frames must not be blended over this one.
	const rtr::Picture* Picture = Sim->GetPicture();
	if (Picture && Picture->cut && PlayerCameraManager)
	{
		PlayerCameraManager->SetGameCameraCutThisFrame();
	}
}
