@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/merge-bill.test.mjs
exit /b %errorlevel%
