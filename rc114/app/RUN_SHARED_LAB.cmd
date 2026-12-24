@echo off
setlocal
cd /d "%~dp0"
node apps/integration-lab/run-shared.mjs
exit /b %errorlevel%
