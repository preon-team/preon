$ErrorActionPreference = 'Stop'
$PidPath = Join-Path $PSScriptRoot '.local/server.pid'
if (-not (Test-Path -LiteralPath $PidPath)) { Write-Host 'No launcher-owned server found.'; exit }
$ServerProcessId = [int](Get-Content -LiteralPath $PidPath)
$ProcessInfo = Get-Process -Id $ServerProcessId -ErrorAction SilentlyContinue
$ExpectedScript = Join-Path $PSScriptRoot 'src/server.mjs'
$IdentityPath = Join-Path $PSScriptRoot '.local/server-process.json'
$IdentityMatches = $false
if ($ProcessInfo -and $ProcessInfo.ProcessName -eq 'node') {
    if (Test-Path -LiteralPath $IdentityPath) {
        $Identity = Get-Content -Raw -LiteralPath $IdentityPath | ConvertFrom-Json
        $IdentityMatches = $Identity.id -eq $ProcessInfo.Id -and $Identity.script -eq $ExpectedScript -and $Identity.executable -eq $ProcessInfo.Path -and ([datetime]$Identity.startedAt).ToUniversalTime() -eq $ProcessInfo.StartTime.ToUniversalTime()
    } else {
        # Compatibility with the initial launcher: verify creation time against
        # the PID record, instead of relying on a possibly reused PID alone.
        $RecordedAt = (Get-Item -LiteralPath $PidPath).LastWriteTimeUtc
        $IdentityMatches = [math]::Abs(($RecordedAt - $ProcessInfo.StartTime.ToUniversalTime()).TotalSeconds) -lt 3
    }
}
if ($IdentityMatches) {
    Stop-Process -Id $ServerProcessId
    Remove-Item -LiteralPath $PidPath
    if (Test-Path -LiteralPath $IdentityPath) { Remove-Item -LiteralPath $IdentityPath }
    Write-Host 'Server stopped. Saved work will resume at the next start.'
} else { Write-Host 'Process identity changed; nothing was stopped.' }
