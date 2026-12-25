// Rules.cs - asks the plugin's build rules (RunwayToRing.Build.cs) the questions that matter: where they find the core in
// each place it may stand, what they say when it is nowhere or has a part nobody brings in, and that every module the
// source includes a header of is asked for. MIT.

using System;
using System.IO;
using System.Linq;
using UnrealBuildTool;

public static class Rules
{
	static int Failures = 0;

	static void Check(bool Good, string What)
	{
		if (!Good)
		{
			Console.WriteLine("  FAIL " + What);
			++Failures;
		}
	}

	static void Copy(string From, string To)
	{
		foreach (string File in Directory.GetFiles(From, "*", SearchOption.AllDirectories))
		{
			string Target = Path.Combine(To, Path.GetRelativePath(From, File));
			Directory.CreateDirectory(Path.GetDirectoryName(Target));
			System.IO.File.Copy(File, Target);
		}
	}

	static RunwayToRing Make(string Plugin)
	{
		ModuleRules.MockPluginDirectory = Plugin;
		ModuleRules.MockModuleDirectory = Path.Combine(Plugin, "Source", "RunwayToRing");
		return new RunwayToRing(new ReadOnlyTargetRules());
	}

	static string Trouble(string Plugin)
	{
		try { Make(Plugin); }
		catch (Exception E) { return E.Message; }
		return "";
	}

	public static int Main(string[] Args)
	{
		string Orbit = Path.GetFullPath(Args[0]), Temp = Directory.CreateTempSubdirectory("rtr-rules-").FullName;
		string Plugin = Path.Combine(Orbit, "unreal", "RunwayToRing"), Core = Path.Combine(Orbit, "core");
		Environment.SetEnvironmentVariable("ORBIT_CORE_DIR", null);
		try
		{
			// as the repository and the kit have it: the one core, beside
			RunwayToRing Here = Make(Plugin);
			Check(Here.PublicIncludePaths.Contains(Core), "beside the plugin, the core is not found: " + string.Join(", ", Here.PublicIncludePaths));
			int Files = Directory.GetFiles(Core, "*.cpp").Length + Directory.GetFiles(Core, "*.h").Length;
			Check(Here.ExternalDependencies.Count == Files, "a change to one of the core's " + Files + " files would not be seen");
			Check(Here.FPSemantics == FPSemanticsMode.Precise && Here.PCHUsage == PCHUsageMode.NoPCHs && !Here.bUseUnity, "the core's arithmetic is the compiler's to reorder");

			// every module whose header is included is one that is asked for
			var Asked = Here.PublicDependencyModuleNames.Concat(Here.PrivateDependencyModuleNames).ToHashSet();
			var Homes = new (string Header, string Module)[]
			{
				("ProceduralMeshComponent.h", "ProceduralMeshComponent"), ("NiagaraComponent.h", "Niagara"), ("EnhancedInputComponent.h", "EnhancedInput"), ("InputMappingContext.h", "EnhancedInput"),
				("InputCoreTypes.h", "InputCore"), ("Interfaces/IPluginManager.h", "Projects"), ("Styling/CoreStyle.h", "SlateCore"), ("Fonts/SlateFontInfo.h", "SlateCore"),
				("Components/AudioComponent.h", "AudioExtensions"), ("GameFramework/Pawn.h", "Engine"), ("UObject/Object.h", "CoreUObject"), ("CoreMinimal.h", "Core"),
			};
			string All = string.Concat(Directory.GetFiles(ModuleRules.MockModuleDirectory, "*.*", SearchOption.AllDirectories).Where(F => F.EndsWith(".h") || F.EndsWith(".cpp")).Select(File.ReadAllText));
			foreach (var Home in Homes)
			{
				if (All.Contains("\"" + Home.Header + "\"")) Check(Asked.Contains(Home.Module), Home.Header + " is included and " + Home.Module + " is not asked for");
			}

			// as the script leaves it: a copy inside, and none beside
			string Moved = Path.Combine(Temp, "Game", "Plugins", "RunwayToRing"), Inside = Path.Combine(Moved, "Source", "ThirdParty", "OrbitCore");
			Copy(Plugin, Moved);
			string None = Trouble(Moved);
			Check(None.Contains("was not found") && None.Contains("Install-Plugin.ps1") && None.Contains("ORBIT_CORE_DIR"), "without a core it says: " + None);
			Copy(Core, Inside);
			RunwayToRing Alone = Make(Moved);
			Check(Alone.PublicIncludePaths.Contains(Inside), "the copy inside is not found");

			// the page's shapes are read as files, so a packaged game is given them as files, where there are any
			string Shapes = Path.Combine(Moved, "Shapes"), Craft = Path.Combine(Shapes, "craft.glb");
			if (Directory.Exists(Shapes)) Directory.Delete(Shapes, true);
			Check(Make(Moved).RuntimeDependencies.Paths.Count == 0, "with no shapes made, a package is told of some");
			Directory.CreateDirectory(Shapes);
			File.WriteAllText(Craft, "");
			File.WriteAllText(Path.Combine(Shapes, "notes.txt"), "");
			Check(Make(Moved).RuntimeDependencies.Paths.SequenceEqual(new[] { Craft }), "a packaged game would go without the page's shapes");

			// by name, before either; and a name that is wrong is not passed over
			string Elsewhere = Path.Combine(Temp, "elsewhere");
			Copy(Core, Elsewhere);
			Environment.SetEnvironmentVariable("ORBIT_CORE_DIR", Elsewhere);
			Check(Make(Moved).PublicIncludePaths.Contains(Elsewhere), "ORBIT_CORE_DIR is not listened to");
			Environment.SetEnvironmentVariable("ORBIT_CORE_DIR", Path.Combine(Temp, "nowhere"));
			Check(Trouble(Moved).Contains("ORBIT_CORE_DIR names"), "a wrong ORBIT_CORE_DIR is passed over");
			Environment.SetEnvironmentVariable("ORBIT_CORE_DIR", null);

			// a part of the core that nothing brings in
			File.WriteAllText(Path.Combine(Inside, "rudder.cpp"), "");
			Check(Trouble(Moved).Contains("rudder.cpp") && Trouble(Moved).Contains("wrap-core.cmake"), "a new part of the core is left to the linker to miss");

			// the project's own
			Check(new RingFlightTarget(new TargetInfo()).Type == TargetType.Game && new RingFlightEditorTarget(new TargetInfo()).Type == TargetType.Editor, "the targets are not a game and an editor");
			Check(new RingFlight(new ReadOnlyTargetRules()).PublicDependencyModuleNames.Contains("RunwayToRing"), "the project does not ask for the plugin");
		}
		finally { Directory.Delete(Temp, true); }
		Console.WriteLine(Failures == 0 ? "ok" : Failures + " FAILED");
		return Failures == 0 ? 0 : 1;
	}
}
