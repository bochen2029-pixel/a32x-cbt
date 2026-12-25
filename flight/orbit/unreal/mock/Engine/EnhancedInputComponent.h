// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Components/InputComponent.h"
#include "InputActionValue.h"
#include "InputTriggers.h"

class UInputAction;

struct FEnhancedInputActionEventBinding
{
	const UInputAction* Action;
	ETriggerEvent Event;
	std::function<void()> Call;
};

class UEnhancedInputComponent : public UInputComponent
{
	MOCK_CLASS(UEnhancedInputComponent, UInputComponent)
	template <class T>
	struct TSame { using Type = T; };
	// the payload's types come from the values alone, as in the engine, where the method's type is not one to deduce from
	template <class UserClass, typename... VarTypes>
	FEnhancedInputActionEventBinding& BindAction(const UInputAction* Action, ETriggerEvent TriggerEvent, UserClass* Object, typename TSame<void (UserClass::*)(VarTypes...)>::Type Func, VarTypes... Vars)
	{
		check(Action && Object);
		Bindings.push_back(FEnhancedInputActionEventBinding{Action, TriggerEvent, [Object, Func, Vars...]() { (Object->*Func)(Vars...); }});
		return Bindings.back();
	}
	std::vector<FEnhancedInputActionEventBinding> Bindings;
};
