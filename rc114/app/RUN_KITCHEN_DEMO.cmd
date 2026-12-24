@echo off
setlocal
cd /d "%~dp0"
node scripts\kitchen-demo.mjs
exit /b %errorlevel%
