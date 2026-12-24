@echo off
setlocal
cd /d "%~dp0"
node scripts/finance-completion-demo.mjs --owner-lab
exit /b %errorlevel%
