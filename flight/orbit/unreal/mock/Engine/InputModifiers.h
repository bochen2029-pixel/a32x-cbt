// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "UObject/Object.h"

class UInputModifier : public UObject
{
	MOCK_CLASS(UInputModifier, UObject)
	virtual float MockModify(float Value) const { return Value; }
};

enum class EDeadZoneType : uint8 { Axial, Radial, UnscaledRadial };
class UInputModifierDeadZone : public UInputModifier
{
	MOCK_CLASS(UInputModifierDeadZone, UInputModifier)
	float LowerThreshold = 0, UpperThreshold = 0;
	EDeadZoneType Type = EDeadZoneType::Radial;
	virtual float MockModify(float Value) const override
	{
		check(UpperThreshold > LowerThreshold);
		const float Size = std::fabs(Value), Out = Size <= LowerThreshold ? 0 : std::fmin(1.0f, (Size - LowerThreshold) / (UpperThreshold - LowerThreshold));
		return Value < 0 ? -Out : Out;
	}
};
class UInputModifierScalar : public UInputModifier
{
	MOCK_CLASS(UInputModifierScalar, UInputModifier)
	FVector Scalar{1, 1, 1};
	virtual float MockModify(float Value) const override { return Value * static_cast<float>(Scalar.X); }
};
