@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/native-offline-adapter.test.mjs
exit /b %errorlevel%
