// RtrTests.cpp - what the engine must be seen to agree with, in the engine: Tools, Session Frontend, Automation, and
// "RunwayToRing"; or from a command line
//
//     UnrealEditor-Cmd.exe <project>.uproject -ExecCmds="Automation RunTest RunwayToRing;Quit" -unattended -nullrhi -stdout
//
// Stop Play first: a process has one core, and these fly it.
//
// NOT YET COMPILED WITH UNREAL (see RtrConvert.h). From, at 5.8:
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/write-cplusplus-tests-in-unreal-engine?application_version=5.8
//   https://dev.epicgames.com/documentation/en-us/unreal-engine/run-automation-tests-in-unreal-engine?application_version=5.8
// If this file alone will not compile, RTR_ENGINE_TESTS=0 in RunwayToRing.Build.cs leaves it out. MIT.

#include "CoreMinimal.h"
#include "Misc/AutomationTest.h"

#if RTR_ENGINE_TESTS && WITH_DEV_AUTOMATION_TESTS

#include "InputCoreTypes.h"

#include "Bridge/Frames.h"
#include "Bridge/Keys.h"
#include "Bridge/Proof.h"
#include "RtrConvert.h"
#include "RtrPlayerController.h"

#include "../Quiet.h"

// The core, as this compiler made it, flies the flight it should: Bridge/Proof.h.
IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRtrCrewToOrbitTest, "RunwayToRing.CrewToOrbit", EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)
bool FRtrCrewToOrbitTest::RunTest(const FString& Parameters)
{
	const rtr::Proof Proof = rtr::prove();
	AddInfo(rtr::ToText(Proof.words));
	TestTrue(TEXT("the crew's flight proves this build of the core"), Proof.good);
	return true;
}

// The engine's vectors and turns do what the bridge's arithmetic takes them to do. Everything drawn rests on this: were
// it to fail, the craft would fly a mirror of its flight.
IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRtrFramesTest, "RunwayToRing.TurnsAreTheEngines", EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)
bool FRtrFramesTest::RunTest(const FString& Parameters)
{
	const rtr::Quat Turns[] = {rtr::Quat{}, rtr::unit(rtr::Quat{0.5, 0.1, -0.7, 0.3}), rtr::along(rtr::Vec3{-0.2, 0.9, 0.4}), rtr::craftToWorld(rtr::unit(rtr::Quat{0.1, 0.9, 0.2, -0.3}))};
	for (const rtr::Quat& Turn : Turns)
	{
		for (const rtr::Vec3& Axis : {rtr::Vec3{1, 0, 0}, rtr::Vec3{0, 1, 0}, rtr::Vec3{0, 0, 1}})
		{
			const FVector Engine = rtr::ToUnreal(Turn).RotateVector(rtr::ToUnreal(Axis)), Bridge = rtr::ToUnreal(rtr::rotate(Turn, Axis));
			TestTrue(TEXT("a turn takes an axis where the bridge says"), Engine.Equals(Bridge, 1.0e-9));
		}
	}
	// forward, right and up of an actor that has not been turned
	TestTrue(TEXT("X is ahead, Y to the right, Z up"), FVector::ForwardVector.Equals(FVector(1.0, 0.0, 0.0), 0.0) && FVector::RightVector.Equals(FVector(0.0, 1.0, 0.0), 0.0) && FVector::UpVector.Equals(FVector(0.0, 0.0, 1.0), 0.0));
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRtrKeysTest, "RunwayToRing.EveryKeyIsOneOfTheEngines", EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)
bool FRtrKeysTest::RunTest(const FString& Parameters)
{
	int Count = 0;
	const rtr::PressKey* Presses = rtr::pressKeys(&Count);
	for (int Row = 0; Row < Count; ++Row)
	{
		TestTrue(rtr::ToText(Presses[Row].key), ARtrPlayerController::KeyNamed(Presses[Row].key).IsValid());
	}
	const rtr::AxisKey* Axes = rtr::axisKeys(&Count);
	for (int Row = 0; Row < Count; ++Row)
	{
		TestTrue(rtr::ToText(Axes[Row].key), ARtrPlayerController::KeyNamed(Axes[Row].key).IsValid());
	}
	return true;
}

#endif
