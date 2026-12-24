@echo off
setlocal
cd /d "%~dp0"
node scripts\ea76-beta-backup.mjs %*
exit /b %errorlevel%
