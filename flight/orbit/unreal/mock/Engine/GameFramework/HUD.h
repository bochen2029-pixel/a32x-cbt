// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "GameFramework/Actor.h"

class APlayerController;
class UCanvas;
class UFont;

class AHUD : public AActor
{
	MOCK_CLASS(AHUD, AActor)
	virtual void DrawHUD() {}
	void DrawLine(float StartScreenX, float StartScreenY, float EndScreenX, float EndScreenY, FLinearColor LineColor, float LineThickness);
	FVector Project(FVector Location, bool bClampToZeroPlane) const;   // through the camera of the player's pawn
	void MockDrawOn(UCanvas* On) { Canvas = On; DrawHUD(); Canvas = nullptr; }
	TObjectPtr<APlayerController> PlayerOwner;

protected:
	TObjectPtr<UCanvas> Canvas;
};
