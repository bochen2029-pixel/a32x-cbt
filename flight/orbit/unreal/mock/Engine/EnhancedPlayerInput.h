// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "GameFramework/PlayerInput.h"
#include "InputActionValue.h"

#include <map>

class UInputAction;
class UInputMappingContext;

// Works the mapped actions out from what is held, once a tick, as the guide to Enhanced Input tells it: modifiers in
// order, the keys of an action summed or the largest taken, Started when it leaves nought and Completed when it is back.
class UEnhancedPlayerInput : public UPlayerInput
{
	MOCK_CLASS(UEnhancedPlayerInput, UPlayerInput)
	FInputActionValue GetActionValue(TObjectPtr<const UInputAction> ForAction) const;
	virtual void MockProcess(UObject* Component) override;
	std::vector<const UInputMappingContext*> Contexts;

private:
	std::map<const UInputAction*, float> Values;
};
