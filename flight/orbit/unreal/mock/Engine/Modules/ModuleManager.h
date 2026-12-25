// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

class IModuleInterface
{
public:
	virtual ~IModuleInterface() = default;
	virtual void StartupModule() {}
	virtual void ShutdownModule() {}
};
class FDefaultModuleImpl : public IModuleInterface {};
class FDefaultGameModuleImpl : public FDefaultModuleImpl {};

#define IMPLEMENT_MODULE(Class, Module) IModuleInterface* MockMake##Module() { return new Class; }
#define IMPLEMENT_PRIMARY_GAME_MODULE(Class, Module, Name) IMPLEMENT_MODULE(Class, Module)
