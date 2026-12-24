@echo off
setlocal
cd /d "%~dp0"
node --test tests/admin-controls.test.mjs
exit /b %errorlevel%
