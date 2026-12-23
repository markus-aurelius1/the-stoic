@echo off
setlocal
cd /d "%~dp0"
where.exe node >nul 2>&1
if errorlevel 1 (
  echo The Stoic needs Node.js 22 or newer.
  pause
  exit /b 1
)
node launch.mjs
if errorlevel 1 pause
