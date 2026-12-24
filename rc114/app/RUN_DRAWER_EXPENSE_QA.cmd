@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/drawer-expense.test.mjs
exit /b %errorlevel%
