@echo off
setlocal
cd /d "%~dp0"
node apps/unified-lab/run.mjs
exit /b %errorlevel%
