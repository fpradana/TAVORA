@echo off
setlocal
cd /d "%~dp0"
node scripts\diagnose.mjs
exit /b %errorlevel%
