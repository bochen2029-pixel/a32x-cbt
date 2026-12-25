# Test-Plugin.ps1 - asks a built project whether its core is a good one, without a window.
#
#     powershell -ExecutionPolicy Bypass -File Test-Plugin.ps1 -Project C:\Flight\RingFlight\RingFlight.uproject
#
# Two runs of the editor's command line: the commandlet that flies the crew to orbit twice and its tape once
# (RtrFlyCommandlet.h), and the plugin's automation tests (Private/Tests/RtrTests.cpp). Ends with 0 if both were well.
# -Engine as for Install-Plugin.ps1. Plain ASCII, for the PowerShell 5.1 that Windows comes with. MIT.

[CmdletBinding()]
param(
	[Parameter(Mandatory = $true)] [string] $Project,
	[string] $Engine = ""
)

$ErrorActionPreference = "Stop"
if (-not (Test-Path -LiteralPath $Project)) { Write-Host "STOPPED: there is no $Project" -ForegroundColor Red; exit 1 }
$Uproject = (Resolve-Path -LiteralPath $Project).ProviderPath
$Root = Split-Path -Parent $Uproject

if ($Engine -eq "")
{
	try { $Engine = (Get-ItemProperty -Path "HKLM:\SOFTWARE\EpicGames\Unreal Engine\5.8" -ErrorAction Stop).InstalledDirectory } catch { }
	if (-not $Engine -and $env:ProgramFiles) { $Engine = Join-Path $env:ProgramFiles "Epic Games\UE_5.8" }
}
$Editor = Join-Path "$Engine" "Engine/Binaries/Win64/UnrealEditor-Cmd.exe"
if (-not $Engine -or -not (Test-Path -LiteralPath $Editor)) { Write-Host "STOPPED: no engine at '$Engine': give its folder as -Engine" -ForegroundColor Red; exit 1 }

$Bad = 0
$Saved = Join-Path $Root "Saved"
New-Item -ItemType Directory -Path $Saved -Force | Out-Null
$ErrorActionPreference = "Continue"   # or PowerShell 5.1 takes the first line a program writes to stderr for the end

Write-Host "1 of 2: the crew's flight to orbit, flown twice, and its tape"
$Log = Join-Path $Saved "RunwayToRing-prove.log"
& $Editor $Uproject "-run=RtrFly" -unattended -nullrhi -stdout 2>&1 | Out-File -LiteralPath $Log -Encoding utf8
$Code = $LASTEXITCODE
$Said = @(Select-String -LiteralPath $Log -Pattern "PROVED|  good  |  BAD   |hash is|build ends with|machine's time" | ForEach-Object { $_.Line -replace "^.*LogRunwayToRing: Display: ", "" })
foreach ($Line in $Said) { Write-Host "  $Line" }
if ($Code -ne 0 -or $Said.Count -eq 0) { $Bad++; Write-Host "  not proved (the editor ended with $Code): $Log" -ForegroundColor Red }

Write-Host "2 of 2: the plugin's automation tests"
$Log = Join-Path $Saved "RunwayToRing-tests.log"
& $Editor $Uproject "-ExecCmds=Automation RunTest RunwayToRing;Quit" -unattended -nullrhi -stdout 2>&1 | Out-File -LiteralPath $Log -Encoding utf8
$Ends = @(Select-String -LiteralPath $Log -Pattern "Test Completed" | ForEach-Object { $_.Line })
$Good = @($Ends | Where-Object { $_ -match "Result=\{?Success" }).Count
foreach ($Line in $Ends) { Write-Host "  $($Line -replace '^.*Test Completed\.? *', '')" }
if ($Ends.Count -lt 3 -or $Good -ne $Ends.Count) { $Bad++; Write-Host "  $Good of $($Ends.Count) passed, and 3 were wanted: $Log" -ForegroundColor Red }

if ($Bad -gt 0) { exit 1 }
Write-Host "All well."
exit 0
