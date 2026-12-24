@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/offline-shift.test.mjs tests/migration.test.mjs
exit /b %errorlevel%
