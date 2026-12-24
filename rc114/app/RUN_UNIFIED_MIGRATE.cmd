@echo off
setlocal
cd /d "%~dp0"
node scripts/unified-migrate.mjs %*
exit /b %errorlevel%
