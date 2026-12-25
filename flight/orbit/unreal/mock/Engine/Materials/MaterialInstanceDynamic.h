// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Materials/MaterialInterface.h"

#include <map>

class UMaterialInstanceDynamic : public UMaterialInterface
{
	MOCK_CLASS(UMaterialInstanceDynamic, UMaterialInterface)
	static UMaterialInstanceDynamic* Create(UMaterialInterface* ParentMaterial, UObject* InOuter)
	{
		check(ParentMaterial && InOuter);
		return NewObject<UMaterialInstanceDynamic>(InOuter);
	}
	void SetVectorParameterValue(FName ParameterName, FLinearColor Value) { Vectors[ParameterName] = Value; }
	std::map<FName, FLinearColor> Vectors;
};
