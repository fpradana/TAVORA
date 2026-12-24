@echo off
setlocal
cd /d "%~dp0"
node scripts\beta-release-qa.mjs %*
exit /b %errorlevel%
