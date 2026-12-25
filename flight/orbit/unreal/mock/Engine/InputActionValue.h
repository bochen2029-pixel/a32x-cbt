// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

struct FInputActionValue
{
	FInputActionValue() = default;
	explicit FInputActionValue(float InValue) : V(InValue) {}
	template <class T>
	T Get() const { static_assert(std::is_same_v<T, bool> || std::is_same_v<T, float>, "bool and float are what the plugin asks for"); return static_cast<T>(V); }

private:
	float V = 0;
};
template <>
inline bool FInputActionValue::Get<bool>() const { return V != 0; }
