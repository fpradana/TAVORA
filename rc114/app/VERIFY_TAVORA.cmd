@echo off
setlocal
cd /d "%~dp0"
node scripts\ea312-package-integrity.mjs verify
exit /b %errorlevel%
