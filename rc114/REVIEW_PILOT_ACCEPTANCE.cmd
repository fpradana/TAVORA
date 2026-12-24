@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
set "INPUT=%~1"
if not defined INPUT set /p "INPUT=Path to completed copy of PILOT_TESTER_COPY.csv: "
set "INPUT=%INPUT:"=%"
if not defined INPUT (pause & exit /b 2)
node app\scripts\ea300-pilot-review.mjs --local-web-only "%INPUT%"
set "RC=%errorlevel%"
pause
exit /b %RC%
