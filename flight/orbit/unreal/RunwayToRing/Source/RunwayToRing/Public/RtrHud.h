// RtrHud.h - the screen's words and marks, drawn on the canvas: no widgets, no assets.
//
// The words are the bridge's (Bridge/Words.h), which are the page's. The marks are places the bridge has worked out: the
// nose, the way the craft goes, the Ring, the director's nose, the port, the deck's pad.
//
// NOT YET COMPILED WITH UNREAL (see RtrConvert.h). From, at 5.8:
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/AHUD?application_version=5.8
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/FCanvasTextItem/__ctor?application_version=5.8
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/SlateCore/FCoreStyle?application_version=5.8
// MIT.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"

#include "Bridge/Desk.h"

#include "RtrHud.generated.h"

UCLASS()
class RUNWAYTORING_API ARtrHud : public AHUD
{
	GENERATED_BODY()

public:
	virtual void DrawHUD() override;

private:
	// Text from X, Y down and to the right, this many points high.
	void Say(const FString& Text, float X, float Y, int32 Points, const FLinearColor& Colour);
	void SayInTheMiddle(const FString& Text, float Y, int32 Points, const FLinearColor& Colour);
	void MarkAt(const rtr::Mark& Mark, const TCHAR* Name, const FLinearColor& Colour, float Size, bool bCross);
	void DrawGuard(const rtr::Picture& Picture);
};
