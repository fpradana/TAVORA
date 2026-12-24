@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/offline-ledger.test.mjs tests/offline-inventory.test.mjs
exit /b %errorlevel%
