@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if /i "%~1"=="--no-open" (
  node tools\dev\serve-waterfront.mjs
) else (
  node tools\dev\serve-waterfront.mjs --open
)
if errorlevel 1 (
  echo Could not launch Kuching. Check that Node.js is installed and see the message above.
  if /i not "%~1"=="--no-open" pause
  exit /b 1
)
