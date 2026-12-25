// RingFlight.Target.cs - the game by itself. NOT YET COMPILED WITH UNREAL. MIT.
//
// Latest: the settings of whichever engine builds it. 5.8 wants its own newest, and says so when a target asks for an
// older one.

using UnrealBuildTool;

public class RingFlightTarget : TargetRules
{
	public RingFlightTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("RingFlight");
	}
}
