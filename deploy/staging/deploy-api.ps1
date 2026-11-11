<#
.SYNOPSIS
  Deploys the committed API code (HEAD) to the staging VPS.

.DESCRIPTION
  Packs HEAD with `git archive` (committed files only, so .env files never leave the laptop),
  copies it to the VPS over Tailscale, then runs remote-deploy-api.sh there. That script
  builds the image as the staging Linux user, restarts jagabox-api.service, checks /health,
  and rolls back on failure. The VPS needs no repository clone and no GitHub credentials.

  Server values come from deploy/staging/staging.local.psd1, which Git ignores.
  Copy staging.example.psd1 to create it. Run database migrations before deploying code
  that needs them; see deploy/staging/README.md.

.EXAMPLE
  .\deploy\staging\deploy-api.ps1
#>
param(
  [string]$ConfigPath = (Join-Path $PSScriptRoot 'staging.local.psd1')
)

$ErrorActionPreference = 'Stop'

function Invoke-Native {
  param([string]$Description, [scriptblock]$Command)
  & $Command
  if ($LASTEXITCODE -ne 0) { throw "$Description failed (exit code $LASTEXITCODE)." }
}

if (-not (Test-Path $ConfigPath)) {
  throw "Missing $ConfigPath. Copy deploy/staging/staging.example.psd1 to staging.local.psd1 and fill it in."
}
$config = Import-PowerShellDataFile $ConfigPath
$sshTarget = [string]$config.SshTarget
$appUser = [string]$config.AppUser
$appPort = [int]$config.AppPort
if ($sshTarget -notmatch '^[A-Za-z0-9._-]+@[A-Za-z0-9.:-]+$') { throw 'SshTarget must look like user@host.' }
if ($appUser -notmatch '^[a-z_][a-z0-9_-]*$') { throw 'AppUser must be a Linux user name.' }
if ($appPort -lt 1024 -or $appPort -gt 65535) { throw 'AppPort must be from 1024 to 65535.' }

$repoRoot = (git rev-parse --show-toplevel)
if ($LASTEXITCODE -ne 0) { throw 'Run this script inside the JagaBox repository.' }

Push-Location $repoRoot
$archive = $null
try {
  $revision = (git rev-parse --short=12 HEAD).Trim()
  $branch = (git rev-parse --abbrev-ref HEAD).Trim()

  # Only committed code is deployed. Say so when the working tree differs.
  $deployPaths = @('package.json', 'bun.lock', '.containerignore', 'apps/api', 'deploy/staging')
  $workspaceManifests = @(git ls-files -- ':(glob)apps/*/package.json')
  $pending = git status --porcelain -- @($deployPaths + $workspaceManifests)
  if ($pending) {
    Write-Warning 'These changes are not committed and will NOT be deployed:'
    $pending | ForEach-Object { Write-Host "  $_" }
  }

  Write-Host "Deploying $branch @ $revision"

  $archiveName = "jagabox-api-$revision.tar.gz"
  $archive = Join-Path ([System.IO.Path]::GetTempPath()) $archiveName
  $remoteArchive = "/tmp/$archiveName"

  Invoke-Native 'git archive' {
    git archive --format=tar.gz --output="$archive" HEAD -- @($deployPaths + $workspaceManifests)
  }
  $sizeKb = [math]::Round((Get-Item $archive).Length / 1KB)
  Write-Host "Packed $sizeKb KB."

  Invoke-Native 'scp' { scp -q "$archive" "${sshTarget}:$remoteArchive" }

  # The remote script is read from the archive itself, so it always matches the deployed code.
  # CR is stripped because a Windows checkout may have CRLF line endings. -t lets sudo prompt.
  $remoteCommand = "set -e; f=`$(mktemp); tar -xzOf $remoteArchive deploy/staging/remote-deploy-api.sh | tr -d '\r' > `$f; " +
    "rc=0; bash `$f $remoteArchive $revision $appUser $appPort || rc=`$?; rm -f `$f; exit `$rc"
  Invoke-Native 'Remote deploy' { ssh -t $sshTarget $remoteCommand }

  if ($config.StagingUrl) {
    Write-Host ''
    Write-Host "Staging API: $($config.StagingUrl)/health"
  }
}
finally {
  if ($archive -and (Test-Path $archive)) { Remove-Item $archive -Force }
  Pop-Location
}
