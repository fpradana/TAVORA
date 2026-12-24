@echo off
setlocal
cd /d "%~dp0"
node apps/integration-lab/run-finance-completion.mjs
exit /b %errorlevel%
