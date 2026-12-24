@echo off
setlocal
cd /d "%~dp0"
node apps/hardware-lab/run-worker.mjs apps/hardware-lab/printer.example.json demo-data/promotion-lab/LOCAL_CREDENTIALS.json
exit /b %errorlevel%
