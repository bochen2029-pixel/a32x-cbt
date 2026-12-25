// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

struct FPaths
{
	static const FString& ProjectSavedDir();
	static bool FileExists(const FString& InPath);
	static FString ConvertRelativePathToFull(const FString& InPath) { return InPath; }
	template <class... Types>
	static FString Combine(Types&&... InPaths)
	{
		FString Out;
		bool bFirst = true;
		const auto Put = [&](const FString& Part) { if (!bFirst) Out += TEXT("/"); bFirst = false; Out += Part; };
		(Put(FString(InPaths)), ...);
		return Out;
	}
};
