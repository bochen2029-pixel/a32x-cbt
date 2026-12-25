// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "EnhancedActionKeyMapping.h"

class UInputMappingContext : public UObject
{
	MOCK_CLASS(UInputMappingContext, UObject)
	FEnhancedActionKeyMapping& MapKey(const UInputAction* Action, FKey ToKey)
	{
		check(Action && ToKey.IsValid());
		FEnhancedActionKeyMapping M;
		M.Action = Action;
		M.Key = ToKey;
		Mappings.Add(M);
		return Mappings.Last();
	}
	const TArray<FEnhancedActionKeyMapping>& GetMappings() const { return Mappings; }

private:
	TArray<FEnhancedActionKeyMapping> Mappings;
};
