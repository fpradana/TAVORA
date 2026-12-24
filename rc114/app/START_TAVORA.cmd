@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22.13+ (22.x) or 26.x, then reopen this window. & pause & exit /b 1)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit((a===22&&b>=13)||a===26?0:1)"
if errorlevel 1 (echo Node 22.13+ (22.x) or 26.x required. & pause & exit /b 1)
node scripts\beta-launch.mjs --open %*
set "RC=%errorlevel%"
if not "%RC%"=="0" pause
exit /b %RC%
