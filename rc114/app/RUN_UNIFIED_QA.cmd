@echo off
setlocal
cd /d "%~dp0"
node --test tests/unified.test.mjs tests/unified-workspace.test.mjs
exit /b %errorlevel%
