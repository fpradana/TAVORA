@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/native-unified.test.mjs
exit /b %errorlevel%
