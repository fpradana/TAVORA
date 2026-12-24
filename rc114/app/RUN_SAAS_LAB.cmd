@echo off
setlocal
cd /d "%~dp0"
node apps/saas-lab/run.mjs
exit /b %errorlevel%
