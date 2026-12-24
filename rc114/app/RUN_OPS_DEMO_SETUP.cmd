@echo off
cd /d "%~dp0"
node scripts/ops-demo-setup.mjs
exit /b %errorlevel%
