// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Components/PrimitiveComponent.h"

#include <map>

class UNiagaraSystem;

class UNiagaraComponent : public UPrimitiveComponent
{
	MOCK_CLASS(UNiagaraComponent, UPrimitiveComponent)
	void SetAsset(UNiagaraSystem* InAsset, bool bResetExistingOverrideParameters) { (void)bResetExistingOverrideParameters; Asset = InAsset; }
	void SetVariableFloat(FName InVariableName, float InValue) { Floats[InVariableName] = InValue; }
	UNiagaraSystem* Asset = nullptr;
	std::map<FName, float> Floats;
};
