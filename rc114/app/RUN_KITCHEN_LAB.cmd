@echo off
setlocal
cd /d "%~dp0"
node apps/integration-lab/run-kitchen.mjs
exit /b %errorlevel%
