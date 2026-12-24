@echo off
setlocal
cd /d "%~dp0"
rem Narrow local synthetic pilot entry. No passthrough options, LAN or quick login.
if not "%~1"=="" (echo START_PILOT accepts no options. Use the separate technical launcher for QA. & exit /b 2)
call VERIFY_TAVORA.cmd
if errorlevel 1 (echo Source verification failed. Extract a fresh verified package. & exit /b 1)
call CHECK_TAVORA.cmd --manual-login
if errorlevel 1 exit /b 1
call START_TAVORA.cmd --manual-login
exit /b %errorlevel%
