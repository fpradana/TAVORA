@echo off
setlocal
cd /d "%~dp0"
node qa\verify_rc1.mjs
if errorlevel 1 (pause & exit /b 1)
call app\START_PILOT.cmd
exit /b %errorlevel%
