@echo off
setlocal
cd /d "%~dp0"
node scripts/promotion-demo.mjs
exit /b %errorlevel%
