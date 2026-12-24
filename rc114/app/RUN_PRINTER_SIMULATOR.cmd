@echo off
setlocal
cd /d "%~dp0"
node apps/hardware-lab/run-simulator.mjs
exit /b %errorlevel%
