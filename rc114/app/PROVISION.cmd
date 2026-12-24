@echo off
setlocal
cd /d "%~dp0"
powershell -NoProfile -File scripts\provision.ps1
exit /b %errorlevel%
