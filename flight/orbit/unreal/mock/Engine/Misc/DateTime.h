// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

struct FDateTime
{
	static FDateTime Now() { return FDateTime(); }
	FString ToString() const;
};
