@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/split-bill.test.mjs
exit /b %errorlevel%
