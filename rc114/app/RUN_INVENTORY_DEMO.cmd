@echo off
setlocal
cd /d "%~dp0"
node scripts/inventory-demo.mjs
exit /b %errorlevel%
