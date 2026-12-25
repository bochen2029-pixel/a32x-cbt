// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Components/SceneComponent.h"
#include "Engine/Scene.h"

class UCameraComponent : public USceneComponent
{
	MOCK_CLASS(UCameraComponent, USceneComponent)
	virtual void SetFieldOfView(float InFieldOfView) { FieldOfView = InFieldOfView; }
	float FieldOfView = 90;
	uint8 bUsePawnControlRotation : 1;
	FPostProcessSettings PostProcessSettings;
	UCameraComponent() : bUsePawnControlRotation(0) {}
};
