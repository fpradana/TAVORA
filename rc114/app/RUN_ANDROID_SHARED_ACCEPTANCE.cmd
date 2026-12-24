@echo off
setlocal
cd /d "%~dp0"
set "TAVORA_QA_PROFILE=shared"
node scripts\android-acceptance.mjs %*
exit /b %errorlevel%
