@echo off
setlocal
cd /d "%~dp0"
node scripts/finance-completion-demo.mjs
exit /b %errorlevel%
