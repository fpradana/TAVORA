@echo off
setlocal
cd /d "%~dp0"
node --test tests/offline-ledger.test.mjs
exit /b %errorlevel%
