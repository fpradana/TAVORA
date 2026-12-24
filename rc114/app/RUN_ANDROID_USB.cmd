@echo off
setlocal
cd /d "%~dp0"
rem Exactly one authorized Android device must be connected. Loopback only; synthetic lab.
adb reverse tcp:4300 tcp:4300 || exit /b 1
adb reverse tcp:8081 tcp:8081 || exit /b 1
set EXPO_PUBLIC_AUTH_API_URL=http://127.0.0.1:4300
call npm run android -w @tavora/mobile
exit /b %errorlevel%
