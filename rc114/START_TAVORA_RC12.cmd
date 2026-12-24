@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
set "NODE_OPTIONS="
node qa\verify_rc12.mjs
if errorlevel 1 (pause & exit /b 1)
call app\START_PILOT.cmd
exit /b %errorlevel%
