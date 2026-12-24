@echo off
setlocal
cd /d "%~dp0"
node apps/integration-lab/run-inventory.mjs
exit /b %errorlevel%
