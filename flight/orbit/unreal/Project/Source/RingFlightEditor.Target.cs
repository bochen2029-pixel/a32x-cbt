// RingFlightEditor.Target.cs - the game in the editor. NOT YET COMPILED WITH UNREAL. MIT.

using UnrealBuildTool;

public class RingFlightEditorTarget : TargetRules
{
	public RingFlightEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("RingFlight");
	}
}
