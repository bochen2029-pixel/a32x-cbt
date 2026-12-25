// RunwayToRing.Build.cs - how Unreal's build tool makes the plugin's one module: the flight core, the bridge and the thin
// engine side. MIT.
//
// NOT YET COMPILED WITH UNREAL. Checked here only against a small stand-in for the build tool's types
// (flight/orbit/unreal/mock/UnrealBuildTool.cs). Written from "Module Properties in Unreal Engine", 5.8:
// https://dev.epicgames.com/documentation/en-us/unreal-engine/module-properties-in-unreal-engine?application_version=5.8

using System;
using System.IO;
using UnrealBuildTool;

public class RunwayToRing : ModuleRules
{
	public RunwayToRing(ReadOnlyTargetRules Target) : base(Target)
	{
		// The core's flight is the same flight only where its arithmetic is done as written (Private/Core/CoreSource.h).
		// The page gives the condition: Precise "requires a private PCH (or NoPCHs, which is not recommended)". None at
		// all also keeps the engine's macros out of the core, and costs a small module little. No unity files either:
		// they would run the core's files together, each with the names of the one before.
		FPSemantics = FPSemanticsMode.Precise;
		PCHUsage = PCHUsageMode.NoPCHs;
		bUseUnity = false;

		string CoreDir = FindCore();
		PublicIncludePaths.Add(CoreDir);   // Public/Bridge includes the core's headers
		CheckWrappers(CoreDir);

		PublicDependencyModuleNames.AddRange(new string[]
		{
			"Core",
			"CoreUObject",
			"Engine",
			"InputCore",                  // EKeys
			"EnhancedInput",
			"ProceduralMeshComponent",    // the shapes made by code
		});
		PrivateDependencyModuleNames.AddRange(new string[]
		{
			"AudioExtensions",            // UAudioComponent's parameters come from an interface that is in it
			"Niagara",
			"Projects",                   // IPluginManager: where the plugin's Shapes folder is
			"SlateCore",                  // the HUD's font
		});

		// The engine's tests of the plugin (Private/Tests). 0 leaves them out.
		PrivateDefinitions.Add("RTR_ENGINE_TESTS=1");

		// The page's own craft and Ring, where tools/export-shapes.mjs has made them: read as files, so a packaged game has
		// to be given them as files.
		string Shapes = Path.Combine(PluginDirectory, "Shapes");
		if (Directory.Exists(Shapes))
		{
			foreach (string Shape in Directory.GetFiles(Shapes, "*.glb"))
			{
				RuntimeDependencies.Add(Shape);
			}
		}
	}

	// The core is not copied into the repository's plugin: it stands beside it, in flight/orbit/core, one copy. In order:
	// the folder ORBIT_CORE_DIR names; a copy inside the plugin, where tools/Install-Plugin.ps1 puts one for a project
	// elsewhere; and beside the plugin, as the repository and the handoff kit have it.
	private string FindCore()
	{
		string Named = Environment.GetEnvironmentVariable("ORBIT_CORE_DIR") ?? "";
		string[] Places =
		{
			Named,
			Path.GetFullPath(Path.Combine(PluginDirectory, "Source", "ThirdParty", "OrbitCore")),
			Path.GetFullPath(Path.Combine(PluginDirectory, "..", "..", "core")),
		};
		foreach (string Place in Places)
		{
			if (Place.Length > 0 && File.Exists(Path.Combine(Place, "orbit_core.h")))
			{
				return Place;
			}
			if (Place.Length > 0 && Place == Named)
			{
				throw new Exception("RunwayToRing: ORBIT_CORE_DIR names " + Named + ", and there is no orbit_core.h in it.");
			}
		}
		throw new Exception("RunwayToRing: the flight core was not found. Looked for orbit_core.h in " + Places[1] + " and in " + Places[2]
			+ ". Either keep the plugin in flight/orbit/unreal, beside flight/orbit/core, or run unreal/tools/Install-Plugin.ps1, which copies both into a project, or set ORBIT_CORE_DIR to the core's folder.");
	}

	// Every .cpp of the core is brought in by a file of its own in Private/Core. A part of the core without one would be
	// a page of unresolved names from the linker; this says it in a line. The core's files are not under the module, so the
	// build is also told to look again when one of them changes.
	private void CheckWrappers(string CoreDir)
	{
		foreach (string Source in Directory.GetFiles(CoreDir, "*.cpp"))
		{
			string Wrapper = Path.Combine(ModuleDirectory, "Private", "Core", "Core_" + Path.GetFileName(Source));
			if (!File.Exists(Wrapper))
			{
				throw new Exception("RunwayToRing: the core has " + Path.GetFileName(Source) + ", and Private/Core has nothing that brings it in. Run: cmake -P flight/orbit/unreal/tools/wrap-core.cmake");
			}
			ExternalDependencies.Add(Source);
		}
		foreach (string Header in Directory.GetFiles(CoreDir, "*.h"))
		{
			ExternalDependencies.Add(Header);
		}
	}
}
