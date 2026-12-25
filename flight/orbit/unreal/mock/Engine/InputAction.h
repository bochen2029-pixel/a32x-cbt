// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "InputModifiers.h"
#include "InputTriggers.h"
#include "UObject/Object.h"

enum class EInputActionValueType : uint8 { Boolean, Axis1D, Axis2D, Axis3D };
enum class EInputActionAccumulationBehavior : uint8 { TakeHighestAbsoluteValue, Cumulative };

class UInputAction : public UObject
{
	MOCK_CLASS(UInputAction, UObject)
	EInputActionValueType ValueType = EInputActionValueType::Boolean;
	EInputActionAccumulationBehavior AccumulationBehavior = EInputActionAccumulationBehavior::TakeHighestAbsoluteValue;
	bool bConsumeInput = true;
};
