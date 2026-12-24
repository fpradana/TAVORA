@echo off
setlocal
cd /d "%~dp0"
node apps/owner-lab/run.mjs --growth
exit /b %errorlevel%
