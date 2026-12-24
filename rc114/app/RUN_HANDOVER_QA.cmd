@echo off
setlocal
cd /d "%~dp0"
node --test tests/handover.test.mjs
exit /b %errorlevel%
