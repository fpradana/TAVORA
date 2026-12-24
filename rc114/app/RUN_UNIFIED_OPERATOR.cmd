@echo off
setlocal
cd /d "%~dp0"
node apps/saas-lab/operator.mjs --unified %*
exit /b %errorlevel%
