@echo off
setlocal
cd /d "%~dp0"
node apps\integration-lab\run.mjs
exit /b %errorlevel%
