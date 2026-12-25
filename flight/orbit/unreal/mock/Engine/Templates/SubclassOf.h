// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "UObject/Object.h"

template <class T>
class TSubclassOf
{
public:
	TSubclassOf() = default;
	TSubclassOf(UClass* In) : C(In) {}
	TSubclassOf& operator=(UClass* In) { C = In; return *this; }
	operator UClass*() const { check(!C || C->IsChildOf(T::StaticClass())); return C; }
	UClass* Get() const { return C; }

private:
	UClass* C = nullptr;
};
