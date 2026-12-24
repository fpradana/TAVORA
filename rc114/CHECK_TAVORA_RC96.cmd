@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
set "NODE_OPTIONS="
node qa\verify_rc96.mjs
if errorlevel 1 exit /b 1
call app\VERIFY_TAVORA.cmd
if errorlevel 1 exit /b 1
call app\CHECK_TAVORA.cmd --manual-login
exit /b %errorlevel%
