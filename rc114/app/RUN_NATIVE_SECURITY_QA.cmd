@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/native-offline-access.test.mjs tests/native-offline-adapter.test.mjs tests/android-acceptance.test.mjs
exit /b %errorlevel%
