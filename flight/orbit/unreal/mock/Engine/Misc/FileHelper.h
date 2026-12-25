// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

class IFileManager;
enum EFileRead { FILEREAD_None = 0 };
enum EFileWrite { FILEWRITE_None = 0 };

struct FFileHelper
{
	enum class EEncodingOptions { AutoDetect, ForceAnsi, ForceUnicode, ForceUTF8, ForceUTF8WithoutBOM };
	static bool LoadFileToArray(TArray<uint8>& Result, const TCHAR* Filename, uint32 Flags);
	static bool SaveStringToFile(const FString& String, const TCHAR* Filename, EEncodingOptions EncodingOptions, IFileManager* FileManager, uint32 WriteFlags);
};
