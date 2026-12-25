# Install-Plugin.ps1 - puts the Runway to Ring plugin, with the flight core inside it, into an Unreal project.
#
#     powershell -ExecutionPolicy Bypass -File Install-Plugin.ps1 -New C:\Flight\RingFlight -Build -Open
#         makes a project with nothing else in it, builds it and opens it
#     powershell -ExecutionPolicy Bypass -File Install-Plugin.ps1 -Project D:\Mine\Mine.uproject -Build
#         puts the plugin into a project there is
#
# -Engine D:\Epic\UE_5.8    where the engine is, when it is not found by itself
# -Check                    look at the machine and the paths, and change nothing
#
# The core is copied from flight/orbit/core, which stays the one to edit: run this again after a change there. A plugin
# that was in the project before is not deleted but moved, whole, to the project's Saved\RunwayToRing-before-<time>.
#
# Plain ASCII, and nothing newer than the PowerShell 5.1 that Windows comes with. MIT.

[CmdletBinding()]
param(
	[string] $New = "",
	[string] $Project = "",
	[string] $Engine = "",
	[switch] $Build,
	[switch] $Open,
	[switch] $Check
)

$ErrorActionPreference = "Stop"

function Stop-Here([string] $Why)
{
	Write-Host ""
	Write-Host "STOPPED: $Why" -ForegroundColor Red
	exit 1
}
function Say([string] $What) { Write-Host "  $What" }

# ---- what there is to install ----

$Unreal = Split-Path -Parent $PSScriptRoot
$Plugin = Join-Path $Unreal "RunwayToRing"
$Template = Join-Path $Unreal "Project"
$Core = Join-Path (Split-Path -Parent $Unreal) "core"
foreach ($Needed in @((Join-Path $Plugin "RunwayToRing.uplugin"), (Join-Path $Core "orbit_core.h"), (Join-Path $Template "RingFlight.uproject")))
{
	if (-not (Test-Path -LiteralPath $Needed)) { Stop-Here "$Needed is missing. This script has to stay where the zip or the repository has it, in flight/orbit/unreal/tools, with flight/orbit/core beside flight/orbit/unreal." }
}
if (($New -eq "") -eq ($Project -eq "")) { Stop-Here "say one of -New <a folder to make> or -Project <a .uproject there is>." }

# ---- where to ----

if ($New -ne "")
{
	$Root = [IO.Path]::GetFullPath($New)
	$Uproject = Join-Path $Root "RingFlight.uproject"
	$Name = "RingFlight"
	if ((Test-Path -LiteralPath $Root) -and -not (Test-Path -LiteralPath $Uproject) -and @(Get-ChildItem -LiteralPath $Root -Force).Count -gt 0)
	{
		Stop-Here "$Root is there already, and is something else. Name a folder that is not there, or an empty one."
	}
}
else
{
	if (-not (Test-Path -LiteralPath $Project)) { Stop-Here "there is no $Project." }
	$Uproject = (Resolve-Path -LiteralPath $Project).ProviderPath
	if (-not $Uproject.EndsWith(".uproject")) { Stop-Here "$Uproject is not a .uproject file." }
	$Root = Split-Path -Parent $Uproject
	$Name = [IO.Path]::GetFileNameWithoutExtension($Uproject)
}
$Into = Join-Path (Join-Path $Root "Plugins") "RunwayToRing"

Write-Host "Runway to Ring, into $Root"

# Unreal's build makes paths well over a hundred letters longer than the project's, and Windows still stops many tools at 260.
if ($Root.Length -gt 80) { Stop-Here "$Root is a long path ($($Root.Length) letters): the build's own files under it would go past the 260 that Windows allows. Take a short one, such as C:\Flight\RingFlight." }
if ($Root -match "[^\x20-\x7e]") { Say "warning: the path has letters outside plain English in it, which not every tool of the build takes" }
if ($Root -match "OneDrive") { Say "warning: this is inside OneDrive, which will try to keep some gigabytes of the build's own files. A folder outside it is better" }

# ---- the engine ----

