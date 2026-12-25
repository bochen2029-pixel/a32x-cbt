// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "UObject/Object.h"

class UEnhancedPlayerInput;
class UInputMappingContext;

struct FModifyContextOptions {};

class UEnhancedInputLocalPlayerSubsystem : public UObject
{
	MOCK_CLASS(UEnhancedInputLocalPlayerSubsystem, UObject)
	virtual void AddMappingContext(const UInputMappingContext* MappingContext, int32 Priority, const FModifyContextOptions& Options = FModifyContextOptions());
	UEnhancedPlayerInput* Input = nullptr;
};
