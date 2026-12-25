// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Components/SceneComponent.h"

#include <map>

class USoundBase;

class UAudioComponent : public USceneComponent
{
	MOCK_CLASS(UAudioComponent, USceneComponent)
	void SetSound(USoundBase* NewSound) { Sound = NewSound; }
	virtual void Play(float StartTime) { (void)StartTime; check(Sound && bRegistered); bPlaying = true; }
	virtual void SetFloatParameter(FName InName, float InFloat) { Floats[InName] = InFloat; }
	uint8 bAllowSpatialization : 1;
	USoundBase* Sound = nullptr;
	bool bPlaying = false;
	std::map<FName, float> Floats;
	UAudioComponent() : bAllowSpatialization(1) {}
};