function Find-Engine
{
	if ($Engine -ne "")
	{
		if (Test-Path -LiteralPath (Join-Path $Engine "Engine/Build/BatchFiles/Build.bat")) { return $Engine }
		Stop-Here "$Engine has no Engine\Build\BatchFiles\Build.bat in it: -Engine wants the folder that holds the Engine folder."
	}
	# where the Epic Games Launcher writes down what it has installed
	try
	{
		$Key = Get-ItemProperty -Path "HKLM:\SOFTWARE\EpicGames\Unreal Engine\5.8" -ErrorAction Stop
		if ($Key.InstalledDirectory -and (Test-Path -LiteralPath $Key.InstalledDirectory)) { return $Key.InstalledDirectory.TrimEnd("\", "/") }
	}
	catch { }
	if ($env:ProgramFiles)
	{
		$Usual = Join-Path $env:ProgramFiles "Epic Games\UE_5.8"
		if (Test-Path -LiteralPath $Usual) { return $Usual }
	}
	return ""
}
$Found = Find-Engine
if ($Found -ne "")
{
	Say "the engine: $Found"
	$VersionFile = Join-Path $Found "Engine/Build/Build.version"
	if (Test-Path -LiteralPath $VersionFile)
	{
		$Version = Get-Content -LiteralPath $VersionFile -Raw | ConvertFrom-Json
		Say "its version: $($Version.MajorVersion).$($Version.MinorVersion).$($Version.PatchVersion)"
		if ($Version.MajorVersion -ne 5 -or $Version.MinorVersion -ne 8) { Say "warning: the plugin was written from the pages for 5.8" }
	}
}
else
{
	Say "the engine was not found: give its folder as -Engine"
	if ($Build -or $Open) { Stop-Here "nothing can be built or opened without it." }
}

# ---- the compiler ----

if ($env:ProgramFiles -and ${env:ProgramFiles(x86)})
{
	$Where = Join-Path ${env:ProgramFiles(x86)} "Microsoft Visual Studio\Installer\vswhere.exe"
	if (Test-Path -LiteralPath $Where)
	{
		$Studios = @(& $Where -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationVersion)
		if ($Studios.Count -eq 0) { Say "warning: Visual Studio has no C++ tools: in its Installer add 'Game development with C++'" }
		foreach ($Studio in $Studios)
		{
			$V = [version] $Studio
			$Good = ($V.Major -ge 18) -or ($V.Major -eq 17 -and $V.Minor -ge 14)
			Say "Visual Studio $Studio, with C++$(if (-not $Good) { ': too old, 5.8 wants 2022 17.14 or 2026' })"
		}
	}
	else { Say "warning: Visual Studio was not found: 5.8 wants 2026, or 2022 from 17.14 on, with 'Game development with C++'" }
}

if ($Check)
{
	Write-Host "Nothing was changed (-Check)."
	exit 0
}

# ---- the copy ----

function Copy-Tree([string] $From, [string] $To, [string[]] $Skip)
{
	$Count = 0
	foreach ($File in Get-ChildItem -LiteralPath $From -Recurse -File -Force)
	{
		$Rest = $File.FullName.Substring($From.Length).TrimStart("\", "/")
		$First = ($Rest -split "[\\/]")[0]
		if ($Skip -contains $First) { continue }
		$Target = Join-Path $To $Rest
		$Folder = Split-Path -Parent $Target
		if (-not (Test-Path -LiteralPath $Folder)) { New-Item -ItemType Directory -Path $Folder -Force | Out-Null }
		Copy-Item -LiteralPath $File.FullName -Destination $Target -Force
		$Count++
	}
	return $Count
}
$Made = @("Binaries", "Intermediate", "Saved", "DerivedDataCache", ".vs")

if (-not (Test-Path -LiteralPath $Uproject))
{
	$N = Copy-Tree $Template $Root $Made
	Say "the project: $N files"
}
if (Test-Path -LiteralPath $Into)
{
	$Before = Join-Path $Root ("Saved/RunwayToRing-before-" + (Get-Date -Format "yyyyMMdd-HHmmss"))
	New-Item -ItemType Directory -Path (Split-Path -Parent $Before) -Force | Out-Null
	try { Move-Item -LiteralPath $Into -Destination $Before }
	catch { Stop-Here "the plugin that is there could not be moved: $($_.Exception.Message) Close the editor and Visual Studio, and run this again." }
	Say "the plugin that was there: moved to $Before"
}
$N = Copy-Tree $Plugin $Into $Made
$Inside = Join-Path $Into "Source/ThirdParty/OrbitCore"
New-Item -ItemType Directory -Path $Inside -Force | Out-Null
$Parts = @(Get-ChildItem -LiteralPath $Core -File | Where-Object { $_.Extension -eq ".h" -or $_.Extension -eq ".cpp" })
foreach ($Part in $Parts) { Copy-Item -LiteralPath $Part.FullName -Destination $Inside -Force }
Set-Content -LiteralPath (Join-Path $Inside "README.txt") -Encoding ASCII -Value @(
	"A copy of the flight core, made by flight/orbit/unreal/tools/Install-Plugin.ps1.",
	"Do not change it here: change flight/orbit/core, where its tests are, and run the script again."
)
Say "the plugin: $N files, and the core's $($Parts.Count)"

# a project that is given the plugin has to be told to use it
if ($New -eq "")
{
	$Text = Get-Content -LiteralPath $Uproject -Raw
	$Json = $Text | ConvertFrom-Json
	$Has = $false
	if ($Json.PSObject.Properties.Name -contains "Plugins") { foreach ($P in $Json.Plugins) { if ($P.Name -eq "RunwayToRing") { $Has = $true } } }
	if (-not $Has)
	{
		$Entry = [pscustomobject] @{ Name = "RunwayToRing"; Enabled = $true }
		if ($Json.PSObject.Properties.Name -contains "Plugins") { $Json.Plugins = @($Json.Plugins) + $Entry }
		else { $Json | Add-Member -NotePropertyName "Plugins" -NotePropertyValue @($Entry) }
		Copy-Item -LiteralPath $Uproject -Destination "$Uproject.before" -Force
		[IO.File]::WriteAllText($Uproject, ($Json | ConvertTo-Json -Depth 100))
		Say "$Name.uproject now uses the plugin; as it was: $Name.uproject.before"
	}
	Say "for a flight in one of its levels: World Settings, GameMode Override, RtrGameMode"
}

# ---- the build ----

if ($Build)
{
	$Target = "$($Name)Editor"
	if (-not (Test-Path -LiteralPath (Join-Path $Root "Source/$Target.Target.cs")))
	{
		Stop-Here "the project has no Source\$Target.Target.cs, so there is no target of that name to build. Open the .uproject instead, and say Yes when the editor offers to build RunwayToRing."
	}
	Write-Host "Building $Target. The first time this takes some minutes."
	$Log = Join-Path $Root "Saved/RunwayToRing-build.log"
	New-Item -ItemType Directory -Path (Split-Path -Parent $Log) -Force | Out-Null
	$ErrorActionPreference = "Continue"   # or PowerShell 5.1 takes the first line a program writes to stderr for the end
	& (Join-Path $Found "Engine/Build/BatchFiles/Build.bat") "-Target=$Target Win64 Development" "-Project=$Uproject" 2>&1 | Tee-Object -FilePath $Log
	$Code = $LASTEXITCODE
	$ErrorActionPreference = "Stop"
	if ($Code -ne 0)
	{
		Write-Host ""
		Write-Host "The first errors:"
		$Errors = @(Select-String -LiteralPath $Log -Pattern "error [A-Z]+\d+|: error|fatal error|ERROR:" | Select-Object -First 8)
		foreach ($E in $Errors) { Say $E.Line.Trim() }
		Stop-Here "the build failed. All of what it said is in $Log. The guide's 'When a step fails' takes the commonest in turn; the file and line of the first error are what whoever helps you will want."
	}
	Say "built"
}
if ($Open)
{
	$Editor = Join-Path $Found "Engine/Binaries/Win64/UnrealEditor.exe"
	Say "opening the editor; when it has come up, press Play (Alt-P)"
	& $Editor $Uproject
}
elseif (-not $Build)
{
	Write-Host "Next: the same again with -Build, or double-click $Uproject and say Yes when the editor offers to build."
}
else
{
	Write-Host "Next: double-click $Uproject, and when the editor has come up press Play (Alt-P)."
}
exit 0
