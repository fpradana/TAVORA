@echo off
setlocal
cd /d "%~dp0"
node scripts/finance-demo.mjs
exit /b %errorlevel%
