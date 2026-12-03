$ErrorActionPreference = 'Stop'
$ProjectDirectory = $PSScriptRoot
$ServicePort = 5189
$EnvPath = Join-Path $ProjectDirectory '.env'
if (Test-Path -LiteralPath $EnvPath) {
    $PortLine = Get-Content -LiteralPath $EnvPath | Where-Object { $_ -match '^PORT=(\d+)$' } | Select-Object -First 1
    if ($PortLine -match '^PORT=(\d+)$') { $ServicePort = [int]$Matches[1] }
}
$LocalUrl = "http://127.0.0.1:$ServicePort"
$NodePath = (Get-Command node.exe -ErrorAction Stop).Source
if (-not $env:PYTHON_BIN -and (Get-Command py.exe -ErrorAction SilentlyContinue)) {
    $PythonPath = & py.exe -3 -c 'import sys; print(sys.executable)' 2>$null
    if ($LASTEXITCODE -eq 0 -and $PythonPath -and (Test-Path -LiteralPath $PythonPath -PathType Leaf)) {
        $env:PYTHON_BIN = $PythonPath
    }
}
$StateDirectory = Join-Path $ProjectDirectory '.local'
New-Item -ItemType Directory -Force -Path $StateDirectory | Out-Null
$Ready = $false
try { $Health = Invoke-RestMethod -Uri "$LocalUrl/api/health" -TimeoutSec 2; $Ready = $Health.service -eq 'gcs9-ojt' } catch { }
if (-not $Ready) {
    Push-Location -LiteralPath $ProjectDirectory
    try {
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed. Run npm ci and try again.' }
    } finally { Pop-Location }
    $ServerScript = Join-Path $ProjectDirectory 'src/server.mjs'
    $NodeArguments = @(('--env-file-if-exists="' + $EnvPath + '"'), ('"' + $ServerScript + '"'))
    $Worker = Start-Process -FilePath $NodePath -ArgumentList $NodeArguments -WorkingDirectory $ProjectDirectory -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $StateDirectory 'server.log') -RedirectStandardError (Join-Path $StateDirectory 'server-error.log')
    Set-Content -LiteralPath (Join-Path $StateDirectory 'server.pid') -Value $Worker.Id
    @{ id = $Worker.Id; startedAt = $Worker.StartTime.ToUniversalTime().ToString('o'); executable = $NodePath; script = $ServerScript } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $StateDirectory 'server-process.json')
    for ($Attempt = 0; $Attempt -lt 30; $Attempt++) {
        Start-Sleep -Milliseconds 400
        try { $Health = Invoke-RestMethod -Uri "$LocalUrl/api/health" -TimeoutSec 1; $Ready = $Health.service -eq 'gcs9-ojt'; if ($Ready) { break } } catch { }
        if ($Worker.HasExited) { break }
    }
}
if (-not $Ready) { throw "Server did not start. Check $StateDirectory/server-error.log" }
$EdgePaths = @(
    (Join-Path ${env:ProgramFiles(x86)} 'Microsoft/Edge/Application/msedge.exe'),
    (Join-Path $env:ProgramFiles 'Microsoft/Edge/Application/msedge.exe')
)
$BrowserPath = $EdgePaths | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if ($BrowserPath) { Start-Process -FilePath $BrowserPath -ArgumentList "--app=$LocalUrl" }
else { Start-Process $LocalUrl }
Write-Host "Admin: $LocalUrl"
Write-Host 'First sign-in password: .local/admin-password.txt (unless ADMIN_PASSWORD is set).'
