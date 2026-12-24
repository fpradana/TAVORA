@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/drawer-refund.test.mjs
exit /b %errorlevel%
