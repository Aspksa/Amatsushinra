@echo off
setlocal
cd /d "%~dp0" || exit /b 1

node -e "const [major, minor] = process.versions.node.split('.').map(Number); process.exit((major === 22 && minor >= 13) || major >= 24 ? 0 : 1)" >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22.13 or newer in the 22.x line, or Node.js 24 or newer.
  if /i not "%~1"=="--no-open" pause
  exit /b 1
)

if not exist "node_modules\vite\package.json" (
  call npm.cmd ci
  if errorlevel 1 goto failed
)

call npm.cmd run build
if errorlevel 1 goto failed

set "AMATSU_OPEN=--open"
if /i "%~1"=="--no-open" set "AMATSU_OPEN="
echo Amatsushinra is starting at http://127.0.0.1:4173/
call npm.cmd run preview -- --host 127.0.0.1 --port 4173 --strictPort %AMATSU_OPEN%
if errorlevel 1 goto failed
exit /b 0

:failed
echo Amatsushinra could not start. Review the output above.
if /i not "%~1"=="--no-open" pause
exit /b 1
