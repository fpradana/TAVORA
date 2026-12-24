@echo off
setlocal
cd /d "%~dp0"
node apps/owner-lab/run.mjs --promotion
exit /b %errorlevel%
