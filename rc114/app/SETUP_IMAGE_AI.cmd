@echo off
setlocal
cd /d "%~dp0"
call SETUP_IMAGE_STUDIO.cmd
if errorlevel 1 exit /b 1
.image-studio\Scripts\python.exe -m pip install "rembg[cpu]==2.0.76"
if errorlevel 1 exit /b 1
.image-studio\Scripts\python.exe scripts\setup-image-model.py
exit /b %errorlevel%
