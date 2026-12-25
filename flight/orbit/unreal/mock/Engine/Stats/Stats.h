// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

struct TStatId
{
	const TCHAR* Name = nullptr;
};
struct FMockStatGroup_STATGROUP_Tickables {};
#define RETURN_QUICK_DECLARE_CYCLE_STAT(StatName, Group) { (void)sizeof(FMockStatGroup_##Group); TStatId Id; Id.Name = L"" #StatName; return Id; }
