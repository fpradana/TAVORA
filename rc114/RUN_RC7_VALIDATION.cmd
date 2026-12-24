@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
set "NODE_OPTIONS="
node qa\verify_rc7.mjs
if errorlevel 1 (pause & exit /b 1)
set "PYEXE=%TAVORA_QA_PYTHON%"
if not defined PYEXE if exist "%~dp0qa\.venv\Scripts\python.exe" set "PYEXE=%~dp0qa\.venv\Scripts\python.exe"
if defined PYEXE (
  "%PYEXE%" -B -u "%~dp0qa\run_rc7.py"
) else (
  py -3 -B -u "%~dp0qa\run_rc7.py"
)
set "RC=%errorlevel%"
echo RC7 validation exit: %RC%
echo Evidence: RC7_VALIDATION_RESULTS
pause
exit /b %RC%
