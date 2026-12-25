// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "UObject/Object.h"

class UCommandlet : public UObject
{
	MOCK_CLASS(UCommandlet, UObject)
	virtual int32 Main(const FString& Params) { (void)Params; return 0; }
};
