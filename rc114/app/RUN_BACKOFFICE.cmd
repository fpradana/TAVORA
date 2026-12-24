@echo off
setlocal
cd /d "%~dp0"
call npm run dev:web
exit /b %errorlevel%
