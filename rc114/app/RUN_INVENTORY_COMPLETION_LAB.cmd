@echo off
setlocal
cd /d "%~dp0"
node apps/integration-lab/run-inventory-completion.mjs
exit /b %errorlevel%
