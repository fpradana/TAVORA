@echo off
setlocal
cd /d "%~dp0"
call RUN_ANDROID_UNIFIED.cmd %1 offline
exit /b %errorlevel%
