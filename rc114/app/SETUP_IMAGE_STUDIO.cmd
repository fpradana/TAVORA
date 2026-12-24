@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1 || (echo Install Python 3.11 or 3.12 from python.org first. & exit /b 1)
if not exist .image-studio\Scripts\python.exe py -3.12 -m venv .image-studio
if not exist .image-studio\Scripts\python.exe py -3.11 -m venv .image-studio
if not exist .image-studio\Scripts\python.exe exit /b 1
.image-studio\Scripts\python.exe -m pip install "Pillow>=11.3,<13"
if errorlevel 1 exit /b 1
.image-studio\Scripts\python.exe -c "from PIL import Image; print('Image Studio ready')"
exit /b %errorlevel%
