@echo off
setlocal
cd /d "%~dp0"
set "failed=0"
call RUN_ANDROID_ACCEPTANCE.cmd report
if errorlevel 1 set "failed=1"
call RUN_ANDROID_SHARED_ACCEPTANCE.cmd report
if errorlevel 1 set "failed=1"
call RUN_ANDROID_ACCEPTANCE.cmd registry
if errorlevel 1 set "failed=1"
exit /b %failed%
