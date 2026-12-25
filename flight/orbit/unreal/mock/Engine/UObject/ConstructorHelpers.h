// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "UObject/Object.h"

// Assets there are none of here; the ones the plugin names are made up empty, by path, so that what follows is run.
UObject* MockAsset(const TCHAR* Path);

struct ConstructorHelpers
{
	template <class T>
	struct FObjectFinder
	{
		T* Object;
		explicit FObjectFinder(const TCHAR* Path) : Object(Cast<T>(MockAsset(Path))) {}
		bool Succeeded() const { return Object != nullptr; }
	};
};
