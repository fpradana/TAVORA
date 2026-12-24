@echo off
cd /d "%~dp0"
node --test tests/ops-workspace.test.mjs
exit /b %errorlevel%
