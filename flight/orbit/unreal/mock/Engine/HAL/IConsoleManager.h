// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

#include <map>

enum EConsoleVariableFlags { ECVF_Default = 0 };

// every console variable there is, by name, for a test to set
std::map<std::wstring, std::function<void(double)>>& MockConsole();

template <class T>
class TAutoConsoleVariable
{
public:
	TAutoConsoleVariable(const TCHAR* Name, const T& DefaultValue, const TCHAR* Help, uint32 Flags) : Value(DefaultValue)
	{
		(void)Help; (void)Flags;
		check(MockConsole().count(Name) == 0);   // a name is one variable's
		MockConsole()[Name] = [this](double V) { Value = static_cast<T>(V); };
	}
	T GetValueOnGameThread() const { return Value; }

private:
	T Value;
};

class FConsoleCommandWithWorldAndArgsDelegate
{
public:
	using FFunction = void (*)(const TArray<FString>&, UWorld*);
	static FConsoleCommandWithWorldAndArgsDelegate CreateStatic(FFunction Function) { FConsoleCommandWithWorldAndArgsDelegate D; D.F = Function; return D; }
	FFunction F = nullptr;
};
std::map<std::wstring, FConsoleCommandWithWorldAndArgsDelegate::FFunction>& MockCommands();

class FAutoConsoleCommandWithWorldAndArgs
{
public:
	FAutoConsoleCommandWithWorldAndArgs(const TCHAR* Name, const TCHAR* Help, const FConsoleCommandWithWorldAndArgsDelegate& Command, uint32 Flags)
	{
		(void)Help; (void)Flags;
		MockCommands()[Name] = Command.F;
	}
};
