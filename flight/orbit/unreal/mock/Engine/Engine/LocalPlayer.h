// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "UObject/Object.h"

class ULocalPlayer : public UObject
{
	MOCK_CLASS(ULocalPlayer, UObject)
	template <class T>
	static T* GetSubsystem(const ULocalPlayer* LocalPlayer) { return LocalPlayer ? Cast<T>(LocalPlayer->Input) : nullptr; }
	UObject* Input = nullptr;   // its Enhanced Input subsystem
};
