@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22.x first. & exit /b 1)
node scripts\ea266-support-report.mjs %*
exit /b %errorlevel%
