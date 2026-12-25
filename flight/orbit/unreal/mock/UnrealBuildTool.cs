// UnrealBuildTool.cs - stand-ins for the types of Unreal's build tool that the plugin's and the project's rules use, so
// that a C# compiler can read them here: names and kinds as "Module Properties in Unreal Engine" and "Unreal Engine Build
// Tool Target Reference" list them at 5.8. This project's own; nothing of Epic's is in it, and a rule that compiles here
// is not thereby one the real tool takes. MIT.

using System.Collections.Generic;

namespace UnrealBuildTool
{
	public enum PCHUsageMode { Default, NoPCHs, NoSharedPCHs, UseSharedPCHs, UseExplicitOrSharedPCHs }
	public enum FPSemanticsMode { Default, Precise, Imprecise }
	public enum TargetType { Game, Editor, Client, Server, Program }
	public enum BuildSettingsVersion { V6, V7, Latest }
	public enum EngineIncludeOrderVersion { Unreal5_7, Unreal5_8, Latest }

	public class ReadOnlyTargetRules { }
	public class TargetInfo { }

	public class RuntimeDependencyList
	{
		public readonly List<string> Paths = new List<string>();
		public void Add(string InPath) { Paths.Add(InPath); }
	}

	public class ModuleRules
	{
		public static string MockModuleDirectory = "", MockPluginDirectory = "";

		public PCHUsageMode PCHUsage;
		public FPSemanticsMode FPSemantics;
		public bool bUseUnity = true;
		public List<string> PublicIncludePaths = new List<string>();
		public List<string> PrivateIncludePaths = new List<string>();
		public List<string> PublicDependencyModuleNames = new List<string>();
		public List<string> PrivateDependencyModuleNames = new List<string>();
		public List<string> PublicDefinitions = new List<string>();
		public List<string> PrivateDefinitions = new List<string>();
		public List<string> ExternalDependencies = new List<string>();
		public RuntimeDependencyList RuntimeDependencies = new RuntimeDependencyList();
		public string ModuleDirectory { get { return MockModuleDirectory; } }
		public string PluginDirectory { get { return MockPluginDirectory; } }

		public ModuleRules(ReadOnlyTargetRules Target) { }
	}

	public class TargetRules
	{
		public TargetType Type;
		public BuildSettingsVersion DefaultBuildSettings;
		public EngineIncludeOrderVersion IncludeOrderVersion;
		public List<string> ExtraModuleNames = new List<string>();

		public TargetRules(TargetInfo Target) { }
	}
}
