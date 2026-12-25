// RingFlight.Build.cs - the project's own module, which has nothing in it: a project of C++ has to have one, and yours is
// the place for the game's own classes. NOT YET COMPILED WITH UNREAL. MIT.

using UnrealBuildTool;

public class RingFlight : ModuleRules
{
	public RingFlight(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "RunwayToRing" });
	}
}
