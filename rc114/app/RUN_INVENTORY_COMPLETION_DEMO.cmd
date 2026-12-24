@echo off
setlocal
cd /d "%~dp0"
node scripts/inventory-completion-demo.mjs
exit /b %errorlevel%
