@echo off
setlocal
cd /d "%~dp0"
node scripts\offline-mobile-demo-setup.mjs
exit /b %errorlevel%
