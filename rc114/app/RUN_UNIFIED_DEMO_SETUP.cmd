@echo off
setlocal
cd /d "%~dp0"
node scripts/unified-demo-setup.mjs
exit /b %errorlevel%
