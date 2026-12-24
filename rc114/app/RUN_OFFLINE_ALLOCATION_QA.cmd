@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/offline-allocation.test.mjs tests/migration.test.mjs
exit /b %errorlevel%
