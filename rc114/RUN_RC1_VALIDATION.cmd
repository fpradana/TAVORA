@echo off
setlocal
cd /d "%~dp0"
node qa\verify_rc1.mjs
if errorlevel 1 (pause & exit /b 1)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit((a===22&&b>=13)||a===26?0:1)"
if errorlevel 1 (echo Unsupported Node runtime. & pause & exit /b 1)
if not exist "RC1_VALIDATION_RESULTS" mkdir "RC1_VALIDATION_RESULTS"
node --experimental-strip-types --test --test-reporter=tap qa\rc1-host.test.mjs > "RC1_VALIDATION_RESULTS\host.tap" 2>&1
set "RC=%errorlevel%"
type "RC1_VALIDATION_RESULTS\host.tap"
echo RC1 validation exit: %RC%
echo Report: RC1_VALIDATION_RESULTS\host.tap
pause
exit /b %RC%
