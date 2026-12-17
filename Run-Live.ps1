[CmdletBinding()]
param(
    [Parameter(Position=0)][ValidateSet("air","shop")][string]$Case = "air",
    [string]$Distribution = "Ubuntu-24.04",
    [string]$Recording,
    [switch]$Setup,
    [switch]$Headless,
    [switch]$PolicyCheck,
    [switch]$RecordProof,
    [switch]$Status,
    [ValidatePattern('^(src-(air|shop)-[a-f0-9]{8}|oc-[a-z0-9]{16})$')][string[]]$Stop
)
$ErrorActionPreference = "Stop"
$Mode = "watch"
if ($Stop) { $Mode = "stop" }
elseif ($Setup) { $Mode = "setup" }
elseif ($Status) { $Mode = "status" }
elseif ($PolicyCheck) { $Mode = "policy-check" }
elseif ($RecordProof) { $Mode = "record" }
elseif ($Headless) { $Mode = "run" }
if ($Mode -eq "watch") {
    Write-Output "Open http://127.0.0.1:4189/ once the viewer starts. The terminal stays open during the investigation."
}
$Extra = @()
if ($Stop) { $Extra = $Stop }
elseif ($Recording) {
    if ($Mode -notin "watch","run","record" -or [System.IO.Path]::GetExtension($Recording) -cne ".mp4") {
        throw "Choose a fixture MP4 and the matching .trace.json file for a live investigation."
    }
    $Extra = @((Resolve-Path -LiteralPath $Recording).ProviderPath)
}
& wsl.exe --distribution $Distribution --cd $PSScriptRoot --exec bash scripts/windows.sh $Mode $Case @Extra
if ($LASTEXITCODE -ne 0) { throw "The local Stunt Double command stopped with status $LASTEXITCODE." }
