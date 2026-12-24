@echo off
setlocal
cd /d "%~dp0"
if not exist .image-studio\Scripts\python.exe (echo Run SETUP_IMAGE_STUDIO.cmd first. & exit /b 1)
set TAVORA_IMAGE_PYTHON=%CD%\.image-studio\Scripts\python.exe
node --experimental-strip-types --test tests/beta-image-studio.test.mjs
exit /b %errorlevel%
