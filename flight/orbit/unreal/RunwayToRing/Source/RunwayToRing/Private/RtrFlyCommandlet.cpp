// RtrFlyCommandlet.cpp - see RtrFlyCommandlet.h. NOT YET COMPILED WITH UNREAL (see RtrConvert.h). MIT.

#include "RtrFlyCommandlet.h"

#include "HAL/FileManager.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"

#include "Bridge/Flight.h"
#include "Bridge/Proof.h"
#include "RtrConvert.h"
#include "RtrLog.h"

#include <memory>
#include <string>

#include "Quiet.h"

int32 URtrFlyCommandlet::Main(const FString& Params)
{
	FString File;
	if (!FParse::Value(*Params, TEXT("tape="), File))
	{
		const rtr::Proof Proof = rtr::prove();
		UE_LOG(LogRunwayToRing, Display, TEXT("%s"), *rtr::ToText(Proof.words));
		return Proof.good ? 0 : 1;
	}

	TArray<uint8> Bytes;
	std::string Why;
	rtr::Tape Tape;
	if (!FFileHelper::LoadFileToArray(Bytes, *File, FILEREAD_None))
	{
		UE_LOG(LogRunwayToRing, Error, TEXT("There is no file %s"), *File);
		return 1;
	}
	if (!rtr::fromText(std::string(reinterpret_cast<const char*>(Bytes.GetData()), static_cast<size_t>(Bytes.Num())), &Tape, &Why))
	{
		UE_LOG(LogRunwayToRing, Error, TEXT("%s is no tape: %s"), *File, *rtr::ToText(Why));
		return 1;
	}
	const std::unique_ptr<rtr::Flight> Flight = rtr::Flight::claim(&Why);
	if (!Flight)
	{
		UE_LOG(LogRunwayToRing, Error, TEXT("%s"), *rtr::ToText(Why));
		return 1;
	}
	const bool bOurs = Tape.build == Flight->build();
	const int32 Marks = static_cast<int32>(Tape.marks.size());
	Flight->load(Tape);
	rtr::Request Begin;
	Begin.replay = 1;
	rtr::Frame Frame;
	Flight->serve(Begin, &Frame);
	while (Frame.playing == rtr::Playing::Replaying)
	{
		rtr::Request More;
		More.steps = 500;
		Flight->serve(More, &Frame);
	}
	if (Frame.playing == rtr::Playing::Parted)
	{
		UE_LOG(LogRunwayToRing, Error, TEXT("The tape parts from the flight at step %lld. %s"), Frame.partedAt,
			bOurs ? TEXT("This build wrote it: the core is not doing what it did") : TEXT("Another build of the core wrote it, and this one flies to its digits, not its bits"));
		return 1;
	}
	UE_LOG(LogRunwayToRing, Display, TEXT("The tape flies again: %d marks, every one the same. The flight's hash is %08x"), Marks, Flight->hash());
	return 0;
}
