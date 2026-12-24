@echo off
setlocal
cd /d "%~dp0"
call npm run dev:hub
exit /b %errorlevel%
