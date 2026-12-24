@echo off
setlocal
cd /d "%~dp0qa"
py -3 -m venv .venv
if errorlevel 1 (pause & exit /b 1)
.venv\Scripts\python.exe -m pip install playwright pillow
if errorlevel 1 (pause & exit /b 1)
.venv\Scripts\python.exe -m playwright install chromium firefox webkit
set "RC=%errorlevel%"
pause
exit /b %RC%
