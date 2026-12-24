@echo off
setlocal
cd /d "%~dp0"
node scripts/growth-demo.mjs
exit /b %errorlevel%
