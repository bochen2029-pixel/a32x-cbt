// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "InputAction.h"
#include "InputCoreTypes.h"

struct FEnhancedActionKeyMapping
{
	TObjectPtr<const UInputAction> Action;
	FKey Key;
	TArray<TObjectPtr<UInputModifier>> Modifiers;
	TArray<TObjectPtr<UInputTrigger>> Triggers;
};
