@echo off
setlocal
cd /d "%~dp0"
node scripts/unified-backup.mjs %*
exit /b %errorlevel%
