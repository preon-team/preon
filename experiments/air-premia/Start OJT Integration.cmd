@echo off
setlocal
pushd "%~dp0"
where node >nul 2>&1
if errorlevel 1 goto :fail
if not exist "node_modules\vite" (
  call npm ci --no-audit --no-fund
  if errorlevel 1 goto :fail
)
call npm run build --workspace=@preon/shared
if errorlevel 1 goto :fail
call npm run build --workspace=@preon/api
if errorlevel 1 goto :fail
pushd "experiments\ojt-runtime"
if not exist "node_modules\fastify" (
  call npm ci --no-audit --no-fund
  if errorlevel 1 goto :nestedfail
)
call npm run build
if errorlevel 1 goto :nestedfail
popd
if not defined PYTHON_BIN (
  for /f "delims=" %%I in ('py -3 -c "import sys; print(sys.executable)" 2^>nul') do set "PYTHON_BIN=%%I"
)
set "OJT_MODE="
if "%~1"=="--live-ojt" set "OJT_MODE=--live-ojt"
node "experiments\ojt-runtime\scripts\start-preon-combined.mjs" 5481 --open %OJT_MODE%
if errorlevel 1 goto :fail
popd
exit /b 0
:nestedfail
popd
:fail
echo PreOn preview could not start. Check Node.js 24 and the messages above.
pause
popd
exit /b 1
