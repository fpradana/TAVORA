@echo off
setlocal
cd /d "%~dp0"
rem Disposable automated QA only. Never uses a tester's live data.
where node >nul 2>&1 || (echo Install Node.js 22.13+ (22.x) or 26.x first. & exit /b 1)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit((a===22&&b>=13)||a===26?0:1)"
if errorlevel 1 exit /b 1
call VERIFY_TAVORA.cmd
if errorlevel 1 exit /b 1
node --experimental-strip-types --test tests/ea306-stabilization.test.mjs tests/ea312-distribution.test.mjs
if errorlevel 1 exit /b 1
node tests/ea76-restaurant-backup-smoke.mjs
if errorlevel 1 exit /b 1
echo Automated synthetic smoke passed. NOT independent UAT or release approval.
exit /b 0
