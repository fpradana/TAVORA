@echo off
setlocal
cd /d "%~dp0"
node scripts\ea38-android-readiness.mjs %*
exit /b %errorlevel%
