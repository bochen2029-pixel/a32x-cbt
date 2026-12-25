// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

class IFileManager
{
public:
	static IFileManager& Get();
	bool MakeDirectory(const TCHAR* Path, bool Tree);
	void FindFiles(TArray<FString>& FileNames, const TCHAR* Filename, bool Files, bool Directories);
};
