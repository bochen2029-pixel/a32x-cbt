// RtrFlyCommandlet.h - the crew's flight to orbit without a window: whether this build of the core is a good one.
//
//     UnrealEditor-Cmd.exe <project>.uproject -run=RtrFly                       the proof (Bridge/Proof.h), said in the log
//     UnrealEditor-Cmd.exe <project>.uproject -run=RtrFly -tape=<file>          a tape flown again, its marks compared
//
// Ends with 0 where all was well, else 1, for a script to see.
//
// NOT YET COMPILED WITH UNREAL (see RtrConvert.h). From, at 5.8:
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/UCommandlet?application_version=5.8
// MIT.
#pragma once

#include "CoreMinimal.h"
#include "Commandlets/Commandlet.h"

#include "RtrFlyCommandlet.generated.h"

UCLASS()
class URtrFlyCommandlet : public UCommandlet
{
	GENERATED_BODY()

public:
	virtual int32 Main(const FString& Params) override;
};
