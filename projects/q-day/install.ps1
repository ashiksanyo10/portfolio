# Install the Q-Day skill on Windows. One SKILL.md, copied to every folder agents read skills from.
#   $env:QDAY_BASE="https://<site>/projects/q-day"; irm $env:QDAY_BASE/install.ps1 | iex
param([switch]$Agents, [switch]$Claude, [switch]$Copilot, [switch]$Kiro)
$ErrorActionPreference = "Stop"
$Base = if ($env:QDAY_BASE) { $env:QDAY_BASE } else { "__BASE__" }
$Here = if ($PSScriptRoot) { $PSScriptRoot } else { "" }
$targets = @()
if ($Agents)  { $targets += "agents" }
if ($Claude)  { $targets += "claude" }
if ($Copilot) { $targets += "copilot" }
if ($Kiro)    { $targets += "kiro" }
if ($targets.Count -eq 0) { $targets = "agents", "claude", "copilot", "kiro" }

foreach ($t in $targets) {
  $dest = Join-Path $HOME ".$t\skills\q-day\SKILL.md"
  New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
  $local = if ($Here) { Join-Path $Here "skill\SKILL.md" } else { "" }
  if ($local -and (Test-Path $local)) { Copy-Item $local $dest -Force }
  elseif ($Base -eq "__BASE__") { throw "Set `$env:QDAY_BASE to the folder URL, e.g. https://your-site/projects/q-day" }
  else { Invoke-WebRequest -UseBasicParsing "$Base/skill/SKILL.md" -OutFile $dest }
  Write-Host "  installed $dest"
}
Write-Host "Done. Restart your agent, then ask it: make example.com Q-Day ready"
