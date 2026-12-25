// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "InputCoreTypes.h"
#include "UObject/Object.h"

#include <map>

class UPlayerInput : public UObject
{
	MOCK_CLASS(UPlayerInput, UObject)
	std::map<FKey, float> Held;   // the devices, as the test has them
	float MockValue(const FKey& Key) const { const auto It = Held.find(Key); return It == Held.end() ? 0.0f : It->second; }
	virtual void MockProcess(UObject* Component) { (void)Component; }
};
