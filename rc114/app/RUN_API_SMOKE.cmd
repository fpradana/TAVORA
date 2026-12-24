@echo off
setlocal
cd /d "%~dp0"
node scripts\api-smoke.mjs
exit /b %errorlevel%
