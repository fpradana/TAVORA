@echo off
setlocal
cd /d "%~dp0"
node scripts/payment-demo.mjs
exit /b %errorlevel%
