@echo off
setlocal
cd /d "%~dp0"
node --experimental-strip-types --test tests/native-commerce.test.mjs
exit /b %errorlevel%
