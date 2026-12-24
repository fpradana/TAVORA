@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
set "NODE_OPTIONS="
node qa\verify_rc15.mjs
if errorlevel 1 (pause & exit /b 1)
call RUN_MASTER_QA_RC1.cmd %*
exit /b %errorlevel%
