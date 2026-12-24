@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/partial-void.test.mjs
exit /b %errorlevel%
