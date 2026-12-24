@echo off
setlocal
cd /d "%~dp0"
node scripts/saas-demo.mjs
exit /b %errorlevel%
